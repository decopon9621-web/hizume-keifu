// 騎手・調教師・馬主と馬体重。人はすべて架空で、ゲームの種と年から毎回同じ顔ぶれを作る（名簿はセーブに持たない）。
// 数値の根拠は js/data/people.js と docs/design/people.md（2026年のJRAの実際の結果を tools/people で測ったもの）
'use strict';

const PP_Y0 = 2027;   // 最初の名簿の年（2026年の実際の顔ぶれの形で作る）
// 実際の点 → ゲームの点。ゲームの当日の運（3.4点）は実際（7.4点）の半分ほどなので、騎手の腕の差と馬体重の効き目も同じ割合で縮める
// （騎手はリーディングの勝率で確かめる）
const PT_SCALE = 0.46;
// 騎手を選ぶときの、格の高いレースほど上位騎手が集まる強さ（一般競走 0 〜 G1）と、乗る馬との組み合わせの揺れ、同じ所属の厩舎の馬を選ぶ強さ
const JK_GATHER = { gen: 0, sp: 0.4, op: 0.8, g3: 1.6, g1: 2.6 };
const JK_MATCH = { horse: 1.4, jockey: 1.3, block: 1.1 };
// 上位の騎手が、その日のいちばん大きなレースのある場へ行く強さ（勝ち数の上位10人がその場で乗る割合 59% に合わせる）
const JK_GO_BIG = 5;
// 依頼を受ける馬: 昨年のリーディング上位10人は印が○以上、11〜30位は▲以上の馬だけ
const JK_TIER = [[10, 0, '○'], [30, -3, '▲']];

const ppU = (...k) => hashU(S ? S.seed || 1 : 1, 'pp', ...k);
const ppN = (...k) => hashN(S ? S.seed || 1 : 1, 'pp', ...k);
// 表を線でつなぐ（x は昇順）。騎手の形は順位の対数でつなぐ
function lerpRows(tab, x, col, xf = v => v) {
  if (x <= tab[0][0]) return tab[0][col];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const a = tab[i - 1], b = tab[i], t = (xf(x) - xf(a[0])) / (xf(b[0]) - xf(a[0])); return a[col] + (b[col] - a[col]) * t; }
  return tab[tab.length - 1][col];
}
const jkCurve = (rank, col) => lerpRows(JK_CURVE, rank, col, Math.log);

// ---- 名簿（年ごとに作り、覚えておく） ----
const PP_CACHE = new Map();
function ppWorld() {
  const key = S ? S.seed || 1 : 1;
  let w = PP_CACHE.get(key);
  if (!w) { if (PP_CACHE.size > 4) PP_CACHE.clear(); w = { years: new Map(), used: new Set(), nid: { j: 0, t: 0 } }; PP_CACHE.set(key, w); w.ow = owBuild(w); w.loc = locBuild(w); }   // 馬主を先に作る（名前を先に取る）
  return w;
}
// 重ならない名前（姓 名）。馬主の個人の名前とも重ならないようにする
function ppName(w, sx, key) {
  for (let i = 0; i < 80; i++) {
    const g = sx === 'F' ? PP_GF : PP_GM, nm = PP_SUR[Math.floor(ppU(key, 's', i) * PP_SUR.length)] + ' ' + g[Math.floor(ppU(key, 'g', i) * g.length)];
    if (!w.used.has(nm)) { w.used.add(nm); return nm; }
  }
  return PP_SUR[0] + ' ' + key;
}
// 表に出す短い名前: 名字。同じ名字がいれば名前の1文字目を足す
function ppAbbrev(list) {
  const n = new Map(); for (const p of list) { const s = p.nm.split(' ')[0]; n.set(s, (n.get(s) || 0) + 1); }
  for (const p of list) { const [s, g] = p.nm.split(' '); p.ab = n.get(s) > 1 ? s + g[0] : s; }
}

// 最初の年の騎手: 2026年の勝ち数の順位の形に、印のある騎手（見習・女性）を混ぜる
function jkSeed(w) {
  const marks = [];   // [印, 性, 順位の範囲]
  const put = (mk, sx, lo, hi, n) => { for (let i = 0; i < n; i++) marks.push([mk, sx, lo, hi]); };
  put('☆', 'M', 15, 60, 3); put('△', 'M', 25, 80, 3); put('▲', 'M', 19, 130, 13); put('▲', 'F', 40, 110, 1); put('★', 'F', 40, 120, 2); put('◇', 'F', 40, 110, 3);
  const slot = new Map();
  marks.forEach((m, i) => { for (let k = 0; k < 40; k++) { const r = m[2] + Math.floor(ppU('mk', i, k) * (m[3] - m[2] + 1)); if (!slot.has(r)) { slot.set(r, m); break; } } });
  const out = [];
  for (let r = 1; r <= JK_N; r++) {
    const m = slot.get(r), id = 'j' + (++w.nid.j), sx = m ? m[1] : 'M';
    let age, dy, cw, sk;
    if (m && m[0] !== '◇') {
      // 見習: ▲は1〜2年目、△は2〜3年目、☆は3〜4年目。勝ち数は印の範囲の中
      const yrs = m[0] === '▲' ? (m[1] === 'F' ? 3 : 1 + Math.floor(ppU(id, 'y') * 2)) : m[0] === '△' ? 2 + Math.floor(ppU(id, 'y') * 2) : m[0] === '★' ? 1 + Math.floor(ppU(id, 'y') * 2) : 3 + Math.floor(ppU(id, 'y') * 2);
      dy = PP_Y0 - yrs; age = 18 + yrs + Math.floor(ppU(id, 'a') * 2);
      const [lo, hi] = m[0] === '▲' ? (m[1] === 'F' ? [51, 90] : [3, 28]) : m[0] === '△' ? [31, 48] : m[0] === '☆' ? [51, 95] : [5, 45];
      cw = lo + Math.floor(ppU(id, 'w') * (hi - lo + 1));
      sk = JK_MARK_NET[m[0]] + 0.5 * ppN(id, 'sk');
    } else {
      age = clamp(Math.round(24 + 14 * ppU(id, 'a') + (r <= 30 ? 8 : 0) + 6 * ppN(id, 'a2')), 22, 58); dy = PP_Y0 - (age - 19);
      cw = Math.round(clamp(jkCurve(r, 2) / 100 * jkCurve(r, 1) / 100 * 45000 * (age - 19) * 0.8, 120, 4500));
      sk = m ? JK_MARK_NET['◇'] + 0.5 * ppN(id, 'sk') : jkCurve(r, 3) + 0.6 * ppN(id, 'sk');
    }
    out.push({ id, nm: ppName(w, sx, id), sx, blk: ppU(id, 'b') < 0.505 ? '栗東' : '美浦', by: PP_Y0 - age, dy, cw, sk, pot: sk + (age < 26 ? 1 + 0.8 * ppN(id, 'pot') : 0), r0: r });
  }
  return out;
}
// 最初の年の調教師: 所属ごとの人数、厩舎の大きさ（走らせる馬の数）と強さ q
function trSeed(w) {
  const out = [];
  for (const blk of ['美浦', '栗東']) for (let i = 0; i < TR_N[blk]; i++) {
    const id = 't' + (++w.nid.t), age = 38 + Math.floor(ppU(id, 'a') * 32);
    out.push({ id, nm: ppName(w, ppU(id, 'sx') < 0.03 ? 'F' : 'M', id), blk, by: PP_Y0 - age, q: ppN(id, 'q'), sz: Math.round(clamp(60 + 9 * ppN(id, 'sz'), 40, 80)) });
  }
  return out;
}

