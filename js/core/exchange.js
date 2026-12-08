// 交流競走の表（js/data/exchange.js の EXCH_SRC）を読む。調べは docs/design/nar/exchange-research.md。
// 表にあるのは、ゲームの番組にまだない交流競走（南関東と門別の JRA 交流と、ほかの場の交流競走のすべて）。ダートグレード（extra.js）・全国交流の重賞（TRIP_SRC）・
// 南関東と門別の地方交流の重賞（LOC_SG と TRIP_OPEN）は前からの表のまま。場の交流競走をまとめて見るときは exchRaces（あとで場の番組を足すときもここから読む）
'use strict';

// 1行19欄: 月日|場|レース名|格|距離|芝ダ|内外|回り|年齢|性|1着|範囲|産地|頭数|地方の条件|JRA の条件|JRA の頭数|種類|メモ
// 週は交流重賞と同じく、開催日の直前の JRA の週末からの1週（WEEKS は書き換えない）
const EXCH_COLS = 19;
const EXCH = (typeof EXCH_SRC === 'string' ? EXCH_SRC : '').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#')).map(line => {
  const f = line.split('|');
  const [md, venue, nm, grade, dist, sf, lay, dir, age, sex, prize, scope, breed, heads, loc, jra, jraN, kind, memo] = f;
  const w = [...WEEKS].reverse().find(x => x.dates[0] <= md) || WEEKS[0];
  return { id: `x:${md}${venue}${nm}`, md, venue, nm, grade, dist: +dist || null, sf, lay, dir, age, sex, prize: prize === '' || prize == null ? null : +prize, scope, breed: breed || '',
    heads: +heads || null, loc: loc || '', jra: jra || '', jraN: +jraN || null, kind, memo: memo || '', wk: w.wk, m: w.m, cols: f.length };
});
// ---- 南関東と門別の JRA 交流（地元の番組に入れる） ----
// その日の番組の、同じ名前のレース（実際の番組の日）か地方の条件に合う格のレースを1つ JRA 交流に置き換える（1日のレースの数はそのまま。強さ・頭数・格付けの点・門別の番組賞金はそのレースの種類のまま）。
// 合うレースがなければ最後に足す。locBuildDay・monBuildDay から
const EXCH_JRA_N = 6;   // JRA の頭数が表にないとき（出馬表の数。船橋は7・岩手は6）
// 地方の条件（「3歳C1」「B2B3」「A2B1」「3歳未格付・C1」「A級」「3歳200万以下」「800万以下」など）→ { a: 年齢, gs: 格の集まり, any: 格を見ない, pts: 番組賞金の上限 }
function exchLocCond(s, age) {
  const t = s || '', gs = new Set((t.match(/[ABC][1-4]/g) || []));
  if (/A級/.test(t)) ['A1', 'A2', 'A3', 'A4'].forEach(g => gs.add(g));
  for (const m of t.matchAll(/([ABC])([1-4])([ABC])?([1-4])/g)) { gs.add(m[1] + m[2]); gs.add((m[3] || m[1]) + m[4]); }
  const pm = /(\d+)万(?:円)?以下/.exec(t);
  return { a: /3歳/.test(t) || age === '3' ? 3 : /2歳/.test(t) || age === '2' ? 2 : null, gs, ung: /未格付/.test(t), pts: pm ? +pm[1] : null };
}
// 「未格付」の交流に出られない馬（調べ exchange-research.md の 2章 1-2）: 認定競走・JRA 指定競走の勝ち馬（h.cert・h.jsh）、JRA 交流の勝ち馬、JRA で勝った馬（地方の場でない戦績の1着）
const EXCH_JRA_NM = new Set(EXCH.filter(x => x.kind === 'jra').map(x => x.nm));
const exchUngOut = h => !!(h.cert || h.jsh) || (h.hist || []).some(row => +row[4] === 1 && (EXCH_JRA_NM.has(row[2]) || !gdjNarVenue(row[19])));
// 自分の地方の馬（と名前のある地元の馬の nrPseudo）が出られるか（locCan から。性・年齢・場の決まりはその前に見る）
function exchCan(h, rc, a = ageOf(h)) {
  const c = rc.jx.c, L = h.loc, g = L.g || '';
  if (c.a && a !== c.a) return false;
  if (c.pts != null && (L.pts || 0) > c.pts) return false;
  // 「未格付」は格付け前（格 '3'）の3歳だけ。南関東は格付ポイント600未満（調べ）。門別にはこの決まりを当てない。「未格付・C1」は C1 も
  if (c.ung) return c.gs.has(g) || (g === '3' && (isMon(L.at) || (L.pts || 0) < 600) && !exchUngOut(h));
  if (!c.gs.size) return true;
  return c.gs.has(g);
}
// 置き換えるレース: 地方の条件の年齢と格に合う種類（南関東は LOC_KIND の g、門別は MON_KIND の g）のうち、選抜・特別を先に
// 門別の「3歳200万以下」「800万以下」のように番組賞金だけの条件は、上限の番組賞金の格（MON_THR。NAR の番組では3歳C1・A2）のレースを選ぶ
function exchPickRace(races, c, mon) {
  const KIND = mon ? MON_KIND : LOC_KIND, gs = c.gs.size || !mon || c.pts == null ? c.gs : new Set([MON_GRADES[Math.max(0, MON_THR.findIndex(t => c.pts > t))]]);
  const ok = rc => { if (rc.sg || rc.jx || !rc.lk) return false; const k = KIND[rc.lk]; if (!k) return false; const ka = rc.age === '2' ? 2 : rc.age === '3' ? 3 : null;
    if (c.a && ka !== c.a && !(c.a === 3 && !ka && gs.size)) return false; return !gs.size || k.g.some(g => gs.has(g)) || (c.ung && ka === c.a); };
  const xs = races.filter(ok), sel = rc => !!((KIND[rc.lk] || {}).sel || /s$/.test(rc.lk)), aOk = rc => !c.a || rc.age === String(c.a);
  // 種類のもとの格（g の1つめ）が条件の格に入るものを先に（A2B1 の条件で A1 のオープンを置き換えないように）
  const exact = rc => (g0 => gs.has(g0) || (c.ung && g0 === '3'))((KIND[rc.lk].g || [])[0]);   // 未格付は格 '3' の種類
  const hit = xs.find(rc => exact(rc) && aOk(rc) && sel(rc)) || xs.find(rc => exact(rc) && aOk(rc)) || xs.find(rc => aOk(rc) && sel(rc)) || xs.find(aOk) || xs.find(sel) || xs[0];
  if (hit) return hit;
  // 合う格のレースがその日になければ、近いレース（同じ年齢の組の、重賞でない番組のうち、A・B の条件なら強いほう、ほかは弱いほう）。1日のレースの数を変えない
  const young = c.a === 2, rest = races.filter(rc => !rc.sg && !rc.jx && rc.lk && rc.cls !== 'shinba' && (rc.age === '2') === young);
  const pool = rest.filter(aOk).length ? rest.filter(aOk) : rest, strong = [...gs].some(g => /^[AB]/.test(g));
  return pool.sort((p, q) => (strong ? q.str - p.str : p.str - q.str))[0] || null;
}
function exchDay(d, races) {
  const rows = EXCH.filter(x => x.kind === 'jra' && x.venue === d.venue && x.md === d.md && x.sf !== '芝');
  if (!rows.length) return races;
  const mon = isMon(d.venue);
  let r = Math.max(0, ...races.map(x => x.r));
  for (const x of rows) {
    // 実際の番組（local.js の locRealDay）の日は、その交流競走の名前の行を置き換える
    const named = races.find(rc => rc.rnm && !rc.jx && !rc.sg && rc.nm.includes(x.nm));
    const c = exchLocCond(x.loc, x.age), base = named || exchPickRace(races, c, mon);
    const jx = { c, loc: x.loc, jra: x.jra, n: x.jraN || EXCH_JRA_N };
    const rc = base ? { ...base, nm: x.nm, jx, prize: x.prize ?? base.prize, dist: x.dist || base.dist, lay: x.dist ? x.lay || '' : base.lay, sex: x.sex || '', age: x.age || base.age }
      : { id: `l:${d.md}${d.venue}${++r}`, md: d.md, venue: d.venue, r, nm: x.nm, lk: null, sg: null, g: null, sf: 'ダ', dist: x.dist, lay: x.lay || '', age: x.age || '3+', sex: x.sex || '',
        wt: '定量', cls: 'loc', extra: true, nar: true, loc: true, mon: mon || undefined, night: d.night, prize: x.prize || 0, heads: x.heads || 12, field: x.heads || 12, str: 45,
        m: +d.md.slice(0, 2), wk: d.wk, kai: d.kai, day: d.n, jx };
    if (base) races[races.indexOf(base)] = rc; else races.push(rc);
  }
  return races;
}
// JRA の馬の側のクラス（JRA の条件「3歳未勝利」「2歳未勝利」「1勝」「2勝」「オープン」。「以下」なら下のクラスも）
function exchJraOk(want, h, a) {
  const L = horseLevel(h, a), t = want || '', lv = /未勝利/.test(t) ? 0 : /1勝/.test(t) ? 1 : /2勝/.test(t) ? 2 : /3勝/.test(t) ? 3 : /オープン/.test(t) ? 4 : null;
  if (lv == null) return false;
  if (lv === 0 && !h.r.n) return false;   // 未出走の馬は出ない
  return /以下/.test(t) ? L <= lv : L === lv;
}
// JRA の馬が地方の指定交流（JRA 交流）を勝ったときの JRA の収得賞金（一般事項 Ⅰ4(3)ニ。地方の本賞金によらず、勝つ前のクラスの額。オープンは1,000万）。勝ちを数える前に呼ぶ
const exchJraGain = (h, rc, pos) => pos === 1 && rc.jx && !h.rg ? (c => c === 'op' ? 1000 : SK_WIN[c] || 0)(horseClass(h)) : 0;
// 名前のある JRA のライバルが JRA 交流に来る（narrival.js の nrWeek から。地元の名前のある馬より先に、JRA の頭数まで）。今週ほかのレースを走らない、出られるクラスの馬から、
// 馬・レース・年から決まるくじ（hashU。本の乱数を引かない）で選ぶ（JRA の選び方の決まりは公開されていない）
function exchJraIn(x, used, raced) {
  const rc = x.rc; if (!rc.jx || !S.rv) return;
  // 頭数は自分の馬が同じレースに出るかによらない（JRA の頭数か頭数の半分まで。地方の馬の分を残す）。自分の馬の分で頭数を越える回は、そのまま越える
  const n = Math.min(rc.jx.n, Math.max(1, Math.floor(rc.heads / 2))); if (n <= 0) return;
  const cand = [];
  for (const r of rvJra()) {
    if (r.st !== 'train' || used.has(r) || raced.has(r.id) || isInj(r) || r.fat > REST_FAT || needBreak(r, absWeek())) continue;   // 放牧の前の馬は来ない（weekOptions と同じ）
    const a = ageOf(r); if ((rc.sex === 'F' && r.sx !== 'F') || !ageFits(rc.age, a) || !exchJraOk(rc.jx.jra, r, a) || !debutOK(r, a, S.month, absWeek())) continue;
    cand.push([horseLevel(r, a), hashU(S.seed || 1, 'exjra', S.year, rc.id, r.id), r]);
  }
  // 「以下」の条件では上のクラスの馬を先に（JRA の基準による優先順位。2026年の A2B1 の5レースに出た JRA の馬はみな2勝クラス）。同じクラスはくじの順
  cand.sort((p, q) => q[0] - p[0] || p[1] - q[1]);
  for (const [, , r] of cand.slice(0, n)) { x.hs.push(r); used.add(r); }
}

