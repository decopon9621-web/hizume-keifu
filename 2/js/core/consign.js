// 自分の馬を国内のセールに上場する（委託）。当歳・1歳・2歳と繁殖牝馬を、出せるセールに締切までに申し込み、最低落札価格（リザーブ）を決めて出す。
// セールが終わるとき（sales.js の closeSales）、ほかの上場馬と同じ値段の式（若駒は MK の mkPrice、繁殖牝馬は繁殖牝馬セールの相場 valueOf）を相場に、
// 買い手の競り合いの揺れを掛けた最高の呼び値で決まる。呼び値が最低落札価格と開始価格に届けば落札（落札額から販売手数料と消費税を引いた額が入り、馬はライバルの世界へ）、
// 届かなければ主取（主取の手数料を払って、馬は牧場に戻る）。docs/mechanics.md「セールへの上場」
'use strict';

// 手数料にかかる消費税（違約金にはかけない）
const CONS_TAX = 0.1;
// セールごとの上場の決まり（2026年。あなたの牧場は日高の生産者で、日本競走馬協会・日高軽種馬農協の会員とみる。出典は docs/mechanics.md「セールへの上場」）。
// dl: 申込の締切（月日。セールの月より後の月なら前の年。当歳と1歳で違うセールは MK の鍵ごと）、fee: 上場料（万円・税別。申し込むときに払い、取り下げても戻らない）、
// com: 販売手数料（落札額の割合・税別）、bo: 主取の手数料 [主取の値段（最低落札価格か開始価格）の割合, 最低（万円）]（税別）、
// wd: 取り下げ（欠場）の違約金（万円）、floor: 開始価格の下限（万円。ないセールは上場馬の値段の下限）、gate: 審査（CONS_GATE）、
// re: 前のセールで主取か欠場になった馬の再上場 [{ from: そのセール, dl: 締切 }]（reFee: 再上場の上場料）、no: 出せないわけ、maxAge: 繁殖牝馬の年齢の上限（セールの年）、
// guess: 決まりが見つからず、ほかのセールにならった
const CONS = {
  jsw: { dl: '1204', fee: 5, com: 0.05, bo: [0.01, 3], wd: 0, maxAge: 20, guess: 1 },
  bu: { no: 'JRAの育成馬（JRAが1歳で買った馬）だけのセール' },
  training: { dl: '0227', fee: 10, com: 0.05, bo: [0.01, 3], wd: 30 },
  chiba: { no: '千葉の育成牧場が上場する2歳のセール（生産者は出さない扱い）' },
  kyushu: { no: '九州の生産者の1歳の市場（北海道の牧場は出さない扱い）' },
  hachinohe: { no: '青森の生産者の1歳の市場（北海道の牧場は出さない扱い）' },
  select: { dl: { select1: '0413', select0: '0423' }, fee: 5, com: { select1: 0.05, select0: 0.04 }, bo: { select1: [0.025, 10], select0: [0.015, 6] }, wd: 100, gate: 'select' },
  selection: { dl: '0417', fee: 10, com: 0.05, bo: [0.01, 0], wd: 30, floor: 600, gate: 'selection' },
  summer: { dl: '0527', fee: 5, com: 0.05, bo: [0.01, 3], wd: 30 },
  september: { dl: '0527', fee: 2, com: 0.05, bo: [0.01, 3], wd: 30, re: [{ from: ['selection', 'summer'], dl: '0826' }], reFee: 1 },
  autumn: { dl: '0724', fee: 2, com: 0.05, bo: [0.01, 3], wd: 30, re: [{ from: ['selection', 'summer'], dl: '0826' }, { from: ['september'], dl: '0924' }], reFee: 1 },
  js: { dl: '0904', fee: 5, com: 0.05, bo: [0.01, 3], wd: 0, maxAge: 20, guess: 1 },
};
// 審査の目安。セレクトは書類だけ（血統。母と近い一族の重賞勝ちと、父の種牡馬の順位）なので、血統の値打ち（見立てを両親からの平均とみた値打ち）で。名牝の仔は出せる。
// セレクションは血統の基準のあと牧場で馬を見る（実馬検査）ので、見立ても入れた値打ち（youngWorth。上場馬の値段の式と同じ）で。
// fee: 父の種付け料の下限（万円。上場馬を作るときの MK の minFee と同じ）。値打ちは、ふつうの繁殖牝馬セールの牝馬（中ほど）の仔で
// 父の種付け料 300万〜600万円 0.8、600万〜1,000万円 1.3、1,000万〜2,000万円 1.8、2,000万円以上 2.5 ほど（良い牝馬で＋0.35）
const CONS_GATE = { select: { ped: 1.6, fee: 200 }, selection: { w: 0.8, fee: 100 } };
// 最高の呼び値 ＝ 相場 × 中心（consMid）× e^(σ × z)。中心は、目安の最低落札価格（実際の売却率で売れる高さ）で出したときに、落札した馬の平均がちょうど相場になる高さ
// （ゲームのほかの上場馬は相場の値段で売れるので、同じ値打ちの馬は同じ値段で売れる）。z のうち own の割合（分散で）は、その年のその馬に決まった分
// （同じ年に別のセールに出しても同じ向き。馬体・検査の見え方）。bo: 前に主取になった回数ごとに呼び値に掛ける（買い手は主取を知っている）。
// σ は小さめ（0.1）: 最低落札価格を高くして良い呼び値のときだけ売ることができるので、σ が大きいと、相場で買った馬（セールや庭先の値段）を出すだけで
// 得をする（σ 0.3 で、相場の1.06倍の最低落札価格にすると1回あたり相場の約10%）。σ 0.1 なら、どんな最低落札価格でも、販売手数料・主取の手数料・上場料で得にならない（0.12 では得と損がほぼ同じ）
const CONS_BID = { sd: 0.1, own: 0.6, bo: 0.85 };
// 庭先（すぐ売る。actions.js の sellHorse）の値段の割合。若駒は valueOf がもう9割（出せるいちばん良いセールの相場の9割）。
// 庭先の値段と市場の値段を比べた資料は見つからなかった（生産者と馬主の相対で、市場の手数料はない。値段は買い手が強い）
const QUICK_SALE = { young: 0.9, mare: 0.9 };

