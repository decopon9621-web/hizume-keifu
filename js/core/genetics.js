// 遺伝: 見える素質（g）とは別に、仔に伝える力（育種価 bv）を持たせる。docs/design/heredity.md
// 仔の bv は両親の bv の平均＋分離の揺らぎで、平均を縮めない（系統が代を重ねても弱くならない）。
// 平均への引き戻しは、走った素質から bv を推し量るとき（推定育種価 EBV）だけ起きる
'use strict';

const GEN = {
  mu: 58,          // 母集団の平均素質
  sA: 7.0,         // 能力ごとの育種価のSD
  rhoA: 0.65,      // 能力の間の遺伝相関
  sEb: 8.8,        // 生まれの運のSD
  rhoE: 0.58,      // 運の能力の間の相関
  sEd: 4.4,        // 育成の運（1歳10月に分かる）のSD
  sM: 1.6,         // 母の環境のSD
  nu: 8,           // 生まれの運の共通分は t分布（裾が厚い。平凡な配合からまれに大物が出る）
  sP: 12.2,        // 能力ごとの母集団の素質のSD
  sAov: 5.9,       // 総合値での育種価のSD
  sEov2: 65.9,     // 総合値での環境（運・母）の分散
  matAge: 12, matAgeK: 0.25,   // 母が12歳を超えると1歳ごとに −0.25
  xpMax: 3, xpScale: 8,        // 経験の上積み（遺伝しない）: 3 × (1 − e^(−xp/8))
  dBase: [1300, 1850, 2250],   // 距離型 SS・SL・LL の基準距離
  sBvd: 156, sDenv: 300,       // 距離の育種価の分離の揺らぎ、環境のSD
};
// 繁殖に上がった馬（名馬・2026年の馬・引退したライバル）の伝える力（σA単位）。走った素質からの推し量りではなく、繁殖の市場の評価から:
//   種牡馬 ＝ s0 ＋ sFee × ln(種付け料 ÷ 80万円)。500万円（feeHi）を超えた分は傾き sHi（総合で、80万円 −0.6、300万円 ＋3.9、500万円 ＋5.7、1,000万円 ＋7.1、2,000万円 ＋8.5、3,500万円 ＋9.7）
//   繁殖牝馬 ＝ m ×（素質 − 65）。素質80（mHi）を超えた分は傾き mTop（繁殖牝馬の平均ほどの65で0、80で ＋5.3、名牝の中央値89で ＋7.2、アーモンドアイ 94 で ＋8.2）
// 実際には、安い種牡馬の仔がG1を勝つのは全体（約0.25%）とほぼ同じで、G1牝馬の仔で約2.4%、ディープインパクトの産駒で約3.4%（競走の強さと種付け料の高さほどには仔に伝わらない）。
// 前は上の方も同じ傾きで、良い配合の G1 の当たり方が実際の1.5〜2倍だった。上の方の傾きを寝かせて、名牝 × 1,000万円以上・ディープインパクト × 名牝・アーモンドアイの仔を実際に合わせた
// （docs/mechanics.md の「伝える力」。ふつうの種牡馬と群れの牝馬（素質80まで）は前のまま）。自家の馬は遺伝の式どおりで、この規則は使わない
const BV_RULE = { s0: -0.1, sFee: 0.58, fee0: 80, feeHi: 500, sHi: 0.35, m: 0.06, mBase: 65, mHi: 80, mTop: 0.035 };
// 産駒の実績で知られる馬の上乗せ（σA。目安として手で決めたもの。ディープインパクトは産駒の G1 の当たり方に合わせて 0.55 から 0.45 に）
const BVZ_PLUS = { deep: 0.45, blacktide: 0.5, windinherhair: 0.7, orientalart: 0.9, goldensash: 0.5, ladyblossom: 0.55 };
function bvzRule(kind, h, fee) {
  const R = BV_RULE, f = Math.max(10, fee || 0), ov = kind === 'sire' ? 0 : overall(h);
  return (kind === 'sire' ? R.s0 + R.sFee * Math.log(Math.min(f, R.feeHi) / R.fee0) + R.sHi * Math.log(Math.max(1, f / R.feeHi))
    : R.m * (Math.min(ov, R.mHi) - R.mBase) + R.mTop * Math.max(0, ov - R.mHi)) + (BVZ_PLUS[h.id] || 0);
}
// 能力ごとの伝える力: 規則の値に、その馬の得意・不得意（6能力の平均からの差の 0.33）を足す
function breedBv(h, kind, fee = h.fee) {
  const z = bvzRule(kind, h, fee), m = h.g.reduce((a, b) => a + b, 0) / 6;
  return h.g.map(v => r1(z * GEN.sAov + 0.33 * (v - m)));
}

