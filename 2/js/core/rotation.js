// 調教師のローテーション（自分の馬のおまかせ）: 先の数か月の出走の予定を立てる。docs/mechanics.md「ローテーション」
// 出られるレースの値打ち（races.js の planVal: 賞金の期待値・勝ち上がりの分・大レースの重み）に出られる見込みを掛け、
// 疲労の回復・放牧（続けて5走したら8週あける）・夏休み・格上挑戦の見込みを守って、予定の値打ちの合計がいちばん大きい並びを選ぶ。
// G1の出られる見込みが低いときは、優先出走権のとれる前哨戦（トライアル・ステップレース）を通る並びも比べる。
// プレイヤーの登録（h.rot.pins）はそのまま守り、そのまわりに組む。h.rot.lock の馬（自分で決める）は登録した週だけ走る
'use strict';

const ROT_W = 20;          // 何週先まで組むか（およそ5か月。登録がその先にあれば、そこまで。最長40週）
const ROT_TOP = 6;         // 1週に比べるレースの数（値打ちの高い順。G1は別に残す）
const ROT_KEEP = 1.1;      // 前に立てた予定のレースは少し重く見る（毎週ころころ変えない）
const ROT_ROUTES = 6;      // 前哨戦を通る並びを比べる数
// 前哨戦で権利の着順に入る見込み: 1〜5着以内の見込みの、勝ち負けの見込みへの足し（入着の分の式と同じ尺度）
const TOP_ADD = [0, 2.5, 4, 5, 5.5];

// h.rot: { pins: { 通しの週: レースの id か 'rest' }（プレイヤーの登録）, lock: 1（自分で決める）,
//          plan: [[通しの週, id], ...]（いちばん新しい予定）, keep: { w, runs }（その週に重く見る、前の週までの予定。変えすぎないため） }
const rotOf = h => (h.rot ||= { pins: {} });
const rotLocked = h => !!(h.rot && h.rot.lock);

// k 週先の週: 番組の週・年齢・月・通しの週
function rotWeek(h, now, k) {
  const s = S.week + k, wk = s % WEEKS.length;
  return { k, w: now + k, wk, a: ageOf(h) + Math.floor(s / WEEKS.length), m: WEEKS[wk].m };
}
// その週に出られる状態か（年齢・2歳の6月・故障の療養）。8歳の年明けには引退している
const rotAble = (h, W) => W.a >= 2 && W.a < 8 && !(W.a === 2 && W.m < 6) && !(h.injW && h.injW > W.w) && !jraWaiting(h, W.w);   // 地方から移籍して待つ間（locjra.js）
// 先の週の勝ち負けの見込み: その週の年齢と月の成長で、斤量と気性の分を入れる（馬場・天気と、ライバルの申込はまだ分からない）。
// 今の見立ての調子は、先の週ほど薄れる（1週ごとに COND.a）。相手の水準は、その場の馬の上位か、重賞なら出られるライバルの上位の何頭かが来ると見たときの強さ（rivalBar）の、高いほう。
// 今週の見込み（evOf）と同じく、牝馬の当日の力（sexAdj。いまの年齢で）と海外の遠征の不利（ovsAway。自分の馬だけが使う。海外の大レースは rivalBar が0）も入れる
const rotMargin = (h, rc, W) => (baseRating(h, rc.sf, rc.dist) + xpBonus(h)) * growMul(h.gr, W.a + (W.m - 1) / 12) - aptPen(h, rc.sf, rc.dist) + sexAdj(h, rc)
  + dayAdj(h, rc, false) + condExp(h, W.w - W.k) * COND.a ** W.k - (rc.abroad ? ovsAway(rc) : 0) - Math.max(rc.str + fieldMax(rc.field), rivalBar(rc, W.w));
