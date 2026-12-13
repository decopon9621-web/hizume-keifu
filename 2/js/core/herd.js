// 繁殖牝馬の群れ: ライバルの世界の生産。2027年からのライバルの世代は、世界にいる繁殖牝馬（引退したライバルの牝馬と、ゲームを始めたときにいたライバルの母）の仔。
// 群れの牝馬は毎年3月に出産し（1・2月に生まれる仔はその月）、続けて種付けする（牝馬ごとに出産の日から。HSEASON）。父は牝馬の値打ちに見合う種付け料の種牡馬から、人気（rivals.js の sirePool の重み）と近交を見て選ぶ。
// 生まれた仔は S.rv.pend に [生年, 母, 父, 地域] で持ち、2歳の1月にライバルの世代になる（rvHerdCrop）。若駒のセールの上場馬もこの仔たちで、買われなかった仔はライバルになる。
// 繁殖牝馬セールの上場馬の1割はこの群れの牝馬（maresale.js）。地方・海外の地域も、それぞれの群れから（world.js）。docs/mechanics.md「繁殖牝馬の群れ」
'use strict';

// birth: 1世代の頭数あたりの、生まれる仔の見込み（年明けに群れを出る受胎馬・繁殖牝馬セールで売れて世界を出る受胎馬・自分が買う若駒の分を見込んで多めに。多い分は世代に入らない）、
// live: 群れの牝馬1頭に付けたときの、生きた仔の見込みの平均（受胎・流産・死産。breeding.js の fertOutlook。上限830頭で4年回した群れ（平均13歳）で 0.765〜0.768。
// 種付けの日取りを牝馬ごとにしたあと（HSEASON）も、テストのゲームの2027年3月の種付けで実際に生きた仔になる割合は 0.752（前 0.749。種4つの平均））、
// elig: 群れの牝馬のうち、その春に種付けできる牝馬の割合（3〜20歳で引退した馬。同じく 0.98〜0.995）、
// age: 種付けする年齢（3〜20歳。自分の繁殖牝馬と同じく20歳まで）、keep: 群れの牝馬に残す戦績の数（格の高いレースから。world.js の rgKeepHist）、
// feeSd: 付ける種牡馬の種付け料の、目安（feeTargets）からの外れやすさ（対数のσ）、book: 1頭の種牡馬が1年に付ける頭数の上限（世代の頭数の割合 ＋ 2頭）、
// init: ゲームを始めたときに群れに上げる母の数（上限の割合）
const HERD = { birth: 1.15, live: 0.77, elig: 0.98, age: [3, 20], keep: 8, feeSd: 0.9, book: 0.08, init: 0.9 };

// 群れ（地域 rg。JRA は ''）の牝馬と上限。群れのある地域（香港は生産をしない）。
// 群れの上限は、1世代の頭数から決まる（herdNeed）: 毎年 世代の頭数 × birth の仔が要り、どの群れも毎春、付けられる牝馬にはみな付けて（herdCover）、
// 1頭あたり live × elig しか生まれないので、JRA は 1000 × 1.15 ÷ (0.77 × 0.98) ＝ 1,524 → 1,530頭（10頭の単位に切り上げ。2026年12月に1世代を500頭から1000頭にする前は770頭。
// 実際の日本も、2024年に種付けした牝馬10,890頭から翌年に生まれた仔は8,233頭で75.6%）。
// 上限は群れが際限なく大きくならない（保存が重くならない）ためのもので、仔の数に足りる頭数より大きくはしない。JRA の上限は herdCap が持つ（rivals.js の rvNewYear も herdCap を使う。RV.mares（700）は、JRA に群れがあるかの印として rvRetire が見るだけ）。
// 地方・海外の群れの上限（RG の mares）は、同じ式の頭数より少し多い（地方 40頭の世代に61頭 → 70頭、米国・欧州 40頭に61頭 → 76頭、豪州 25頭に38頭 → 48頭、
// 韓国 15頭に23頭 → 29頭、中東 10頭に15頭 → 19頭。海外は2026年12月に1世代を2.5倍に）。小さな群れほど年ごとの揺れが大きいので、この余裕は残す（多く生まれた仔は世代に入らない）
const herdNeed = n => n * HERD.birth / (HERD.live * HERD.elig);
const HERD_CAP = Math.ceil(herdNeed(RV.perCrop) / 10) * 10;
const herdOf = (rg = '') => rvAll().filter(h => h.st === 'mare' && (h.rg || '') === rg);
const herdCap = rg => rg ? RG[rg].mares : HERD_CAP;
const herdRegions = () => ['', ...Object.keys(RG).filter(rg => RG[rg].mares > 0 && rgUsed(rg))];
// 繁殖を終える: 21歳で受胎していない牝馬と、22歳からの牝馬（年明けに群れを出る）
const herdOld = m => ageOf(m) > HERD.age[1] + 1 || (ageOf(m) > HERD.age[1] && !m.preg);
// 牝馬の値打ち（万円。繁殖牝馬の相場 valueOf の式。受胎は数えない）。群れを出た現役の名牝（名簿の記録。まだ世代でない仔の母）は名牝の戦績で
const mareWorth = m => valueOf({ ...m, st: 'mare', preg: null, r: m.r || (m.stock === 'mare' ? meisinRecord(m).r : emptyRec()) });
// 世代になっていない仔の父母（血統に要る馬を残すとき。rivals.js の rvNewYear・save.js の prune）
const herdPendRoots = () => (S && S.rv && S.rv.pend || []).map(([, da, si]) => ({ si, da }));

// 群れに残す値打ち: 競走の強さ（総合）＋ 産駒の成績（勝った仔 ＋1・勝てなかった仔 −1・重賞1勝 ＋3・G1 1勝 さらに ＋6。−6〜＋12）− 13歳からの年齢（1歳ごとに0.6）。
// 実際の生産者も、走る仔を出す牝馬を残し、出さない牝馬と年を取った牝馬を入れ替える。返り値は牝馬 → 値打ち
function herdScorer() {
  const kids = new Map(), seen = new Set();
  for (const h of [...rvAll(), ...mine(), ...Object.values(S.ext || {})]) {
    if (seen.has(h.id) || !h.da || !h.r || !h.r.n || ageOf(h) < 3) continue;
    seen.add(h.id);
    kids.set(h.da, (kids.get(h.da) || 0) + (h.r.w > 0 ? 1 : -1) + 3 * (h.r.gw || 0) + 6 * (h.r.g1 || 0));
  }
  return m => overall(m) + clamp(kids.get(m.id) || 0, -6, 12) - 0.6 * Math.max(0, ageOf(m) - 12);
}

