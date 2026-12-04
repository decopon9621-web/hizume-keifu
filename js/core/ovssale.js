// 海外のセール（js/data/ovssale.js）: セールの日程（sales.js の SALES）に、実際の日程の週だけ開く海外のセールを足す。
// 上場馬は1歳（父は海外で供用されている種牡馬。world.js の ovsPool。母は名前のない外国の牝馬）と、繁殖牝馬（受胎馬は海外の種牡馬の仔を宿す。海外のライバルの引退した牝馬もまじる）。
// 値段は現地の通貨で、そのセールの実際の成績（中央値と平均から決めた対数正規の分布）に、上場馬の値打ちの順で合わせる（最高はそのセールの最高まで）。
// 買うと、落札額に買い手の手数料（アルカナ・ゴフス 6%）・ギニー（タタソールズ。×1.05）・消費税（豪州 10%）と、輸入の費用（world.js の OVS_IMPORT）を足した円で払う。買った1歳は外国産馬。
// 自分の1歳と繁殖牝馬は、開いている海外のセールに出せる（売り手の手数料5%と片道の輸送。売れなければ主取で戻り、帰りの輸送も払う）
'use strict';

// lots: ゲームの上場頭数（実際の上場頭数の平方根のおよそ5分の2。sales.js と同じ）
const OVS_LOTS = { mmgc: 15, easter: 8, ftsar: 6, arqaug: 7, keesep: 25, orby: 8, tatoct: 9, keenov: 20, tatdec: 12, arqdec: 12 };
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