// 先の週の重賞に来そうなライバルの強さ: 出られるライバル（その週の年齢・クラス、故障の療養中を除く）の当日の力を高い順に並べ、
// G1は2番目・G2は5番目・G3は16番目・リステッドとオープンは28番目（ゲームの中で申し込んだライバルのいちばん強い馬が、出られるライバルの中で何番目かの中央値。1世代500頭で2年測った。
// 強い馬ほど大きなレースへ行くので、格が下がるほど上位は来ない。ライバルは世代の上位から並ぶので、1世代の頭数を増やしても上からの順位のまま）。
// その週に8歳になる馬は年明けに引退しているので数えない。ライバルの世界（S.rv.key）・年・レース・週ごとに覚える（年が明けたら、引退と新しい世代を入れて計り直す）
const RV_BAR_K = { 4: 2, 3: 5, 2: 16 }, RV_BAR = new Map();
function rivalBar(p, w) {
  if (!S.rv || !(p.g || p.cls === 'op') || p.extra) return 0;
  const key = (S.rv.key || S.seed || 1) + '|' + S.year + '|' + p.id + '|' + w;
  if (RV_BAR.has(key)) return RV_BAR.get(key);
  if (RV_BAR.size > 3000) RV_BAR.clear();
  const rc = raceOf(p), yo = Math.floor(w / WEEKS.length) - S.year, k = RV_BAR_K[gradeRank(p.g)] || 28, top = [];
  // 高い順の k 頭だけ持つ（並べ替えたときの k 番目と同じ値）
  const add = v => { let i = top.length; if (i === k) { if (!(v > top[k - 1])) return; i = k - 1; } while (i > 0 && top[i - 1] < v) { top[i] = top[i - 1]; i--; } top[i] = v; };
  for (const g of rvBarGroups(yo)) if (rvCanEnter(g.list[0], p, g.a)) for (const r of g.list) if (!(r.injW && r.injW > w)) add(effRating(r, rc));
  const v = top.length ? top[top.length - 1] : 0;
  RV_BAR.set(key, v);
  return v;
}
// その週に走れる年齢のライバルを、出られるレースが同じ組（性・その週の年齢・クラス・勝ち数。canEnter が見るもの）に分ける。
// レースごとに組の1頭で出られるかを確かめる。まとめて計る間（ability.js の calcBatch）は、年の差 yo ごとに1回だけ分ける
function rvBarGroups(yo) {
  const c = calcOf(S.rv), memo = c && (c.bar ||= new Map());
  if (memo && memo.has(yo)) return memo.get(yo);
  const gs = new Map();
  for (const r of rvActive()) {
    const a = ageOf(r) + yo; if (a < 2 || a >= RV.retireAge) continue;
    const x = r.r, key = `${r.sx}|${a}|${horseLevel(r, a)}|${x.n === 0}|${x.w >= 1}|${x.gw >= 1 || x.w >= 2}|${x.g1 >= 1 || x.gw >= 2}`;
    let g = gs.get(key); if (!g) gs.set(key, g = { a, list: [] }); g.list.push(r);
  }
  const out = [...gs.values()];
  if (memo) memo.set(yo, out);
  return out;
}

