// レース当日の要素: 斤量・枠順・芝の傷み・天候と馬場・作戦と展開。races.js の simulate から使う
// 考え方: 今の「実力＋運→着順」はそのままに、各要素を能力点の加減点として足す（docs/design/raceday.md §2）
'use strict';

// ---- 種つきの乱数（同じゲームの同じ年なら同じ値。セーブとロードで変わらない） ----
function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}
const hashU = (...k) => (hash32(k.join('|')) + 0.5) / 4294967296;
const hashN = (...k) => Math.sqrt(-2 * Math.log(hashU(...k, 'a'))) * Math.cos(2 * Math.PI * hashU(...k, 'b'));
const seedN = (...k) => hashN(S.seed || 1, ...k);

const mdTime = md => new Date(PROGRAM_YEAR, +md.slice(0, 2) - 1, +md.slice(2)).getTime();
const mdMonth = md => +md.slice(0, 2);
const round05 = w => Math.round(w * 2) / 2;
const dband = d => d < 1400 ? 'short' : d <= 1600 ? 'mile' : d < 2200 ? 'mid' : 'long';
const pickW = list => { let r = rnd(); for (const [v, p] of list) { if ((r -= p) < 0) return v; } return list[list.length - 1][0]; };

// ======== 斤量 ========
// 斤量1kgの効き（能力点）
const KAPPA_MEMO = new Map();
const kappa = d => { let k = KAPPA_MEMO.get(d); if (k === undefined) { k = KAPPA_1600 * Math.pow(d / 1600, 0.57); KAPPA_MEMO.set(d, k); } return k; };

// 年齢による減量（3歳・4歳）
function ageAllowance(age, p) {
  const b = dband(p.dist), mo = mdMonth(p.md);
  if (age === 3) return AL3[b][mo - 1] - (p.cls !== 'op' && mo <= AL3_NONOPEN_MONTHS[b] ? 1 : 0);
  if (age === 4) return mo <= AL4_MONTHS[b] ? 1 : 0;
  return 0;
}

// 規定の斤量（加増・ハンデを除く）。2歳戦・3歳戦は馬齢重量、ほかは基礎重量から牝馬と年齢の減量を引く
function stdWeight(sx, age, p) {
  if (p.loc) return locWeight(sx, age, p);   // 南関東の地元のレース（定量。local.js）
  const F = sx === 'F';
  if (p.abroad && OVS_WT[p.nm]) {   // 海外の大レースは現地の条件（js/data/raceday.js の OVS_WT）。表にない年齢（出られない年齢の見込みなど）は JRA の規則
    const [u, old, y3, fa, y2] = OVS_WT[p.nm], kg = v => u === 'lb' ? v * 0.4536 : v, v = age === 2 ? y2 : age === 3 && y3 != null ? y3 : old;
    if (v != null) return round05(kg(v - (F ? fa : 0)) - (age === 3 && y3 == null ? ageAllowance(3, p) : 0));
  }
  if (p.age === '2') return F || mdMonth(p.md) <= 9 ? 55 : 56;
  if (p.age === '3') return F ? 55 : 57;
  const base = p.wt === '別定' && !isG1(p) ? 57 : 58;
  return Math.max(p.cls === 'op' ? 49 : 50, base - (F ? 2 : 0) - ageAllowance(age, p));
}

// 別定の加増の型: A（主要G2）・B（G3）・FG2/FG3（牝馬限定）・P（賞金比例。リステッドとオープン）
function wtRule(p) {
  if (p.wt !== '別定' || isG1(p)) return null;
  if (p.g === 'G2' || p.g === 'Jpn2') return p.sex ? 'FG2' : 'A';
  if (p.g === 'G3' || p.g === 'Jpn3') return p.sex ? 'FG3' : 'B';
  return p.age === '2' ? 'P2' : p.age === '3' ? 'P3' : 'PA';
}