// 上場馬を作る（市場ではじめて見るとき。sales.js の saleStock から）。1歳は海外の種牡馬 × 名前のない外国の母、繁殖牝馬は名前のない外国の牝馬と海外のライバルの牝馬
function ovsStock(s, r) {
  const o = s.ovs, rg = RG_OF[o.ctry], used = rvNames(), lots = [], n = OVS_LOTS[o.k] || 8;
  if (o.what === 1) {
    const by = S.year - 1, pool = ovsPool(rg, by).filter(x => !x.s.st);   // 1歳: 前の年に生まれた仔（父は供用中の種牡馬）
    for (let i = 0; i < n && pool.length; i++) {
      const fid = 'h' + (S.nid++), sire = drawSire(pool), u = ovsDam(used, rg, fid, by);
      const h = makeFoal(sire, u.m, by, fid);
      Object.assign(h, { mk: true, home: false, sale: o.k, st: 'young', dam: u.rec, nm: `${u.m.nm}の${by}`, ovs: o.ctry });
      lots.push(h);
    }
    // 値打ちの順（父の種付け料と、両親から見込める能力。若駒セールと同じ youngWorth）に、実際の分布の値段を付ける（運も少し混ぜる）
    lots.forEach(h => { h.w0 = youngWorth(h) + gauss() * 0.6; });
  } else {
    // 繁殖牝馬: 名前のない外国の牝馬（4〜12歳。7割は受胎。父はその国の種牡馬）と、海外のライバルの引退した牝馬
    const rvs = rgAll(rg).filter(h => h.st === 'mare' && ageOf(h) <= 14 && !REAL[h.id]).slice(0, 3);   // 現役の名牝（エネイブルなど）はセールに出ない（ライバルのタブから名牝の値段で。herd.js）
    for (let i = rvs.length; i < n; i++) {
      const by = S.year - 4 - Math.floor(rnd() * 9), m = ovsMare(used, rg, by); m.ovs = o.ctry; m.sale = o.k; m.mk = true;
      const pool = ovsPool(rg, S.year + 1).filter(x => !x.s.st || x.s.st === 'stud');
      if (pool.length && rnd() < 0.7) { const sire = drawSire(pool); if (kin(sire.id, m.id) < 0.125) m.preg = { ...pregOut(m, sire, S.month >= 3 ? S.year + 1 : S.year, 'ovs'), ovs: o.ctry }; }
      lots.push(m);
    }
    for (const h of rvs) { h.saleK = o.k; lots.push(h); }
    lots.forEach(h => { h.w0 = Math.log(Math.max(30, valueOf({ ...h, st: 'mare' }))) + (h.preg ? 0.4 * Math.log(1 + feeNow(studOf(h.preg.si) || {}) / 100) : 0) + gauss() * 0.3; });
  }
  lots.sort((a, b) => b.w0 - a.w0).forEach((h, i) => { h.pxc = ovsPriceAt(o, (i + 0.5) / lots.length); h.until = r.until; delete h.w0; });
  // 1歳と名前のない牝馬は市場（S.market）、ライバルの牝馬は世界に残したまま、上場の印（saleK）だけ
  S.ovsSale ||= {}; S.ovsSale[o.k] = { y: S.year, rv: lots.filter(h => h.saleK).map(h => [h.id, h.pxc]) };
  for (const h of lots) if (!h.saleK) { h.price = ovsLotYen(o, h.pxc) + importCost({ rg: 'x', blk: o.ctry }); S.market.push(h); }
  return lots.length;
}
// 外国の名前のない牝馬: 父はその国で供用されている種牡馬（OVS_STUD）、母の父も海外の種牡馬（world.js の ovsDamSire）。繁殖牝馬セールの牝馬と同じ作り方（maresale.js の makeSaleMare）
function ovsMare(used, rg, by, id) {
  const pool = ovsPool(rg, by).filter(x => x.s.g && REAL[x.s.id] === x.s), s = pool.length ? drawSire(pool) : null;
  return makeSaleMare(used, 0, id, by, s ? { si: s.id, ds: ovsDamSire(rg, by - 8) } : null);
}
// 1歳の母（仔 fid、生年 fby）: 仔を産んだときに5〜13歳（season.js の unnamedDam と同じ）
function ovsDam(used, rg, fid, fby) {
  const m = ovsMare(used, rg, fby - DAM.age[0] - Math.floor(rnd() * DAM.age[1]), '~' + fid), rec = { nm: m.nm, by: m.by, si: m.si, dam: m.dam };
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
  if (h.st === 'young') { h.price = price; buyYoung(id); return; }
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
// 出せる馬: そのセールの売り物（1歳のセールは自分の1歳、繁殖馬のセールは自分の繁殖牝馬）。見込みの値段は、その馬の値打ちを上場馬の値打ちの並びに入れた順位の値段
function ovsConsignable(k) {
  const o = ovsSaleOf(k); if (!o) return [];
  return mine().filter(h => o.what === 1 ? h.st === 'young' && ageOf(h) === 1 : h.st === 'mare');
}
function ovsEstimate(o, h) {
  const lots = ovsLots(o.k).map(x => x.h.pxc).sort((a, b) => b - a), v = o.what === 1 ? youngWorth(h) : Math.log(Math.max(30, valueOf(h)));
  // 値打ちを分布の順位に直す（若駒は値打ちの散らばり 1.0、繁殖牝馬は値段の対数）
  const ref = o.what === 1 ? 0.3 : Math.log(Math.max(30, 300)), q = clamp(1 - normCdf((v - ref) / 1.0), 0.01, 0.99);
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
    const s = SALE_BY[r.k], o = s.ovs, xs = ovsLots(o.k).sort((a, b) => b.h.pxc - a.h.pxc), mineC = ovsConsignable(o.k);
    const fees = [o.gns ? 'ギニー（×1.05）' : '', o.prem ? `買い手の手数料 ${Math.round(o.prem * 100)}%` : '', o.tax ? `消費税 ${Math.round(o.tax * 100)}%` : ''].filter(Boolean).join('・') || '買い手の手数料なし（売り手が払う）';
    const rows = xs.map(({ h, yen: y, imp }) => {
      const s2 = H(h.si), d = H(h.da), ds = d ? H(d.si) : h.dam ? H(h.dam.si) : null, pg = h.preg && H(h.preg.si);
      return `<li class="mk"><div class="mk-main"><div class="ttl"><button class="linkish" type="button" data-a="${h.st === 'young' ? 'mkinfo' : 'horse'}" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="small muted">${h.sx === 'M' ? '牡' : '牝'}${ageOf(h)}${h.saleK ? ' ・ 元ライバル' : ''}</span></div>
        <span class="mk-ped">父 <b>${esc(s2 ? s2.nm : '—')}</b> × 母 <b>${esc(d ? d.nm : h.dam ? h.dam.nm : '—')}</b>${ds ? `<span class="small muted">（母父 ${esc(ds.nm)}）</span>` : ''}</span>
        <span class="small muted">${h.st === 'young' ? `見立て <span class="stars">${stars(h.ev)}</span> ・ ${distHint(h.d)}` : `${recText(h.r)} ・ ${pg ? `受胎（父 ${esc(pg.nm)}）` : '空胎'}`}</span></div>
        <div class="mk-buy"><b class="price">${CUR_SIGN[o.cur] || ''}${h.pxc.toLocaleString()}${o.gns ? 'ギニー' : ''}</b><span class="small muted">${yen(y)}＋輸入 ${yen(imp)}</span><button class="btn primary sm" type="button" data-a="buyOvs" data-id="${h.id}" data-arm="購入を確定" ${S.money < y + imp ? 'disabled' : ''}>購入</button></div></li>`;
    }).join('');
    const cons = mineC.length ? `<p class="small" style="margin:6px 0">自分の${o.what === 1 ? '1歳' : '繁殖牝馬'}を出す: ${mineC.map(h => `<button class="btn sm" type="button" data-a="consignOvs" data-id="${h.id}" data-k="${o.k}" data-arm="${esc(h.nm)}を出す">${esc(h.nm)}（見込み ${CUR_SIGN[o.cur] || ''}${ovsEstimate(o, h).toLocaleString()}）</button>`).join(' ')}<br><span class="muted">売り手の手数料 ${Math.round((o.sell || 0.05) * 100)}%・片道の輸送 ${yen(OVS_IMPORT[o.ctry] || 350)}。売れなければ主取で戻ります（往復の輸送）</span></p>` : '';
    return `<h2 class="sec">${esc(s.nm)}<small>${saleDays(s)}・${o.ctry}・今週かぎり。実際の2025年の成績（中央値 ${CUR_SIGN[o.cur]}${o.med.toLocaleString()}・平均 ${CUR_SIGN[o.cur]}${o.mean.toLocaleString()}・最高 ${CUR_SIGN[o.cur]}${o.top.toLocaleString()}${o.gns ? '（ギニー）' : ''}）に合わせた値段。${fees}。円はいまの為替（1${o.cur}＝${fxNow(o.cur)}円）で、輸入の費用は輸送と検疫</small></h2>
      ${cons}<ul class="mk-list">${rows || '<li class="muted" style="padding:12px 0">上場馬はすべて買いました。</li>'}</ul>`;
  }).join('');
}