// その週に予定に入れられるレース（値打ちの高い順）。今週は当日の見込み（馬場・申込予定のライバル）、先の週は rotMargin。
// 勝ち負けの見込みは馬の能力で決まるので、1回の予定の中ではレースごとに1回だけ計る（mg）
function rotOption(h, p, W, prev, mg = new Map()) {
  const rc = raceOf(p), key = W.k + '|' + p.id;
  if (!mg.has(key)) mg.set(key, W.k ? rotMargin(h, rc, W) : evOf(h, rc).margin);
  const margin = mg.get(key);
  return { p, rc, W, margin, v0: planVal(h, rc, margin, horseLevel(h, W.a)), keep: prev.has(W.w + '|' + p.id) ? ROT_KEEP : 1 };
}
function rotCands(h, W, prev, mg) {
  if (!rotAble(h, W) || !debutOK(h, W.a, W.m, W.w)) return [];
  let out = [];
  for (const p of WEEK_RACES[W.wk]) {
    if (!canEnter(h, p, W.a) || summerRest(h, p)) continue;
    const o = rotOption(h, p, W, prev, mg);
    if (o.v0 > 0 && challengeOK(h, p, W.a, o.margin)) out.push(o);
  }
  out.sort((x, y) => y.v0 - x.v0);
  out = out.filter((o, i) => i < ROT_TOP || isG1(o.p));
  for (const o of out) { const e = rotChance(h, o.p, W.w); o.ch = e.p; o.via = e.via; o.v = o.v0 * o.ch * o.keep * (ROT_PRIO_VIA.has(e.via) ? ROT_PRIO : 1); }
  return out;
}
// 出られる見込み（entry.js の entryChance。出走馬の決定と同じ規則で、レーティング上位・GⅠ等優先・ファン投票・除外馬の優先と順位を見る）。
// 今週は、申込予定のライバルと自分のほかの登録馬も申込馬に入れる（先の週はまだ分からないので、混み具合の見込みだけ）。
// ライバルには週送り（season.js の weekGroups）と同じく当日の力 A を付ける（entryDraw がフィラーを残りの強さに弱める分）
const weekKnown = (h, p, w) => {
  if (w !== absWeek()) return null;   // 先の週の名前のある申込馬は分からない（entryChance。2勝・3勝クラスは申込の多さから混み具合を見る）
  return [...byStatus('train').filter(x => x.id !== h.id && S.entries[x.id] === p.id).map(x => entryCandidate(x, p, w)), ...rvKnown(p, w)];
};
// 申込予定のライバルの申込馬の形（まとめて計る間は、レースごとに1回だけ作る。ability.js の calcBatch）
function rvKnown(p, w) {
  const c = calcOf(p);
  if (c && c.known) return c.known;
  const rc = raceOf(p), v = rvPlanOf(p.id).map(x => ({ ...entryCandidate(x, p, w), A: effRating(x, rc) }));
  if (c) c.known = v;
  return v;
}
const rotChance = (h, p, w) => entryChance(h, p, w, weekKnown(h, p, w));
// 出られる見込みがこれより低いレースは予定に入れない（除外されるレースに延々と登録しない。プレイヤーの登録は別）。
// 優先出走権・除外馬の優先で入れるレースは、権利の期限があるので少し重く見る
const ROT_CH_MIN = CHANCE_LOW, ROT_PRIO = 1.15, ROT_PRIO_VIA = new Set(['rights', 'excl']);   // 画面の「除外の可能性大」と同じ境目
// 予定の中で勝ち上がったと見る見込み。勝つ見込みがこれ以上のレースのあとは、1つ上のクラスとして先を組む（「勝ち上がれば」）
const ROT_WIN = 0.5;
// 予定の中の馬: 勝ち上がったと見た数 dw と、予定の中でもう走ったか d（新馬戦は1回だけ）を足した、成績だけ違う馬。
// 勝ち上がりの収得賞金は1勝あたり400万円と見る（新馬・未勝利・1勝クラスの勝ち。出られる見込みの順位に使う）
const rotAs = (h, dw, d) => dw || d ? { ...h, r: { ...h.r, w: h.r.w + dw, n: h.r.n + d, sk: (h.r.sk || 0) + 400 * dw } } : h;