// 自分の馬の別定の加増（kg）。直近1年（52週）の重賞勝ちと、それより前の勝ちで決まる。2歳時の勝ちは数えない
function bonusWeight(h, p) {
  const rule = wtRule(p); if (!rule) return 0;
  if (rule[0] === 'P') {
    const sk = h.r.sk || 0, per = rule === 'P2' ? 800 : rule === 'P3' ? (p.sf === 'ダ' ? 1400 : 1200) : 1200;
    return clamp(Math.floor(Math.max(0, rule === 'PA' ? sk - 1600 : sk) / per), 0, 4);
  }
  const now = absWeek(); let best = 0;
  for (const [wk, g0, f, age] of h.gwH || []) {
    if (age === 2) continue;
    const g = g0.replace('Jpn', 'G'), recent = now - wk < WEEKS.length, mixed = !f;
    let v = 0;
    if (rule === 'A') v = recent ? (g === 'G1' && mixed ? 2 : (g === 'G1' && f) || (g === 'G2' && mixed) ? 1 : 0) : (g === 'G1' && mixed ? 1 : 0);
    else if (rule === 'B') v = recent ? (g === 'G1' && mixed ? 3 : (g === 'G1' && f) || (g === 'G2' && mixed) ? 2 : (g === 'G2' && f) || (g === 'G3' && mixed) ? 1 : 0)
      : (g === 'G1' && mixed ? 2 : (g === 'G1' && f) || (g === 'G2' && mixed) ? 1 : 0);
    else if (rule === 'FG2') v = recent ? (g === 'G1' ? 2 : g === 'G2' ? 1 : 0) : (g === 'G1' ? 1 : 0);
    else v = recent ? (g === 'G1' ? 3 : g === 'G2' ? 2 : g === 'G3' ? 1 : 0) : (g === 'G1' ? 2 : g === 'G2' ? 1 : 0);
    best = Math.max(best, v);
  }
  return best;
}

// ハンデ: ハンデキャッパーの見立て R から。top はそのレースでいちばん上と見た R、refR は相手関係の目安
const hcTopBase = p => HC_TOP[p.g === 'G2' || p.g === 'Jpn2' ? 'G2' : p.g === 'G3' || p.g === 'Jpn3' ? 'G3' : p.cls] || 56.5;
function hcWeight(wstd, R, top, refR, p) {
  const k = kappa(p.dist), wTop = hcTopBase(p) + clamp(round05((top - refR) / k), -1.5, 2);
  const w = wstd + (wTop - 58) - HC_ALPHA * (top - R) / k;
  return round05(clamp(w, Math.max(p.cls === 'op' ? 49 : 50, wTop - 9.5), wTop + 1));
}
// ハンデの相手関係の目安（相手のうち上位の馬の強さ）
const hcRef = (p, n = p.field || Math.min(18, Math.max(5, p.heads))) => (p.str ?? raceOf(p).str) + fieldMax(n);

// 自分の馬がそのレースで背負う斤量（出走登録の前に見せる）。ハンデは自分の馬だけを見て決める
function entryWeight(h, rc) {
  const wstd = stdWeight(h.sx, ageOf(h), rc);
  if (rc.wt === 'ハンデ') { const R = h.hr ?? effRating(h, rc), ref = hcRef(rc); return { w: hcWeight(wstd, R, Math.max(ref, R), ref, rc), wstd, inc: 0, hc: true }; }
  const inc = bonusWeight(h, rc);
  return { w: wstd + inc, wstd, inc, hc: false };
}
const weightText = e => e.hc ? `ハンデ${e.w}kg` : `${e.w}kg${e.inc ? `(+${e.inc})` : ''}`;

// 収得賞金（勝ったときに足す額。JRA の「競走馬のクラス・収得賞金」のとおり。本賞金とは別に持つ）
// 重賞は2着まで: その着順の本賞金の半額（2着の本賞金は1着の40%）。ただし2歳のGⅢは決まった額（1着1,600万・2着600万）。
// 地方・海外の重賞: 1着は本賞金1,200万以上なら半額・400万以上なら400万・それ未満はそのまま、2着は480万以上なら半額・160万以上なら160万・それ未満はそのまま
const SK_G3_2YO = [1600, 600];
function skGain(rc, pos, h) {
  if (isGraded(rc)) {
    if (pos > 2) return 0;
    const pz = rc.prize * (pos === 1 ? 1 : 0.4);
    if (rc.nar || rc.abroad) { const [hi, mid] = pos === 1 ? [1200, 400] : [480, 160]; return Math.round(pz >= hi ? pz / 2 : pz >= mid ? mid : pz); }
    if (ageOf(h) === 2 && (rc.g === 'G3' || rc.g === 'Jpn3')) return SK_G3_2YO[pos - 1];
    return Math.round(pz / 2);
  }
  if (pos !== 1) return 0;
  if (rc.cls === 'op') { const a = ageOf(h), L = rc.g === 'L'; return a === 2 ? (L ? 800 : 600) : a === 3 ? (L ? 1200 : 1000) : (L ? 1400 : 1200); }
  return SK_WIN[rc.cls] || 0;
}

