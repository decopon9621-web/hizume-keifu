// 海外のセール（js/data/ovssale.js）: セールの日程（sales.js の SALES）に、実際の日程の週だけ開く海外のセールを足す。
// 上場馬は1歳（父は海外で供用されている種牡馬。world.js の ovsPool。母は名前のない外国の牝馬）と、繁殖牝馬（受胎馬は海外の種牡馬の仔を宿す。海外のライバルの引退した牝馬もまじる）。
// 値段は現地の通貨で、そのセールの実際の成績（中央値と平均から決めた対数正規の分布）に、上場馬の値打ちの順で合わせる（最高はそのセールの最高まで）。
// 買うと、落札額に買い手の手数料（アルカナ・ゴフス 6%）・ギニー（タタソールズ。×1.05）・消費税（豪州 10%）と、輸入の費用（world.js の OVS_IMPORT）を足した円で払う。買った1歳は外国産馬。
// 自分の1歳と繁殖牝馬は、開いている海外のセールに出せる（売り手の手数料5%と片道の輸送。売れなければ主取で戻り、帰りの輸送も払う）
'use strict';

// ゲームの上場頭数: 実際の上場頭数の14分の1（OVS_SALE_SCALE。国内の若駒セールは7分の1。前は平方根のおよそ5分の2で、キーンランド9月25頭）。
// キーンランド9月 約279頭・キーンランド11月 約169頭・マジックミリオンズ 93頭など。小さいセールは国内と同じく20頭から（season.js の SALE_MIN。サラトガ 13 → 20頭、アルカナ8月 19 → 20頭）
// 国内のセールは2026年12月に7分の1にしたが（JRA の世界を倍に）、海外のセールは14分の1のまま（海外の世界は1世代 米国40頭などで、国内の割合とは結びつかない。上場馬を作る重さもある）
const OVS_SALE_SCALE = 14;
const OVS_LOTS = Object.fromEntries(OVS_SALES.map(o => [o.k, saleLotsOf(o.lots[0], OVS_SALE_SCALE)]));
const ovsSaleOf = k => OVS_SALES.find(o => o.k === k) || null;
// SALES に足す（週の決め方は sales.js と同じ: 最後の日の前の日より後に始まる最初の開催の週）
for (const o of OVS_SALES) {
  const s = { k: o.k, nm: o.nm, md: o.md, ovs: o, rate: o.rate }, d = mdDate(o.md[o.md.length - 1]); d.setDate(d.getDate() - 1);
  s.wk = (WEEKS.find(w => mdDate(w.dates[0]) >= d) || WEEKS[WEEKS.length - 1]).wk;
  SALES.push(s); SALE_BY[s.k] = s; SALE_OF_MK[s.k] = s;   // 上場馬の h.sale は海外のセールの鍵
}
SALES.sort((a, b) => a.wk - b.wk);