const consOf = h => (h && h.cons) || [];
const consPick = (v, mk) => v && typeof v === 'object' && !Array.isArray(v) ? v[mk] : v;
// 月日 → その年のゲームの週（その日を含む月〜日曜の週。sales.js のセールの週と同じ決め方）
const consWk = md => { const d = mdDate(md); d.setDate(d.getDate() - 1); return (WEEKS.find(w => mdDate(w.dates[0]) >= d) || WEEKS[WEEKS.length - 1]).wk; };
// y年のセール s の締切 md（月日）: { md, y, w（通しの週） }
const consAt = (s, md, y) => { const yy = +md.slice(0, 2) > +s.md[0].slice(0, 2) ? y - 1 : y; return { md, y: yy, w: yy * WEEKS.length + consWk(md) }; };
const consDeadline = (s, mk, y) => consAt(s, consPick(CONS[s.k].dl, mk), y);
// 再上場の締切: 同じ年に re の from のセールで主取か欠場になった馬（h.consRe）。いちばん遅い締切
function consReDeadline(h, s, y) {
  const c = CONS[s.k]; if (!c.re || !h.consRe) return null;
  const ws = c.re.filter(r => h.consRe.some(([k, yy]) => yy === y && r.from.includes(k))).map(r => consAt(s, r.dl, y));
  return ws.length ? ws.sort((a, b) => b.w - a.w)[0] : null;
}
// 上場料・販売手数料・主取の手数料（消費税込み。万円）
const consEntry = (s, re = false) => Math.round((re ? CONS[s.k].reFee : CONS[s.k].fee) * (1 + CONS_TAX));   // 万円の単位（5.5万円は6万円）
const consCom = (s, mk, px) => Math.round(px * consPick(CONS[s.k].com, mk) * (1 + CONS_TAX));
const consFloor = (s, mk) => Math.max(CONS[s.k].floor || 0, mk ? MK[mk].min : MS.min);
const consBoFee = (s, mk, rsv) => { const [r, m] = consPick(CONS[s.k].bo, mk); return Math.round(Math.max(m, r * Math.max(rsv, consFloor(s, mk))) * (1 + CONS_TAX)); };