// ======== 枠順 ========
// 馬番から枠番。1枠あたり floor(N/8) 頭、余りは8枠から内へ1頭ずつ
function wakuOf(no, N) {
  if (N <= 8) return no;
  const per = Math.floor(N / 8), extra = N % 8; let c = 0;
  for (let w = 1; w <= 8; w++) { c += per + (w > 8 - extra ? 1 : 0); if (no <= c) return w; }
  return 8;
}
const gateKey = p => `${p.venue} ${p.sf}${p.dist}${p.lay === '内' ? '' : p.lay || ''}`;
// 地方のダートの場の、その開催日の内ラチ沿いの砂の深さの揺らぎ（標準正規。＋で深い日）。場と日で決まり、乱数を引かない（映像の内の空け方も同じ値）
const railOf = p => p && p.sf === 'ダ' ? DIRT_RAIL[p.venue] || null : null;
const railDay = (p, y = S.year) => railOf(p) ? seedN('rail', y, p.venue, p.md || '') : 0;
// コースの内外の偏り b（＋なら内有利）と、年ごとの揺らぎ。内ラチ沿いの砂が深い場（DIRT_RAIL）は、場の値と開催日ごとの揺らぎ
function gateB(p) {
  const k = gateKey(p), R = railOf(p);
  let b = GATE_B[k];
  if (b === undefined && p.venue === '阪神' && p.sf === '芝' && p.lay !== '外') b = HANSHIN_INNER_B;
  if (b === undefined) b = p.sf === '芝' ? GATE_B_TURF : R ? R.b : GATE_B_DIRT;
  return b + GATE_ETA * seedN('gate', S.year, k) - (R ? R.xi * railDay(p) : 0);
}
// 映像で内ラチから空ける幅（m）。深い日ほど広く、浅い日でもふだんの4割は空ける（佐賀のように内をわざと深くしてある場がある）
const railOff = (p, y) => { const R = railOf(p); return R ? Math.max(0.4 * R.off, R.off * (1 + 0.5 * railDay(p, y))) : 0; };
const gateF = (p, N) => p.sf !== '芝' || p.lay === '直' ? 1 : clamp((N - 7) / 10, 0, 1);

// ======== 芝の傷み ========
// 番組の仮柵の並びから、場ごとに日ごとの傷み W・仮柵が替わってからの日数・内外の偏りの基本値を先に計算しておく
(function prepareTurf() {
  const byVenue = {};
  for (const p of PROGRAM) if (!p.extra && p.sf === '芝' && p.rail) (byVenue[p.venue] ||= new Map()).set(p.md, p.rail);
  for (const [v, days] of Object.entries(byVenue)) {
    const [I0, om] = TURF_WEAR[v] || TURF_WEAR_DEFAULT;
    let W = 0, L = null, dr = 0, last = null; const info = {};
    for (const md of [...days.keys()].sort()) {
      const rail = days.get(md), t = mdTime(md);
      if (last !== null && t - last >= 28 * 864e5) W *= 0.5;
      if (L === null) dr = 1; else if (rail > L) { W *= 0.4; dr = 1; } else if (rail < L) { W = 0; dr = 1; } else dr++;
      info[md] = { wear: W, dr, ib: I0 + RAIL_BONUS[rail] * Math.exp(-(dr - 1) / 2) - om * W };
      W += 1; L = rail; last = t;
    }
    for (const p of PROGRAM) if (p.venue === v && info[p.md]) Object.assign(p, info[p.md]);   // ダートにも日の情報を付ける（表示用）
  }
})();
// その日の芝の内外の偏り（＋なら内有利）。開催（回）ごとの気まぐれを足す
const turfBias = p => p.ib === undefined ? 0 : p.ib + TURF_XI * seedN('xi', S.year, p.venue, p.kai);
const trendWord = v => v >= 0.8 ? '内有利' : v >= 0.3 ? 'やや内' : v > -0.3 ? 'フラット' : v > -0.8 ? 'やや外' : '外有利';