// 現地の通貨の落札額 → 買い手が払う円（手数料・ギニー・消費税込み。輸入の費用は別）
const ovsBuyRate = o => (o.gns ? 1.05 : 1) * (1 + (o.prem || 0)) * (1 + (o.tax || 0));
const ovsLotYen = (o, px) => Math.round(px * ovsBuyRate(o) * fxNow(o.cur) / 10000);
// 値段の分布: 中央値 med、平均 mean の対数正規（σ ＝ √(2 ln(平均 ÷ 中央値))）。順位の割合 q（0 が最高）の値
const ovsSig = o => Math.sqrt(2 * Math.log(Math.max(1.01, o.mean / o.med)));
function ovsPriceAt(o, q) {
  const z = -Pinv01(clamp(q, 0.002, 0.998));
  return Math.min(o.top, Math.max(o.med / 10, Math.round(o.med * Math.exp(ovsSig(o) * z) / 1000) * 1000));
}
// 標準正規の分位点（Acklam の近似）
function Pinv01(p) {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) return -Pinv01(1 - p);
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// 若駒のセールか（what が年齢の数: 0 当歳・1 1歳・2 2歳。繁殖牝馬のセールは 'mare'）
const ovsYoung = o => typeof o.what === 'number';
// 上場馬を作る（市場ではじめて見るとき。sales.js の saleStock から）。若駒は海外の種牡馬 × 名前のない外国の母、繁殖牝馬は名前のない外国の牝馬と海外のライバルの牝馬
// 1歳はまずその地域の群れの仔。当歳（11月の当歳セール）と2歳（ブリーズアップ）は群れの仔を使わず、みな作った母の仔（群れの仔は1歳のセリと世代の数に合わせてあるので動かさない）。
// 2歳は国内の2歳のセールと同じく、厩舎に入る形（st 'train'）で、育成の運まで分かっている
function ovsStock(s, r) {
  const o = s.ovs, rg = RG_OF[o.ctry], used = rvNames(), lots = [], n = OVS_LOTS[o.k] || 8;
  for (const h of S.market) { used.add(h.nm); if (h.dam && h.dam.nm) used.add(h.dam.nm); }   // 同じ週に作ったほかのセールの上場馬と、その名前のない母の名前とも重ならないように（若駒の名前は「母の名前の生年」）
  // 父の候補は、生年ごとに1回だけ作る（ovsPool は種牡馬の表とライバルの全部をなめるので、上場馬ごとに作ると頭数 × 世界の大きさの仕事になる）
  const pools = new Map(), poolOf = (by, key, f) => { const k = key + by; if (!pools.has(k)) pools.set(k, ovsPool(rg, by).filter(f)); return pools.get(k); };
  if (ovsYoung(o)) {
    const by = S.year - o.what, pool = poolOf(by, 's', x => !x.s.st);   // その年齢の仔（父は供用中の種牡馬）
    if (o.what === 1) for (const h of ovsHerdLots(o, rg, by, n)) { used.add(h.nm); lots.push(h); }   // 1歳はまずその国の群れの仔（母は海外のライバルの引退した牝馬）
    for (let i = lots.length; i < n && pool.length; i++) {
      const fid = 'h' + (S.nid++), sire = drawSire(pool), u = ovsDam(used, rg, fid, by, poolOf);
      const h = makeFoal(sire, u.m, by, fid);
      Object.assign(h, { mk: true, home: false, sale: o.k, st: o.what >= 2 ? 'train' : 'young', dam: u.rec, nm: `${u.m.nm}の${by}`, ovs: o.ctry });
      if (o.what >= 2) revealDevelopment(h);
      lots.push(h);
    }
    // 値打ちの順（父の種付け料と、両親から見込める能力。若駒セールと同じ youngWorth）に、実際の分布の値段を付ける（運も少し混ぜる）
    lots.forEach(h => { h.w0 = youngWorth(h) + gauss() * 0.6; });
  } else {
    // 繁殖牝馬: 名前のない外国の牝馬（4〜12歳。7割は受胎。父はその国の種牡馬）と、海外のライバルの引退した牝馬
    const rvs = rgAll(rg).filter(h => h.st === 'mare' && ageOf(h) <= 14 && !REAL[h.id]).slice(0, 3);   // 現役の名牝（エネイブルなど）はセールに出ない（ライバルのタブから名牝の値段で。herd.js）
    const pool = poolOf(S.year + 1, 'c', x => !x.s.st || x.s.st === 'stud');
    for (let i = rvs.length; i < n; i++) {
      const by = S.year - 4 - Math.floor(rnd() * 9), m = ovsMare(used, rg, by, undefined, poolOf); m.ovs = o.ctry; m.sale = o.k; m.mk = true;
      // 近交の確かめ: 上場馬はまだ H で引けない（前は kin が0になり、父と娘の受胎も出ていた）。kin(父, 牝馬) ＝ (kin(父, 牝馬の父) ＋ kin(父, 牝馬の母)) ÷ 2 で、
      // 名前のない母は母の父の側で（kin(父, 母) ≒ kin(父, 母の父) ÷ 2。名前のない母を引くと、上場馬を作るたびに母系の索引を作り直すので引かない。母が名牝なら名牝の id で）。
      // 父と娘・半きょうだい・付ける父が牝馬の母の父（母の父は海外の型の父 ovsDamSire から選ぶので、受胎の候補と重なる）の受胎を出さない
      if (pool.length && rnd() < 0.7) {
        const sire = drawSire(pool), dk = m.dam ? 0.5 * kin(sire.id, m.dam.si) : kin(sire.id, m.da);
        if (0.5 * (kin(sire.id, m.si) + dk) < 0.125) m.preg = { ...pregOut(m, sire, S.month >= 3 ? S.year + 1 : S.year, 'ovs'), ovs: o.ctry };
      }
      lots.push(m);
    }
    for (const h of rvs) { h.saleK = o.k; lots.push(h); }
    // 値打ち: 繁殖牝馬の相場（valueOf。上場の印 mk を外して、見立てでなく能力から）と受胎の種付け料。mk のまま渡すと、見立て ev のない牝馬は値打ちが NaN になり、並びが作った順のままだった
    lots.forEach(h => { h.w0 = Math.log(Math.max(30, valueOf({ ...h, st: 'mare', mk: false }))) + (h.preg ? 0.4 * Math.log(1 + feeNow(studOf(h.preg.si) || {}) / 100) : 0) + gauss() * 0.3; });
  }
  lots.sort((a, b) => b.w0 - a.w0).forEach((h, i) => { h.pxc = ovsPriceAt(o, (i + 0.5) / lots.length); h.until = r.until; delete h.w0; });
  // 1歳と名前のない牝馬は市場（S.market）、ライバルの牝馬は世界に残したまま、上場の印（saleK）だけ
  S.ovsSale ||= {}; S.ovsSale[o.k] = { y: S.year, rv: lots.filter(h => h.saleK).map(h => [h.id, h.pxc]) };
  for (const h of lots) if (!h.saleK) { h.price = ovsLotYen(o, h.pxc) + importCost({ rg: 'x', blk: o.ctry }); S.market.push(h); }
  return lots.length;
}
// 海外のセリの1歳のうち、その地域の群れ（herd.js。海外のライバルの引退した牝馬）の仔。2026年12月に海外の群れを倍にして、群れの仔が世代の約2.5倍になったので、
// 世代に入らない分もいかして、群れの仔をセリに出す（ユーザー「群れの仔から出す」。前の1歳はみな、その1歳の血統表のためだけに作った母の仔だった）。
// 頭数: まだ上場していない群れの仔を、その年のこれからの1歳のセリ（同じ地域）の上場頭数に比べて分ける（米国はキーンランド9月が多いので、そこに多く出る）。
// 選び方は母の値打ちの順位の得点に e^(q × z) の重み（OVS_HQ。若駒のセールの LOT_Q と同じ形。セレクトの性格のセールは良い母の仔）。
// 上場馬は自分の馬と同じ形（makeFoal）で、印 hd と地域 hrg を付ける。買われなければ、その地域の世代になるまで育っている仔として世界に戻る（sales.js の closeSales → herd.js の herdUnsold）。
// 名前は「母の名前の生年」（作った母の仔と同じ）
// 冬から春に足した豪州とニュージーランドの1歳（中央値 カラカ NZ$10万・プレミア A$9万・クラシック A$7万。マジックミリオンズ A$15万・イースター A$35万）は、値段の順に 0.1・0.1・−0.1
const OVS_HQ = { ftsar: 0.8, tatoct: 0.6, arqaug: 0.6, easter: 0.6, mmgc: 0.3, keesep: 0.2, karaka: 0.1, inglispremier: 0.1, inglisclassic: -0.1, orby: -0.2 };
const ovsHerdPend = (rg, by) => (S.rv && S.rv.pend || []).filter(p => p[0] === by && p[3] === rg && !p[4]);
function ovsHerdN(o, rg, by, n) {
  if (!S.rv || !rg || !herdCap(rg)) return 0;
  const left = ovsHerdPend(rg, by).length, wk = SALE_BY[o.k].wk;
  const rest = OVS_SALES.filter(x => x.what === 1 && RG_OF[x.ctry] === rg && SALE_BY[x.k].wk >= wk).reduce((a, x) => a + (OVS_LOTS[x.k] || 0), 0);
  return Math.min(n, left, Math.round(left * n / Math.max(n, rest)));
}
function ovsHerdLots(o, rg, by, n) {
  const out = [];
  for (let i = ovsHerdN(o, rg, by, n); i > 0; i--) {
    const pend = ovsHerdPend(rg, by), j = herdPendPick(pend, OVS_HQ[o.k] || 0); if (j < 0) break;
    const p = pend[j], m = H(p[1]);
    S.rv.pend.splice(S.rv.pend.indexOf(p), 1);
    const h = makeFoal(studOf(p[2]), m, by);
    Object.assign(h, { mk: true, home: false, sale: o.k, st: 'young', nm: `${m.nm}の${by}`, ovs: o.ctry, hd: 1, hrg: rg });
    out.push(h);
  }
  return out;
}
// 上場馬を作らないまま閉じた海外の1歳のセリ（市場を見ないで進めた週。sales.js の closeSales）: 上場したはずの群れの仔を同じ選び方で選び、印 p[4] を付ける
// （そのあとのセリに出ず、世代になるときはセリに出た仔と同じ扱い。見た・見ないで、あとのセリの中身が変わらないように。若駒のセールの herdSkipSale と同じ）
function ovsHerdSkip(s) {
  const o = s.ovs, rg = RG_OF[o.ctry], by = S.year - 1;
  for (let i = ovsHerdN(o, rg, by, OVS_LOTS[o.k] || 8); i > 0; i--) { const pend = ovsHerdPend(rg, by), j = herdPendPick(pend, OVS_HQ[o.k] || 0); if (j < 0) break; pend[j][4] = 1; }
}
// 外国の名前のない牝馬: 父はその国で供用されている種牡馬（OVS_STUD）、母の父も海外の種牡馬（world.js の ovsDamSire）。繁殖牝馬セールの牝馬と同じ作り方（maresale.js の makeSaleMare）
// poolOf: 父の候補を生年ごとに使い回す（ovsStock の中。なければそのつど作る）
function ovsMare(used, rg, by, id, poolOf = null) {
  const f = x => x.s.g && REAL[x.s.id] === x.s, pool = poolOf ? poolOf(by, 'm', f) : ovsPool(rg, by).filter(f), s = pool.length ? drawSire(pool) : null;
  return makeSaleMare(used, 0, id, by, s ? { si: s.id, ds: ovsDamSire(rg, by - 8) } : null);
}
// 1歳の母（仔 fid、生年 fby）: 仔を産んだときに5〜13歳（season.js の unnamedDam と同じ）
function ovsDam(used, rg, fid, fby, poolOf = null) {
  const m = ovsMare(used, rg, fby - DAM.age[0] - Math.floor(rnd() * DAM.age[1]), '~' + fid, poolOf), rec = { nm: m.nm, by: m.by, si: m.si, dam: m.dam };
  anonSync(); anonReg(fid, rec);
  return { m, rec };
}
// 閉じる海外のセールの、売れ残ったライバルの牝馬（世界に残したまま上場した馬。買われた馬はもうライバルでない。sales.js の closeSales。値段のために印 saleK と pxc を付け直し、閉じたら外す）
const ovsRvLots = r => (S.ovsSale && S.ovsSale[r.k] && S.ovsSale[r.k].y === r.y ? S.ovsSale[r.k].rv : []).map(([id, px]) => { const h = rvGet(id); return h && h.st === 'mare' ? Object.assign(h, { saleK: r.k, pxc: px }) : null; }).filter(Boolean);
// いま開いている海外のセールの上場馬（1歳・繁殖牝馬。ライバルの牝馬も）
function ovsLots(k) {
  const o = ovsSaleOf(k), rv = (S.ovsSale && S.ovsSale[k] && S.ovsSale[k].y === S.year ? S.ovsSale[k].rv : []).map(([id, px]) => { const h = rvGet(id); return h && h.st === 'mare' ? Object.assign(h, { pxc: px }) : null; }).filter(Boolean);
  return [...S.market.filter(h => h.sale === k), ...rv].map(h => ({ h, o, yen: ovsLotYen(o, h.pxc), imp: importCost({ rg: 'x', blk: o.ctry }) }));
}
// 買う: 落札額（手数料・ギニー・消費税込み）と輸入の費用。1歳は外国産馬（h.ovs に国）、繁殖牝馬は名前のまま
function buyOvs(id) {
  const k = salesOpen().map(r => r.k).find(k => ovsLots(k).some(x => x.h.id === id)); if (!k) return;
  const x = ovsLots(k).find(x => x.h.id === id), h = x.h, price = x.yen + x.imp, px = h.pxc;
  if (S.money < price) { toast('資金が足りません', 'bad'); return; }
  if (ovsYoung(x.o)) { h.price = price; buyYoung(id); return; }   // 当歳・1歳・2歳（2歳は厩舎に入る形 'train'。国内の2歳のセールと同じ買い方）
  S.money -= price; ys().buy += price; saleBought(k, price);
  if (S.rv && S.rv.list[id] === h) { delete S.rv.list[id]; for (const kk of ['block', 'gwH', 'gel', 'retY', 'rg', 'blk', 'saleK']) delete h[kk]; Object.assign(h, { bv: h.bv || rvBv(h), dg: distType(h.d), bvd: bvdOf(h), mat: r1(hashN('rvmat', h.id) * GEN.sM), devDone: true, f: [], titles: h.titles || [], hist: h.hist || [], fat: 0, home: false, wasRival: true }); }
  else S.market = S.market.filter(m => m !== h);
  for (const kk of ['mk', 'until', 'sale', 'price', 'pxc', 'px']) delete h[kk];
  Object.assign(h, { st: 'mare', paid: price, bought: S.year, ovs: x.o.ctry });
  S.horses[id] = h; if (h.preg) keepRival(H(h.preg.si)); keepLine(h);
  log(`繁殖牝馬${h.nm}を${x.o.nm}で購入（${ovsPxText(x.o, px)}${yen(price)}。うち輸入の費用 ${yen(x.imp)}）`);
  toast(`${h.nm}を輸入して迎えました${h.preg ? `。${h.preg.due}年${pregFm(h.preg)}月に父${H(h.preg.si)?.nm || '—'}の仔が生まれます（持込馬）` : ''}`);
  render(); save();
}
const ovsPxText = (o, px) => px ? `${CUR_SIGN[o.cur] || ''}${px.toLocaleString()}${o.gns ? 'ギニー' : ''}・` : '';