// 血統の値打ち: 見立てを両親の推定の伝える力からの平均とみた値打ち（父の種付け料も）と、名牝の仔の上乗せ
function consPed(h) {
  const sr = studOf(h.si), es = ebvOf(sr), em = ebvOf(H(h.da)), pa = GEN.mu + ovOf(STATS.map((k, i) => (es.v[i] + em.v[i]) / 2));
  return worthOf(pa, pa, feeNow(sr)) + damFame(h);
}
// セールでの相場（万円）: 若駒はそのセールの上場馬と同じ式、繁殖牝馬は繁殖牝馬セールの名前のない上場馬と同じ相場（自分の牝馬なので、自家の種牡馬の受胎は数えない。valueOf）
const consPrice = (h, mk) => mk ? mkPrice(mk, youngWorth(h), damFame(h)) : valueOf(h);
const consSd = () => CONS_BID.sd;
// 目安の最低落札価格の z（実際の売却率で売れる高さ）と、呼び値の中心（相場に掛ける。売れた馬の平均 ＝ 中心 × e^(σ²/2) × Φ(σ − z0) ÷ Φ(−z0) が相場になる）
const consZ0 = s => Pinv01(1 - s.rate);
const consMid = s => { const sd = consSd(s), z0 = consZ0(s); return normCdf(-z0) / (Math.exp(sd * sd / 2) * normCdf(sd - z0)); };
// 最低落札価格の上限: 若駒はそのセールの上場馬の値段の上限（呼び値もそこまで）
const consCap = mk => mk ? MK[mk].max : Infinity;
// 目安の最低落札価格: そのセールの実際の売却率で売れる高さ（10万円単位）
// 呼び値は10万円単位に丸めるので（呼び値 ≥ r は、丸める前に r − 5万円以上）、5万円を足してから丸める（安い馬でも売れる割合が実際の売却率に合う）
const consRsv0 = (s, p, mk = null) => Math.min(consCap(mk), Math.max(0, Math.round((p * consMid(s) * Math.exp(consSd(s) * consZ0(s)) + 5) / 10) * 10));
// 最低落札価格 r で売れる見込み（主取になったことがあれば、そのぶん下げた呼び値で。上限 max より上の呼び値はない）
const consChance = (s, p, r, boN = 0, floor = 0, max = Infinity) => { const need = Math.max(r, floor); return need > max ? 0 : need <= 5 ? 1 : 1 - normCdf(Math.log((need - 5) / (p * consMid(s) * CONS_BID.bo ** boN)) / consSd(s)); };   // 呼び値は10万円単位に丸める（丸める前に need − 5万円以上なら届く）