// ======== 天候と馬場 ========
// 週の初めに、その週の開催日ごとの本当の天気を決めて保存する（ロードしても変わらない）。予報はそこから作る
const dayAbs = md => S.year * 366 + Math.round((mdTime(md) - new Date(PROGRAM_YEAR, 0, 1).getTime()) / 864e5);
const rainDraw = p => { if (rnd() >= p) return 0; const r = rnd(); return r < RAIN_KIND[0][1] ? 1 : r < RAIN_KIND[0][1] + RAIN_KIND[1][1] ? 2 : 3; };
// 海外の場のその月の天気 [雨の確率, 乾きにくさ]（OVS_WX）。日本の場と、表にない月は null（日本の天気）
const ovsWx = (v, mo) => (OVS_WX[v] && OVS_WX[v][mo]) || null;
// 米国の場（ダートは締めた馬場。SEALED_DIRT）
const SEALED = new Set(PROGRAM.filter(p => p.abroad === '米国').map(p => p.venue));
// 雨の強さ rain の日に増える含水と、含水が抜ける速さ（日）
const rainAdd = (v, sf, rain) => rain ? RAIN_ADD[sf][rain - 1] * (sf === 'ダ' && SEALED.has(v) ? SEALED_DIRT[0] : 1) : 0;
const tauOf = (v, mo, sf) => sf === 'ダ' && SEALED.has(v) ? TAU_D[mo - 1] * SEALED_DIRT[1] : (sf === '芝' ? TAU_T : TAU_D)[mo - 1] * (ovsWx(v, mo) || [0, 1])[1];
function stepMoist(st, v, mo, rain) {
  st.T = st.T * Math.exp(-1 / tauOf(v, mo, '芝')) + rainAdd(v, '芝', rain);
  st.D = st.D * Math.exp(-1 / tauOf(v, mo, 'ダ')) + rainAdd(v, 'ダ', rain);
}
let WX_SEEN = null;   // いちど確かめた週（同じゲーム・同じ天気の表）は、鍵を作らずに抜ける（馬場は毎週何百万回も引く）
function ensureWeather() {
  if (!S || !WEEK_RACES[S.week]) return;
  if (WX_SEEN && WX_SEEN.S === S && WX_SEEN.wx === S.wx && WX_SEEN.y === S.year && WX_SEEN.w === S.week) return;
  const key = `${S.year}:${S.week}`;
  if (S.wx && S.wx.key === key) { WX_SEEN = { S, wx: S.wx, y: S.year, w: S.week }; return; }
  const moist = (S.moist ||= {}), days = {}, venueDays = new Map();
  for (const p of WEEK_RACES[S.week]) { if (!venueDays.has(p.venue)) venueDays.set(p.venue, new Set()); venueDays.get(p.venue).add(p.md); }
  for (const [v, set] of venueDays) {
    const st = moist[v] || (moist[v] = { T: 0, D: 0, d: null });
    for (const md of [...set].sort()) {
      const t = dayAbs(md), mo = mdMonth(md), wx = ovsWx(v, mo), pr = wx ? wx[0] : RAIN_P[mo - 1] * RAIN_SCALE;
      // 前の開催日から前日まで1日ずつ進める（2週より空いたら、乾いた状態から1週分だけ）
      if (st.d === null || t - st.d > 14) { st.T = 0; st.D = 0; st.d = t - 8; }
      for (let x = st.d + 1; x < t; x++) stepMoist(st, v, mo, rainDraw(pr));
      const rain = rainDraw(pr), r0 = rain ? (rnd() < 0.5 ? 1 : 2 + Math.floor(rnd() * 11)) : 0;
      const sky = rain ? (!wx && mo <= 2 && rnd() < 0.1 ? '雪' : RAIN_KIND[rain - 1][0]) : rnd() < 0.71 ? '晴' : '曇';
      const prob = clamp(Math.round((0.6 * (rain ? 1 : 0) + 0.4 * pr + gauss() * 0.1) * 10) / 10, 0, 1);
      days[v + '|' + md] = { rain, r0, sky, prob, T: st.T, D: st.D };
      stepMoist(st, v, mo, rain); st.d = t;
    }
  }
  S.wx = { key, days };
  // 保存のあとに引いた（読み込んだ古いセーブ・新しいゲームの最初の週）: 変わったと覚え、次の保存か、閉じる・隠れるときに書く（save.js の saveMark）
  if (typeof saveMark === 'function') saveMark();
}
// 南関東の地元の日（交流重賞のない日）は、その週に走らせたときの天気（local.js の locWeather。S.loc.wx）
const dayOf = p => { ensureWeather(); const k = p.venue + '|' + p.md; return (S.wx && S.wx.days[k]) || (S.loc && S.loc.wx && S.loc.wx[k]) || { rain: 0, r0: 0, sky: '晴', prob: 0, T: 0, D: 0 }; };
const goingIndex = g => g < 1 ? 0 : g < 2 ? 1 : g < 3 ? 2 : 3;
// そのレース（R）の時点の含水。雨は降り始めから最終Rまで少しずつ足す
function moistAt(p, sf = p.sf, r = p.r || 11) {
  const d = dayOf(p), g0 = sf === '芝' ? d.T : d.D, a = rainAdd(p.venue, sf, d.rain);
  if (!d.rain) return g0;
  if (d.r0 === 1) return g0 + a * (0.4 + 0.6 * r / 12);
  return g0 + (r >= d.r0 ? a * (r - d.r0 + 1) / (13 - d.r0) : 0);
}
const goingAt = (p, sf, r) => goingIndex(moistAt(p, sf, r));
const skyAt = (p, r = p.r || 11) => { const d = dayOf(p); return !d.rain ? d.sky : d.r0 === 1 || r >= d.r0 ? d.sky : '曇'; };
// 朝（1R前）の馬場。出走登録の画面と印に使う
const morningGoing = (p, sf = p.sf) => { const d = dayOf(p); return goingIndex(sf === '芝' ? d.T : d.D); };