// その年の騎手の格: 立場（腕。見習は減量があるぶん依頼が多い）の順位から、騎乗の多さ・乗る馬の強さ・その年の見込みの成績
function jkRank(list, Y) {
  const st = j => j.sk + (jkApp(j, Y) ? 2.2 : 0) + 0.3 * ppN(Y, j.id, 'st');
  const sorted = [...list].sort((a, b) => (b.r0 && Y === PP_Y0 ? -b.r0 : st(b)) - (a.r0 && Y === PP_Y0 ? -a.r0 : st(a)));
  sorted.forEach((j, i) => {
    const r = i + 1, app = jkApp(j, Y);
    j.r = r; j.vol = jkCurve(r, 1); j.q = jkCurve(r, 4) - (app ? 0.25 : 0);
    j.pres = lerpRows(JK_PRESENT, r, 1);
    j.ew = j.vol / 100 * 45000 * jkCurve(r, 2) / 100 * (app ? 0.75 : 1);   // その年の勝ち数の見込み
  });
}
// 見習か（免許から5年未満で100勝以下）。勝ち数はその年の初めの通算に、その週までの見込みを足したもの
const jkWinsAt = (j, Y, wk = 0) => j.cw + (j.ew || 0) * wk / WEEKS.length;
const jkApp = (j, Y, wk = 0) => Y - j.dy < 5 && jkWinsAt(j, Y, wk) <= 100;
// 減量の印と重さ（特別競走・ハンデ戦・地方・海外にはない）
function jkAllow(j, rc, Y = S.year, wk = S.week) {
  if (!j || !rc || rc.extra || rc.wt === 'ハンデ' || !isGeneralRace(rc)) return null;
  if (jkApp(j, Y, wk)) { const w = jkWinsAt(j, Y, wk), row = JK_ALLOW[j.sx === 'F' ? 'F' : 'M'].find(([n]) => w <= n); return row ? { mk: row[1], kg: row[2] } : null; }
  return j.sx === 'F' ? { mk: JK_ALLOW.Fvet[0], kg: JK_ALLOW.Fvet[1] } : null;
}
// 1年進める: 通算の勝ち数、腕の伸びと衰え、引退、新人（3月に免許）。調教師は70歳の定年と新規開業
function ppStep(w, prev, Y) {
  const P = Y - 1;
  const jk = [];
  for (const j0 of prev.jk) {
    const age = Y - j0.by, rec = { n: Math.round(j0.vol / 100 * 45000 * (1 + 0.08 * ppN(P, j0.id, 'n'))), w: 0 };
    rec.w = Math.max(0, Math.round(j0.ew * (1 + 0.12 * ppN(P, j0.id, 'w'))));
    const pRet = age < 40 ? 0.01 : age < 48 ? 0.05 : age < 54 ? 0.18 : 0.5;
    if (ppU(Y, j0.id, 'ret') < pRet + (j0.r > 110 && age > 30 ? 0.15 : 0)) continue;
    const yrs = Y - j0.dy, dsk = yrs < 8 ? 0.25 * (j0.pot - j0.sk) : age >= 46 ? -0.2 : 0;
    jk.push({ ...j0, cw: j0.cw + rec.w, sk: clamp(j0.sk + dsk + 0.25 * ppN(Y, j0.id, 'd'), -4, 8), last: rec });
  }
  // 新人: 毎年7人前後（名簿が130人ほどに保たれるよう、引退が多い年は増やす）
  const nNew = clamp(JK_N - jk.length, 4, 11);
  for (let i = 0; i < nNew; i++) {
    const id = 'j' + (++w.nid.j), sx = ppU(id, 'sx') < 0.1 ? 'F' : 'M', sk = -2.0 + 0.5 * ppN(id, 'sk');
    jk.push({ id, nm: ppName(w, sx, id), sx, blk: ppU(id, 'b') < 0.5 ? '栗東' : '美浦', by: Y - 18 - Math.floor(ppU(id, 'a') * 2), dy: Y, cw: 0, sk, pot: sk + 2.2 + 1.0 * ppN(id, 'pot'), last: null });
  }
  const tr = [];
  for (const t0 of prev.tr) {
    const runs = Math.round(t0.sz * 3.9 * (1 + 0.08 * ppN(P, t0.id, 'n'))), last = { n: runs, w: Math.round(runs * trRate(t0) * (1 + 0.15 * ppN(P, t0.id, 'w'))) };
    if (Y - t0.by >= TR_AGE_MAX) continue;
    tr.push({ ...t0, q: clamp(t0.q + 0.15 * ppN(Y, t0.id, 'q'), -3, 3), last, fx: null });   // 持ち味の仕上げは q から作り直す
  }
  for (const blk of ['美浦', '栗東']) for (let n = tr.filter(t => t.blk === blk).length; n < TR_N[blk]; n++) {
    const id = 't' + (++w.nid.t);
    tr.push({ id, nm: ppName(w, ppU(id, 'sx') < 0.05 ? 'F' : 'M', id), blk, by: Y - 38 - Math.floor(ppU(id, 'a') * 12), q: -0.2 + 0.8 * ppN(id, 'q'), sz: Math.round(clamp(52 + 8 * ppN(id, 'sz'), 40, 75)), last: null, open: Y });
  }
  return { jk, tr };
}
// 調教師の勝率（厩舎の強さから。全体で7.3%、上位10人で13%ほど）
const trRate = t => 0.066 * Math.exp(0.35 * t.q);
// その年の名簿（騎手と調教師）。前の年の成績からリーディングの順位を付ける
function ppYear(Y = S ? S.year : PP_Y0) {
  const w = ppWorld();
  Y = Math.max(PP_Y0, Y);
  if (w.years.has(Y)) return w.years.get(Y);
  let y;
  if (Y === PP_Y0) {
    const jk = jkSeed(w), tr = trSeed(w);
    jkRank(jk, Y);
    // 最初の年の「昨年」（2026年）の成績も、同じ形から作る
    for (const j of jk) { j.last = { n: Math.round(j.vol / 100 * 45000 * (1 + 0.08 * ppN(2026, j.id, 'n'))), w: 0 }; j.last.w = Math.max(0, Math.round(j.ew * (1 + 0.12 * ppN(2026, j.id, 'w')))); }
    for (const t of tr) { const n = Math.round(t.sz * 3.9); t.last = { n, w: Math.round(n * trRate(t) * (1 + 0.15 * ppN(2026, t.id, 'w'))) }; }
    y = { jk, tr };
  } else {
    y = ppStep(w, ppYear(Y - 1), Y);
    jkRank(y.jk, Y);
  }
  for (const list of [y.jk, y.tr]) {
    const by = [...list].sort((a, b) => (b.last ? b.last.w : -1) - (a.last ? a.last.w : -1));
    by.forEach((p, i) => { p.lead = p.last ? i + 1 : null; });
  }
  ppAbbrev(y.jk); ppAbbrev(y.tr);
  y.jkById = new Map(y.jk.map(j => [j.id, j])); y.trById = new Map(y.tr.map(t => [t.id, t]));
  y.pools = new Map();
  w.years.set(Y, y);
  // 名簿は前の年から順に作るので消さない（消して作り直すと番号がずれる）。開催日ごとの顔ぶれなどの覚えだけ、古い年の分を捨てる
  for (const [k, o] of w.years) if (k < Y - 1) { o.pools = new Map(); o.trCum = null; }
  return y;
}
const jkGet = id => id ? ppYear().jkById.get(id) || null : null;
const trGet = id => id ? ppYear().trById.get(id) || null : null;
// 新人は3月から乗る
const jkActive = (j, Y = S.year, m = S.month) => !!j && !(j.dy === Y && m < 3);