// ---- 種付けと出産 ----
// 生年 by の仔の父の候補（地域ごと）: JRA は sirePool、地方は narPool、海外は ovsPool（world.js）
const herdPool = (rg, by) => !rg ? sirePool(by) : rg === 'nar' ? narPool(by) : ovsPool(rg, by);
// 値を並べた順位の、標準正規に近い得点（上から何割かをロジットで。外れた値に引っ張られない）
const rankZ = vals => { const z = new Array(vals.length); vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).forEach(([, i], r) => { const p = (r + 0.5) / vals.length; z[i] = Math.log(p / (1 - p)) / 1.7; }); return z; };
// JRA の群れの種付け料の目安の並び: 2026年に日本で供用されていた種牡馬（2026年の種牡馬と、供用されている名馬9頭）の2026年の種付け料を、人気の重み（√種付け料）で数えた並び。
// その後の見直しで上がった一流の種牡馬の額は入れない（目安が年々上がると、良い牝馬の仔の父の種付け料が4年で倍になり、セレクトセールの値段が実際の1.5倍を超えるため）
let FEE_REF = null;
const feeRef = () => FEE_REF ||= SIRES.filter(s => !s.ovs && !playerOnly(s) && (s.era || s.stand)).map(s => { const f = STUD_FEE26.get(s.id) ?? s.fee; return [f, Math.sqrt(Math.max(10, f))]; }).sort((a, b) => a[0] - b[0]);
// 種付けする牝馬たち ms（地域 rg）の、種付け料の目安: 牝馬の値打ちの順位（下から何割）と同じ順位の種付け料。JRA は2026年の並び（feeRef）、地方・海外は候補の種牡馬の並び（人気の重み）。
// 値打ちの額でなく順位で決めるので、群れが年々良くなっても（G1を勝った牝馬が増えても）、付ける種付け料の並びは変わらない
function feeTargets(ms, pool, rg = '') {
  const fees = rg ? pool.map(x => [feeNow(x.s), x.w]).sort((a, b) => a[0] - b[0]) : feeRef(), W = fees.reduce((a, f) => a + f[1], 0);
  const at = p => { let c = 0; for (const [f, w] of fees) { c += w; if (c >= p * W) return f; } return fees[fees.length - 1][0]; };
  const out = new Array(ms.length);
  ms.map((m, i) => [mareWorth(m), i]).sort((a, b) => a[0] - b[0]).forEach(([, i], r) => { out[i] = Math.max(10, at((r + 0.5) / ms.length)); });
  return out;
}
// 牝馬 m に付ける種牡馬: 候補の人気の重みに、種付け料が目安 f0（feeTargets）にどれだけ近いか（対数で正規分布）を掛けて引く。
// 父と同じ馬・その年の上限（books が cap 頭）に達した馬・近すぎる馬（血縁係数1/8以上。2×2のクロスより濃い）は付けない
// wc: 目安 f0 ごとの重みの覚え（herdCover の1回の中。目安は種付け料の並びの値なので、1,500頭の群れでも百通りほど。前は牝馬ごとに全部の種牡馬の重みを計り直していた）
function mateSire(m, pool, books, cap, f0, wc = null) {
  let w0 = wc && wc.get(f0);
  if (!w0) { w0 = pool.map(x => x.w * Math.exp(-(Math.log(Math.max(10, feeNow(x.s)) / f0) ** 2) / (2 * HERD.feeSd ** 2))); if (wc) wc.set(f0, w0); }
  const ws = pool.map((x, i) => x.s.id === m.si || x.s.id === m.id || (books.get(x.s.id) || 0) >= cap ? 0 : w0[i]);
  let sum = ws.reduce((a, b) => a + b, 0);
  for (let t = 0; t < 10 && sum > 0; t++) {
    const i = pickU(ws, rnd()), s = pool[i].s;
    if (kin(s.id, m.id) < 0.125) return s;
    sum -= ws[i]; ws[i] = 0;
  }
  return null;
}
// HERD_COV: 地域ごとの、いちばん最近の春に付けた頭数 { y, n }（保存しない。テストと、自家の種牡馬の頭数の割合の確かめに）
const HERD_COV = {};
// 群れの種付けの日取り（年の中の日。breeding.js の fertSeason）: start シーズンの初め（2月15日）、end 終わり（6月22日。実際の日本は6月生まれが0.5%で、6月下旬からの種付けはほとんどない）、
// cyc 発情の周期（21日）、ed 早期の胚の死滅が分かって次に付けるまで（30日）。fh: 出産した牝馬を、出産のあとの最初の発情（フォールヒート。出産の7〜12日後）に付ける割合（ほかは次の発情、21日あと）、
// bar・k: 出産しなかった牝馬（空胎・流産・初めての繁殖）の最初の発情が、シーズンの初めから遅れる日数の平均と形（k 個の指数分布の和）。
// 出産した牝馬は出産の日から付けるので、早く付けて受胎すると翌年は早く、遅れて受胎すると遅く生まれ、受胎しなかった牝馬はシーズンの初めからやり直す（実際と同じ）。
// fh・bar・k と end は地域ごと（日本 jp ＝ JRA と地方、海外 ovs）に、群れの出産の月の並びが実際の並び（FOAL_MONTH）になり、群れの生きた仔の割合（HERD.live）が前と同じになるように合わせた。
// docs/mechanics.md「繁殖牝馬の群れ」
const HSEASON = { start: 45, end: 173, cyc: 21, ed: 30, jp: { fh: 0.5, bar: 50, k: 3 }, ovs: { fh: 0.4, bar: 40, k: 1 } };
// 実際の出産の月の並び（1〜6月の頭数）: 日本 jp（2021・2023年生の無作為の564頭。netkeiba の生年月日）、海外 ovs（米国ケンタッキーの3,909頭。Kentucky Equine Research）。
// ゲームを始めたときの群れの、前の春の出産の日に使う（herdSeed）
const FOAL_MONTH = { jp: [16, 115, 184, 157, 88, 3], ovs: [354, 998, 1073, 977, 507, 0] };
const hseasonOf = rg => rg && rg !== 'nar' ? 'ovs' : 'jp';
// 群れの牝馬 m の、y年のシーズンの最初の発情の日: 出産した牝馬は出産のあとの発情（fh の割合）か次の発情、ほかはシーズンの初め ＋ 平均 bar 日
// （k 個の指数分布の和。k が大きいほどシーズンの初めに固まらない）。シーズンの初めより前なら周期を足す
function herdStart(m, y, rg = '') {
  const P = HSEASON[hseasonOf(rg)], f = foaledDay(m, y);
  let d = f != null ? f + FOAL_HEAT[0] + Math.floor(rnd() * (FOAL_HEAT[1] - FOAL_HEAT[0] + 1)) + (rnd() < P.fh ? 0 : HSEASON.cyc) : HSEASON.start;
  if (f == null) for (let i = 0; i < P.k; i++) d += Math.round(-Math.log(1 - rnd()) * P.bar / P.k);
  while (d < HSEASON.start) d += HSEASON.cyc;
  return d;
}
// y年の春の種付け（地域 rg）。種付けするのは、その年に3〜20歳で、その年までに引退した、受胎していない群れの牝馬。
// 付けた牝馬の受胎・流産・死産は自分の繁殖牝馬と同じ規則（breeding.js の fertSeason。その年に出産した牝馬は出産のあとの発情から、ほかはシーズンの初めからで、
// 発情の周期ごとにシーズンの終わりまで付ける。herdStart）。出産した日（m.fl）は使ったら消す（保存を軽く）。
// 付けられる牝馬にはみな付ける（実際の生産者も繁殖牝馬にはほぼ毎年付ける。頭数は群れの上限で決まる。herdNeed）。前は生まれる仔の見込みが世代の頭数の birth 倍になるように
// 付ける牝馬を減らしていたので、欧州（16頭の世代）や韓国（6頭）のような小さな群れでは、年によって群れの仔が足りなかった。
// 値打ちの高い牝馬から相手を決める（人気の種牡馬は良い牝馬で埋まる）。
// 自家の種牡馬は、JRA の群れにだけ、外の繁殖牝馬の種付け頭数（season.js の studBooks。実際の数の目盛り）の BOOK.real 分の、この春に群れで付ける頭数の割合だけ付ける
// （群れは日本の生産の縮図）。付けた頭数と生きた仔が生まれる頭数を、その種牡馬の今年の種付け（bk）に書く（種付け料は10月にその分も入る。season.js の studIncome）。
// 返り値は受胎した頭数
function herdCover(rg, y) {
  const n = rg ? RG[rg].perCrop : RV.perCrop;
  const ms = herdOf(rg).filter(m => !m.preg && (m.retY ?? -Infinity) <= y && y - m.by >= HERD.age[0] && y - m.by <= HERD.age[1]);
  const all = ms.length ? herdPool(rg, y + 1) : [], pool = all.filter(x => !S.horses[x.s.id]);
  const own = rg ? [] : all.map(x => x.s).filter(s => S.horses[s.id] && s.bk && s.bk.y === y);
  if (!pool.length) return 0;
  const d0 = new Map(ms.map(m => [m, herdStart(m, y, rg)]));
  for (const m of ms) delete m.fl;
  const f0 = feeTargets(ms, pool, rg), cov = ms.map((m, i) => [m, f0[i]]).sort((a, b) => b[1] - a[1]);
  HERD_COV[rg] = { y, n: cov.length };
  // 自家の種牡馬の分を先に決める（種付け料が目安に近い牝馬ほど。mateSire と同じ重み。娘と近すぎる牝馬は付けない）
  const ownOf = new Map();
  for (const s of own) {
    const q = s.bk.n * cov.length / BOOK.real, want = Math.floor(q) + (rnd() < q % 1 ? 1 : 0), fs = Math.max(10, feeNow(s));
    const ws = cov.map(([m, f]) => ownOf.has(m) || m.si === s.id || m.id === s.id ? 0 : Math.exp(-(Math.log(fs / f) ** 2) / (2 * HERD.feeSd ** 2)));
    for (let i = 0, t = 0; i < want && t < want + 10 && ws.some(w => w > 0); t++) {
      const j = pickU(ws, rnd()), m = cov[j][0]; ws[j] = 0;
      if (kin(s.id, m.id) < 0.125) { ownOf.set(m, s); i++; }
    }
  }
  const books = new Map(), cap = Math.ceil(n * HERD.book) + 2, wc = new Map();
  let got = 0;
  for (const [m, f] of cov) {
    const s = ownOf.get(m) || mateSire(m, pool, books, cap, f, wc); if (!s) continue;
    books.set(s.id, (books.get(s.id) || 0) + 1);
    const p = fertSeason(m, s, y, d0.get(m));
    if (ownOf.has(m)) { s.bk.h++; if (p && !p.lx) s.bk.c++; }   // c: 生きた仔が生まれる（種付け料を払う）
    if (!p) continue;
    m.preg = { ...p, ...(rg && rg !== 'nar' ? { ovs: m.blk } : {}) }; got++;   // ovs: 海外で付けた受胎（買って日本で生まれれば持込馬）
  }
  return got;
}
// 群れの牝馬 m の受胎を出産にする: 仔を S.rv.pend に（世代になるまで待つ）。流れた受胎（まだ消していなければ）と死産は仔にならない。
// 出産した日を牝馬に書く（m.fl ＝ [年, 日]。死産も。その春の種付けは出産のあとの発情から。herdStart）。返り値は出産の月。流れた受胎と、群れにいない牝馬は0
function herdDeliver(m) {
  const p = m.preg; delete m.preg;
  if (m.st !== 'mare' || (p.lx && p.lx[0] !== 'sb')) return 0;
  m.fl = [p.due, pregFd(p)];
  if (!p.lx) { S.rv.pend ||= []; S.rv.pend.push(m.rg ? [p.due, m.id, p.si, m.rg] : [p.due, m.id, p.si]); offAdd(p.si, 'n'); }   // offAdd: 自家の種牡馬の産駒の数（season.js）
  return pregFm(p);
}
// y年の出産（3月の herdSpring）: 受胎していた群れの牝馬の仔（rg を渡せばその地域だけ）。4〜6月に生まれる仔もここでまとめて世界に入れる（その春の種付けは出産の日から）。
// 返り値は出産した牝馬 → 出産の月
function herdBirths(y, rg = null) {
  const fm = new Map();
  for (const m of rvAll()) {
    if (!m.preg || m.preg.due > y || (rg != null && (m.rg || '') !== rg)) continue;
    const f = herdDeliver(m); if (f) fm.set(m.id, f);
  }
  return fm;
}
// 月が替わったとき（season.js の monthBreeding）: 群れの牝馬とセールの上場馬の、流れた受胎（早期の胚の死滅・流産。分かる月を過ぎた分）を消す。
// 1・2月に生まれる群れの仔は、その月の初めに出産にする（3月まで受胎のまま見えて、買うと受胎の値段を払って仔がいなかった。出産の日は牝馬に残り、3月の種付けで使う）。
// 自分の繁殖牝馬は season.js の births、セールの上場馬の出産は maresale.js の saleFoaled
function herdMonth() {
  const now = ym();
  for (const m of [...rvAll(), ...saleLots()]) {
    if (!m.preg || S.horses[m.id]) continue;
    if (m.preg.lx && m.preg.lx[0] !== 'sb' && m.preg.lx[1] <= now) { delete m.preg; delete m.px; }
    else if (S.month < 3 && rvGet(m.id) === m && pregBorn(m.preg)) herdDeliver(m);
  }
}
// 3月（season.js の monthEvents。自分の牧場の出産と、自家の種牡馬の今年の種付け頭数 studBooks のあと）: 群れの牝馬が出産し、続けて種付けする
function herdSpring() {
  if (!S.rv) return;
  herdBirths(S.year);
  for (const rg of herdRegions()) herdCover(rg, S.year);
}

