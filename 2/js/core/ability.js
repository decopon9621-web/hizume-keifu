// 能力値、距離・馬場適性、成長曲線
'use strict';

function weights(sf, dist) {
  let w;
  if (dist <= 1400) w = { spd: .34, sta: .05, pow: .2, qui: .16, gut: .1, int: .15 };
  else if (dist <= 1800) w = { spd: .28, sta: .1, pow: .13, qui: .21, gut: .13, int: .15 };
  else if (dist <= 2400) w = { spd: .2, sta: .21, pow: .1, qui: .2, gut: .14, int: .15 };
  else w = { spd: .12, sta: .34, pow: .07, qui: .13, gut: .19, int: .15 };
  if (sf === 'ダ') w = { ...w, pow: w.pow + .12, qui: w.qui - .08, spd: w.spd - .04 };
  return w;
}

// 能力の型ごとの重みを STATS の順に並べたもの（馬場と距離の帯で8通り。毎週何百万回も引くので作っておく）
const weightIdx = (sf, dist) => (sf === 'ダ' ? 4 : 0) + (dist <= 1400 ? 0 : dist <= 1800 ? 1 : dist <= 2400 ? 2 : 3);
const WEIGHT_ROW = [];
const weightRow = (sf, dist) => { const i = weightIdx(sf, dist); if (!WEIGHT_ROW[i]) { const w = weights(sf, dist); WEIGHT_ROW[i] = STATS.map(k => w[k]); } return WEIGHT_ROW[i]; };
function baseRating(h, sf, dist) { const w = weightRow(sf, dist), g = h.g; let a = 0; for (let i = 0; i < w.length; i++) a += w[i] * g[i]; return a; }

// まとめて計る間（ライバルの申込を決める rvChoose・調教師の予定を組む rotPlan）は馬の状態が変わらないので、馬ごとに決まる分（当日の力の部品・
// 当日の見込みの部品。raceday.js の dayAdj）を馬ごとに1回だけ計って覚えておく。何千頭が同じ週の何十のレースを比べるので。外では毎回計る
let CALC_MEMO = null;
function calcBatch(fn) {
  if (CALC_MEMO) return fn();
  CALC_MEMO = new Map();
  try { return fn(); } finally { CALC_MEMO = null; }
}
// 馬 h の覚え（まとめて計る間だけ。外では null）
const calcOf = h => { if (!CALC_MEMO) return null; let m = CALC_MEMO.get(h); if (!m) { m = {}; CALC_MEMO.set(h, m); } return m; };

const overall = h => baseRating(h, h.t >= -0.15 ? '芝' : 'ダ', h.d);

const aptPen = (h, sf, dist) => Math.max(0, Math.abs(dist - h.d) - 300) / 100 * 1.1 + (sf === '芝' ? Math.max(0, -h.t) : Math.max(0, h.t)) * 7;

// 当日の力から引く分: 疲労が40を超えた分と、重い故障で落ちた力（ijl。races.js の injApply。素質 g は変えないので遺伝しない）
const fatPen = h => (h.fat > 40 ? (h.fat - 40) * 0.12 : 0) + (h.ijl || 0);

// 年齢（2〜8歳の1月）ごとの成長の倍率。2歳と3歳の初めは前より低い（2歳 .93/.86/.80・3歳 .99/.95/.89 から）: 2026年の実際の世代の上位（tools/rivals/fit.txt）は
// 3歳が曲線より3〜4点低く、2歳の年末の上位50位は 69.5（5歳 82.7 の約84%。ゲームは約94%）。前は2歳のライバルが新馬・未勝利で勝ちすぎ（1番人気 44〜47%。実際 39〜41%）、
// 2歳のレーティングの年の最高が 120〜124（実際 116〜117）だった
const GC = { early: [.86, .96, .99, .95, .89, .82, .75], norm: [.78, .91, 1, .99, .95, .89, .82], late: [.72, .85, .96, 1, 1, .96, .9] };

function growMul(gr, fa) {
  const x = clamp(fa, 2, 8) - 2, i = Math.min(5, Math.floor(x)), f = x - i;
  const at = a => a[i] + (a[i + 1] - a[i]) * f;
  const n = at(GC.norm);
  return gr < 0 ? n + (at(GC.early) - n) * -gr : n + (at(GC.late) - n) * gr;
}

const curMul = h => growMul(h.gr, ageOf(h) + (S.month - 1) / 12);

// 経験の上積み（xpBonus）は素質に足してから成長の倍率を掛ける。牝馬は牡馬との差（sexAdj）を足す
function effRating(h, rc) {
  const m = calcOf(h);
  if (!m) return (baseRating(h, rc.sf, rc.dist) + xpBonus(h)) * curMul(h) - aptPen(h, rc.sf, rc.dist) - fatPen(h) + sexAdj(h, rc);
  if (!m.br) { m.br = []; m.xb = xpBonus(h); m.cm = curMul(h); m.fp = fatPen(h); }
  const i = weightIdx(rc.sf, rc.dist), br = m.br[i] ?? (m.br[i] = baseRating(h, rc.sf, rc.dist));
  return (br + m.xb) * m.cm - aptPen(h, rc.sf, rc.dist) - m.fp + sexAdj(h, rc);
}

