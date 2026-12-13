// レーティング（ポンド）。JRA の「JPN サラブレッドランキング」と世界の「ロンジン・ワールドベストレースホースランキング」と同じ数え方
// 1走ごと: オープン・リステッド・重賞（交流重賞・海外の大レースも）で、GⅠは完走した全馬、ほかは4着までに付く（実際と同じ。条件戦は付かない）
//   値 ＝ 113 ＋ 0.7 ×（その日の走り PF − 牝馬の減量の分 − 81）× 1.33（entry.js の RATING_LBS。GⅠの相手の基準 81点 ≒ 113ポンド。0.7 は lbsOf）
//   PF は規定の斤量との差を抜いた力（races.js の runField）。ゲームでは年齢の減量は釣り合いの分として走りに効かないので、PF は年齢の減量を直したあとの物差し。
//   3歳と古馬はそのまま比べられる。牝馬の減量は当日の力に入る（ability.js の sexAdj）ので、実際の数え方（減量を直さない）に合わせてそのレースの減量の分を引き、
//   2kg で約4ポンド低く出る（出走馬の決定では4ポンド足して並べる。entry.js）
// いまのレーティング（ratingOf。出走馬の決定と画面）: そのレースの週までの52週に得た最高値（JRA の「過去1年間のオープン競走で得たレーティング」）。
//   数え始めの1年は、ハンデキャッパーの見立て h.hr からの値とのよいほう（ratingOf）
// 年の表（成績の「レーティング」）: その年に得た最高値を、年齢（2歳・3歳・4歳以上）・芝ダート・距離の区分（S・M・I・L・E）ごとに。
//   日本（JPN）は100以上。日本の馬は海外のレースも、外国の馬は日本のレースだけ。世界は115以上で、どこのレースも
'use strict';

const RT = {
  top: 4,          // GⅠ以外は4着まで
  k: 0.7,          // 113ポンドからの差の倍率（lbsOf。実際の JPN の幅に合わせる）
  fAllow: 2,       // 牝馬の減量（kg）。名前のない申込馬（entry.js）の牝馬の値はこの分を引く（実際と同じく約4ポンド低く出る）。走った馬はそのレースの減量（ability.js の fAllowKg）
  fillUp: 3.5,     // 名前のない申込馬（entry.js の entryFillers）の値に足す点: 名前のある馬の値は52週の最高（良い日の走り）なので、ふだんの力より高い
  keepWeeks: 104,  // 馬ごとの値（h.rt）を残す週
  past: 52,        // いまのレーティングは過去52週の最高
  jpn: 100, world: 115,   // 年の表に載る下限
  keepTop: 30,     // 過去の年に残す行（年齢・芝ダートの組ごと。日本と世界、牡牝合わせてと牝馬だけ、それぞれ。自分の馬は全部）
  oldYears: 10, keepOld: 5,   // 10年より前の年は上位5頭だけ（保存を軽くする）
  bands: [[1300, 'S'], [1899, 'M'], [2100, 'I'], [2700, 'L'], [Infinity, 'E']],
};
const RT_BANDS = RT.bands.map(b => b[1]);
const RT_AGES = [['2', '2歳'], ['3', '3歳'], ['4', '4歳以上']];
const RT_SFS = [['芝', '芝'], ['ダ', 'ダート']];
const rtBand = d => RT.bands.find(([x]) => d <= x)[1];
const rtAgeKey = a => a <= 2 ? '2' : a === 3 ? '3' : '4';
const rtSf = rc => rc.sf === '芝' ? '芝' : 'ダ';
// 点 → ポンド。113ポンドからの差を RT.k 倍にする: ゲームの走りの振れ（σ 約3.4点）は実際の着差より大きく、そのままだと年の最高値が上に振れる
// （1年走らせて、GⅠの勝ち馬の中央値 123・4歳以上の芝の最高 135。実際の2025年度の JPN は約120・125）。2歳・3歳・古馬で同じずれなので一律に縮める
const lbsOf = pts => Math.round(RATING_LBS.lbs + RT.k * (pts - RATING_LBS.at) * RATING_LBS.perPt);
// 日本で調教されている馬か（自分の馬・JRA のライバル・地方の馬）。海外の地域の馬は外国馬
const rtForeign = h => !!(h && h.rg && h.rg !== 'nar');