// 予定を探す（週ごとの疲労・続けての出走数・前走からの週・勝ち上がったと見た数・走ったかの組で、値打ちの合計のいちばん大きい並び）。
// weeks[k]: { W, pin（その週に決めたレースの候補か 'rest'）, only（必ず走るレースの候補）, lock, boost（レースの id → 出られる見込みを足した候補） }。
// cands(k, dw, d): その週にその馬として出られるレース
// 1走でたまる疲労と放牧までの走数は、調教師の使い方の癖で変わる（races.js の runFat・loadMax）
// 状態の鍵: ふつうは数（疲労は0〜100の整数、ほかは1桁）。そうでない値のときだけ文字列
const rotKey = s => Number.isInteger(s.f) && s.f >= 0 && s.c >= 0 && s.c < 10 && s.g >= 0 && s.g < 10 ? s.f * 1000 + s.c * 100 + s.g * 10 + s.dw * 2 + s.d : `${s.f}|${s.c}|${s.g}|${s.dw}|${s.d}`;
function rotSearch(h, weeks, gap0, chain0, cands) {
  const lm = loadMax(h), fat = new Map(), lv = new Map();
  const fatOf = o => { let v = fat.get(o); if (v === undefined) { v = runFat(o.rc, h); fat.set(o, v); } return v; };
  let cur = new Map([['', { f: h.fat, c: chain0, g: gap0, dw: 0, d: 0, v: 0, back: null, run: null }]]);
  for (const [k, wkx] of weeks.entries()) {
    const next = new Map(), lists = new Map();
    const put = s => { const key = rotKey(s), o = next.get(key); if (!o || s.v > o.v) next.set(key, s); };
    // その週に走れるレースは、勝ち上がったと見た数と走ったかの組ごとに1回だけ並べる（状態は何百もある）
    const runsOf = (dw, d) => {
      const key = dw * 2 + d;
      if (!lists.has(key)) lists.set(key, wkx.pin === 'rest' ? [] : wkx.pin ? [wkx.pin] : wkx.only ? [wkx.only] : wkx.lock ? [] : cands(k, dw, d).map(o => (wkx.boost && wkx.boost.get(o.p.id)) || o));
      return lists.get(key);
    };
    const lvOf = (dw, d) => { const key = k * 8 + dw * 2 + d; if (!lv.has(key)) lv.set(key, horseLevel(rotAs(h, dw, d), wkx.W.a)); return lv.get(key); };
    for (const s of cur.values()) {
      const chain = s.g >= BREAK_W ? 0 : s.c;
      const runs = runsOf(s.dw, s.d);
      if (!wkx.only && (!wkx.pin || wkx.pin === 'rest')) put({ f: Math.max(0, s.f - 8), c: s.g + 1 >= BREAK_W ? 0 : s.c, g: Math.min(BREAK_W, s.g + 1), dw: s.dw, d: s.d, v: s.v, back: s, run: null, ifWin: s.ifWin });
      for (const o of runs) {
        // プレイヤーの登録は疲れていても守るが、その前の予定は、登録したレースに疲れを残さないように組む（残る並びは大きく割り引く）
        const tired = s.f > fatLimit(o.p) || chain >= lm;
        if ((tired || o.ch < ROT_CH_MIN) && o !== wkx.pin) continue;   // 出られる見込みの低いレースも組まない（前哨戦で権利をとる並びは見込みを足してから見る）
        const up = s.dw < 2 && lvOf(s.dw, s.d) < 4 && winP(o.margin) >= ROT_WIN ? 1 : 0;
        put({ f: Math.min(100, (isG1(o.rc) ? s.f * G1_CARRY : s.f) + fatOf(o)), c: Math.min(lm, chain + 1), g: 1, dw: s.dw + up, d: 1, v: s.v + o.v - (tired ? 1e6 : 0), back: s, run: o, ifWin: s.dw > 0 });
      }
    }
    cur = next;
    if (!cur.size) return null;
  }
  let best = null;
  for (const s of cur.values()) if (!best || s.v > best.v || (s.v === best.v && s.f < best.f)) best = s;
  const runs = [];
  for (let s = best; s; s = s.back) if (s.run) runs.unshift({ o: s.run, ifWin: s.ifWin });
  return { v: best.v, runs };
}