// ---- 自分の馬を海外のセールに出す ----
// 出せる馬: そのセールの売り物（若駒のセールはその年齢の自分の若駒（厩舎に入る前）、繁殖馬のセールは自分の繁殖牝馬）。見込みの値段は、その馬の値打ちを上場馬の値打ちの並びに入れた順位の値段
function ovsConsignable(k) {
  const o = ovsSaleOf(k); if (!o) return [];
  return mine().filter(h => ovsYoung(o) ? h.st === 'young' && ageOf(h) === o.what : h.st === 'mare');
}
function ovsEstimate(o, h) {
  const v = ovsYoung(o) ? youngWorth(h) : Math.log(Math.max(30, valueOf(h))), e = 0.5 / (OVS_LOTS[o.k] || 8);
  // 値打ちを分布の順位に直す（若駒は値打ちの散らばり 1.0、繁殖牝馬は値段の対数）。順位の端は上場馬の値段と同じ（いちばん上の上場馬の (0.5 ÷ 頭数)）
  const ref = ovsYoung(o) ? 0.3 : Math.log(Math.max(30, 300)), q = clamp(1 - normCdf((v - ref) / 1.0), e, 1 - e);
  return ovsPriceAt(o, q);
}
const normCdf = z => 0.5 * (1 + Math.tanh(0.7978845608 * (z + 0.044715 * z ** 3)));
// 出す: 売れれば（実際の売却率）落札額から売り手の手数料と片道の輸送を引いた円が入り、馬は手を離れる。売れなければ主取で戻る（往復の輸送）
function consignOvs(id, k) {
  const o = ovsSaleOf(k), h = S.horses[id]; if (!o || !h || !ovsConsignable(k).includes(h)) return;
  const ship = OVS_IMPORT[o.ctry] || 350, px = ovsEstimate(o, h) * Math.exp(gauss() * 0.25);
  if (rnd() < o.rate) {
    const net = Math.round(px * (1 - (o.sell || 0.05)) * fxNow(o.cur) / 10000) - ship;
    S.money += net; ys().sell = (ys().sell || 0) + net; h.st = 'gone'; h.soldTo = o.ctry;
    log(`${h.nm}を${o.nm}で売却（${CUR_SIGN[o.cur] || ''}${Math.round(px).toLocaleString()}${o.gns ? 'ギニー' : ''}。手数料と輸送を引いて ${yen(net)}）`);
    toast(`${h.nm}は${o.nm}で${CUR_SIGN[o.cur] || ''}${Math.round(px).toLocaleString()}${o.gns ? 'ギニー' : ''}で売れました（手取り ${yen(net)}）`);
  } else {
    S.money -= 2 * ship; ys().cost += 2 * ship;
    log(`${h.nm}を${o.nm}に出したが主取（輸送 ${yen(2 * ship)}）`);
    toast(`${h.nm}は${o.nm}で買い手がつかず、主取で戻りました（輸送 ${yen(2 * ship)}）`, 'bad');
  }
  render(); save();
}