// ---- 仔 ----
// 群れの牝馬 m と種牡馬 s の仔（生年 by）。遺伝は自分の配合と同じ（genetics.js の foalGenes。素質は育成の運まで入れた値）、ほかの性質も両親から（breeding.js の makeFoal と同じ）。
// 世代になるまでは st 'young'。買われたときのために、本当の伝える力（gbv）と距離の遺伝子・母の環境も持つ（世代になるときに外す）
function herdFoal(s, m, by, rg = null) {
  const pv = preview(s.id, m.id), gn = foalGenes(s, m, pv, by), sx = rnd() < (rg ? 0.45 : 0.5) ? 'F' : 'M', v = (h, k, d) => h[k] ?? d;
  return {
    id: 'r' + (S.rv.nid++), nm: `${m.nm}の${by}`, sx, by, gy: by, si: s.id, da: m.id, g: gn.g.map((x, k) => abAdd(x, gn.ed[k])), d: gn.d,
    t: +clamp((v(s, 't', 0) + v(m, 't', 0)) / 2 + gauss() * 0.25, -1, 1).toFixed(2), gr: +clamp((v(s, 'gr', 0) + v(m, 'gr', 0)) / 2 + gauss() * 0.45, -1, 1).toFixed(2),
    tm: Math.round(clamp((v(s, 'tm', 55) + v(m, 'tm', 55)) / 2 + gauss() * 12, 10, 99)), hl: Math.round(clamp((v(s, 'hl', 75) + v(m, 'hl', 75)) / 2 + gauss() * 8 + hlAdj(pv), 20, 99)),
    mud: +clamp(0.6 * (mudOf(s) + mudOf(m)) / 2 + gauss() * 0.35, -1, 1).toFixed(2), ca: caChild(s, m), coat: coatOf(s, m),
    gbv: gn.bv, dg: gn.dg, bvd: gn.bvd, ...(gn.xb ? { xb: gn.xb } : {}), ...(sx === 'F' ? { mat: r1((m.mat || 0) / 2 + gauss() * 1.4) } : {}),
    xp: 0, st: 'young', fat: 0, r: emptyRec(), hist: [], gwH: [], ...(rg ? { rg } : { block: rnd() < 0.5 ? '美浦' : '栗東' }),
  };
}
// 生年 by の世代になっていない仔（地域 rg）を取り出す（前の年の残りは捨てる。ふつうはない）
function takePend(by, rg = '') {
  const out = [], rest = [];
  for (const p of S.rv.pend || []) ((p[3] || '') === rg && p[0] <= by ? out : rest).push(p);
  S.rv.pend = rest;
  return out.filter(p => p[0] === by);
}
const shuffled = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 1月: 2歳になる世代（生年 by）を、群れの牝馬の仔から作る。若駒のセールで買われなかった仔も入る。2歳のセール（4〜5月）に出す分は取り分けておき（herdReserve）、
// セールが終わると世代に加わる（rvJoinCrop）。頭数が多ければ、セールに出なかった仔から無作為に外し（名前のない馬として走る）、足りなければ名前のない母の仔で埋める（rivals.js の rvMakeCrop）。
// 返り値は { crop: 作った馬, herd: 群れの仔の数, rsv: 取り分けた数, short: 名前のない母の仔の数, dams: 母の数 }
function rvHerdCrop(by) {
  S.rv.pend ||= [];
  const foals = [];
  for (const [, da, si, , drawn] of takePend(by)) { const m = H(da), s = studOf(si); if (m && s) { const h = herdFoal(s, m, by); if (drawn) h.ls = 1; foals.push(h); } }   // drawn: 見なかったセールに上場した仔（herdSkipSale）
  for (const h of rvAll().filter(x => x.st === 'young' && !x.rg && x.by <= by)) {
    if (h.by < by) { rvJoinCrop(h); continue; }   // 前の年の残り（ふつうはない）
    delete S.rv.list[h.id]; foals.push(h);
  }
  shuffled(foals);
  const rsv = herdReserve(foals), slots = RV.perCrop - rsv.length;
  foals.sort((a, b) => (b.ls || 0) - (a.ls || 0));   // 外すときは、セールに出なかった仔から（セールで買われなかった仔はライバルになる）
  if (foals.length > slots) foals.length = slots;
  const crop = rvMakeCrop(by, 1, RV.perCrop, foals, slots);
  return { crop, herd: foals.length, rsv: rsv.length, short: slots - foals.length, dams: new Set([...foals, ...rsv].map(h => h.da)).size };
}
// 地方・海外の新しい世代（world.js の rgNewYear から）。所属は母と同じ場・国が多い。足りない分（群れができるまで）は名前のない母の仔。
// 海外のセリに出て買われなかった群れの仔（herdUnsold。st 'young'）も入る。頭数が多ければ、セリに出なかった仔から外す（セリに出て買われなかった仔はライバルになる。JRA と同じ）
function rgHerdCrop(rg, by) {
  const foals = [];
  for (const [, da, si, , drawn] of takePend(by, rg)) { const m = H(da), s = studOf(si); if (m && s) { const h = herdFoal(s, m, by, rg); if (drawn) h.ls = 1; foals.push(h); } }   // studOf: 海外の型の父は仮の能力の写し（world.js）。drawn: 見なかったセリに上場した仔（ovsHerdSkip）
  for (const h of rvAll().filter(x => x.st === 'young' && x.rg === rg && x.by <= by)) { delete S.rv.list[h.id]; if (h.by === by) foals.push(h); }   // 前の年の残り（ふつうはない）は消す
  shuffled(foals);
  foals.sort((a, b) => (b.ls || 0) - (a.ls || 0));
  return rgMakeCrop(rg, by, 1, 0, foals.slice(0, RG[rg].perCrop));
}
// 海外のセリの1歳に出す群れの仔（地域 rg、生年 by の、まだ上場していない仔）から、母の値打ちの順位の得点で1つ選ぶ（q が大きいほど良い母の仔。若駒のセールの lotPick と同じ重み）。番号か −1
function herdPendPick(pend, q) {
  const ok = [], v = [];
  pend.forEach((p, i) => { const m = H(p[1]); if (m && studOf(p[2])) { ok.push(i); v.push(mareWorth(m)); } });
  return ok.length ? ok[pickU(rankZ(v).map(z => Math.exp(q * z)), rnd())] : -1;
}
// 年の初めの知らせの、母の内訳
const herdNote = c => `群れの繁殖牝馬${c.dams}頭の仔${c.herd + c.rsv}頭${c.rsv ? `（うち${c.rsv}頭は春の2歳のセールに上場）` : ''}${c.short ? `・名前のない母の仔${c.short}頭` : ''}`;