// 道悪適性（隠れた値 −1〜+1）。名馬は分かっている値か、名前から決まる小さな値
const mudOf = h => h.mud ?? MUD_REAL[h.id] ?? +(hashN('mud', h.id) * 0.3).toFixed(2);
const mudLabel = h => { if (!h.mudSeen) return 'まだ分からない'; const v = mudOf(h); return v >= 0.4 ? '◎ 得意' : v >= 0.1 ? '○ こなす' : v > -0.3 ? '△ ふつう' : '✕ 苦手'; };
// コース適性（隠れた値 −1〜+1 の3つ）: [回り（+ 右回り・− 左回り）, 坂（+ ゴール前の急坂・− 平坦）, 大きさ（+ 小回り・− 大回り）]。
// 仔は両親の平均の6割＋ばらつき（道悪と同じ）。名馬・2026年の馬は名前から決まる小さな値（ライバルの型は rvFromSeed で引く）。向きの両側を2回ずつ走ると見える
const CA_KIND = [
  { nm: '回り', lab: ['左回り◎', '左回り○', '左右とも同じ', '右回り○', '右回り◎'] },
  { nm: '坂', lab: ['平坦◎', '平坦○', '坂は問わない', '急坂○', '急坂◎'] },
  { nm: '小回り・大回り', lab: ['大回り◎', '大回り○', 'どちらも同じ', '小回り○', '小回り◎'] },
];
const CA_K = [1.2, 1.2, 1.0];   // 適性 ±1 の馬が、向きのはっきりしたコース（±1）で得る・失う点（1馬身は1600mで約2.5点）
const CA_SD = 0.39;             // 代を重ねたあとの適性の散らばり（0.6倍の平均＋0.35のばらつきが釣り合うところ）。名前のない相手の当日の分に使う
const caOf = h => h.ca || CA_KIND.map((c, i) => +(hashN('ca', i, h.id) * 0.3).toFixed(2));
// 仔の適性。m がないとき（名前のない母）は母の分を0とみる
const caChild = (s, m) => caOf(s).map((v, i) => +clamp(0.6 * (v + (m ? caOf(m)[i] : 0)) / 2 + gauss() * 0.35, -1, 1).toFixed(2));
const caSeen = (h, i) => !!h.caN && h.caN[2 * i] >= 2 && h.caN[2 * i + 1] >= 2;
const caLabel = (h, i) => { if (!caSeen(h, i)) return 'まだ分からない'; const v = caOf(h)[i]; return CA_KIND[i].lab[v <= -0.5 ? 0 : v <= -0.2 ? 1 : v < 0.2 ? 2 : v < 0.5 ? 3 : 4]; };
// コースの向き（3つとも −1〜+1）。回り: 右 +1・左 −1（直線は0）。坂: 残り500mの中のいちばん低いところからゴールまでの上り（1.2mで0、2.2m以上で+1、平らで−1。
// 高さの資料がない場は0）。大きさ: 最後の直線（400mで0、280m以下で+1、520m以上で−1。直線のコースは0）。コースの分からない場（予備の形）は回りだけ
const COURSE_FEAT = new Map(), COURSE_FEAT_RC = new WeakMap();   // 番組のレース（raceOf で使い回す形）ごとにも覚える（鍵の文字列を作らずに引く）
function courseFeat(rc) {
  const f0 = COURSE_FEAT_RC.get(rc);
  if (f0) return f0;
  const key = `${rc.venue}|${rc.sf}${rc.dist}${rc.lay || ''}`;
  if (COURSE_FEAT.has(key)) { COURSE_FEAT_RC.set(rc, COURSE_FEAT.get(key)); return COURSE_FEAT.get(key); }
  const ci = courseInfo(rc.venue, rc.sf, rc.dist, rc.lay), dir = ci.v.dir === 'L' ? -1 : 1, lp = ci.v.loops && ci.v.loops[ci.d.lp];
  let f = [dir, 0, 0];
  if (!ci.fallback && lp) {
    const str8 = !lp[0], sl = typeof COURSE_SLOPE !== 'undefined' && COURSE_SLOPE[rc.venue] && COURSE_SLOPE[rc.venue][ci.d.lp];
    const climb = sl ? -Math.min(0, ...[0, 100, 200, 300, 400, 500].map(x => slopeAt(sl, x))) : null;
    f = [str8 ? 0 : dir, climb === null ? 0 : clamp((climb - 1.2) / 1.0, -1, 1), str8 ? 0 : clamp((400 - lp[1]) / 120, -1, 1)];
  }
  COURSE_FEAT.set(key, f);
  return f;
}
// 高低の表（[ゴールまでの距離, 高さ] の列）の、ゴールまで x m の高さ
function slopeAt(pts, x) {
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return pts[pts.length - 1][1];
}
// その馬のコース適性の点。known: 見えている適性だけ（出走登録の印）
const caFit = (h, f, known = false) => caOf(h).reduce((a, v, i) => a + (known && !caSeen(h, i) ? 0 : CA_K[i] * v * f[i]), 0);
// 名前のない馬の当日の分（散らばりを名前のある馬にそろえる）
const caNoise = f => Math.sqrt(f.reduce((a, x, i) => a + (CA_K[i] * x) ** 2, 0)) * CA_SD * gauss();
// 走ったコースの向きを数える（両側を2回ずつで見える）
function caCount(h, rc) {
  const f = courseFeat(rc);
  h.caN ||= [0, 0, 0, 0, 0, 0];
  f.forEach((x, i) => { if (x <= -0.5) h.caN[2 * i]++; else if (x >= 0.5) h.caN[2 * i + 1]++; });
}