// 予定。{ w0（作った週）, runs: [{ w, id, p, ch, v, why, pin }], rests: [{ from, to, why }], target }。過ぎた週は除いて返す。
// 走るか、成績・故障・登録が変わるか、ROT_REUSE 週たつまでは作り直さない（予定どおりに休んでいれば、先の予定はそのまま使える）
const ROT_REUSE = 4;
const ROT_CACHE = new WeakMap();
function rotPlan(h) {
  const now = absWeek(), rot = rotOf(h);
  for (const w in rot.pins) if (+w < now) delete rot.pins[w];
  if (h.st !== 'train') return { w0: now, runs: [], rests: [], target: null };
  const key = [S.seed, h.r.n, h.r.w, h.r.gw, h.r.g1, h.injW || 0, h.lastW ?? '', h.excl ? h.excl.lastW : '', rot.lock ? 1 : 0, h.tr || '', condMark(h, now).i, JSON.stringify(rot.pins)].join('|');
  const c = ROT_CACHE.get(h);
  // 前の週に立てた予定の今週のレースは、今週の顔ぶれ（申込予定のライバル）で出られる見込みを見直し、低ければ組み直す
  const stale = pl => { const r = pl.w0 !== now && pl.runs.find(x => x.w === now && !x.pin); return !!r && rotChance(h, r.p, now).p < ROT_CH_MIN; };
  if (c && c.key === key && now >= c.plan.w0 && now - c.plan.w0 < ROT_REUSE && Math.max(0, c.plan.f0 - 8 * (now - c.plan.w0)) === h.fat && !stale(c.plan)) return rotView(c.plan, now);
  return calcBatch(() => rotPlanMake(h, now, rot, key));   // 組む間は馬ごとに決まる分を1回だけ計る（ability.js）
}
function rotPlanMake(h, now, rot, key) {
  if (S.rv) rvPlanMake();   // 今週の見込みに入る申込予定のライバルを先に決めておく
  // 重く見る前の予定は、前の週までに立てたもの（同じ週に登録を変えて作り直しても、登録を戻せば同じ予定に戻る）
  if (!rot.keep || rot.keep.w !== now) rot.keep = { w: now, runs: rot.plan || [] };
  const prev = new Set(rot.keep.runs.map(([w, id]) => w + '|' + id));
  const far = Math.max(0, ...Object.keys(rot.pins).map(w => +w - now + 1));
  const K = Math.min(40, Math.max(ROT_W, far)), weeks = [], mg = new Map(), memo = new Map();
  for (let k = 0; k < K; k++) {
    const W = rotWeek(h, now, k), pv = rot.pins[W.w];
    let pin = pv === 'rest' ? 'rest' : null;
    if (pv && pv !== 'rest') { const p = PROGRAM_BY_ID.get(pv); if (p && p.wk === W.wk && rotAble(h, W) && canEnter(h, p, W.a)) { pin = rotOption(h, p, W, prev, mg); pin.ch = rotChance(h, p, W.w).p; pin.v = pin.v0 * pin.ch; pin.pin = true; } }
    weeks.push({ W, pin, lock: !!rot.lock });
  }
  const cands = (k, dw, d) => {
    const key = `${k}|${dw}|${d}`;
    if (!memo.has(key)) memo.set(key, rotCands(rotAs(h, dw, d), weeks[k].W, prev, mg));
    return memo.get(key);
  };
  const gap0 = h.lastW != null ? Math.min(BREAK_W, Math.max(1, now - h.lastW)) : BREAK_W, chain0 = campaignN(h, now);
  let best = rotSearch(h, weeks, gap0, chain0, cands) || { v: 0, runs: [] }, route = null;
  // 前哨戦を通る並び: G1の出られる見込みが低ければ、同じ年の前哨戦（2〜10週前）で権利の着順に入る見込みを、本番の見込みに足す
  if (!rot.lock) {
    let n = 0;
    for (const x of weeks) for (const o of x.pin ? [] : cands(x.W.k, 0, 0)) {
      if (!isG1(o.p) || o.ch >= 0.5 || n >= ROT_ROUTES) continue;
      for (const [from, to, top, topM] of PRIORITY_RIGHTS) {
        if (to !== o.p.nm) continue;
        const k = h.r.w === 0 ? topM : top;
        if (!k) continue;
        for (const y of weeks.slice(Math.max(0, x.W.k - 10), Math.max(0, x.W.k - 1))) {
          // 前哨戦: その週の候補か、プレイヤーが登録したレース
          const t = y.pin ? (y.pin !== 'rest' && y.pin.p.nm === from ? y.pin : null) : cands(y.W.k, 0, 0).find(c => c.p.nm === from);
          if (!t || Math.floor(y.W.w / WEEKS.length) !== Math.floor(x.W.w / WEEKS.length) || n >= ROT_ROUTES) continue;
          n++;
          const ch = o.ch + (1 - o.ch) * winP(t.margin + TOP_ADD[k - 1]), o2 = { ...o, ch, v: o.v0 * ch * o.keep };
          const alt = weeks.map(z => z === y && !y.pin ? { ...z, only: t } : z === x ? { ...z, boost: new Map([[o.p.id, o2]]) } : z);
          const r = rotSearch(h, alt, gap0, chain0, cands);
          if (r && r.v > best.v) { best = r; route = { t, o: o2, top: k }; }
        }
      }
    }
  }
  const runs = best.runs.map(({ o, ifWin }) => ({ w: o.W.w, k: o.W.k, id: o.p.id, p: o.p, ch: o.ch, v: o.v, pin: !!o.pin, margin: o.margin, ifWin }));
  // 目標: 予定の中でいちばん格の高いレース（同じ格なら値打ちの高いもの）。オープン・重賞の馬だけ
  const graded = runs.filter(r => r.p.g || r.p.cls === 'op');
  const target = graded.length ? graded.reduce((a, b) => gradeRank(b.p.g) > gradeRank(a.p.g) || (gradeRank(b.p.g) === gradeRank(a.p.g) && b.v > a.v) ? b : a) : null;
  for (const r of runs) {
    const right = PRIORITY_RIGHTS.find(([from, to]) => from === r.p.nm && runs.some(x => x.w > r.w && x.p.nm === to));
    r.why = r.pin ? '登録' : r === target ? '目標' : right ? `${right[1]}の前哨戦（${h.r.w === 0 ? right[3] : right[2]}着までに優先出走権）` : '';
    if (route && r.id === route.o.p.id && r.w === route.o.W.w && !r.pin) r.why = r === target ? '目標（前哨戦で権利をとる）' : r.why;
  }
  // 休み: 故障の療養と、8週以上あける休み（続けて走ったあとの放牧、G1馬・重賞2勝以上の馬の7・8月は夏休み）。いちばん先の予定のあとは数えない
  const rests = [];
  if (h.injW && h.injW > now) rests.push({ from: now, to: h.injW - 1, why: '故障の療養' });
  let last = h.lastW != null ? h.lastW : now - 1;
  for (const r of runs) {
    const from = Math.max(now, last + 1, h.injW || 0);
    if (r.w - last >= BREAK_W && r.w > from) {
      const mid = rotWeek(h, now, Math.round((from + r.w - 1) / 2) - now);
      rests.push({ from, to: r.w - 1, why: !h.r.n && r === runs[0] ? 'デビューに向けて調整' : isTopHorse(h) && (mid.m === 7 || mid.m === 8) ? '夏休み' : '放牧' });
    }
    last = r.w;
  }
  const plan = { w0: now, f0: h.fat, runs, rests, target };
  rot.plan = runs.map(r => [r.w, r.id]);
  ROT_CACHE.set(h, { key, plan });
  return plan;
}
// 予定のうち、今週から先の分
function rotView(plan, now) {
  if (plan.w0 === now) return plan;
  const runs = plan.runs.filter(r => r.w >= now);
  return { ...plan, runs, rests: plan.rests.filter(r => r.to >= now).map(r => ({ ...r, from: Math.max(now, r.from) })), target: runs.includes(plan.target) ? plan.target : null };
}