// ---- 若駒のセール（season.js の makeMarketHorse・sales.js の closeSales） ----
// 若駒のセールごとの群れの仔の選び方: 母の値打ちの順位の得点 z（rankZ。上の何頭かの名牝に引っ張られない）に e^(q × z) の重み。セールの格（セレクト・セレクションと千葉は良い母、セプテンバー・オータム・九州・八戸は地味な母）に合わせ、
// 値段の中間と平均が、ゲームを始めた年にも5〜10年回した世界でも実際の2026年に近くなるように決めた（tools/test.js の「若駒のセールの値段」と「年が進んでも若駒と繁殖牝馬の値段が上がりつづけない」。
// 父の種付け料の範囲は MK の minFee・maxFee）。
// 上場を実際の14分の1にして（season.js の SALE_SCALE）、1つの世代から1年に約4割を順に引く（戻さない。九州 → 八戸 → セレクト → セレクション → サマー → セプテンバー → オータム）ようになったので、
// 1年の順に引いた値段で合わせ直した（tools/test.js の「1年の順に上場馬を引いた値段」。新しい世界を種を変えて12回で、頭数の多いセールの中間と平均が実際の 0.91〜1.07倍。
// 前の値 select 0.2・summer 0.1・september −0.6 では、セレクト1歳 0.84〜0.87倍・当歳 0.70〜0.81倍・サマー 0.84〜0.88倍だった）。
// 2026年12月に JRA の1世代を1000頭（群れ1,530頭。牝馬は世代の約1,500位まで群れに入るので、群れの下の方が弱くなる）・上場を7分の1にして、もう一度合わせた
// （新しい世界12個（種11〜22）で、中間と平均が実際の 0.91〜1.04倍。前の値 select0 0.7・selection 0.2・september −0.45・autumn −0.7 では、セレクション 0.93倍・セプテンバー 0.83〜0.87倍・オータム 0.85〜0.88倍）。
// 同じ月に実在の国内の種牡馬を 206 → 280頭にして（群れの種付け料の目安に安い種牡馬が入り、群れの仔の父が全体に安くなった）、下のセールをもう一度合わせた
// （新しい世界4個（種13〜16）で、セプテンバー・オータム・九州・八戸・ブリーズアップ・トレーニング・千葉の中間が実際の 0.90〜1.06倍。前の値 september −0.25・autumn −0.1・kyushu −0.5・
// hachinohe −0.4・breezeup 0・training 0・chiba 0.3 では 0.79〜0.92倍で、ブリーズアップ・トレーニングが 0.72・0.73倍）
const LOT_Q = { select1: 0.6, select0: 0.75, selection: 0.35, summer: 0.45, september: 0.15, autumn: 0.1, kyushu: 0.05, hachinohe: 0.1, breezeup: 0.5, training: 0.55, chiba: 0.6 };
// 現役の名牝（群れの名牝）の仔は、セレクトセールにだけ、ほかの仔の LOT_FAME 倍の重みで出る（実際も、G1を勝った牝馬の仔はセレクトに出るか、生産者のクラブ馬・自分の馬になる。
// 2026年のセレクト1歳の全体と名牝の仔でない馬の中間・平均の差から、名牝の仔は上場の5%ほど。群れの牝馬の約7%が名牝で、セレクトの重みで選ばれやすいので、前は3割。
// セレクトの選び方を強めた（LOT_Q 0.6・0.7）ので、名牝の仔が上場の約1割に増えた。0.15 で約3〜6%。
// 1世代1000頭（群れが倍で、名牝の割合が半分）・上場を7分の1にしたあとは、0.15 で約1〜4%に減ったので 0.2（新しい世界12個で4.1〜4.9%）
const LOT_FAME = 0.2;
// セール k に合う仔を1頭選ぶ（pairs [母, 父] の番号）。父の種付け料がセールの範囲にない仔は選ばない。いなければ −1
function lotPick(pairs, k) {
  const c = MK[k], ok = [], q = [], w = [];
  pairs.forEach(([m, s], i) => {
    if (!m || !s) return; const f = feeNow(s), fame = m.stock === 'mare';
    if (f < (c.minFee || 0) || f > (c.maxFee ?? Infinity) || (fame && !c.sel)) return;
    ok.push(i); q.push(mareWorth(m)); w.push(fame ? LOT_FAME : 1);
  });
  if (!ok.length) return -1;
  const b = LOT_Q[k] || 0;
  return ok[pickU(rankZ(q).map((z, j) => w[j] * Math.exp(b * z)), rnd())];
}
// 1月に世代を作るとき、2歳のセール（ブリーズアップ・トレーニング・千葉）に出す仔を取り分ける（st 'young' のまま、rsv にセールの鍵。1歳のセールに出た仔 ls は除く）
function herdReserve(foals) {
  const out = [];
  for (const [k, c] of Object.entries(MK)) {
    if (c.age < 2 || S.week > SALE_OF_MK[k].wk) continue;   // その年のセールが終わっていれば取り分けない（年の途中で世界を作ったとき）
    for (let i = 0; i < c.n && foals.length; i++) {
      const j = lotPick(foals.map(h => h.ls ? [null, null] : [H(h.da), H(h.si)]), k); if (j < 0) break;   // 1歳のセールに出た仔は取り分けない
      const h = foals.splice(j, 1)[0]; h.rsv = k; h.bv = rvBv(h); S.rv.list[h.id] = h; out.push(h);   // bv: ライバルの伝える力の推定（世界の馬はみな持つ）
    }
  }
  return out;
}
// 若駒のセール k の上場馬を群れの仔から1頭。1歳・当歳はまだ世代になっていない仔（S.rv.pend）から、自分の馬と同じ形で作る（育成の運は1歳の10月に分かる）。
// 2歳は1月に取り分けた仔。上場馬には印 hd（買われなければライバルに戻る）。いなければ null（名前のない母の仔にする）
function herdLot(k) {
  if (!S.rv) return null;
  const c = MK[k], by = S.year - c.age;
  if (c.age >= 2) {
    const h = rvAll().find(x => x.st === 'young' && x.rsv === k && x.by === by); if (!h) return null;
    delete S.rv.list[h.id];
    return rsvLot(h);
  }
  const pend = (S.rv.pend || []).filter(p => p[0] === by && !p[3] && !p[4]), j = lotPick(pend.map(p => [H(p[1]), H(p[2])]), k);
  if (j < 0) return null;
  const p = pend[j];
  S.rv.pend.splice(S.rv.pend.indexOf(p), 1);
  const h = makeFoal(studOf(p[2]), H(p[1]), by);
  h.hd = 1;
  return h;
}
// 上場馬を作らないまま閉じた若駒のセール（市場を見ないで進めた週。sales.js の closeSales）: 上場したはずの仔を、作ったときと同じ選び方で群れの仔から選び、
// 印 p[4] を付ける（そのあとの若駒のセールと2歳の取り分けには出ず、世代になるときはセールに出た仔 ls と同じ扱い）。
// 上場は世代の約4割なので、見た週と見なかった週で、そのあとのセールに残る仔（値段）が変わらないように（前は見なかったセールは仔を抜かなかった）
function herdSkipSale(s) {
  if (!S.rv) return;
  for (const k of s.mk || []) {
    const c = MK[k], by = S.year - c.age; if (c.age >= 2) continue;   // 2歳は1月に取り分けた仔（herdRsvDone で世代に加わる）
    for (let i = 0; i < c.n; i++) {
      const pend = (S.rv.pend || []).filter(p => p[0] === by && !p[3] && !p[4]), j = lotPick(pend.map(p => [H(p[1]), H(p[2])]), k);
      if (j < 0) break;
      pend[j][4] = 1;
    }
  }
}
// 取り分けた2歳の仔を、上場馬（自分の馬と同じ形。育成の運まで分かっている）にする
function rsvLot(h) {
  const { gbv, rsv, block, ...x } = h;
  return { ...x, id: 'h' + (S.nid++), bv: gbv, ed: ZERO6.slice(), devDone: true, ev: Math.round(overall(h) + gauss() * SCOUT_SD.oct), f: [], titles: [], inj: 0, home: false, hd: 1 };
}
// セールで買われなかった群れの仔は、ライバルの世界に戻る（1歳・当歳は世代になるまで育っている仔として。2歳はすぐ世代に加わる）。
// id: 自分の馬をセールで売ったとき（consign.js）は同じ id のまま。返り値はライバルの世界の馬
function herdUnsold(h, id = null) {
  if (!S.rv) return null;
  const x = { id: id || 'r' + (S.rv.nid++), nm: h.nm, sx: h.sx, by: h.by, gy: h.gy ?? h.by, si: h.si, da: h.da, g: h.devDone || !h.ed ? h.g.slice() : h.g.map((v, i) => abAdd(v, h.ed[i])), d: h.d,
    t: h.t, gr: h.gr, tm: h.tm, hl: h.hl, mud: h.mud, ca: h.ca, coat: h.coat, gbv: h.bv, dg: h.dg, bvd: h.bvd, ...(h.xb ? { xb: h.xb } : {}), ...(h.mat != null ? { mat: h.mat } : {}),
    xp: 0, st: 'young', fat: 0, r: emptyRec(), hist: [], gwH: [], ...(h.hrg ? { rg: h.hrg } : { block: rnd() < 0.5 ? '美浦' : '栗東' }), ls: 1 };   // ls: セールに出た仔。hrg: 海外のセリに出た海外の群れの仔（その地域の世代に入る。rgHerdCrop）
  S.rv.list[x.id] = x; x.bv = rvBv(x);
  if (ageOf(x) >= 2) rvJoinCrop(x, !!id);
  return x;
}
// 2歳のセールが終わったとき: 取り分けた仔のうち上場しなかった仔も世代に加わる
function herdRsvDone(s) { if (S.rv) for (const h of rvAll().filter(x => x.st === 'young' && x.rsv && (s.mk || []).includes(x.rsv))) rvJoinCrop(h); }
// 世代に途中から加わる: 1月に世代を作ったときの、合わせる前と後の強さの対応（S.rv.lv）で、その世代の順位の強さにする（対応がなければ真ん中の順位）。
// 対応は牡牝で違う（牡牝それぞれの順位。rivals.js の rvMakeCrop）ので、加わる馬 h の性の点だけを使う（性を持たない前の版の点は、まとめて）。
// 点の値は当日の強さなので、返す素質には、その馬が当日に弱く走る分（牝馬の sexTyp）を足す
function joinTarget(by, raw, h = null) {
  const all = S.rv.lv && S.rv.lv.by === by ? S.rv.lv.p : null, x = h && h.sx === 'F' ? 'F' : 'M', st = h ? sexTyp(h) : 0;
  const p = all && all.some(t => t[2]) ? all.filter(t => t[2] === x) : all;
  if (!p || p.length < 2) return rvTargetAt(RV.perCrop / 2) + st;
  // 1番目より強い馬は、1番目の当日の強さに、素の強さの差を世代の頂点と同じ形（rivals.js の rvPeak。差の大きいほど抜ける）で足す。前は1番目の値で頭打ちだった
  const i = p.findIndex(([r]) => r <= raw);   // p は強い順
  if (i === 0) return st + p[0][1] + Math.max(0, rvPeakUp(raw - p[0][0]));
  return st + (i < 0 ? p[p.length - 1][1] : p[i][1] + (p[i - 1][1] - p[i][1]) * (raw - p[i][0]) / Math.max(0.1, p[i - 1][0] - p[i][0]));
}
// own: あなたが売った2歳（consign.js）。その馬の素の強さより弱くしない（売った馬は売る前と同じ強さで走る）
function rvJoinCrop(x, own = false) {
  const raw = overall(x), target = own ? Math.max(joinTarget(x.by, raw, x), raw) : joinTarget(x.by, raw, x);
  x.g = x.g.map(v => abAdd(v, target - raw));
  for (const k of ['gbv', 'dg', 'bvd', 'xb', 'mat', 'rsv', 'ls']) delete x[k];
  x.st = 'train'; x.bv = rvBv(x);
  if (x.sx === 'M' && x.gel === undefined && rnd() < RV.gel) x.gel = 1;   // 牡馬の8%はせん馬（rivals.js の rvMakeCrop と同じ）
  const o = ownerPick((target - sexTyp(x) - 70) / 8); x.ow = o.id; x.nm = npcName(rvNames(), o);   // 馬主は当日の強さで（rvMakeCrop と同じ）
  if (S.year - x.by >= 3) rvSynthRec(x); else x.rdy = Math.max(absWeek() + 2, rvDebutWeek(x.by));
  S.rv.list[x.id] = x;
}