// 審査: 出せなければわけ（文字列）、出せれば ''
function consGate(h, s, mk, y) {
  const c = CONS[s.k];
  if (c.no) return c.no;
  const age = y - (h.gy ?? h.by);
  if (s.mare) {
    if (REAL[h.id] && REAL[h.id].stock === 'mare') return '名牝は公のセールに出しません（実際もまれ。売るなら庭先で）';
    return age > c.maxAge ? `${c.maxAge}歳までの牝馬` : '';
  }
  if (h.r && h.r.n) return '出走した馬は出せません';
  return consGateYoung(h, c.gate);
}
function consGateYoung(h, gate) {
  return CONS_GATE[gate] ? consGateOf(gate, { w: () => youngWorth(h), ped: () => consPed(h), fame: damFame(h), fee: feeNow(studOf(h.si)), foreign: !!h.ovs }) : '';
}
// 審査（値打ちから）。x: { w・ped（値か、値を返す関数）, fame: 名牝の仔の上乗せ, fee: 父の種付け料, foreign: 外国産 }。
// セレクトは日本で生まれた馬だけ（JRHA の規程。外国のセールで買った1歳は出せない。持込馬は日本で生まれた馬）
function consGateOf(gate, x) {
  const g = CONS_GATE[gate]; if (!g) return '';
  const v = f => typeof f === 'function' ? f() : f;
  if (gate === 'select' && x.foreign) return '日本で生まれた馬だけ（外国産馬は出せない）';
  if (gate === 'select' && x.fame) return '';   // 名牝の仔
  if (x.fee < g.fee) return `父の種付け料が${yen(g.fee)}以上の馬`;
  if (g.ped != null) return v(x.ped) < g.ped ? '血統の選考に通らない見込み' : '';
  return v(x.w) < g.w ? '血統と馬体の検査に通らない見込み' : '';
}
// 出せる馬か（状態）。y: セールの年。若駒はその年齢の MK の鍵、繁殖牝馬は 'mare'、出せなければ null
function consKind(h, s, y) {
  if (!h || S.horses[h.id] !== h) return null;
  const age = y - (h.gy ?? h.by);
  if (s.mare) return h.st === 'mare' ? 'mare' : null;
  const mk = (s.mk || []).find(k => MK[k].age === age);
  if (!mk) return null;
  if (age <= 1 ? h.st !== 'young' : !((h.st === 'young' || h.st === 'train') && !(h.r && h.r.n))) return null;
  if (h.bought === y) return null;   // セールで買った若駒は、買った年のセールには出せない（すぐ転売しない。海外のセールの相場と国内の相場の差で得をしないように）
  return mk;
}
// 申し込めるセール（次の開催で、締切を過ぎていないもの）。ok: 審査に通る、why: 通らないわけ、on: 申し込んである、re: 再上場
function consOpts(h) {
  if (!h || S.horses[h.id] !== h || h.st === 'gone' || h.st === 'stud') return [];
  const now = absWeek(), out = [];
  for (const { s, w, y } of upcomingSales()) {
    if (s.ovs || !CONS[s.k] || w <= now) continue;   // 今週のセールはもう締め切っている
    const kind = consKind(h, s, y); if (kind === null) continue;
    const mk = s.mare ? null : kind, on = consOf(h).find(c => c.k === s.k && c.y === y) || null;
    let dl = CONS[s.k].no ? null : consDeadline(s, mk, y), re = false;
    if (dl && now > dl.w && !on) { const r = consReDeadline(h, s, y); if (!r || now > r.w) continue; dl = r; re = true; }
    const why = consGate(h, s, mk, y);
    out.push({ s, mk, y, w, dl, ok: !why, why, on, re });
  }
  return out.sort((a, b) => a.w - b.w);
}

// 申し込む（上場料を払う）。rsv: 最低落札価格（万円。0 は決めない）
function consign(id, k, y, rsv) {
  const h = S.horses[id], o = consOpts(h).find(o => o.s.k === k && o.y === +y);
  if (!o || !o.ok || o.on) return false;
  const fee = consEntry(o.s, o.re);
  if (S.money < fee) { toast('資金が足りません', 'bad'); return false; }
  rsv = consRsvOk(rsv, o.mk);
  S.money -= fee; ys().cost += fee;
  (h.cons ||= []).push({ k, y: +y, mk: o.mk, rsv, fee, w: o.w });
  h.cons.sort((a, b) => a.w - b.w);
  log(`${h.nm}を${o.s.nm}に${o.re ? '再上場' : '申し込み'}（上場料 ${yen(fee)}・最低落札価格 ${rsv ? yen(rsv) : 'なし'}）`);
  toast(`${h.nm}を${o.s.nm}（${o.y !== S.year ? `${o.y}年` : ''}${saleDays(o.s)}）に申し込みました`);
  return true;
}
// 最低落札価格を変える（セールの週まで）
function consSetRsv(id, k, y, rsv) {
  const c = consOf(S.horses[id]).find(c => c.k === k && c.y === +y); if (!c) return false;
  c.rsv = consRsvOk(rsv, c.mk); return true;
}
// 打った最低落札価格（万円）を10万円単位に丸め、0 からそのセールの値段の上限まで（上限より上は決して売れず、主取の手数料だけが大きくなる）
const consRsvOk = (rsv, mk) => Math.min(consCap(mk), Math.max(0, Math.round((+rsv || 0) / 10) * 10));
// 取り下げる（欠場）。上場料は戻らず、違約金を払う。HBA の1歳のセールの欠場は、あとのセールに再上場できる
function consCancel(id, k, y) {
  const h = S.horses[id], c = consOf(h).find(c => c.k === k && c.y === +y); if (!c) return false;
  const wd = CONS[k].wd || 0;
  h.cons = h.cons.filter(x => x !== c); if (!h.cons.length) delete h.cons;
  if (wd) { S.money -= wd; ys().cost += wd; }
  (h.consRe ||= []).push([k, +y]);
  log(`${h.nm}の${SALE_BY[k].nm}への上場を取り下げ${wd ? `（違約金 ${yen(wd)}）` : ''}`);
  return { wd };
}
// 開いているセール k の自分の上場馬（今週の開催）
const consLots = (k, y = S.year) => mine().filter(h => h.st !== 'gone' && consOf(h).some(c => c.k === k && c.y === y));