// 馬場が能力の型に与える効き（重みのずらし。合計0なので得意不得意だけが効く）
function goingShift(h, sf, lam) {
  if (!lam) return 0;
  const g = h.g, spd = g[0], sta = g[1], pow = g[2], qui = g[3], gut = g[4];
  return sf === '芝' ? lam * (0.06 * pow + 0.04 * sta + 0.02 * gut - 0.08 * qui - 0.04 * spd)
    : lam * (0.05 * spd - 0.03 * pow - 0.02 * qui);
}

// ======== 作戦と展開 ========
const TACTICS = ['逃げ', '先行', '差し', '追込'];
const tacticOf = h => h.plan && TACTICS.includes(h.plan) ? h.plan : styleOf(h);
// 掛かり・出遅れの確率（気性が激しいほど多く、賢いほど少ない）
const kakariP = (tm, int, xExp) => clamp(clamp((tm - 60) / 200, 0, 0.25) * (1 + 0.5 * Math.max(0, xExp)) - (int - 75) / 500, 0, 0.3);
const deokureP = tm => 0.04 + Math.max(0, tm - 70) * 0.001;
// ペースの平均（前半3Fの残差の、クラスと頭数による分）
function paceMean(rc, N) {
  const P = PACE[rc.sf] || PACE['芝'];
  return (rc.cls === 'shinba' ? P.shinba : isGraded(rc) ? P.graded : rc.cls === 'op' ? P.op : 0) + (N <= 10 ? P.small : N >= 15 ? P.big : 0);
}
// 位置×ペースの補正の表を、x（−1ハイ〜+1スロー）で補間
function posSt(sf, x) {
  const T = POS_ST[sf] || POS_ST['芝'], a = x < 0 ? T.H : T.S, t = Math.abs(x);
  return T.M.map((m, i) => m + (a[i] - m) * t);
}
const paceLabel = (sf, dF3) => dF3 <= (sf === 'ダ' ? -0.33 : -0.32) ? 'ハイ' : dF3 >= (sf === 'ダ' ? 0.30 : 0.31) ? 'スロー' : '平均';
// 前半3F・上がり3Fの基準（距離で補間）
function f3l3Base(sf, d) {
  const T = F3L3[sf] || F3L3['芝'];
  if (d <= T[0][0]) return [T[0][1], T[0][2]];
  for (let i = 1; i < T.length; i++) if (d <= T[i][0]) { const [d0, f0, l0] = T[i - 1], [d1, f1, l1] = T[i], t = (d - d0) / (d1 - d0); return [f0 + (f1 - f0) * t, l0 + (l1 - l0) * t]; }
  return [T[T.length - 1][1], T[T.length - 1][2]];
}
// 最後の直線の長さから、差し・追込の効きの倍率
function straightMul(rc) {
  const { v, d } = courseInfo(rc.venue, rc.sf, rc.dist, rc.lay), lp = v.loops && v.loops[d.lp];
  const L = lp ? lp[1] : 350;
  return clamp(1 - (L - 350) / 600, 0.6, 1.2);
}