// ---- 繁殖牝馬セール（maresale.js の openMareSale・sales.js の closeSales） ----
// セールに出す群れの牝馬（JRA と地方。20歳まで）を n 頭。多く（1 − top の割合）は群れに残す値打ち（herdScorer）の低い馬ほど出やすく（e^(−cull × 標準化した値打ち)。
// 実際のセールも、生産者が入れ替える年を取った牝馬・走る仔を出さない牝馬が多い）、top の割合は値打ちの高い馬ほど出やすい（e^(標準化した値打ち)。良い牝馬もときどき出る）。
// 値段の中間・平均・最高が実際のセールに近くなるように決めた（maresale.js の MSALE。tools/test.js の「繁殖牝馬セールの値段」）。
// 地域（JRA と地方）ごとに、群れの頭数に比べて頭数を割り当て（端数は乱数で丸める。10月の6頭・1月の1頭でも、平均が群れの割合になるように）、値打ちは地域の中で標準化する（地方の牝馬は総合が低いので、まとめて比べると地方の牝馬ばかりが出る）。
// 群れが上限の init 割（ゲームを始めたときの大きさ）より少ない地域の牝馬は出さない（売れた牝馬は世界を出るので、引退馬の少ない地方の群れが減りつづけないように）。
// 現役の名牝（id が名簿の名牝）は出さない（実際も、G1を勝った繁殖牝馬が公のセールに出ることはまれ。ライバルのタブから名牝の値段で迎えられる）
function herdSaleLots(n, cull = 3, top = 0.15) {
  if (!S.rv || n <= 0) return [];
  const keep = herdScorer(), regs = ['', 'nar'].filter(rg => herdCap(rg) && (!rg || rgUsed(rg)) && herdOf(rg).length >= Math.round(herdCap(rg) * HERD.init));
  const tot = regs.reduce((a, rg) => a + herdOf(rg).length, 0), out = [];
  regs.forEach((rg, j) => {
    const pool = herdOf(rg).filter(h => ageOf(h) <= HERD.age[1] && !REAL[h.id]), q = n * herdOf(rg).length / tot, k = j === regs.length - 1 ? n - out.length : Math.min(n - out.length, Math.floor(q) + (rnd() < q % 1 ? 1 : 0));
    const sc = pool.map(keep), mu = sc.reduce((a, b) => a + b, 0) / (sc.length || 1), sd = Math.sqrt(sc.reduce((a, b) => a + (b - mu) ** 2, 0) / (sc.length || 1)) || 1;
    const lo = sc.map(v => Math.exp(-cull * (v - mu) / sd)), hi = sc.map(v => Math.exp((v - mu) / sd)), nTop = Math.round(k * top);
    for (let i = 0; i < k && pool.length; i++) { const x = pickU(i < nTop ? hi : lo, rnd()); out.push(pool.splice(x, 1)[0]); lo.splice(x, 1); hi.splice(x, 1); }
  });
  return out;
}
// セールでほかの買い手に売れた群れの牝馬は、ライバルの世界を出る（受胎していた仔は新しい持ち主のもとで生まれる。去年までの仔は世界に残る）。
// 血統にだけ残る形（st 'past'、去る前の扱い ps は繁殖牝馬）にする（読み込み直しても伝える力が繁殖牝馬の規則のまま。年明けに、血統に要らなければ消える）
function herdLeave(h) { if (h && S.rv && S.rv.list[h.id] === h && h.st === 'mare') { if (h.preg && pregBorn(h.preg)) herdDeliver(h); delete h.preg; rvPast(h); } }   // 生まれたあとの仔は世界に残る