// ---- 開催日にどの場で乗るか ----
// 番組の日付ごとの場と、その場のいちばん格の高いレース
let MD_VENUES = null;
function mdVenues(md) {
  if (!MD_VENUES) {
    MD_VENUES = new Map();
    for (const p of PROGRAM) {
      if (p.extra) continue;
      let l = MD_VENUES.get(p.md); if (!l) MD_VENUES.set(p.md, l = []);
      let v = l.find(x => x.venue === p.venue); if (!v) l.push(v = { venue: p.venue, top: 0 });
      v.top = Math.max(v.top, p.g ? gradeRank(p.g) : 0);
    }
  }
  return MD_VENUES.get(md) || [];
}
// その日に乗る場（乗らない日は null）。美浦の騎手は東の場、栗東の騎手は西の場へ行きやすく、上位の騎手はその日の大きなレースのある場へ集まる
function jkVenue(j, md, Y = S.year) {
  const vs = mdVenues(md);
  if (!vs.length || !jkActive(j, Y, mdMonth(md)) || ppU(Y, j.id, md, 'off') > j.pres) return null;
  const top = Math.max(...vs.map(v => v.top)), tb = j.r <= 10 ? 1 : j.r <= 30 ? 0.5 : 0;
  const wt = vs.map(v => { const e = VENUE_EAST[v.venue] ?? 0.5; return (j.blk === '美浦' ? e : 1 - e) * (1 + JK_GO_BIG * tb * (v.top >= 2 && v.top === top ? (v.top - 1) / 3 : 0)); });
  let u = ppU(Y, j.id, md, 'v') * wt.reduce((a, b) => a + b, 0);
  for (let i = 0; i < vs.length; i++) if ((u -= wt[i]) <= 0) return vs[i].venue;
  return vs[vs.length - 1].venue;
}
// その日その場にいる騎手
function jkPool(md, venue, Y = S.year) {
  const y = ppYear(Y), key = md + '|' + venue;
  if (!y.pools.has(key)) y.pools.set(key, y.jk.filter(j => jkVenue(j, md, Y) === venue));
  return y.pools.get(key);
}

// 画面に出す昨年のリーディングの順位（新人は立場の順位）
const jkLead = j => j.lead ?? j.r;
// 自分の馬の依頼を受けるか。margin は出走登録の印の見込み（騎手を除く）。上位かどうかは画面に出すリーディングの順位で見る
function jkCanRide(h, rc, j, margin) {
  if (!j || !jkActive(j)) return { ok: false, why: '騎乗できません' };
  if (jkBanned(j)) return { ok: false, why: '騎乗停止中' };
  if (!rc.extra) { const v = jkVenue(j, rc.md); if (v !== rc.venue) return { ok: false, why: v ? `この日は${v}で騎乗` : 'この日は騎乗なし' }; }
  const t = JK_TIER.find(([r]) => jkLead(j) <= r);
  if (t && (margin ?? markMargin(h, rc)) < t[1]) return { ok: false, why: `印${t[2]}以上の馬だけ` };
  return { ok: true, why: '' };
}

// 厩舎に任せた自分の馬の騎手（厩舎の予定）。その日その場で乗る騎手から、騎乗の多さ・格の高いレースへの集まり・所属・馬の強さで、
// レースと馬から決まる乱数で1人選ぶ（重みつきの抽選と同じ形）。出走登録の画面の「（木村予定）」と、出馬投票で乗る騎手が同じになるように。
// taken: もう決まった騎手（自分のほかの馬が頼んだ・先に決まった騎手）
function stableJockey(h, rc, taken = new Set()) {
  const Y = S.year + (rc.wk < S.week ? 1 : 0), y = ppYear(Y);
  const pool = (rc.extra ? y.jk.filter(j => jkActive(j)) : jkPool(rc.md, rc.venue, Y)).filter(j => !taken.has(j.id) && !jkBanned(j));
  if (!pool.length) return null;
  const gen = isGeneralRace(rc), gr = rc.g ? gradeRank(rc.g) : 0, t = ensureTrainer(h), blk = t.blk;
  const gam = gr >= 4 ? JK_GATHER.g1 : gr >= 2 ? JK_GATHER.g3 : rc.cls === 'op' ? JK_GATHER.op : gen ? JK_GATHER.gen : JK_GATHER.sp;
  const z = clamp((effRating(h, rc) - rc.str - 4) / 3, -2, 2);   // 馬の強さ（その相手の中で）。強い馬ほど上位の騎手
  let best = null, bv = -Infinity;
  for (const j of pool) {
    const g = -Math.log(-Math.log(hashU(S.seed || 1, 'stjk', Y, rc.id, h.id, j.id)));
    // 厩舎の主戦騎手（trTies）は、ほかの馬の騎手を決めるとき（assignJockeys）と同じく、選ぶ重みと組み合わせの両方で寄せる
    const v = Math.log(j.vol) + gam * j.q + (!gen && jkApp(j, Y, rc.wk) ? Math.log(0.5) : 0) + 0.5 * z * j.q / 0.3 + (j.blk === blk ? JK_MATCH.block : 0) + (JK_TIE.pick + JK_TIE.match) * tieW(t.id, j.id, y) + JK_MATCH.jockey * g;
    if (v > bv) { bv = v; best = j; }
  }
  return best;
}
// 自分の馬がそのレースで乗せる騎手の見込み: { j, req: 頼んだ騎手か, miss: 頼んだ騎手が乗れない理由 }。
// 出馬投票と同じ順（頼んだ騎手 → 厩舎の予定。同じレースの自分のほかの馬の分を先に引く）
function plannedJockey(h, rc) {
  const y = ppYear(), mineIn = byStatus('train').filter(x => x === h || S.entries[x.id] === rc.id), taken = new Set();
  let miss = '';
  for (const x of mineIn) {
    if (!x.jk) continue;
    const j = y.jkById.get(x.jk), ok = j && !taken.has(j.id) ? jkCanRide(x, rc, j) : { ok: false, why: j ? '自分のほかの馬に騎乗' : '引退' };
    if (ok.ok) { taken.add(j.id); if (x === h) return { j, req: true, miss: '' }; } else if (x === h) miss = ok.why;
  }
  for (const x of mineIn) {
    if (x.jk && taken.has(x.jk)) continue;
    const j = stableJockey(x, rc, taken); if (j) taken.add(j.id);
    if (x === h) return { j, req: false, miss };
  }
  return null;
}