const r1 = v => Math.round(v * 10) / 10;
// 単位分散の t分布
function tDraw(nu = GEN.nu) { let c = 0; for (let i = 0; i < nu; i++) { const z = gauss(); c += z * z; } return gauss() / Math.sqrt(c / nu) * Math.sqrt((nu - 2) / nu); }
// 標準正規の上側確率
function upperP(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? p : 1 - p; }
// 能力の重み（芝2000m）での総合値。伝える力の評価に使う
const ovOf = v => baseRating({ g: v }, '芝', 2000);
const distType = d => d <= 1500 ? 0 : d <= 2000 ? 1 : 2;

// 名馬の bv・距離型。上の規則で決める。種牡馬は最初の種付け料（fee0）から: 毎年の見直しで種付け料が動いても、伝える力（遺伝子）は変わらない
const REAL_GEN = new Map();
function realGen(h) {
  if (REAL_GEN.has(h.id)) return REAL_GEN.get(h.id);
  let out = null;
  if (h.g) {
    const dg = distType(h.d);
    out = { bv: breedBv(h, h.stock, REAL[h.id] ? REAL[h.id].fee0 : h.fee0 ?? h.fee), dg, bvd: Math.round(0.4 * (h.d - GEN.dBase[dg])), rel: h.stock === 'sire' ? 0.95 : 0.75 };
  }
  REAL_GEN.set(h.id, out);
  return out;
}
const ZERO6 = [0, 0, 0, 0, 0, 0];
const bvOf = h => !h ? ZERO6 : h.bv || (h.real && realGen(h) ? realGen(h).bv : ZERO6);
const dgOf = h => !h ? 1 : h.dg ?? (h.real && realGen(h) ? realGen(h).dg : distType(h.d || 1800));
// 距離の育種価を持たない馬（名馬・ライバル）は、名馬と同じ規則で得意な距離から決める
const bvdOf = h => !h ? 0 : h.bvd ?? (h.real && realGen(h) ? realGen(h).bvd : h.d ? Math.round(0.4 * (h.d - GEN.dBase[distType(h.d)])) : 0);
const inbreedOf = h => h && h.si && h.da ? kin(h.si, h.da) : 0;
// 母の年齢を数える生年。ゲームの中の年齢（gy。買った名牝は6歳から）で、まだ買われていない名牝（セレクトセールの仔の母）は8歳とみる
const damBy = (m, year) => m.gy ?? (m.real ? year - 8 : m.by ?? year);

// 仔の伝える力・素質・距離。makeFoal から使う。year は生まれる年
function foalGenes(s, m, pv, year) {
  const Fb = (inbreedOf(s) + inbreedOf(m)) / 2, bs = bvOf(s), bm = bvOf(m);
  const msK = Math.sqrt(0.5 * (1 - Fb)) * GEN.sA, a0 = gauss(), e0 = tDraw(), e0d = gauss();
  const ra = Math.sqrt(GEN.rhoA), rb = Math.sqrt(1 - GEN.rhoA), ea = Math.sqrt(GEN.rhoE), eb = Math.sqrt(1 - GEN.rhoE);
  const bv = STATS.map((k, i) => r1((bs[i] + bm[i]) / 2 + msK * (ra * a0 + rb * gauss())));
  const D = GEN.matAgeK * Math.max(0, year - damBy(m, year) - GEN.matAge), mat = m.mat || 0;
  const xb = pv.xb || 0;
  const g = STATS.map((k, i) => abAdd(GEN.mu + bv[i] + GEN.sEb * (ea * e0 + eb * gauss()) + mat + (pv.bonus[k] || 0) + (pv.miracle ? 2 : 0) + xb - pv.F * 30 - D));
  const ed = STATS.map(() => r1(GEN.sEd * (ea * e0d + eb * gauss())));
  // 距離: 父と母から距離の遺伝子を1つずつ（L を渡す確率は持っている L の数÷2）と、距離の育種価
  const dg = (rnd() < dgOf(s) / 2 ? 1 : 0) + (rnd() < dgOf(m) / 2 ? 1 : 0);
  const bvd = Math.round((bvdOf(s) + bvdOf(m)) / 2 + gauss() * GEN.sBvd);
  const d = r100(clamp(GEN.dBase[dg] + bvd + gauss() * GEN.sDenv, 1000, 3600));
  return { bv, g, ed, dg, bvd, d, xb };
}