// ---- 最初の群れ（ゲームを始めたとき・群れのない前のセーブ） ----
// いまいるライバルの母（名前のない母系の母）のうち繁殖の年齢の牝馬を、群れの牝馬に上げる（上限の init 割まで。いる牝馬を数える）。
// 同じ名前・生年・父の母（型の兄弟。実際の母の父が仔の父と同じ兄弟は、母の父を作り直してあるので別の母のまま）は1頭にまとめ、強い仔の母から。仔の母（da）を群れの牝馬に付け替え、母の母からの母系はそのまま群れの牝馬に移す。
// そのあと、まだ世代になっていない年の仔と、いまの受胎を種付けの規則で決める（herdBackfill）
function herdInit(rg = '') {
  if (!S.rv) return;
  S.rv.pend ||= []; S.rv.hr ||= [];
  const cap = herdCap(rg);
  if (!cap || S.rv.hr.includes(rg)) return;
  S.rv.hr.push(rg);   // 群れを作った地域（前のセーブで作るときに、作った地域を作り直さない）
  for (const m of herdOf(rg)) delete m.preg;   // 前のセーブ: 繁殖牝馬セールで付けた仮の受胎（名馬のこともある）は消し、群れの種付けで決め直す
  meisinJoin(rg);   // 現役の名牝（上限に数える）
  const want = Math.round(cap * HERD.init) - herdOf(rg).length;
  if (want > 0) {
    const used = rvNames(), groups = new Map(), others = new Map(), keyOf = d => d.nm + '|' + d.by + '|' + d.si, lv = rvAll().filter(h => (h.rg || '') === rg && h.st === 'train').map(overall).sort((a, b) => a - b), L = lv.length ? lv[lv.length >> 1] : 70;
    for (const h of rvAll()) {
      if ((h.rg || '') !== rg || h.st === 'past' || !isAnon(h.da) || !h.dam || !h.dam.nm || !h.dam.by) continue;
      const age = S.year - h.dam.by; if (age <= HERD.age[0] || age > HERD.age[1]) continue;
      const k = keyOf(h.dam); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(h);
    }
    // 同じ母（名前・生年・父）を名前のない母に持つ、ほかの馬（自分の馬になった元ライバル・控え・血統にだけ残る馬）も、同じ群れの牝馬に付け替える（兄弟の血縁が切れないように）
    for (const h of [...mine(), ...Object.values(S.ext || {}), ...rvAll().filter(x => x.st === 'past')]) {
      if (!isAnon(h.da) || !h.dam || !h.dam.nm || (!S.horses[h.id] && (h.rg || '') !== rg)) continue;
      const k = keyOf(h.dam); if (!others.has(k)) others.set(k, []); others.get(k).push(h);
    }
    const moved = new Set();
    let made = 0;
    // 仔の強さは当日の強さ（牝馬は牡馬より弱く走る分 sexTyp を引く。ability.js）。素質のままだと、牝馬の仔の母が上に寄る
    for (const kids of [...groups.values()].map(ks => [Math.max(...ks.map(k => overall(k) - sexTyp(k))), ks]).sort((a, b) => b[0] - a[0]).map(x => x[1])) {
      if (made >= want) break;
      const d = kids[0].dam; if (used.has(d.nm)) continue;
      used.add(d.nm);
      const m = herdFromDam(d, kids, rg, L, used);
      for (const c of [...kids, ...(others.get(keyOf(d)) || [])]) { c.da = m.id; delete c.dam; if (S.horses[c.id] === c) moved.add(c); }
      made++;
    }
    ANON.S = null; KIN.clearWorld();   // 仔の母系を群れの牝馬に移したので、母系の索引と血縁係数を作り直す（名簿の馬どうしの血縁は変わらないので残す）
    for (const h of moved) keepLine(h);   // 自分の馬の母になった群れの牝馬の控え（世界を去っても血統に残る）
  }
  herdBackfill(rg);
}
// 名前のない母 d（仔 kids の母）を群れの牝馬にする。能力は地域の現役の強さの中央 L と、いちばん強い仔に半分ずつ寄せ（強い馬の母は良い牝馬が多い）、
// 能力の形・距離・芝ダートは仔に似せる。戦績はおおよその形（値段に効くG1は付けない。実際の母の名前の馬に架空のG1勝ちを付けないように）。母系は5代に足す
function herdFromDam(d, kids, rg, L, used) {
  const best = kids.reduce((a, b) => overall(b) > overall(a) ? b : a), id = 'r' + (S.rv.nid++), ob = overall(best);
  const ov = clamp(0.5 * L + 0.5 * ob + gauss() * 4, L - 12, L + 20);
  const m = {
    id, nm: d.nm, sx: 'F', by: d.by, gy: d.by, si: d.si, da: null, g: best.g.map(v => abAdd(v - ob + ov + gauss() * 2.5)), d: r100(clamp((best.d || 1800) + gauss() * 250, 1000, 3200)),
    t: +clamp((best.t || 0) * 0.7 + gauss() * 0.3, -1, 1).toFixed(2), gr: +clamp(gauss() * 0.4, -1, 1).toFixed(2), tm: Math.round(clamp(55 + gauss() * 15, 10, 99)), hl: Math.round(clamp(75 + gauss() * 8, 40, 99)),
    mud: +(gauss() * 0.35).toFixed(2), ca: CA_KIND.map(() => +(gauss() * 0.35).toFixed(2)), coat: coatOf(H(d.si) || {}, {}), st: 'mare', fat: 0, hist: [], gwH: [], titles: [],
    retY: Math.min(S.year - 1, d.by + 4 + Math.floor(rnd() * 2)), ...(rg ? { rg, blk: best.blk } : { ow: ownerPick((ov - 70) / 8).id }),
  };
  const dv = ov - overall(m); m.g = m.g.map(v => abAdd(v, dv));
  m.r = herdRecord(m, L); m.xp = m.r.n;
  if (d.dam) {
    let x = d.dam; const own = new Set([d.nm]);
    for (; x.dam; x = x.dam) own.add(x.nm);
    own.add(x.nm);
    if (!x.dl) { const by = x.by - DAM.age[0] - Math.floor(rnd() * DAM.age[1]); x.dam = { nm: damName(used, own), by, si: damSire(by, x.si) }; }   // dl: その母は名牝（dams.js の damLink）
    m.dam = d.dam; m.da = '~' + id;
  } else if (d.dl) m.da = d.dl;   // 母が名牝
  m.bv = rvBv(m);
  S.rv.list[id] = m;
  return m;
}
// 群れに上げた母の戦績: 強さ（地域の中央 L を JRA の70にそろえた値）から、出走・勝ち・2着3着・重賞（強い馬だけ1勝まで）と賞金のおおよそ
function herdRecord(m, L) {
  const P = overall(m) - L + 70, r = emptyRec();
  if (P < 60 && rnd() < 0.3) return r;   // 未出走
  r.n = 5 + Math.floor(rnd() * 18); r.w = clamp(Math.round((P - 60) / 4 + gauss() * 0.8), 0, Math.min(7, r.n));
  r.p2 = Math.min(r.n - r.w, Math.floor(rnd() * 4)); r.p3 = Math.min(r.n - r.w - r.p2, Math.floor(rnd() * 4));
  if (P >= 77 && r.w >= 3 && rnd() < (P - 75) / 10) r.gw = 1;
  r.ow = Math.max(0, r.w - 3); r.e = Math.round(r.w * 900 + r.p2 * 300 + r.p3 * 200 + r.gw * 3000 + r.n * 50);
  return r;
}
// まだ世代になっていない年の仔と、いまの受胎: いまいる世代のいちばん若い年の次の年から、生まれた年（3月より前なら去年）まで、種付けと出産を順に決める。
// 最初の春は、その前の年から繁殖している牝馬の live の割合がその春に出産していたことにする（出産の日は実際の出産の月の並び FOAL_MONTH。herdSeed）
function herdBackfill(rg) {
  const ys = rvAll().filter(h => (h.rg || '') === rg && (h.st === 'train' || h.st === 'young')).map(h => h.by);
  const born = S.month >= 3 ? S.year : S.year - 1, B = ys.length ? Math.max(...ys) : born;
  herdSeed(rg, Math.min(B, born));
  for (let by = B + 1; by <= born; by++) { herdCover(rg, by - 1); herdBirths(by, rg); }
  herdCover(rg, born);   // いまの受胎（今年の春に付けた。3月より前なら去年の春）
}
function herdSeed(rg, y) {
  const P = FOAL_MONTH[hseasonOf(rg)];
  for (const m of herdOf(rg)) if (!m.fl && !m.preg && (m.retY ?? -Infinity) < y && rnd() < HERD.live) m.fl = [y, monthDayR(1 + pickU(P, rnd()))];
}
// 群れのない前のセーブ（読み込みのとき。save.js の migrate）: まだ群れを作っていない地域ごとに最初の群れを作る（いる牝馬も群れに入る）
function herdEnsure() {
  if (!S.rv) return;
  for (const rg of herdRegions()) herdInit(rg);
}