// 場の交流競走（月日の順）: この表と、前からの表（全国交流の重賞・ダートグレード・南関東と門別の地方交流の重賞）を同じ形で。
// { src: 'exch'|'trip'|'dg'|'open', md, venue, nm, grade, kind: 'jra'|'nar', scope, jra, ... }
function exchRaces(venue) {
  const out = EXCH.filter(x => x.venue === venue).map(x => ({ src: 'exch', ...x }));
  for (const t of TRIP) if (t.venue === venue) out.push({ src: 'trip', md: t.md, venue, nm: t.nm, grade: t.sg, dist: t.dist, age: t.age, sex: t.sex, prize: t.prize, kind: 'nar', scope: t.scope, jra: '' });
  for (const p of PROGRAM) if (p.extra && p.nar && !p.abroad && p.venue === venue) out.push({ src: 'dg', md: p.md, venue, nm: p.nm, grade: p.g, dist: p.dist, age: p.age, sex: p.sex || '', prize: p.prize, kind: 'jra', scope: '全国', jra: 'ダートグレード' });
  for (const s of LOC_SG) if (s.venue === venue && TRIP_OPEN[s.nm]) out.push({ src: 'open', md: s.md, venue, nm: s.nm, grade: s.sg, dist: s.dist, age: s.age, sex: s.sex || '', prize: s.prize, kind: 'nar', scope: TRIP_OPEN[s.nm], jra: '' });
  return out.sort((a, b) => (a.md < b.md ? -1 : a.md > b.md ? 1 : 0));
}
