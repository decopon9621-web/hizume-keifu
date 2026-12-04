// レースを探す（ローテーションを組むため）。今週から1年先までの番組を条件で絞り、馬を選べば、その馬が出られるか・見込み・出られる見込み・
// 今の予定とのつながり（前後の予定からの間隔・疲労・放牧・夏休み）を見る。画面は js/ui/search.js、仕組みは docs/mechanics.md「レースを探す」
'use strict';

// 絞り込みの初めの値（S.ui.rs に持つ）。q: レース名、g: 格・クラス（空は全部）、sf: 芝・ダ、dmin・dmax: 距離、v: 競馬場（'JRA'・'nar'・'abroad' か場の名前）、
// m1・m2: 月（0は指定なし。m1 > m2 なら年をまたぐ）、age: 年齢の条件、sex: 'F' 牝馬限定・'open' 牝馬限定を除く、hid: 馬、fit: その馬が出られるレースだけ、
// sort: 'date'・'prize'・'value'（調教師の見る値打ち）、n: 出す件数
const RS_DEF = { q: '', g: [], sf: '', dmin: 0, dmax: 0, v: '', m1: 0, m2: 0, age: '', sex: '', hid: '', fit: true, sort: 'date', n: 40 };
const rsOf = () => (S.ui.rs = { ...RS_DEF, ...(S.ui.rs || {}) });
// 格・クラスの区分（絞り込みのボタン）。地方の交流重賞の JpnI〜III は G1〜G3 に入れる
const RS_GRADES = [['G1', 'G1'], ['G2', 'G2'], ['G3', 'G3'], ['L', 'L'], ['op', 'OP'], ['c3', '3勝'], ['c2', '2勝'], ['c1', '1勝'], ['mishori', '未勝利'], ['shinba', '新馬']];
const rsGrade = p => p.g ? (isG1(p) ? 'G1' : p.g === 'G2' || p.g === 'Jpn2' ? 'G2' : p.g === 'G3' || p.g === 'Jpn3' ? 'G3' : p.g === 'L' ? 'L' : 'op') : p.cls;
const RS_DISTS = [1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 3000, 3600];
const rsVenueOK = (p, v) => !v || (v === 'JRA' ? !p.extra : v === 'nar' ? !!p.nar : v === 'abroad' ? !!p.abroad : p.venue === v);

// 条件に合うレース（今週から52週。過ぎた週は来年の分）。[{ p, k: 何週先, w: 通しの週, a: その週の馬の年齢 }]。並べ方は sort
function raceSearch(f = rsOf()) {
  const h = f.hid ? S.horses[f.hid] : null, now = absWeek(), q = (f.q || '').trim(), gs = new Set(f.g || []), out = [];
  const monthOK = m => !f.m1 && !f.m2 ? true : f.m1 && f.m2 ? (f.m1 <= f.m2 ? m >= f.m1 && m <= f.m2 : m >= f.m1 || m <= f.m2) : m === (f.m1 || f.m2);
  for (let k = 0; k < WEEKS.length; k++) {
    const s = S.week + k, wk = s % WEEKS.length, W = WEEKS[wk];
    if (!monthOK(W.m)) continue;
    const a = h ? ageOf(h) + Math.floor(s / WEEKS.length) : null;
    for (const p of WEEK_RACES[wk]) {
      if (q && !p.nm.includes(q)) continue;
      if (gs.size && !gs.has(rsGrade(p))) continue;
      if (f.sf && p.sf !== f.sf) continue;
      if ((f.dmin && p.dist < f.dmin) || (f.dmax && p.dist > f.dmax)) continue;
      if (!rsVenueOK(p, f.v)) continue;
      if (f.age && p.age !== f.age) continue;
      if (f.sex === 'F' ? p.sex !== 'F' : f.sex === 'open' ? !!p.sex : false) continue;
      if (h && f.fit && (a < 2 || a >= 8 || (a === 2 && W.m < 6) || !canEnter(h, p, a))) continue;
      out.push({ p, k, w: now + k, a });
    }
  }
  if (f.sort === 'prize') out.sort((x, y) => y.p.prize - x.p.prize || x.k - y.k);
  else if (f.sort === 'value' && h) { for (const x of out) x.v = rsValue(h, x).v; out.sort((x, y) => y.v - x.v || x.k - y.k); }
  else out.sort((x, y) => x.k - y.k || x.p.md.localeCompare(y.p.md) || x.p.venue.localeCompare(y.p.venue) || x.p.r - y.p.r);
  return out;
}