// 出走登録の印に足す、自分の馬のその日の見込み（斤量・朝の馬場・見えているコース適性・掛かりと出遅れ・厩舎の仕上げと得手）。
// going: false は馬場を入れない（先の週の予定。馬場と天気はまだ分からず、休み明けかどうかも決まっていない）
function dayAdj(h, rc, going = true) {
  const k = kappa(rc.dist), e = entryWeight(h, rc);
  // 相手の（規定の斤量からの）ずれの平均。ハンデは相手の平均の強さ、別定は相手にも加増のある馬がいる分
  let oppOff = 0;
  if (e.hc) { const ref = hcRef(rc), R = h.hr ?? effRating(h, rc), top = Math.max(ref, R); oppOff = hcTopBase(rc) + clamp(round05((top - ref) / k), -1.5, 2) - 58 - HC_ALPHA * (top - rc.str) / k; }
  else if (wtRule(rc)) oppOff = 0.35;
  const wt = -k * ((e.w - e.wstd) - oppOff);
  const lam = going ? GOING_LAMBDA[rc.sf][morningGoing(rc)] : 0, m = dayOfHorse(h, going);
  const gd = (going ? goingShift(h, rc.sf, lam) + (h.mudSeen ? (rc.sf === '芝' ? 2.0 : 1.2) * lam * mudOf(h) : 0) : 0) + caFitOf(m.ca, courseFeat(rc));
  const kk = m.kk * (0.6 + 0.4 * rc.dist / 2000) - m.dk;
  // 厩舎の持ち味（仕上げは自分の馬だけ）と、今週の仕上がり（休み明け）。自分の馬は厩舎の見立てから見込む調子も
  const tr = trDay(m.fx, rc, going && h.lastW != null ? m.now - h.lastW : null, m.fin) + (going ? m.lay : 0);
  return wt + gd + kk + tr;   // レース選びの見込みの尺度（当日の要素を LUCK.k 倍しない。races.js の winP）
}
// dayAdj の馬ごとに決まる分（まとめて計る間は覚える。ability.js の calcBatch）: 掛かり・出遅れ、厩舎の持ち味と仕上げ、休み明けと調子、見えているコース適性
function dayOfHorse(h, going) {
  const c = calcOf(h);
  let m = c && c.day;
  if (!m || m.tr !== h.tr) {
    const own = !!(S && S.horses[h.id]), now = absWeek();
    m = { tr: h.tr, own, now, kk: -kakariP(h.tm, h.g[5], 0) * 4, dk: deokureP(h.tm) * 1.0, fx: trFxOf(h), fin: own ? finOf(h) : 0, lay: undefined,
      ca: caOf(h).map((v, i) => caSeen(h, i) ? CA_K[i] * v : null) };
    if (c) c.day = m;
  }
  if (going && m.lay === undefined) m.lay = layAdj(h, m.now) + (m.own ? condExp(h, m.now) : 0);
  return m;
}
const caFitOf = (cv, f) => { let a = 0; for (let i = 0; i < cv.length; i++) a += cv[i] === null ? 0 : cv[i] * f[i]; return a; };