// 牝馬の当日の力: 同じ素質（遺伝は牡牝で同じ）でも、牡馬より gap 点（2歳は gap2）弱く走り、牝馬の減量（同じ年齢の牡馬の規定の斤量との差。
// ふつう2kg、2歳は9月まで0・10月から1kg）の分を、斤量1kgの効き（kappa）で取り戻す。差し引き、3歳以上の牝馬は 1200m で約3.2点・2000m で約2.3点・2400m で約1.8点弱い。
// 2026年の JRA の実際の結果（tools/rivals/fit.pl の当てはめ。牝馬の減量を込みにした強さ）で、世代の中の同じ順位の牡馬と牝馬の差が上位で1〜3点、
// 牡馬混合の重賞の勝ちのうち牝馬が11〜13%（2010〜20年は11.2%、2026年は13.4%）、JPN の年の最高のレーティングで牝馬が牡馬より中央値で7ポンド低い（2016〜25年度）のに合わせた。docs/mechanics.md の「牝馬と牡馬」
// 型から作った最初の世代のライバルと、地方・海外の型の馬（実名 rn を持つ馬）は、強さが実際の成績（減量込み）から決まっているので足さない
const SEX = { gap: 6, gap2: 2.5 };
const sexReal = h => h.rn !== undefined;
// 牝馬の減量（kg）: そのレースでの同じ年齢の牡馬との規定の斤量の差（レースの形ごとに覚える。地元のレースの形のように日付のないものは2kg）。
// 海外の大レース（js/data/raceday.js の OVS_WT）は現地の減量を丸める前の値で（出馬表の斤量は牡牝別に0.5kgに丸めるので、差を取ると同じ3ポンドが1kgにも1.5kgにもなる）。
// 海外の牝馬限定のレースは JRA の規則の差（OVS_WT は牝馬の重さだけで牡馬の重さを持たない。JRA の牝馬限定戦と同じく2kg、2歳の10月からは1kg）
const F_ALLOW = new WeakMap();
function fAllowKg(a, rc) {
  let m = F_ALLOW.get(rc); if (!m) { m = []; F_ALLOW.set(rc, m); }
  const i = Math.min(a, 5); let w = m[i];
  if (w === undefined) {
    const o = rc.abroad && OVS_WT[rc.nm], p = o && rc.sex === 'F' ? { ...rc, abroad: null } : rc;
    w = o && rc.sex !== 'F' ? (o[0] === 'lb' ? o[3] * 0.4536 : o[3]) : stdWeight('M', a, p) - stdWeight('F', a, p);
    m[i] = w = Number.isFinite(w) ? clamp(w, 0, 4) : 2;
  }
  return w;
}
function sexAdj(h, rc) {
  if (h.sx !== 'F' || sexReal(h)) return 0;
  const a = ageOf(h);
  return kappa(rc.dist) * fAllowKg(a, rc) - (a <= 2 ? SEX.gap2 : SEX.gap);
}
// 3歳以上の牝馬が、得意な距離のふつうのレース（減量2kg）で牡馬より弱い分（世代の強さを当日の強さで合わせるとき。rivals.js の rvMakeCrop）
const sexTyp = h => h.sx !== 'F' || sexReal(h) ? 0 : SEX.gap - 2 * kappa(h.d || 1800);

// 能力の値は下が25で、上の天井はない（前は99で止めていて、代を重ねた自家の系統が99に貼りつき、それ以上強くならなかった）。
// 仔の素質・育成の運・ライバルの世代の水準合わせに使う。実在の馬の値（名馬・2026年の馬・ライバルの型）は99までのまま
const AB_MIN = 25;
const abAdd = (v, x = 0) => Math.round(Math.max(AB_MIN, v + x));

const letter = v => v >= 120 ? 'SSS' : v >= 110 ? 'SS' : v >= 100 ? 'S+' : v >= 92 ? 'S' : v >= 85 ? 'A' : v >= 78 ? 'B' : v >= 70 ? 'C' : v >= 60 ? 'D' : v >= 50 ? 'E' : v >= 40 ? 'F' : 'G';

// 牧場長の見立ての★（素質の分布に合わせて 85/78/71/64 で区切る）
const starN = ev => ev >= 85 ? 5 : ev >= 78 ? 4 : ev >= 71 ? 3 : ev >= 64 ? 2 : 1;

const stars = ev => { const n = starN(ev); return '★'.repeat(n) + '☆'.repeat(5 - n); };

const growthName = gr => gr < -0.33 ? '早熟' : gr > 0.33 ? '晩成' : '普通';

const surfStr = t => `芝${t > .5 ? '◎' : t > .1 ? '○' : t > -.3 ? '△' : '✕'} ダ${t < -.5 ? '◎' : t < -.1 ? '○' : t < .3 ? '△' : '✕'}`;

const temperStr = tm => tm >= 85 ? '激しい' : tm >= 65 ? 'やや激しい' : tm >= 40 ? '普通' : '素直';

const healthStr = hl => hl >= 85 ? '丈夫' : hl >= 70 ? '普通' : hl >= 55 ? 'やや弱い' : '弱い';

const distHint = d => d >= 2600 ? '長距離向き' : d >= 2000 ? '中距離向き' : d >= 1500 ? 'マイル向き' : '短距離向き';

const distRange = d => `${r100(Math.max(1000, d - 300))}〜${r100(d + 300)}m`;

function styleOf(h) { const v = (h.g[0] - h.g[3]) + (h.tm - 50) * 0.12 + (h.g[1] - 75) * 0.05; return v > 5 ? '逃げ' : v > -1 ? '先行' : v > -7 ? '差し' : '追込'; }

const sigmaOf = h => clamp(3.4 + (h.tm - 50) / 35 - (h.g[5] - 75) / 40, 2.4, 4.8);