// 今週のおまかせ: 今週の登録か、調教師の予定。自分で決める馬は、登録のない週は休み
function rotPick(h) {
  const now = absWeek(), rot = rotOf(h), pin = rot.pins[now];
  if (pin === 'rest') return 'rest';
  if (pin && eligible(h).some(r => r.id === pin)) return pin;
  if (rot.lock || isInj(h) || h.st !== 'train') return 'rest';
  const r = rotPlan(h).runs.find(x => x.w === now);
  return r && eligible(h).some(x => x.id === r.id) ? r.id : 'rest';
}

// ---- プレイヤーの操作 ----
// 予定を作り直したあと、今週を決めていない馬の今週の登録を、新しい予定から埋め直す（出馬投票のあとは変えない）
function rotRefresh(h) {
  if (cardNow()) return;
  if (rotOf(h).pins[absWeek()] === undefined) delete S.entries[h.id];
  ensureEntries();
}
// 今週のレース（か休み）を決める
function rotEnter(h, v) {
  if (cardNow() || h.loc) return false;   // 南関東の所属は JRA のレースに登録しない（local.js）
  rotOf(h).pins[absWeek()] = v; S.entries[h.id] = v;
  return true;
}
// レース p（番組の週。過ぎた週なら来年）に登録する。もう登録していれば外す。返り値は登録したか
function rotToggle(h, p) {
  const year = p.wk < S.week ? S.year + 1 : S.year, w = raceAbsWeek(p, year), rot = rotOf(h), now = w === absWeek();
  if ((now && cardNow()) || h.loc) return null;
  // 今週は登録のとおり（調教師が入れたものも）。外すとその週は休み。先の週は、外すと調教師に任せる
  const on = now ? S.entries[h.id] !== p.id : rot.pins[w] !== p.id;
  if (on) rot.pins[w] = p.id; else if (now) rot.pins[w] = 'rest'; else delete rot.pins[w];
  if (now) S.entries[h.id] = on ? p.id : 'rest';
  rotRefresh(h);
  return on;
}
// 予定から外す（その週は休み）／登録を外す（調教師に戻す）
function rotSkip(h, w) { if (w === absWeek() && cardNow()) return; rotOf(h).pins[w] = 'rest'; if (w === absWeek()) S.entries[h.id] = 'rest'; rotRefresh(h); }
function rotUnpin(h, w) { if (w === absWeek() && cardNow()) return; delete rotOf(h).pins[w]; if (w === absWeek()) delete S.entries[h.id]; rotRefresh(h); }
// おまかせ（調教師が組む）／自分で決める（登録した週だけ走る）
function rotMode(h, lock) {
  const rot = rotOf(h);
  if (lock) rot.lock = 1; else delete rot.lock;
  rotRefresh(h);
}
// おまかせで全部: 自分で決める馬のほかは、登録を消して調教師の予定に戻す。返り値は戻した頭数
function rotAll() {
  if (cardNow()) return 0;
  let n = 0;
  for (const h of byStatus('train')) {
    if (rotLocked(h) || h.loc) continue;
    rotOf(h).pins = {}; delete S.entries[h.id]; n++;
  }
  ensureEntries();
  return n;
}
// 週が替わったとき: 過ぎた登録と、もう出られない登録（勝ってクラスが上がった・年齢）を消し、消したものをレポートに書く
function rotTidy(h, notes) {
  const rot = h.rot; if (!rot || !rot.pins || h.loc) return;
  const now = absWeek();
  for (const w in rot.pins) {
    const id = rot.pins[w];
    if (+w < now) { delete rot.pins[w]; continue; }
    if (id === 'rest') continue;
    const p = PROGRAM_BY_ID.get(id), W = rotWeek(h, now, +w - now);
    if (p && p.wk === W.wk && W.a < 8 && canEnter(h, p, W.a)) continue;
    delete rot.pins[w];
    const why = !p ? '' : p.cls === 'shinba' && h.r.n ? 'デビューを済ませたので' : LEVEL[p.cls] < horseLevel(h, W.a) ? `${LV_JP[horseLevel(h, W.a)]}に上がったので` : '出られる条件から外れたので';
    if (p && notes) notes.push(`${esc(h.nm)}は${why}、登録していた${esc(p.nm)}（${mdLabel(p.md)}）の登録を外しました。調教師が予定を組み直します`);
  }
}