// 1走のレーティング（付かないときは null）。age: そのレースのときの年齢
function raceRating(rc, rn, pos) {
  // PFr: 着順に沿うように抑えた見立て（races.js の runField）。前の版の結果は PF
  const pf = rn.PFr ?? rn.PF;
  if (!pos || rc.cls !== 'op' || (!isG1(rc) && pos > RT.top) || pf == null) return null;
  // ゲームでは3歳・4歳の減量は釣り合いの分として走りに効かない（効くのは規定の斤量との差だけ。races.js の makeField の wt）。
  // そのため PF は年齢の減量を直したあとの物差しで、3歳と古馬はそのまま比べられる（足さない）。牝馬の減量は当日の力に入っている（ability.js の sexAdj）ので、
  // 実際の数え方（減量を直さない）に合わせて、そのレースの牝馬の減量（ふつう2kg、2歳は9月まで0・10月から1kg）の分を引く
  return lbsOf(pf - (rn.sx === 'F' ? fAllowKg(rn.age ?? 4, rc) * kappa(rc.dist) : 0));
}

// いまのレーティング: now（そのレースの週。先の週の見込みにはその週を渡す）までの52週に得た最高値。
// 1走ごとの値を数え始めてから52週（新しいゲームは始めた週から、前のセーブは読み込んだ週から。S.rtFrom）は、まだ値のそろわない馬があるので、
// ハンデキャッパーの見立て（h.hr。走りの移動平均）からの値とのよいほう（オープン馬だけ）。そのあとは得た値だけ（JRA と同じく、得ていなければ付かない）
const rtFrom = () => S.rtFrom ?? (S.start ? S.start.y * WEEKS.length + S.start.wk : 0);
function ratingOf(h, now = absWeek()) {
  let best = null;
  if (h.rt) for (const [w, v] of h.rt) if (w <= now && now - w <= RT.past && (best == null || v > best)) best = v;
  if (now - rtFrom() < RT.past && horseLevel(h) >= 4 && h.hr != null) { const v = lbsOf(h.hr); if (best == null || v > best) best = v; }
  return best;
}
// いまのレーティングのもとになったレース（画面の説明）: [週, 値, レース名]。見立てからの値のときは null
function ratingSrc(h, now = absWeek()) {
  let b = null;
  if (h.rt) for (const e of h.rt) if (e[0] <= now && now - e[0] <= RT.past && (!b || e[1] > b[1])) b = e;
  return b && b[1] === ratingOf(h, now) ? b : null;
}

// 1走の記録（自分の馬は races.js の applyResult、ライバルは rivals.js の rvRecord から）。馬の値と、年の表を書く
function rtNote(h, rc, rn, pos) {
  const v = raceRating(rc, rn, pos); if (v == null) return null;
  const now = absWeek();
  h.rt = [...(h.rt || []).filter(([w]) => now - w <= RT.keepWeeks), [now, v, rc.nm]];
  rtYearAdd(h, rc, v);
  return v;
}