// その馬から見たレースの見込みと値打ち（ローテーションと同じ計り方。今週は当日の見込み、先の週は年齢と月の成長で）
function rsValue(h, x) {
  if (x.mv) return x.mv;
  const rc = raceOf(x.p), W = rotWeek(h, absWeek(), x.k), o = x.k ? null : evOf(h, rc), margin = x.k ? rotMargin(h, rc, W) : o.margin;
  // mk: 画面の印の見込み（races.js の markMargin と同じく、名前のない馬の強さの水準をいまの散らばりに合わせる）
  const mk = margin - markAdj(rc, x.k ? Math.max(rc.str + fieldMax(rc.field), rivalBar(rc, W.w)) : o.bar);
  return (x.mv = { margin, mk, v: planVal(h, rc, margin, horseLevel(h, W.a)) });
}

// 今の予定とのつながり: 前の出走（前走か予定）と次の予定からの間隔、そのレースの週の疲労の見込み（予定どおりに走ったとき）、
// 次の予定に疲れが残るか、続けての出走（放牧）、夏休み、故障の療養、同じ週の予定
function rsFit(h, x) {
  const now = absWeek(), w = x.w, p = x.p;
  const runs = horseRuns(h).filter(r => r.p.id !== p.id || r.w !== w).map(r => ({ w: r.w, p: r.p, pin: r.pin }));
  const same = runs.find(r => r.w === w) || null;
  const before = runs.filter(r => r.w < w), prev = before.length ? before[before.length - 1] : h.lastW != null ? { w: h.lastW, p: null, past: true } : null;
  const next = runs.find(r => r.w > w) || null;
  // 疲労: 今週から、予定どおりに走ったときの、そのレースの週の疲労（同じ週の予定はこのレースに替える）
  let f = h.fat;
  for (let t = now; t < w; t++) { const r = runs.find(z => z.w === t); f = r ? fatAfter(f, raceOf(r.p), h) : Math.max(0, f - 8); }
  let fn = null;
  if (next) { fn = fatAfter(f, raceOf(p), h); for (let t = w + 1; t < next.w; t++) fn = Math.max(0, fn - 8); }
  // 続けての出走: 走った週（記録）と予定のうちこのレースより前のもの
  const ws = [...(h.runs || (h.lastW != null ? [h.lastW] : [])), ...before.map(r => r.w)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
  let chain = 0;
  if (ws.length && w - ws[ws.length - 1] < BREAK_W) { chain = 1; for (let i = ws.length - 1; i > 0 && ws[i] - ws[i - 1] < BREAK_W; i--) chain++; }
  return {
    prev, next, same, f: Math.round(f), lim: fatLimit(p), fn: fn == null ? null : Math.round(fn),
    ivPrev: prev ? w - prev.w - 1 : null, ivNext: next ? next.w - w - 1 : null,
    tired: f > fatLimit(p), nextTired: !!next && fn > fatLimit(next.p), brk: chain >= loadMax(h),
    summer: summerRest(h, p), inj: !!(h.injW && h.injW > w), pinned: !!(h.rot && h.rot.pins[w] === p.id),
    planned: horseRuns(h).some(r => r.w === w && r.p.id === p.id),
  };
}

// 出られる見込み（ローテーションと同じ entryChance。出走馬の決定の規則で、今週は申込予定のライバルも入れる）と、その言い方（chanceText）
function rsChance(h, x) {
  if (!x.ce) x.ce = rotChance(h, x.p, x.w);
  return { p: x.ce.p, ...chanceText(x.ce, x.p, x.w) };
}

// そのレースに出られるライバル（強い順）。今週は申込予定（想定）、先の週はまだ申込が分からないので、出られる馬の中で当日の力の高い馬
function rsRivals(x, n = 5) {
  const rc = raceOf(x.p);
  if (!x.k && S.rv) return { plan: true, list: rvPlanOf(x.p.id).map(r => [r, effRating(r, rc)]).sort((a, b) => b[1] - a[1]).slice(0, n) };
  const yr = Math.floor((S.week + x.k) / WEEKS.length);
  const list = rvActive().filter(r => { const a = ageOf(r) + yr; return a >= 2 && !(r.injW && r.injW > x.w) && rvCanEnter(r, x.p, a); })
    .map(r => [r, effRating(r, rc)]).sort((a, b) => b[1] - a[1]).slice(0, n);
  return { plan: false, list };
}