// ---- 市場の画面: 開いている海外のセール ----
function ovsSaleView() {
  const open = salesOpen().filter(r => SALE_BY[r.k] && SALE_BY[r.k].ovs);
  return open.map(r => {
    const s = SALE_BY[r.k], o = s.ovs, xs = ovsLots(o.k), byH = new Map(xs.map(x => [x.h, x])), mineC = ovsConsignable(o.k);
    const fees = [o.gns ? 'ギニー（×1.05）' : '', o.prem ? `買い手の手数料 ${Math.round(o.prem * 100)}%` : '', o.tax ? `消費税 ${Math.round(o.tax * 100)}%` : ''].filter(Boolean).join('・') || '買い手の手数料なし（売り手が払う）';
    // 一覧は並べ替え・牡牝・ページ分け（market.js の lotView）。並べ替えの値段は円（輸入の費用は同じセールでみな同じ）
    const yg = ovsYoung(o), L = lotView(o.k, xs.map(x => x.h), h => byH.get(h).yen, h => row(byH.get(h)), yg ? 'young' : 'mare');
    function row({ h, yen: y, imp }) {
      const s2 = H(h.si), d = H(h.da), ds = d ? H(d.si) : h.dam ? H(h.dam.si) : null, pg = h.preg && H(h.preg.si);
      return `<li class="mk"><div class="mk-main"><div class="ttl"><button class="linkish" type="button" data-a="${yg ? 'mkinfo' : 'horse'}" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="small muted">${h.sx === 'M' ? '牡' : '牝'}${ageOf(h)}${h.saleK ? ' ・ 元ライバル' : ''}</span></div>
        <span class="mk-ped">父 <b>${esc(s2 ? s2.nm : '—')}</b> × 母 <b>${esc(d ? d.nm : h.dam ? h.dam.nm : '—')}</b>${ds ? `<span class="small muted">（母父 ${esc(ds.nm)}）</span>` : ''}</span>
        <span class="small muted">${yg ? `見立て <span class="stars">${stars(h.ev)}</span> ・ ${distHint(h.d)}` : `${recText(h.r)} ・ ${pg ? `受胎（父 ${esc(pg.nm)}）` : '空胎'}`}</span></div>
        <div class="mk-buy"><b class="price">${CUR_SIGN[o.cur] || ''}${h.pxc.toLocaleString()}${o.gns ? 'ギニー' : ''}</b><span class="small muted">${yen(y)}＋輸入 ${yen(imp)}</span><button class="btn primary sm" type="button" data-a="buyOvs" data-id="${h.id}" data-arm="購入を確定" ${S.money < y + imp ? 'disabled' : ''}>購入</button></div></li>`;
    }
    const cons = mineC.length ? `<p class="small" style="margin:6px 0">自分の${OVS_WHAT[o.what] || '繁殖牝馬'}を出す: ${mineC.map(h => `<button class="btn sm" type="button" data-a="consignOvs" data-id="${h.id}" data-k="${o.k}" data-arm="${esc(h.nm)}を出す">${esc(h.nm)}（見込み ${CUR_SIGN[o.cur] || ''}${ovsEstimate(o, h).toLocaleString()}）</button>`).join(' ')}<br><span class="muted">売り手の手数料 ${Math.round((o.sell || 0.05) * 100)}%・片道の輸送 ${yen(OVS_IMPORT[o.ctry] || 350)}。売れなければ主取で戻ります（往復の輸送）</span></p>` : '';
    return `<h2 class="sec">${esc(s.nm)}<small>${saleDays(s)}・${o.ctry}・今週かぎり。残り${xs.length}頭。実際の${o.yr || 2025}年の成績（${o.lots ? `上場${o.lots[0].toLocaleString()}頭・売却${o.lots[1].toLocaleString()}頭・` : ''}中央値 ${CUR_SIGN[o.cur]}${o.med.toLocaleString()}・平均 ${CUR_SIGN[o.cur]}${o.mean.toLocaleString()}・最高 ${CUR_SIGN[o.cur]}${o.top.toLocaleString()}${o.gns ? '（ギニー）' : ''}）に合わせた値段。${fees}。円はいまの為替（1${o.cur}＝${fxNow(o.cur)}円）で、輸入の費用は輸送と検疫</small></h2>
      ${cons}${L.bar}<ul class="mk-list">${xs.length ? L.rows : '<li class="muted" style="padding:12px 0">上場馬はすべて買いました。</li>'}</ul>`;
  }).join('');
}