// 経験の上積み（走るほど少し強くなる。遺伝しない）
const xpBonus = h => GEN.xpMax * (1 - Math.exp(-(h.xp || 0) / GEN.xpScale));
const xpGain = rc => isG1(rc) || rc.abroad ? 2 : isGraded(rc) ? 1.5 : 1;

// ---- 推定育種価（EBV）と信頼度。プレイヤーに見せるのはこちら（本当の bv は見せない） ----
const LAMBDA = (4 - 0.33) / 0.33;
// 父の id → 推定に使う馬。海外の型の父（能力を持たない血統表の馬）は、伝える力（ebv）を持つ仮の能力の写し（world.js の studOf）。
// 血統表の行のままだと、父の分が0になっていた（仔の値段の youngWorth と同じ扱いにそろえる）。world.js を読まない頁（replay-lab）では H のまま
const studH = id => typeof studOf === 'function' ? studOf(id) : H(id);
const ebvCache = new Map();
let ebvStamp = '';
// 走った素質から、配合の相性・近交・母の年齢など分かっている分を外した値。
// アウトブリードと血の多様さは、生まれたときに足した分（h.xb）を外す（それより前に生まれた馬には足していない）
function foalPstar(h) {
  const pv = h.si && h.da && !h.dmig ? preview(h.si, h.da) : { bonus: {}, miracle: false, F: 0 };   // 古いセーブで後から付けた母系は使わない
  return STATS.map((k, i) => h.g[i] - (pv.bonus[k] || 0) - (pv.miracle ? 2 : 0) - (h.xb || 0) + 30 * pv.F);
}
function ebvOf(h) {
  if (!h || isAnon(h.id)) return { v: ZERO6, rel: 0 };   // 名前のない母系の馬は、伝える力が分からない（母父も推し量りには使わない）
  if (h.ebv) return h.ebv;   // 推定をそのまま持たせた馬（種牡馬の一覧の標準の繁殖牝馬。season.js の refMare）
  if (h.real) { const r = realGen(h); return r ? { v: r.bv, rel: r.rel } : { v: ZERO6, rel: 0 }; }
  if (h.bvk) return { v: h.bv, rel: h.bvk === 'sire' ? 0.95 : 0.75 };   // 引退したライバル（と、買ったその牝馬）は名馬と同じ規則の値
  const stamp = S ? `${S.year}|${S.nid}|${S.gv || 0}` : '';
  if (stamp !== ebvStamp) { ebvCache.clear(); ebvStamp = stamp; }
  if (ebvCache.has(h.id)) return ebvCache.get(h.id);
  ebvCache.set(h.id, { v: ZERO6, rel: 0 });   // 血統が自分に戻る誤りのときの止め
  const es = ebvOf(studH(h.si)), em = ebvOf(H(h.da));
  const relPA = (es.rel + em.rel) / 4, sA2 = GEN.sA * GEN.sA, sE2 = GEN.sP * GEN.sP - sA2;
  let v = STATS.map((k, i) => (es.v[i] + em.v[i]) / 2), rel = relPA;
  // 入厩して素質が見えたら、その分を取り込む
  if (h.g && (h.st !== 'young' || h.devDone && ageOf(h) >= 2)) {
    const b = sA2 * (1 - relPA) / (sA2 * (1 - relPA) + sE2), P = foalPstar(h);
    v = v.map((pa, i) => pa + b * (P[i] - GEN.mu - pa)); rel = 1 - (1 - relPA) * (1 - b);
    // 産駒（入厩済み）の出来で見直す
    const kids = mine().filter(k => (k.si === h.id || k.da === h.id) && k.st !== 'young' && k.g);
    if (kids.length) {
      const pi0 = 1 / (1 - rel), pip = kids.length / LAMBDA;
      const dbar = STATS.map((k, i) => kids.reduce((a, c) => { const other = ebvOf(c.si === h.id ? H(c.da) : studH(c.si)); return a + foalPstar(c)[i] - GEN.mu - other.v[i] / 2; }, 0) / kids.length);
      v = v.map((x, i) => (x * pi0 + 2 * dbar[i] * pip) / (pi0 + pip)); rel = 1 - 1 / (pi0 + pip);
    }
  }
  const out = { v: v.map(r1), rel: Math.min(0.99, rel) };
  ebvCache.set(h.id, out);
  return out;
}
// 伝える力の等級（総合値で σA 単位）と、信頼度の言葉
const bvGrade = v => { const s = ovOf(v) / GEN.sAov; return s >= 2.5 ? 'S' : s >= 1.5 ? 'A' : s >= 0.5 ? 'B' : s >= -0.5 ? 'C' : s >= -1.5 ? 'D' : 'E'; };
const relWord = r => r < 0.35 ? '血統だけ' : r < 0.55 ? '低' : r < 0.75 ? '中' : r < 0.9 ? '高' : '確定的';
// 種牡馬の伝える力の、種付けできる種牡馬（stallionList）の中での位置。v は総合で何点を伝えるか（ovOf。仔の平均はこの半分だけ上がる）、
// pct は上から何割、g は等級（S 上位5%・A 20%まで・B 45%まで・C 70%まで・D 90%まで・E）、lo・hi は種牡馬の中の最低と最高。
// bvGrade は全部の馬の中の等級で、種牡馬はほとんどB〜Dになり種付け料の差が見えないので、種牡馬どうしではこちらで比べる
const SIRE_CUT = [[0.05, 'S'], [0.2, 'A'], [0.45, 'B'], [0.7, 'C'], [0.9, 'D'], [1, 'E']];
let sireBvMemo = { k: null, a: [] };
// list: 種付けできる種牡馬（何百頭ぶんを続けて引くときに渡す。stallionList は1回に数ミリ秒かかり、種牡馬の一覧で400頭ぶん作ると0.9秒ほどかかっていた）
function sireBvPos(s, list = stallionList()) {
  const k = `${S ? `${S.year}|${S.nid}|${S.gv || 0}` : ''}|${list.length}`;
  if (sireBvMemo.k !== k) sireBvMemo = { k, a: list.map(x => ovOf(ebvOf(x).v)).sort((p, q) => q - p) };
  // 一覧にいない種牡馬（引退した・海外の豪州だけの馬など）が一覧のいちばん下より低いと、pct が1を超えて等級が引けなかった（足した小さな牧場の種牡馬で出た）
  const a = sireBvMemo.a, v = ovOf(ebvOf(s).v), above = a.filter(x => x > v + 1e-9).length, pct = Math.min(1, (above + 0.5) / Math.max(1, a.length));
  return { v, pct, g: SIRE_CUT.find(([c]) => pct <= c)[1], lo: a[a.length - 1] ?? v, hi: a[0] ?? v };
}