// 1レースの騎手を決める。自分の馬で頼んだ騎手が乗れればその騎手、ほかはその日その場の騎手から、騎乗の多さで選んで、
// 強い馬ほど上位の騎手が乗るように組み合わせる（同じ所属の厩舎の馬を選びやすい）。地方・海外の馬には名簿の外の騎手
function assignJockeys(rc, F) {
  const y = ppYear(), taken = new Set(), jk = new Map();   // 出走馬 → 騎手（出走馬の形を崩さないよう、決まるまで外に持つ）
  const loc = rc.extra ? (rc.abroad ? 'abroad' : 'nar') : null;
  for (const r of F) {
    if (!r.mine || r.local) continue;   // 南関東の所属の自分の馬はその場の主戦（makeField の lj）
    const h = S.horses[r.hid]; if (!h || !h.jk) continue;
    const j = y.jkById.get(h.jk), ok = j && !taken.has(j.id) ? jkCanRide(h, rc, j) : { ok: false, why: j ? '自分のほかの馬に騎乗' : '引退' };
    if (ok.ok) { jk.set(r, j); taken.add(j.id); } else r.jkMiss = { want: j ? j.ab : '', why: ok.why };
  }
  // 頼んでいない（頼んだ騎手が乗れない）自分の馬は、厩舎の予定の騎手（出走登録の画面に出したのと同じ）
  for (const r of F) {
    if (!r.mine || r.local || jk.has(r)) continue;
    const h = S.horses[r.hid], j = h ? stableJockey(h, rc, taken) : null;
    if (j) { jk.set(r, j); taken.add(j.id); }
  }
  const free = F.filter(r => !jk.has(r) && !(r.local && (loc || r.lj)));   // 地元の馬と、JRA のレースに来た外国馬（world.js。主戦 lj を連れてくる）は JRA の騎手を頼まない
  if (free.length) {
    let pool = (rc.extra ? y.jk.filter(j => jkActive(j)) : jkPool(rc.md, rc.venue)).filter(j => !taken.has(j.id) && !jkBanned(j));
    if (pool.length < free.length) pool = pool.concat(y.jk.filter(j => jkActive(j) && !taken.has(j.id) && !jkBanned(j) && !pool.includes(j)).sort((a, b) => a.r - b.r).slice(0, free.length - pool.length));
    const gen = isGeneralRace(rc), gr = rc.g ? gradeRank(rc.g) : 0;
    const gam = gr >= 4 ? JK_GATHER.g1 : gr >= 2 ? JK_GATHER.g3 : rc.cls === 'op' ? JK_GATHER.op : gen ? JK_GATHER.gen : JK_GATHER.sp;
    // 騎乗の多さ × 格の高いレースへの集まり（見習は特別競走では減量がないので依頼が減る）× 出る馬の厩舎の主戦か。重みつきで重ならないように選ぶ
    const ties = free.map(r => r.tr && trTies(y).get(r.tr)), tieOf = (m, jid) => (m && m.get(jid)) || 0;   // 厩舎ごとの結びつき（tieW と同じ値。騎手ごとに引き直さない）
    const tw = j => Math.min(2, ties.reduce((a, m) => a + tieOf(m, j.id), 0));
    const pick = pool.map(j => [Math.log(rnd()) / (j.vol * Math.exp(gam * j.q + JK_TIE.pick * tw(j)) * (!gen && jkApp(j, S.year, S.week) ? 0.5 : 1)), j]).sort((a, b) => b[0] - a[0]).slice(0, free.length).map(x => x[1]);
    const mA = free.reduce((a, r) => a + r.A, 0) / free.length, sA = Math.sqrt(free.reduce((a, r) => a + (r.A - mA) ** 2, 0) / free.length) || 1;
    const hs = free.map(r => [(r.A - mA) / sA + JK_MATCH.horse * gauss(), r]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const js = pick.map(j => ({ j, y: j.q / 0.3 + JK_MATCH.jockey * gauss() }));
    for (const r of hs) {
      let bi = 0, bv = -Infinity;
      const m = r.tr && trTies(y).get(r.tr);
      js.forEach((c, i) => { const v = c.y + (c.j.blk === r.blk ? JK_MATCH.block : 0) + JK_TIE.match * tieOf(m, c.j.id); if (v > bv) { bv = v; bi = i; } });
      const c = js.splice(bi, 1)[0]; if (c) { jk.set(r, c.j); taken.add(c.j.id); }
    }
  }
  for (const r of F) {
    const j = jk.get(r), al = j ? jkAllow(j, rc) : null;
    r.jid = j ? j.id : null; r.jkNm = j ? j.ab : r.lj || LOCAL_PEOPLE[loc] || '';
    r.mk = al ? al.mk : ''; r.akg = al ? al.kg : 0;
    r.jsk = j ? j.sk * PT_SCALE : 0;
  }
}
// 結果の表などに出す騎手の名前（印つき）
const jkLabel = r => (r.mk || '') + (r.jkNm || '');

// ---- 調教師 ----
// 持ち味（TR_FX。調教師の id から毎回同じものを作る。仕上げだけはその年の強さ q から）。
// fin・lay・sf はその日の出来に足す点、rest は使い方（+は詰めて使う。races.js の runFat・loadMax）、early はデビューの月のずれ、inj は故障のしやすさの倍率、
// mix は入ってくる馬の重み（ダート・1400m以下・牝馬）、abroad は海外遠征の経験
const TR_FX0 = { fin: 0, lay: 0, sf: 0, rest: 0, early: 0, inj: 1, mix: { d: 0, s: 0, f: 0 }, abroad: false };
function trFx(t) {
  if (!t) return TR_FX0;
  if (t.fx) return t.fx;
  const n = k => ppN(t.id, 'fx', k), ud = n('d'), e = ppU(t.id, 'fx', 'early'), X = TR_FX;
  return (t.fx = {
    fin: X.fin * (X.finQ * clamp(t.q, -2.5, 2.5) + Math.sqrt(1 - X.finQ ** 2) * n('fin')),
    lay: X.lay * n('lay'),
    sf: X.sf * (0.7 * ud + 0.71 * n('sf')),   // ダートの馬の多い厩舎ほど、ダートの出来も少し良い
    rest: clamp(Math.round(X.rest * n('rest')), -7, 7),
    early: e < X.early ? -1 : e > 1 - X.early ? 1 : 0,
    inj: clamp(Math.exp(X.inj * n('inj') - X.inj ** 2 / 2), 0.6, 1.6),   // 平均が1になるように
    mix: { d: X.mix.d * ud, s: X.mix.s * n('s'), f: X.mix.f * n('f') },
    abroad: t.q > 0.3 && ppU(t.id, 'fx', 'ab') < X.abroad,
  });
}
// 馬の調教師の持ち味（調教師が決まっていない馬と、地方・海外の馬はふつう）
const trFxOf = h => trFx(h && h.tr ? trGet(h.tr) : null);
// その日の出来に足す点（仕上げ・休み明け・芝ダート・海外）。gap: 前走からの週（初出走・分からないときは null）。fin: 足す仕上げ（自分の馬の finOf。ほかは0）
const trDay = (x, rc, gap, fin = 0) => fin + (gap != null && gap >= 10 ? x.lay : 0) + (rc.sf === 'ダ' ? x.sf : -x.sf) + (rc.abroad && x.abroad ? TR_FX.abroadPt : 0);
// 仕上げは自分の馬だけに、その馬の強さ・種類で牧場が選ぶ厩舎（おまかせ）の平均との差で足す。
// ライバルと名前のない馬の強さ、自分の馬の素質の目安は、実際の結果（厩舎の腕を含んだ出来）に合わせてある。強い馬ほど強い厩舎に入る分（trPick）は
// もう強さに入っているので、そのまま足すと二重になる（1番人気が勝ちすぎ、自分の馬は強い厩舎に入るだけで得をする）。おまかせなら平均0、仕上げ上手を選べば上がる
function trFinBase(blk, z, kind) {
  const y = ppYear(), zb = Math.round(clamp(z, -2.5, 2.5) * 4) / 4, key = blk + '|' + zb + '|' + kind;
  const m = (y.finBase ||= new Map()); if (m.has(key)) return m.get(key);
  let s = 0, n = 0;
  for (const t of y.tr) { if (t.blk !== blk) continue; const w = t.sz * Math.exp(0.6 * t.q * zb) * trMixW(trFx(t).mix, kind); s += w * trFx(t).fin; n += w; }
  m.set(key, n ? s / n : 0); return m.get(key);
}
// （予定を組むときに何度も引くので、馬と週と厩舎ごとに覚えておく。races.js の condMemo）
const finOf = h => { const t = h && h.tr ? trGet(h.tr) : null; return t ? condMemo('f', h, absWeek() + '|' + t.id, () => trFx(t).fin - trFinBase(t.blk, horseZ(h), trKindOf(h))) : 0; };
// 厩舎を選ぶときの馬の種類（ダート・1400m以下・牝馬を1、ほかを−1）
const trKind = (dirt, sprint, filly) => [dirt ? 1 : -1, sprint ? 1 : -1, filly ? 1 : -1];
const trKindOf = h => trKind(h.t < -0.15, h.d <= 1400, h.sx === 'F');
// 種類の重み（どの厩舎も、種類が半々なら全体の数は変わらないように cosh で割る）
const trMixW = (m, k) => ['d', 's', 'f'].reduce((a, c, i) => a * Math.exp(0.5 * m[c] * k[i]) / Math.cosh(0.5 * m[c]), 1);

// 主戦騎手: 調教師ごとに1〜3人（同じ所属の騎手が多い。強い厩舎ほど上位の騎手と、弱い厩舎ほど下位の騎手と結びつく。JK_TIE.q）。調教師 → (騎手 → 結びつきの強さ)。
// 騎手の強さとの近さ（ガウスの窓）で選ぶと、いちばん上の騎手は窓に入る厩舎が少なく主戦が3つほどになり、主戦の多いほかの騎手に騎乗と強い馬を取られていた。
// 強い厩舎ほど上を好む形にすると、1位の騎手は強い厩舎を中心に10ほどの主戦になる。
// 選び方は調教師と騎手の組で決まった乱数なので、騎手の順位が大きく変わらなければ年をまたいで同じ騎手になる
function trTies(y = ppYear()) {
  if (y.ties) return y.ties;
  y.ties = new Map();
  for (const t of y.tr) {
    const lo = clamp(1 + JK_TIE.lo * ppN(t.id, 'tie', 'lo'), 0.4, 2.5), u = ppU(t.id, 'tie', 'n'), n = 1 + (u < 0.75 ? 1 : 0) + (u < 0.4 ? 1 : 0), tq = clamp(t.q, -2.5, 2.5);
    const keys = y.jk.map(j => [Math.log(ppU(t.id, j.id, 'tie')) / (j.vol * Math.exp(JK_TIE.q * tq * j.q / 0.3) * (j.blk === t.blk ? 1 : 0.15)), j]).sort((a, b) => b[0] - a[0]);
    y.ties.set(t.id, new Map(keys.slice(0, n).map(([, j], k) => [j.id, lo * JK_TIE.w[k]])));
  }
  return y.ties;
}
const tieW = (tid, jid, y) => (tid && trTies(y).get(tid)?.get(jid)) || 0;
// いちばん結びつきの強い騎手（画面に出す主戦）
function trMainJk(t, y = ppYear()) {
  const m = trTies(y).get(t.id); if (!m) return null;
  let best = null; for (const [id, w] of m) if (!best || w > best.w) best = { j: y.jkById.get(id), w };
  return best && best.j ? best : null;
}
// 画面に出す持ち味（実際の厩舎の紹介のように、目立つものだけ。点の持ち味は SD の1.2倍（それぞれ1割ほど）、使い方は放牧までの走数が変わる ±4 から。弱みは書かない）
const TR_TAG = 1.2;
function trTags(t) {
  const x = trFx(t), X = TR_FX, k = TR_TAG, out = [];
  if (x.fin >= k * X.fin) out.push('仕上げ上手');
  if (x.sf >= k * X.sf) out.push('ダートに強い'); else if (x.sf <= -k * X.sf) out.push('芝に強い');
  if (x.mix.s >= k * X.mix.s) out.push('短距離の馬が多い'); else if (x.mix.s <= -k * X.mix.s) out.push('中長距離の馬が多い');
  if (x.mix.f >= k * X.mix.f) out.push('牝馬が多い');
  if (x.lay >= k * X.lay) out.push('休み明けから走る'); else if (x.lay <= -k * X.lay) out.push('叩いて良くなる');
  if (x.rest >= 4) out.push('間隔を詰めて使う'); else if (x.rest <= -4) out.push('間隔をあけて使う');
  if (x.early < 0) out.push('2歳から動かす'); else if (x.early > 0) out.push('じっくり育てる');
  if (x.inj <= 0.78) out.push('故障が少ない');
  if (x.abroad) out.push('海外遠征に慣れている');
  return out;
}
// 主戦騎手の短い紹介（結びつきの強い騎手がいるときだけ）
function trJkTag(t, y = ppYear()) {
  const m = trMainJk(t, y);
  return m && m.w >= 0.7 ? `主戦 ${m.j.ab}${jkLead(m.j) <= 50 ? `（リーディング${jkLead(m.j)}位）` : ''}` : '';
}

// 所属と馬の強さ（z）から厩舎を選ぶ（強い馬ほど強い厩舎に入りやすい）。key で同じ馬は同じ厩舎になる。
// kind（trKind）を渡すと、ダートの馬・短距離の馬・牝馬の多い厩舎に入りやすくする（厩舎ごとの顔ぶれ）
// （名前のない馬で毎回引くので、重みの累積は所属と強さ（0.25刻み）と種類ごとに覚えておく）
function trPick(blk, z, key, kind = null) {
  const y = ppYear(), zb = Math.round(clamp(z, -2.5, 2.5) * 4) / 4, ck = blk + '|' + zb + '|' + (kind || ''), ts = (y.trBlk ||= {})[blk] ||= y.tr.filter(t => t.blk === blk);
  let cum = (y.trCum ||= new Map()).get(ck);
  if (!cum) { let s = 0; cum = ts.map(t => (s += t.sz * Math.exp(0.6 * t.q * zb) * (kind ? trMixW(trFx(t).mix, kind) : 1))); y.trCum.set(ck, cum); }
  const u = hashU(S ? S.seed || 1 : 1, 'tr', key, S ? S.year : 0) * cum[cum.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < u) lo = m + 1; else hi = m; }
  return ts[lo];
}
// 厩舎から見た馬の強さ（自分の馬は牧場長の見立て）
const horseZ = h => ((S && S.horses[h.id] && h.ev != null ? h.ev : overall(h)) - 65) / 9;
// 自分の馬の調教師（なければ所属から選ぶ。おまかせの印 trA）
function ensureTrainer(h) {
  if (h.loc && h.st === 'train') return locTrainer(h);   // 南関東の所属（local.js。JRA の調教師は h.loc.jtr に残す）
  if (h.tr && trGet(h.tr)) return trGet(h.tr);
  const blk = h.block || (S && S.block) || ENTRY_BLOCK_DEFAULT, t = trPick(blk, horseZ(h), h.id, trKindOf(h));
  h.tr = t.id; if (h.trA === undefined) h.trA = true; h.block = t.blk;
  return t;
}
function setTrainer(h, id) {
  if (id === 'auto') { delete h.tr; h.trA = true; return ensureTrainer(h); }
  const t = trGet(id); if (!t) return null;
  h.tr = t.id; h.trA = false; h.block = t.blk; return t;
}
// ライバルの調教師（所属は rvFromSeed・rvMakeCrop で決めた block）
function rvTrainer(h) {
  let t = trGet(h.tr);
  if (!t) { t = trPick(h.block || '美浦', (overall(h) - 70) / 8, h.id, trKindOf(h)); h.tr = t.id; }
  return t;
}
// 新しい年: 定年で引退した調教師の馬は、同じ所属のほかの厩舎へ（自分の馬はレポートに書く）。引退した騎手への依頼は外す
function ppNewYear(rep) {
  ppYear();
  for (const h of mine()) {
    if (h.tr && !trGet(h.tr) && (h.st === 'train' || h.st === 'young')) { delete h.tr; const t = ensureTrainer(h); if (rep && h.st === 'train') rep.notes.push(`${esc(h.nm)}は、調教師の引退で${esc(t.nm)}厩舎（${t.blk}）へ移りました`); }
    if (h.jk && !jkGet(h.jk)) { delete h.jk; if (rep && h.st === 'train') rep.notes.push(`${esc(h.nm)}の主戦騎手が引退しました。騎手は厩舎に任せます`); }
  }
  for (const h of rvActive()) if (h.tr && !trGet(h.tr)) { delete h.tr; rvTrainer(h); }
}