// セールが終わったとき（sales.js の closeSales）: 自分の上場馬の結果。返り値はセールの記録に足す行 { id, nm, sold, px, net, com, bid, fee, rsv, p0, out }
function consClose(r) {
  const s = SALE_BY[r.k], out = [];
  for (const h of Object.values(S.horses)) {
    const c = consOf(h).find(c => c.k === r.k && c.y === r.y); if (!c) continue;
    h.cons = h.cons.filter(x => x !== c); if (!h.cons.length) delete h.cons;
    if (h.st === 'gone' || consKind(h, s, r.y) === null) { out.push({ id: h.id, nm: h.nm, out: 1 }); continue; }   // 出せなくなった（欠場）
    out.push(consSell(h, s, c));
  }
  return out;
}
// セールの記録がないまま週を過ぎた申し込み（古いセーブなど）は欠場として外す（上場料は戻らない）
function consSweep() {
  const now = absWeek();
  for (const h of mine()) if (h.cons) { h.cons = h.cons.filter(c => c.w >= now); if (!h.cons.length) delete h.cons; }
}
// 競りの結果。落札なら手取りを入れて馬をライバルの世界へ（ほかのセールの申し込みは取り下げ。上場料は戻らない）、主取なら手数料を払って残す
// 最高の呼び値（万円・10万円単位。そのセールの上場馬の値段の上限まで）。p0: 相場
function consBid(h, s, c, p0 = consPrice(h, c.mk)) {
  const z = Math.sqrt(CONS_BID.own) * hashN('cons', h.id, c.y) + Math.sqrt(1 - CONS_BID.own) * gauss();
  return Math.min(consCap(c.mk), Math.round(p0 * consMid(s) * CONS_BID.bo ** (h.boN || 0) * Math.exp(consSd(s) * z) / 10) * 10);
}
function consSell(h, s, c) {
  const p0 = consPrice(h, c.mk), floor = consFloor(s, c.mk), bid = consBid(h, s, c, p0);
  const res = { id: h.id, nm: h.nm, rsv: c.rsv, p0 };
  if (bid >= Math.max(c.rsv, floor)) {
    const com = consCom(s, c.mk, bid), net = bid - com;
    S.money += net; ys().sale += net;
    Object.assign(res, { sold: 1, px: bid, com, net });
    log(`${h.nm}が${s.nm}で${yen(bid)}で落札（販売手数料 ${yen(com)}・手取り ${yen(net)}）`);
    const x = consToRival(h, s, bid); if (x) res.rv = x.id;
  } else {
    const fee = consBoFee(s, c.mk, c.rsv); S.money -= fee; ys().cost += fee; h.boN = (h.boN || 0) + 1;
    (h.consRe ||= []).push([s.k, c.y]);
    Object.assign(res, { sold: 0, bid: bid >= floor ? bid : 0, fee });
    log(`${h.nm}は${s.nm}で主取（${bid >= floor ? `最高の呼び値 ${yen(bid)}` : '呼び値がつかず'}・主取の手数料 ${yen(fee)}）`);
  }
  return res;
}