// 配合の見込み: 仔の素質の平均（能力ごと）と、総合値のばらつき・各クラス級になる確率
function breedOutlook(s, m, pv, year = S.year + 1) {
  const es = ebvOf(s), em = ebvOf(m), Fb = (inbreedOf(s) + inbreedOf(m)) / 2;
  const D = GEN.matAgeK * Math.max(0, year - damBy(m, year) - GEN.matAge), mat = 0;
  const g = STATS.map((k, i) => Math.max(AB_MIN, GEN.mu + (es.v[i] + em.v[i]) / 2 + mat + (pv.bonus[k] || 0) + (pv.miracle ? 2 : 0) + (pv.xb || 0) - pv.F * 30 - D));
  const sA2 = GEN.sAov * GEN.sAov;
  const sd = Math.sqrt(sA2 / 4 * ((1 - es.rel) + (1 - em.rel)) + sA2 / 2 * (1 - Fb) + GEN.sEov2);
  const dl = (dgOf(s) + dgOf(m)) / 4, d = r100(clamp(GEN.dBase[0] * (1 - dl) ** 2 + GEN.dBase[1] * 2 * dl * (1 - dl) + GEN.dBase[2] * dl * dl + (bvdOf(s) + bvdOf(m)) / 2, 1000, 3600));
  return { g, d, sd, es, em };
}
const pAbove = (mean, sd, x) => upperP((x - mean) / sd);
const pctText = p => p < 0.001 ? 'ごくまれ' : p < 0.01 ? '1%未満' : `${Math.round(p * 100)}%`;