// ---- 馬主 ----
// 名簿: 2026年の実際の馬主の形（OWNER_SHAPE・OWNER_TAIL: 出走の多さ・クラブか法人か個人か・冠名・勝ち）に、架空の名前・冠名・勝負服を付ける。
// ゲームの種ごとに1つ（年では変わらない）。馬に馬主を付けるときは、出走の多さに比べて選び、勝率の高い馬主ほど強い馬を持ちやすくする
// shrink: 馬主の勝率を全体へ寄せる強さ（出走の回数）。q: 馬主の格（勝率の対数比）が馬の強さ（標準化）に効く大きさ。段ごとの勝率が実際に合うように決めた
const OW_FIT = { shrink: 10, q: 1.5 };
const OW_COMP = ['ファーム', 'ステーブル', 'ホールディングス', '商事', '興産'], OW_CLUB = ['サラブレッドクラブ', 'ホースクラブ', 'レーシング', 'オーナーズクラブ', 'サラブレッドレーシング'];
function owBuild(w) {
  // 格（q）は勝率から。出走の少ない馬主は、同じ出走の回数の馬主をまとめた勝率を使う（qn・qv）
  const rows = [...OWNER_SHAPE.map(([n, t, k, v]) => ({ n, t, k, v, qn: n, qv: v }))];
  for (const [n, c1, c2, v] of OWNER_TAIL) for (let i = 0; i < c1 + c2; i++) rows.push({ n, t: i < c1 ? 1 : 2, k: 0, v: v / (c1 + c2), qn: n * (c1 + c2), qv: v });
  const p0 = rows.reduce((a, r) => a + r.v, 0) / rows.reduce((a, r) => a + r.n, 0);
  // 勝負服: 色1・色2・柄の組を決まった順に混ぜて、上から重ならないように配る（自分の牧場の服は使わない）
  const silks = [];
  for (let c1 = 0; c1 < SILK_COLORS.length; c1++) for (let c2 = 0; c2 < SILK_COLORS.length; c2++) for (let p = 0; p < PATTERNS.length; p++) if (c1 !== c2 || p === 0) silks.push({ c1, c2, p });
  silks.sort((a, b) => ppU('silk', a.c1, a.c2, a.p) - ppU('silk', b.c1, b.c2, b.p));
  const mineSk = S && S.silk ? silks.findIndex(s => s.c1 === S.silk.c1 && s.c2 === S.silk.c2 && s.p === S.silk.p) : -1;
  if (mineSk >= 0) silks.push(silks.splice(mineSk, 1)[0]);
  // 冠名は冠名を使う馬主に上から配る。残った冠名の候補は、冠名を使わない法人・クラブの名前に使う（足りなくなれば名字から）
  const kans = [...NPC_PRE, ...KAN_EXTRA], words = kans.slice(rows.filter(r => r.k).length);
  let nk = 0, nw = 0;
  const list = rows.map((r, i) => {
    const id = 'o' + (i + 1), kind = ['クラブ', '法人', '個人'][r.t], kan = r.k && nk < kans.length ? kans[nk++] : '';
    const u = ppU('ow', i), sur = k => PP_SUR[Math.floor(ppU('ow', i, 's', k) * PP_SUR.length)], word = () => nw < words.length ? words[nw++] : '';
    const comp = k => OW_COMP[Math.floor(ppU('ow', i, 'c', k) * OW_COMP.length)];
    let nm;
    if (kind === '個人') nm = ppName(w, u < 0.85 ? 'M' : 'F', 'ow' + i);
    else for (let k = 0; !nm || w.used.has(nm); k++) {
      if (k > 20) { nm = sur(k) + comp(k) + k; break; }
      const wd = kan || ((kind === 'クラブ' || u < 0.25) && !k ? word() : '');
      nm = kind === 'クラブ' ? (wd || sur(k)) + OW_CLUB[Math.floor(ppU('ow', i, 'b', k) * OW_CLUB.length)]
        : kan ? (u < 0.5 && !k ? '株式会社' + kan : kan + comp(k))
        : wd ? wd + comp(k) : ppU('ow', i, 'y', k) < 0.7 ? sur(k) + comp(k) : '有限会社' + sur(k) + '牧場';
    }
    if (kind !== '個人') w.used.add(nm);
    return { id, nm, kind, kan, silk: silks[i % (silks.length - (mineSk >= 0 ? 1 : 0))], n: r.n, q: Math.log((r.qv + OW_FIT.shrink * p0) / ((r.qn + OW_FIT.shrink) * p0)) };
  });
  return { list, byId: new Map(list.map(o => [o.id, o])), byKan: new Map(list.filter(o => o.kan).map(o => [o.kan, o])), kans: list.filter(o => o.kan).map(o => o.kan), cum: new Map() };
}
const owWorld = () => ppWorld().ow;
// 馬の強さ z（標準化）から馬主を引く。重み＝出走の多さ × e^(格×q×z − (格×q)²/2)（どの馬主も、全体では実際の出走の割合になる）
function ownerPick(z, u = rnd()) {
  const W = owWorld(), zb = Math.round(clamp(z, -2.5, 2.5) * 4) / 4;
  let cum = W.cum.get(zb);
  if (!cum) { let s = 0; cum = W.list.map(o => (s += o.n * Math.exp(OW_FIT.q * o.q * zb - (OW_FIT.q * o.q) ** 2 / 2))); W.cum.set(zb, cum); }
  const x = u * cum[cum.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
  return W.list[lo];
}
// 自分の冠名と重なる冠名は使わない（自分の馬と見分けがつくように）
const owKan = o => o && o.kan && !(S && S.kan && (o.kan.startsWith(S.kan) || S.kan.startsWith(o.kan))) ? o.kan : '';
// 馬主と勝負服。自分の馬は自分の牧場。ライバルは持っている馬主（ow）。前の版のセーブのライバルは、名前の冠名から
function ownerOf(h) {
  if (S && h.id && S.horses[h.id] === h) return { nm: S.farm, kind: '牧場', silk: S.silk, mine: true };
  const W = owWorld(), o = h.ow && W.byId.get(h.ow);
  if (o) return o;
  const nm = h.nm0 || h.nm, kan = nm && W.kans.find(k => nm.startsWith(k));   // 実名で表示していてもゲームの名前の冠名で
  return kan ? W.byKan.get(kan) : ownerPick(0, hashU(S ? S.seed || 1 : 1, 'ow', h.id || nm || ''));
}

// ---- 地方・海外の人（架空。名前と所属だけ。騎手・調教師の腕は着順に入れない） ----
// 地方は所属（競馬場）ごとの騎手・調教師（JRAの人と同じ名前の部品から、重ならないように）と馬主。海外は国ごとの騎手・調教師・馬主（その国らしい名前）
function locBuild(w) {
  const U = (...k) => ppU('loc', ...k), at = (a, ...k) => a[Math.floor(U(...k) * a.length)];
  const silk = (...k) => { const c1 = Math.floor(U(...k, 1) * SILK_COLORS.length); let c2 = Math.floor(U(...k, 2) * (SILK_COLORS.length - 1)); if (c2 >= c1) c2++; return { c1, c2, p: Math.floor(U(...k, 3) * PATTERNS.length) }; };
  // 前の版と同じ人（所属ごとに騎手8・調教師10、地方の馬主150）は、前と同じ順に名前を引く（あとで引く JRA の人の名前がずれないように）。
  // 実際の人数まで足す人（LOC_NAR_N・LOC_N.narOw）は、使った名前の写しで引き、写しは w.used に戻さない（前の版のセーブの名前を変えない）
  const nar = {}, more = { jk: [], tr: [] };
  for (const b of NAR_BLOCKS) {
    const jk = Array.from({ length: LOC_N.jk }, (_, i) => ({ nm: ppName(w, U(b, 'j', i) < 0.1 ? 'F' : 'M', `nj${b}${i}`) }));
    const tr = Array.from({ length: LOC_N.tr }, (_, i) => ({ nm: ppName(w, U(b, 't', i) < 0.05 ? 'F' : 'M', `nt${b}${i}`) }));
    nar[b] = { jk, tr };
  }
  ppAbbrev(NAR_BLOCKS.flatMap(b => nar[b].jk)); ppAbbrev(NAR_BLOCKS.flatMap(b => nar[b].tr));   // 略名は地方の中で重ならないように
  const w2 = { ...w, used: new Set(w.used) };
  for (const b of NAR_BLOCKS) {
    const [nj, nt] = LOC_NAR_N[b] || [LOC_N.jk, LOC_N.tr];   // 実際の人数（data/people.js）
    for (let i = LOC_N.jk; i < nj; i++) { const p = { nm: ppName(w2, U(b, 'j', i) < 0.1 ? 'F' : 'M', `nj${b}${i}`) }; nar[b].jk.push(p); more.jk.push(p); }
    for (let i = LOC_N.tr; i < nt; i++) { const p = { nm: ppName(w2, U(b, 't', i) < 0.05 ? 'F' : 'M', `nt${b}${i}`) }; nar[b].tr.push(p); more.tr.push(p); }
  }
  // 足した人の略名: 地方のだれかと名字が同じなら名前の1文字目を足す（前からいる人の略名は変えない）
  for (const k of ['jk', 'tr']) { const sur = new Map(); for (const b of NAR_BLOCKS) for (const p of nar[b][k]) { const s = p.nm.split(' ')[0]; sur.set(s, (sur.get(s) || 0) + 1); } for (const p of more[k]) { const [s, g] = p.nm.split(' '); p.ab = sur.get(s) > 1 ? s + g[0] : s; } }
  const owOld = 150, owName = (ww, i) => U('no', i) < 0.85 ? ppName(ww, U('no', i, 's') < 0.85 ? 'M' : 'F', `no${i}`) : '有限会社' + at(PP_SUR, 'no', i, 'c') + '牧場';
  const narOw = Array.from({ length: owOld }, (_, i) => ({ nm: owName(w, i), silk: silk('no', i) }));
  for (const n of w.used) w2.used.add(n);   // 前の版と同じ馬主の名前と重ならないように
  for (let i = owOld; i < LOC_N.narOw; i++) narOw.push({ nm: owName(w2, i), silk: silk('no', i) });
  // 海外: 騎手・調教師は「頭文字.名字」（韓国は「名字・名前」）。名字はその国の組み合わせの1つ目から7割
  const abroad = {};
  for (const c of Object.keys(ABROAD_COUNTRIES)) {
    const seen = new Set(), sets = FOR_SUR[c] || [FOR_EN];
    const sur = (...k) => { const s = sets.length === 1 || U(...k, 'set') < 0.7 ? sets[0] : sets[1 + Math.floor(U(...k, 'set2') * (sets.length - 1))]; return at(s, ...k, 'sur'); };
    const person = k => { for (let t = 0; t < 60; t++) { const n = c === '韓国' ? at(FOR_KR.s, c, k, t, 's') + '・' + at(FOR_KR.g, c, k, t, 'g') : at(FOR_INIT, c, k, t, 'i') + '.' + sur(c, k, t); if (!seen.has(n)) { seen.add(n); return n; } } return c + k; };
    abroad[c] = {
      jk: Array.from({ length: LOC_N.jk + 6 }, (_, i) => ({ nm: person('j' + i) })),
      tr: Array.from({ length: LOC_N.tr + 2 }, (_, i) => ({ nm: person('t' + i) })),
      ow: Array.from({ length: LOC_N.ow }, (_, i) => ({ nm: c === '韓国' ? person('o' + i) : sur(c, 'o', i) + '・' + at(FOR_OW, c, 'o', i, 'k'), silk: silk(c, 'o', i) })),
    };
  }
  return { nar, narOw, abroad };
}
// 地方・海外のレースの地元の馬の所属（国）・騎手・調教師・馬主。taken: そのレースで乗っている騎手（重ならないように）
function localPeople(rc, taken) {
  const L = ppWorld().loc;
  let lab, P, ow, all;
  if (rc.abroad) {
    const from = ABROAD_FROM[rc.venue] || [['英国', 1]];
    lab = from[pickU(from.map(x => x[1]), rnd())][0]; P = L.abroad[lab]; ow = pick(P.ow); all = from.flatMap(([c]) => L.abroad[c].jk);
  } else {
    const home = NAR_HOME[rc.venue] || rc.venue;
    lab = NAR_BLOCKS[pickU(NAR_BLOCKS.map(b => b === home ? 6 : rc.loc ? (NAR_SOUTH.has(b) && locOpen(rc, b) ? 1 : 0) : NAR_SOUTH.has(b) && NAR_SOUTH.has(home) ? 1 : 0.25), rnd())]; P = L.nar[lab]; ow = pick(L.narOw); all = NAR_BLOCKS.flatMap(b => L.nar[b].jk);
  }
  // 騎手は同じ所属・国から。みな乗っていれば、そのレースに来るほかの所属・国の騎手から
  const nameOf = p => p.ab || p.nm, ok = p => !taken.has(nameOf(p)), free = P.jk.filter(ok), more = all.filter(ok);
  const last = rc.abroad && !more.length ? Object.values(L.abroad).flatMap(c => c.jk).filter(ok) : [];
  const jk = nameOf(free.length ? pick(free) : more.length ? pick(more) : last.length ? pick(last) : pick(P.jk));
  taken.add(jk);
  return { lab, jk, tr: nameOf(pick(P.tr)), ow: { nm: ow.nm, silk: ow.silk, id: null } };
}
// 調教師の名前の前に付ける所属: JRAは美・栗、地方は競馬場、海外は国（短い名前）
const trTag = r => r.tr ? (r.blk === '栗東' ? '栗' : '美') : r.local && r.blk ? ABROAD_COUNTRIES[r.blk] || r.blk : '';

// ---- 馬体重 ----
const round2 = v => 2 * Math.round(clamp(v, BW.lim[0], BW.lim[1]) / 2);
// 成長しきるまでの不足（kg）。年齢と月から
function bwDeficit(sx, age, m) {
  const tab = BW_GROW[sx === 'F' ? 'F' : 'M'], x = age * 12 + m;
  return Math.max(0, lerpRows(tab.map(([a, mo, d]) => [a * 12 + mo, d]), x, 1));
}
// 成長しきった体重（馬ごとに決まる。芝の馬ほど軽く、長い距離の馬ほど軽い。強い馬ほど少し重い）
function bwBase(h) {
  const key = (S ? S.seed || 1 : 1) + '|' + h.id;
  const mu = h.gel ? BW.mu.G : BW.mu[h.sx === 'F' ? 'F' : 'M'];
  return mu + BW.turf * (h.t || 0) + BW.dist * ((h.d || 1800) - 1800) + BW.rho * BW.sd * clamp((overall(h) - 65) / 9, -3, 3) + BW.sd * hashN(key, 'bw');
}
const bwGapRow = gap => BW_GAP.find(([g]) => gap <= g);
// 出走馬に付ける形（体重・前走からの増減・揺れ）
const bwOut = (bw, d, v) => ({ bw, bwd: d, bwV: Math.round(v * 10) / 10 });
// その日の馬体重と前走からの増減。v は体重の揺れ（前走の揺れから半分戻る）。初出走（または前走の記録がない）は増減なし
function bwToday(h, rc, now = absWeek()) {
  const age = ageOf(h), m = mdMonth(rc.md), base = bwBase(h), target = base - bwDeficit(h.sx, age, m);
  if (!h.r || !h.r.n) { const v = 4.5 * gauss(); return bwOut(round2(target + v), null, v); }
  // 走ったことはあるが体重の記録がない馬（最初のライバル・古いセーブ）は、前走を2か月前とみて作る
  let bwL = h.bwL, vL = h.bwV || 0, gap = h.lastW != null && now > h.lastW ? now - h.lastW : 9;
  if (bwL == null) { vL = 5 * gauss(); bwL = round2(base - bwDeficit(h.sx, age, m - gap / 4.35) + vL); }
  const [, mu, s] = bwGapRow(gap), v = (1 - BW_PULL) * vL + mu + s * gauss(), bw = round2(target + v);
  return bwOut(bw, bw - bwL, v);
}
// その場の馬の馬体重: 同じ形の体重を引き、前走（間隔は出走馬の決め方で引いた値か、よくある間隔）からの増減を付ける
const BW_FILL_GAP = [[2, 0.15], [3, 0.12], [4, 0.13], [5, 0.1], [6, 0.08], [8, 0.12], [10, 0.08], [14, 0.1], [22, 0.07], [40, 0.05]];
function bwFiller(sx, age, rc, z, lastW, now = absWeek()) {
  const m = mdMonth(rc.md), base = BW.mu[sx === 'F' ? 'F' : 'M'] + BW.turf * (rc.sf === '芝' ? 0.6 : -0.6) + BW.dist * (rc.dist - 1800) + BW.rho * BW.sd * clamp(z, -3, 3) + BW.sd * gauss();
  const target = base - bwDeficit(sx, age, m);
  if (rc.cls === 'shinba') { const v = 4.5 * gauss(); return bwOut(round2(target + v), null, v); }
  const gap = lastW != null && now > lastW ? now - lastW : pickW(BW_FILL_GAP);
  const vp = 5.4 * gauss(), [, mu, s] = bwGapRow(gap), v = (1 - BW_PULL) * vp + mu + s * gauss();
  const prev = base - bwDeficit(sx, age, m - gap / 4.35) + vp;
  const bw = round2(target + v);
  return bwOut(bw, bw - round2(prev), v);
}
// 増減の効き目（ゲームの点）。前走より6kg以上増えた馬だけ（減った馬は実際の結果で差がなかった）
const bwEffect = d => { if (d == null) return 0; const row = [...BW_EFF].reverse().find(([g]) => d >= g); return row ? row[1] * PT_SCALE : 0; };
const bwText = (bw, d) => bw ? `${bw}${d == null ? '' : `(${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)})`}` : '—';