// ---- 年の表（S.rt。年末に S.rtH へ） ----
// S.rt = { y, h: { 馬の id: 行 } }。行 = { n: ゲームの名前, r: 実名, sx, gl: せん馬, by, o: 所属, f: 外国馬, c: { '芝M': [値, レース名, 海外か] }, j: 外国馬の日本のレースだけの c }
// 自分の馬の行（走ったときに自分の馬だった。あとでライバルから迎えた牝馬などは入らない）
const RT_OWN = 'JRA（自分の馬）', rtMine = e => e.o === RT_OWN;
function rtOrg(h) {
  if (S.horses[h.id] === h) return RT_OWN;
  if (!h.rg) return 'JRA';
  return h.rg === 'nar' ? `地方（${h.blk}）` : h.blk;
}
function rtYearAdd(h, rc, v) {
  if (!S.rt || S.rt.y !== S.year) S.rt = { y: S.year, h: {} };
  // 同じ id の別の馬（ライバルの世界を作り直したとき）の行は書き直す
  const same = x => x && x.by === h.by && x.sx === h.sx;
  if (!same(S.rt.h[h.id])) S.rt.h[h.id] = { n: h.nm0 || h.nm, r: h.rn || null, sx: h.sx, gl: h.gel ? 1 : 0, by: h.by, o: rtOrg(h), f: rtForeign(h) ? 1 : 0, c: {} };
  const e = S.rt.h[h.id], k = rtSf(rc) + rtBand(rc.dist), put = m => { if (!m[k] || v > m[k][0]) m[k] = [v, rc.nm, rc.abroad ? 1 : 0]; };
  put(e.c);
  if (e.f && !rc.abroad) put(e.j ||= {});
}
// 残す行: 表ごと（日本・世界 × 年齢 × 芝ダ × 牡牝合わせて・牝馬だけ）の上位 n 頭と、自分の馬
function rtKeep(t, n) {
  const keep = new Set(), rows = {};
  for (const sc of ['jpn', 'world']) for (const [a] of RT_AGES) for (const [sf] of RT_SFS) for (const fm of [false, true]) for (const r of rtRows(t, { sc, a, sf, fm }).slice(0, n)) keep.add(r.id);
  for (const [id, e] of Object.entries(t.h)) if (keep.has(id) || rtMine(e)) rows[id] = e;
  return rows;
}
// 年を閉じる（season.js の nextWeek。リーディングの ldClose の隣、ライバルが引退する newYear の前）。
// 過去の年は表ごとの上位30頭、10年より前は上位5頭にして、保存が年とともに増え続けないようにする
function rtClose() {
  const t = S.rt && S.rt.y === S.year ? S.rt : null;
  if (t) (S.rtH ||= []).push({ y: S.year, h: rtKeep(t, RT.keepTop), ...(rtFrom() > S.year * WEEKS.length ? { from: rtFrom() } : {}) });
  for (const o of S.rtH || []) if (S.year - o.y >= RT.oldYears && !o.thin) { o.h = rtKeep(o, RT.keepOld); o.thin = 1; }
  S.rt = { y: S.year + 1, h: {} };
}
// 表の行: 条件（sc: 'jpn' | 'world'、a: 年齢の組、sf: 芝ダ、fm: 牝馬だけ）に合う馬を、その組の最高値の順に
// 行 = { id, e, b: { S: [値, レース名, 海外か], ... }, best, bk: 最高の区分 }
function rtRows(t, { sc = 'jpn', a = '4', sf = '芝', fm = false } = {}) {
  const min = sc === 'world' ? RT.world : RT.jpn, out = [];
  for (const [id, e] of Object.entries(t.h || {})) {
    if (rtAgeKey(t.y - e.by) !== a || (fm && e.sx !== 'F')) continue;
    const m = sc === 'jpn' && e.f ? e.j || {} : e.c, b = {};
    let best = null, bk = null;
    for (const k of RT_BANDS) { const x = m[sf + k]; if (x) { b[k] = x; if (best == null || x[0] > best) { best = x[0]; bk = k; } } }
    if (best != null && best >= min) out.push({ id, e, b, best, bk });
  }
  return out.sort((x, y) => y.best - x.best || (x.e.n < y.e.n ? -1 : 1));
}
const rtName = e => S.ui && S.ui.realNm && e.r ? e.r : e.n;
// 表の年: 今年（S.rt）と過去の年（S.rtH）
const rtYears = () => [S.year, ...(S.rtH || []).map(t => t.y).filter(y => y !== S.year).sort((a, b) => b - a)];
const rtTable = y => y === S.year ? (S.rt && S.rt.y === S.year ? S.rt : { y, h: {} }) : (S.rtH || []).find(t => t.y === y) || { y, h: {} };