// 売れた馬は牧場を離れ、同じ id のままライバルの世界に入る（血統表・近交・産駒の表がつながったまま）。
// 若駒は買われなかった群れの仔の上場馬と同じ（herd.js の herdUnsold。2歳はすぐ世代に、1歳・当歳は2歳の1月に世代に入る。名前は買い手が付け直す）。
// 繁殖牝馬はライバルの世界の繁殖牝馬の群れ（JRA）に入る（受胎していれば、仔は群れの仔として生まれる）。自家生産の馬は pb（生産者リーディングで生産者はあなたの牧場）
function consToRival(h, s, px) {
  delete S.horses[h.id]; delete S.entries[h.id];
  if (S.ui.bMare === h.id) S.ui.bMare = null;
  if (!S.rv) return null;
  const x = h.st === 'mare' ? consMareToHerd(h) : herdUnsold(h, h.id);
  if (!x) return null;
  if (h.dam && !x.dam) x.dam = h.dam;   // 名前のない母（買った馬）は母系の記録も持っていく（読み込み直しても血統表に残る）
  if (h.home) x.pb = 1;
  x.sold = [s.k, S.year, px];   // どのセールでいくらで売ったか（詳細シート）
  return x;
}
// 自分の牝馬の遺伝（本当の伝える力 pbv・規則の値の印 pbvk（ライバルのタブで買った牝馬）・母の環境 mat・距離の遺伝子 dg・bvd・xb・因子 f）は、群れでもそのまま（群れの仔もその遺伝で生まれ、
// 買い戻せば元に戻る。rivals.js の rvBv・actions.js の buySaleMare）。ライバルの保存は bv を持たないので、本当の伝える力は pbv に置く。主取の回数 boN も持っていく
function consMareToHerd(h) {
  const x = { id: h.id, nm: h.nm, sx: 'F', by: h.by, gy: h.gy ?? h.by, si: h.si, da: h.da, ...(h.dam ? { dam: h.dam } : {}), g: h.g.slice(), d: h.d, t: h.t, gr: h.gr, tm: h.tm, hl: h.hl,
    mud: h.mud, ca: h.ca, coat: h.coat, st: 'mare', fat: 0, r: { ...h.r }, xp: h.xp || h.r.n || 0, hist: rgKeepHist({ hist: (h.hist || []).map(e => e.map((x, j) => j === 18 ? null : x)) }, HERD.keep), gwH: [], titles: (h.titles || []).slice(),   // 戦績は群れの牝馬と同じく格の高いレースだけ（レース後のコメントは除く）
    retY: h.retY ?? Math.min(S.year - 1, h.by + 4), ow: ownerPick((overall(h) - 70) / 8).id, ...(h.preg ? { preg: { ...h.preg } } : {}),
    ...(h.bv ? { pbv: h.bv.slice() } : {}), ...(h.bvk ? { pbvk: h.bvk } : {}), f: (h.f || []).slice(), ...(h.mat != null ? { mat: h.mat } : {}), ...(h.dg != null ? { dg: h.dg } : {}), ...(h.bvd != null ? { bvd: h.bvd } : {}), ...(h.xb ? { xb: h.xb } : {}), ...(h.boN ? { boN: h.boN } : {}) };
  x.bv = rvBv(x);
  S.rv.list[x.id] = x;
  if (x.preg) keepRival(H(x.preg.si));
  return x;
}