// ---- 現役の名牝: 2026年に繁殖している名牝は、名牝の一覧（時代を越えた名牝）でなく、ライバルの世界の群れの牝馬 ----
// 名牝の2026年のようすは js/data/damstatus.js の MEISIN_26（tools/stud/dam_status.tsv から作る。id → [様子 'mare'・'race'・'old'・'dead', 国, 年]）。
// 戦績の欄のない名牝（もとの20頭）のうち現役の名牝の戦績: id → [出走, 勝ち, G1勝ち, G1の名前]。ほかの名牝は名牝の説明（「17戦7勝。G1 2勝（…）」）から
const MEISIN_REC = {
  almondeye: [15, 11, 9, ['桜花賞', '優駿牝馬', '秋華賞', 'ジャパンC', 'ドバイターフ', '天皇賞（秋）', 'ヴィクトリアM', '天皇賞（秋）', 'ジャパンC']],
  granalegria: [15, 9, 6, ['桜花賞', '安田記念', 'スプリンターズS', 'マイルCS', 'ヴィクトリアM', 'マイルCS']],
  sodashi: [16, 7, 3, ['阪神JF', '桜花賞', 'ヴィクトリアM']],
};
// 現役の名牝: 2026年に繁殖している名牝（'mare'）と、まだ走っていて引退したら繁殖に上がる名牝（'race'）。
// 名牝の一覧には出さず、群れの牝馬として実際の id のままライバルの世界にいる（仔は群れの仔として種付けされ、若駒のセールに出て、買われなければライバルになる）。
// 群れを出たあとも一覧には戻らない（21歳からの名牝は群れに入らず、そのまま繁殖を終えた形）。ほかの名牝はプレイヤーだけが迎えられる（群れの牝馬にも、若駒のセールやライバルの新しい仔の母にもならない）
const meisinHerd = id => { const r = MEISIN_26[id], d = REAL[id]; return !!r && !!d && d.stock === 'mare' && (r[0] === 'mare' || r[0] === 'race'); };
// 名牝の一覧に出る名牝（時代を越えた名牝）
const meisinShop = () => DAMS.filter(d => !meisinHerd(d.id));
// 群れの地域（日本は JRA の群れ）
const meisinRg = id => { const c = MEISIN_26[id][1]; return !c || c === '日本' ? '' : RG_OF[c] || 'eu'; };
// 名牝の戦績: 出走・勝ち・G1と、賞金のおおよそ（G1 1勝1.5億円・ほかの重賞4,000万円・ほかの勝ち1,200万円・負け300万円）。2着3着は負けの3割（ライバルの作った戦績と同じ割合）
function meisinRecord(d) {
  const x = MEISIN_REC[d.id], m = (d.note || '').match(/^(\d+)戦(\d+)勝。(?:G1 (\d+)勝|重賞(\d+)勝)?(?:（(.+)）)?/);
  const [n, w, g1, titles, gw] = x ? [...x, x[2]] : m ? [+m[1], +m[2], +(m[3] || 0), m[3] && m[5] ? m[5].split('・') : [], +(m[3] || m[4] || 0)] : [0, 0, 0, [], 0];
  const r = { ...emptyRec(), n, w, g1, gw, p2: Math.round((n - w) * 0.16), p3: Math.round((n - w) * 0.14), ow: Math.max(0, w - 3) };
  r.e = g1 * 15000 + (gw - g1) * 4000 + (w - gw) * 1200 + (n - w) * 300;
  return { r, titles };
}
// 群れの牝馬としての名牝の記録（id は実際の id。能力・血統・説明・値段は名牝の記録のまま。H は自分の馬・ライバルの世界・名簿の順に引くので、群れにいる間はこの記録が出る）。
// retY: 種付けを始める年（引退した年の次の年。群れの種付けは retY の年から。herdCover）
function meisinRec(id) {
  const d = REAL[id], [, ctry, y] = MEISIN_26[id], rg = meisinRg(id), { r, titles } = meisinRecord(d);
  const m = { ...d, g: [...d.g], f: [...(d.f || [])], gy: d.by, st: 'mare', fat: 0, r, xp: r.n, hist: [], gwH: [], titles, retY: y ? y + 1 : d.by + 5, ...(rg ? { rg, blk: ctry } : {}) };
  m.bv = rvBv(m);
  return m;
}
// 地域 rg の群れに、まだ入っていない現役の名牝を入れる（ゲームを始めたとき・年明け・前のセーブ）。自分の馬にした名牝・一度群れに入った名牝（S.rv.mo）・まだ走っている名牝・21歳からの名牝は入れない。
// 名牝のうちライバルの型の馬（2026年の現役馬。実名 rn と生年が同じ）は、型の馬が引退して群れに入ったときに名牝の記録に替える（海外の種牡馬の OVS_TWIN と同じ。
// 戦績は名牝の記録（実際の戦績）に、型の馬がゲームで走った分（出走・勝ち・着・重賞・G1・賞金）を足す。走った記録（hist）・受胎はゲームのまま。型の馬は世界から消える）。表で引退している名牝（'mare'。チェルヴィニア・ステレンボッシュは2026年）の型の馬は、引退した年から走らせずに引退させ、
// まだ走っている名牝（'race'。レガレイラ）の型の馬は、表の引退する年（2026年）の暮れに引退させる。自分の馬にした型の馬（元ライバル）は替えない。返り値は入れた頭数
function meisinJoin(rg = '') {
  if (!S.rv || !S.rv.hr || !S.rv.hr.includes(rg)) return 0;
  S.rv.mo ||= [];
  const twin = new Map([...rvAll(), ...mine()].filter(h => h.rn && !REAL[h.id] && h.sx === 'F').map(h => [h.rn + '|' + (h.rby ?? h.by), h]));   // rby: 2028年から世界を作り直したときの型の馬の実際の生年（rivals.js の rvInit）
  let n = 0;
  for (const d of DAMS) {
    const row = MEISIN_26[d.id], tw = twin.get(d.nm + '|' + d.by);
    if (!meisinHerd(d.id) || meisinRg(d.id) !== rg || S.horses[d.id] || S.rv.list[d.id] || S.rv.mo.includes(d.id)) continue;
    if (tw && tw.st === 'train' && !S.horses[tw.id] && (row[0] === 'race' ? S.year > (row[2] || 2026) : S.year >= (row[2] || 2026))) rvRetire(tw);   // 表のとおりに引退させる
    if (tw ? S.horses[tw.id] || tw.st !== 'mare' : row[0] === 'race' && S.year <= (row[2] || 2026)) continue;   // 型の馬がまだ走っている（自分の馬にした）
    if (S.year - d.by > HERD.age[1]) continue;
    const m = meisinRec(d.id);
    if (tw) {
      // ゲームで走った分は、型の戦績（RIVAL_SEED。ゲームの前の出走と勝ちの見積もり）との差（引退すると戦績の表は格の高い8走に絞るので、表からは数えない）。
      // 型の titles はゲームで勝ったG1だけ。型が見つからなければ、勝ったG1だけを出走・勝ち・重賞にも足す
      const gT = tw.titles || [], t0 = typeof RIVAL_SEED === 'object' ? RIVAL_SEED.find(t => realNameOf(t.nm) === tw.rn && t.by === (tw.rby ?? tw.by)) : null;
      const add = k => t0 ? Math.max(0, (tw.r[k] || 0) - (t0.r[k] || 0)) : ['n', 'w', 'gw', 'g1'].includes(k) ? gT.length : k === 'e' ? gT.length * 15000 : 0;
      Object.assign(m, { r: { ...m.r, ...Object.fromEntries(['n', 'w', 'p2', 'p3', 'gw', 'g1', 'ow', 'e'].map(k => [k, (m.r[k] || 0) + add(k)])) }, titles: [...m.titles, ...gT], hist: tw.hist || [],
        retY: Math.max(tw.retY ?? S.year, row[0] === 'mare' && row[2] ? row[2] + 1 : 0), ...(tw.preg ? { preg: tw.preg } : {}) });   // 引退した年の次の春から種付け
      for (const h of meisinRoots()) if (h.da === tw.id) h.da = d.id;
      for (const p of S.rv.pend || []) if (p[1] === tw.id) p[1] = d.id;
      delete S.rv.list[tw.id];
    }
    S.rv.list[d.id] = m; S.rv.mo.push(d.id); n++;
  }
  return n;
}
// 前のセーブ（読み込みのとき。save.js の migrate）: 名前のない母系の中の名牝（名前と生年が同じ）を名牝の記録につなぎ（dams.js の damLink）、
// 群れに作った名牝の写し（ライバルの母から作った群れの牝馬）は名牝の記録に替える（仔の母を付け替え、受胎は名牝に移す）。そのあと現役の名牝を群れに入れる。返り値は何かを直したか
// 母の id を付け替えるときに見る馬（自分の馬・控え・世界の馬・市場・繁殖牝馬セールの上場馬）
const meisinRoots = () => [...mine(), ...Object.values(S.ext || {}), ...rvAll(), ...(S.market || []), ...(S.mareSale ? S.mareSale.lots : [])];
// 写しは名前（ゲームの名前）と生年で見つける。型の馬（実名 rn を持つ。実名で表示していると nm が実名）は写しでなく、meisinJoin で戦績のまま替える。
// 世界を出た写し（群れを出た・売れた。控えだけに残る写しも）の名牝は群れに入れず（S.rv.mo）、自分の馬にした写しは自分の馬のまま（その名牝も群れに入れない。同じ馬が2頭にならない）。
// 自分の名牝（名牝の一覧から迎えた）の写しの、まだ世代でない仔は作らない（自分の牧場にいた年の仔が、ライバルの世界に生まれないように）
// 2028年から作り直した世界で、型の馬の生年と実際の母系の生年をずらした年数（型の馬のずらす前の生年 rby から。save.js の migrateRealNames が前の版の世界にも付ける）
const meisinShift = () => { const h = rvAll().find(x => x.rby != null); return h ? h.by - h.rby : 0; };
function meisinMigrate() {
  if (!S.rv) return false;
  S.rv.mo ||= [];
  let ch = false;
  const sh = meisinShift();
  for (const h of meisinRoots()) ch = damLink(h, sh) || ch;
  const copy = new Map(), copyOf = h => !REAL[h.id] && !h.rn && h.sx === 'F' ? meisinOf(h.nm, h.by) || (sh ? meisinOf(h.nm, h.by - sh) : null) : null;
  for (const h of rvAll()) { if (h.st !== 'mare' && h.st !== 'past' && h.st !== 'gone') continue; const id = copyOf(h); if (id) copy.set(h.id, [id, h]); }
  for (const h of Object.values(S.ext || {})) { const id = !copy.has(h.id) && !S.horses[h.id] && copyOf(h); if (id) copy.set(h.id, [id, h]); }
  for (const h of mine()) { const id = copyOf(h); if (id && !S.rv.mo.includes(id)) { S.rv.mo.push(id); ch = true; } }
  if (copy.size) {
    ch = true;
    S.rv.pend = (S.rv.pend || []).filter(p => !(copy.has(p[1]) && S.horses[copy.get(p[1])[0]]));
    for (const h of meisinRoots()) if (copy.has(h.da)) h.da = copy.get(h.da)[0];
    for (const p of S.rv.pend) if (copy.has(p[1])) p[1] = copy.get(p[1])[0];
    for (const [cid, [id, c]] of copy) {
      if (S.rv.list[cid] === c) delete S.rv.list[cid];
      if (c.st !== 'mare') { if (!S.rv.mo.includes(id)) S.rv.mo.push(id); continue; }   // 世界を出た写し
      if (!meisinHerd(id) || S.horses[id] || S.rv.list[id] || (c.rg || '') !== meisinRg(id) || !S.rv.hr.includes(c.rg || '')) continue;
      const m = meisinRec(id); if (c.preg) m.preg = c.preg;
      S.rv.list[id] = m; S.rv.mo.push(id);
    }
  }
  for (const rg of S.rv.hr || []) if (meisinJoin(rg)) ch = true;
  if (ch) { ANON.S = null; KIN.clearWorld(); }
  return ch;
}