// 庭先ですぐ売るときの値段（actions.js の sellHorse）。セールに出すより手早いが安い: 若駒は consYoungValue（valueOf）、
// 繁殖牝馬は相場の9割。現役馬・種牡馬は値打ちのまま
const quickPrice = h => h.st === 'mare' ? Math.max(MS.min, Math.round(valueOf(h) * QUICK_SALE.mare / 10) * 10) : valueOf(h);
// 若駒の庭先の値段（season.js の valueOf）: 基準のセール（consBestMk）の相場 × そのセールで売れる見込み（実際の売却率に、主取の分の半分を足す。
// 庭先の買い手は、セールで売れ残る分を値引きする）× 主取になった回数ごとの ×0.85 の9割。今年買った馬は、払った額の9割まで（買ってすぐ売ると1割の損）。
// どの馬も、いちばん良いセールに目安の最低落札価格で出した手取りの見込み（主取ならそのあと庭先）より安い（tools/test-consign.js）
function consYoungValue(h) {
  const k = consBestMk(h), s = SALE_OF_MK[k], sure = s ? s.rate + (1 - s.rate) * 0.5 : 1;
  const v = Math.round(youngPrice(h, k) * sure * CONS_BID.bo ** (h.boN || 0) * QUICK_SALE.young / 10) * 10;
  if (S && S.horses[h.id] === h && h.bought === S.year && h.paid) return Math.min(v, Math.max(10, Math.floor(h.paid * QUICK_SALE.young / 10) * 10));   // 10万円単位に切り下げ（丸めで払った額に戻らないように）
  return Math.max(MS.min, v);
}
// 若駒の値段の基準のセール（valueOf・youngPrice）。
// 自分の馬: 今年セールで買った馬は、買ったセールの相場（同じ年齢のうち。ほかの値段の式のセールに持ち替えて得をしないように）。
// ほかは、まだ出せるセール（今年と来年。締切を過ぎていないもの・再上場。審査を通るもの。consReach）のうち相場のいちばん高いセール。出せるセールがなければいちばん安い1歳のセール
// 自分の馬でないとき（ライバルの若駒など）: その年齢のセールのうち審査を通る、相場のいちばん高いセール（当歳はセレクトの当歳に出せればそれ）
function consBestMk(h) {
  const a = Math.max(0, ageOf(h)), own = S && S.horses[h.id] === h;
  if (own && h.bought === S.year && MK[h.sale] && MK[h.sale].age === a) return h.sale;
  const x = { w: youngWorth(h), ped: () => consPed(h), fame: damFame(h), fee: feeNow(studOf(h.si)), foreign: !!h.ovs };
  return consBestOf(a, x, own ? consReach(h) : null);
}
// 審査（consGateOf の x）を通るセールのうち相場のいちばん高いもの。reach: 出せる MK の鍵（なければ年齢から）
function consBestOf(a, x, reach = null) {
  const ks = reach ? [...reach] : a >= 2 ? ['training'] : a === 0 ? ['select0', 'selection', 'summer', 'september', 'autumn'] : ['select1', 'selection', 'summer', 'september', 'autumn'];
  let best = null, bp = -1;
  for (const k of ks) {
    const c = CONS[SALE_OF_MK[k].k];
    if (c.no || consGateOf(c.gate, x)) continue;
    if (!reach && k === 'select0') return k;   // 当歳のセレクトに出せるなら、それが基準
    const p = mkPrice(k, x.w, x.fame); if (p > bp) { bp = p; best = k; }
  }
  return best || (a >= 2 ? 'training' : 'autumn');
}
// 自分の若駒がまだ出せる1歳・2歳・当歳のセール（MK の鍵）: 今年と来年の開催のうち、来週より先で、締切（再上場の締切も）を過ぎておらず、審査を通るもの
function consReach(h) {
  const now = absWeek(), out = new Set();
  for (const y of [S.year, S.year + 1]) for (const s of SALES) {
    if (s.ovs || s.mare || !CONS[s.k] || CONS[s.k].no || y * WEEKS.length + s.wk < now) continue;
    const mk = consKind(h, s, y); if (!mk) continue;
    const re = consReDeadline(h, s, y), on = consOf(h).some(c => c.k === s.k && c.y === y);   // 申し込んであるセールは、締切を過ぎても（セールの週も）まだ出せる
    if (!on && (y * WEEKS.length + s.wk === now || (now > consDeadline(s, mk, y).w && !(re && now <= re.w)))) continue;
    if (!consGate(h, s, mk, y)) out.add(mk);
  }
  return out;
}
