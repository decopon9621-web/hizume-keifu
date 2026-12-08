// 出走できる馬の決め方（2026年度のJRAの規則）。申込がフルゲートを超えたら、自分の馬もライバルも同じ手順で選ぶ
// 規則の表は js/data/entry.js、考え方と組み込み方は docs/design/entry.md
'use strict';

// ---- 申込馬（候補）の形。自分の馬・ライバル・フィラーで同じ ----
// { id, nm, mine, kind: 'jra'|'nar'|'foreign'（所属。省略は jra）, sex: 'M'|'F', age,
//   lv: 該当する競走条件（0＝未出走・未勝利、1〜3＝1〜3勝クラス、4＝オープン）, starts: 通算の出走数,
//   sk: 収得賞金, skTurf: 芝のオープン・1勝クラスで得た収得賞金（春の3歳GⅠ）, dp: 出走馬決定賞金（3歳以上の重賞・L・GⅠ）,
//   lastW: 前走の通しの週（absWeek。未出走は null）, lastPos: 前走の着順（JRAの平地だけ。地方・海外・障害は null）, transfer: 地方・外国から転入して初出走,
//   excl: 除外の記録 { kind: 'shinba'|'op23', n: 回数, lastW: 最後に除外された週 }, rights: [{ to, y, from, pos, nar }]（GⅠ等優先）,
//   rating: レーティング（ポンド）, fan: ファン投票の順位, fanPts: 人気の目安（順位がないとき並べる）, hw: ハンデ戦の負担重量, block: '美浦'|'栗東',
//   filler: フィラー（名前のない申込馬）なら true, z: フィラーの強さ（相手の基準からの標準偏差。simulate の相手に使える） }

const LV_JP = ['未勝利', '1勝クラス', '2勝クラス', '3勝クラス', 'オープン'];
const STAGE_JP = { rating: 'レーティング上位', rights: 'GⅠ等優先（トライアル・前哨戦）', fan: 'ファン投票上位', foreign: '外国馬', nar: '地方馬の優先', topweight: 'ハンデ上位', excl: '除外馬の優先', rank: '順位', all: '全頭出走' };
const PRIORITY_STAGES = new Set(['rating', 'rights', 'fan', 'foreign', 'nar', 'topweight', 'excl']);

// ---- 種つきの乱数（0以上1未満）。同じ鍵なら同じ並びになる ----
function entryRng(...k) {
  let a = hash32(k.join('|')) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gaussOf = rng => { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const pickOf = (rng, list) => { let r = rng(); for (const [v, p] of list) if ((r -= p) < 0) return v; return list[list.length - 1][0]; };

// ---- レースの区分 ----
// 出走可能頭数。重賞一覧の定め → 一般事項Ⅲの表（芝は使用コース A〜D）。地方の交流重賞はJRAの出走枠、海外は選定なし
function fullGate(p) {
  if (p.abroad) return Infinity;
  if (p.nar) return p.slots || NAR_SLOTS;
  if (GATE_SPECIAL[p.nm]) return GATE_SPECIAL[p.nm];
  const v = FULL_GATE[p.venue], t = v && v[p.sf + (p.lay === '外' || p.lay === '直' ? p.lay : '')];
  const n = t && t[p.dist];
  if (n === undefined) return 18;   // 表にない距離（テストで検査する）
  return typeof n === 'number' ? n : n[Math.min(Math.max(0, 'ABCD'.indexOf(p.rail || 'A')), n.length - 1)];
}
const raceAbsWeek = (p, year = S ? S.year : PROGRAM_YEAR) => year * WEEKS.length + p.wk;
const youngAge = p => p.age === '2' || p.age === '3';
const isYoungOp = p => p.cls === 'op' && youngAge(p);
// 除外された馬に次走の優先が付く種類：新馬、2・3歳の重賞以外のオープン（リステッドを含む）
const exclKindOf = p => p.extra ? null : p.cls === 'shinba' ? 'shinba' : isYoungOp(p) && !isGraded(p) ? 'op23' : null;
// 自ブロックの指定開催なら、先に並ぶトレセン（美浦・栗東）
function homeBlockOf(p) { const b = HOME_BLOCK[p.venue]; return p.extra || !b ? null : typeof b === 'string' ? b : b[p.kai] || null; }
const g1Group = p => G1_GROUP[p.nm] || (p.age === '2' ? 'two' : p.age === '3' ? 'autumn3' : 'older');

// 残りの馬の並べ方（一般事項Ⅴ2(2)の順位表の種類）
function rankType(p) {
  if (p.nar) return youngAge(p) ? 'sk' : 'dp';   // 地方の交流重賞：選考委員会の基準は非公開なので賞金順で近似
  if (isG1(p)) return G1_METHOD[g1Group(p)].rest;
  if (p.cls === 'op') return isYoungOp(p) ? 'sk' : p.g ? 'dp' : 'opOld';   // 古馬の重賞・リステッドは出走馬決定賞金、オープン特別は順位表
  if (p.cls === 'c3' || p.cls === 'c2') return p.cls;
  if (p.cls === 'c1') return !youngAge(p) && homeBlockOf(p) ? 'c1home' : 'c1y';
  if (p.cls === 'mishori') return homeBlockOf(p) ? 'mishoriHome' : 'mishori';
  return 'shinba';
}
// 優先の段階と残りの並べ方
function entryPlan(p) {
  if (p.abroad) return { open: true, stages: [], rest: 'sk' };
  if (p.nar) return { stages: [], rest: rankType(p) };
  if (isG1(p)) { const m = G1_METHOD[g1Group(p)]; return { stages: m.stages, rest: m.rest, g1: true }; }
  const st = ['foreign', 'nar'];
  if (p.wt === 'ハンデ') st.push('topweight');
  if (exclKindOf(p)) st.push('excl');
  return { stages: st, rest: rankType(p) };
}

// ---- 順位 ----
// 前走の成績による優先：k＝3 は成績対象期間(a)の3着以内、k＝5 は(b)の5着以内。直前の1走だけを見る
const isFresh = (c, now, k) => c.lastPos != null && c.lastW != null && c.lastPos <= k && now > c.lastW && now - c.lastW <= (k === 3 ? ENTRY_RULE.periodA : ENTRY_RULE.periodB);
const intervalOf = (c, now) => c.lastW == null ? 1e9 : now - c.lastW;   // 出走間隔（週）。初出走（転入を含む）はいちばん長い扱い
const RANK_LV = { c1y: 1, c1home: 1, c2: 2, c3: 3, opOld: 4 };

// 順位表の段（小さいほど上）。[段, 段の中の並び]。同じ値どうしは抽選
// R はレースのクラス。正規のクラス：前走の成績 → 転入初出走 → 出走間隔の長い順。下のクラス（格上挑戦）は上から順に 転入初出走 → 間隔。最後に未出走 → 未勝利（間隔順）
function tableKey(c, R, k, iv, now) {
  if (c.lv >= R) return isFresh(c, now, k) ? [1, 0] : c.transfer ? [2, 0] : [3, -iv];
  if (c.lv >= 1) { const g = 4 + 2 * (R - 1 - c.lv); return c.transfer ? [g, 0] : [g + 1, -iv]; }
  const g = 2 + 2 * R; return !c.starts ? [g, 0] : [g + 1, -iv];
}
function restKey(c, type, p, now) {
  const iv = intervalOf(c, now);
  switch (type) {
    case 'sk': return [-c.sk];
    case 'skTurf': return [-(c.skTurf ?? c.sk)];
    case 'dp': return [-c.lv, -(c.dp ?? c.sk)];
    case 'shinba': return [0];
    case 'opOld': case 'c3': return tableKey(c, RANK_LV[type], 3, iv, now);
    case 'c2': case 'c1y': return tableKey(c, RANK_LV[type], 5, iv, now);
    case 'c1home': {   // 3歳以上1勝クラスの指定開催：自ブロック（1〜3）→ 他ブロック（4〜6）→ 未出走・未勝利（自 7・8、他 9・10）
      const o = c.block === homeBlockOf(p) ? 0 : 3;
      if (c.lv >= 1) return isFresh(c, now, 5) ? [o + 1, 0] : c.transfer ? [o + 2, 0] : [o + 3, -iv];
      const g = o ? 9 : 7; return !c.starts ? [g, 0] : [g + 1, -iv];
    }
    case 'mishori': case 'mishoriHome': {   // 未勝利：前走5着以内 → 未出走 → 出走間隔。指定開催は自ブロックの3段 → 他ブロックの3段
      const o = type === 'mishoriHome' && c.block !== homeBlockOf(p) ? 3 : 0;
      return isFresh(c, now, 5) ? [o + 1, 0] : !c.starts ? [o + 2, 0] : [o + 3, -iv];
    }
  }
  return [-c.lv];
}
// 順位の段の説明（画面・レポート用）
function rankText(c, type, p, now) {
  const iv = c.lastW == null ? null : now - c.lastW;
  switch (type) {
    case 'sk': return `収得賞金${yen(c.sk)}`;
    case 'skTurf': return `芝の収得賞金${yen(c.skTurf ?? c.sk)}`;
    case 'dp': return `${LV_JP[c.lv]}・出走馬決定賞金${yen(c.dp ?? c.sk)}`;
    case 'shinba': return '新馬（全頭が同じ順位）';
  }
  const blk = type === 'c1home' || type === 'mishoriHome' ? (c.block === homeBlockOf(p) ? '自ブロック・' : '他ブロック・') : '';
  const R = RANK_LV[type] || 0, k = type === 'c3' || type === 'opOld' ? 3 : 5;
  if (c.lv >= R && isFresh(c, now, k)) return `${blk}前走${k}着以内（${iv}週前）`;
  if (c.transfer) return `${blk}転入初出走`;
  if (!c.starts) return `${blk}未出走`;
  return `${blk}${R && c.lv < R ? `格上挑戦（${LV_JP[c.lv]}）・` : ''}出走間隔${iv == null ? 'なし' : iv + '週'}`;
}

const cmpKey = (a, b) => { for (let i = 0; i < Math.max(a.k.length, b.k.length); i++) { const d = (a.k[i] || 0) - (b.k[i] || 0); if (d) return d; } return a.t - b.t; };
const sameKey = (a, b) => a.k.length === b.k.length && a.k.every((v, i) => v === b.k[i]);
const kindOf = c => c.kind || 'jra';
const hasRight = (c, p, year, nar = false) => (c.rights || []).some(r => r.to === p.nm && r.y === year && !!r.nar === nar);
// 地方馬の優先出走（一般事項Ⅴ2(4)ハ）: GⅠは[地]の権利のある馬。GⅠのステップ競走は芝実績馬だけ（ゲームは芝実績を持たないので優先しない）。
// ほか（特別指定交流競走と、ダートの交流重賞）はすべての地方馬（申し込めるのは競走条件の合う馬と、古馬のダートの重賞はオープンの馬だけ。locjra.js の locJraCan）
const narPrio = (c, p, year, g1) => kindOf(c) === 'nar' && (g1 ? hasRight(c, p, year, true) : !(LOC_JRA_STEP.has(p.nm) && !LOC_JRA_DIRT.has(p.nm)) || !!c.turf);   // ダートの交流重賞はステップでも地方馬の優先。芝のステップは芝実績馬（c.turf）だけ
// 除外された馬の次走優先権が、このレースで使えるか（同じ種類の競走で、最後の除外から2か月以内）
const exclValid = (e, p, now) => !!e && e.kind === exclKindOf(p) && now > e.lastW && now - e.lastW <= ENTRY_RULE.exclKeepW;
const fanPtsOf = c => c.fanPts ?? (c.dp ?? c.sk) * FILL.fanPerDp;

// 規則で申し込めない馬（canEnter で見ていないもの）。理由の文か null
function entryBar(c, p) {
  if (p.wt === 'ハンデ' && !p.extra && (c.starts || 0) < ENTRY_RULE.hcMinStarts) return 'ハンデ戦は通算2走以上の馬だけ';
  return null;
}

// 優先の段階に入る馬（並べた順）と、その段階で入れる上限
function stageList(st, pool, ctx) {
  const { p, now, year, cap, tick, fanOf } = ctx, R = ENTRY_RULE, rt = R.rating;
  const mk = (c, k) => ({ c, k, t: tick.get(c) });
  let m = [], limit = Infinity;
  if (st === 'rating') {   // 日本馬のうち 110（牝馬106）以上。牝馬は4ポンド足して並べる。同じ値は出走馬決定賞金（「総合勘案」の代わり）
    m = pool.filter(c => kindOf(c) !== 'foreign' && c.rating != null && c.rating >= (c.sex === 'F' ? rt.minF : rt.min))
      .map(c => mk(c, [-(c.rating + (c.sex === 'F' ? rt.fBonus : 0)), -(c.dp ?? c.sk)]));
    limit = rt.top;
  } else if (st === 'rights') m = pool.filter(c => hasRight(c, p, year)).map(c => mk(c, [0]));
  else if (st === 'fan') { m = pool.filter(c => kindOf(c) === 'jra' && fanOf(c) <= FAN_VOTE.within).map(c => mk(c, [fanOf(c)])); limit = FAN_VOTE.top; }
  else if (st === 'foreign') m = pool.filter(c => kindOf(c) === 'foreign').map(c => mk(c, [0]));
  else if (st === 'nar') m = pool.filter(c => narPrio(c, p, year, ctx.g1)).map(c => mk(c, [0]));
  else if (st === 'topweight') { m = pool.filter(c => c.hw != null).map(c => mk(c, [-c.hw])); limit = R.hcTop; }   // 同じ重量は抽選
  else if (st === 'excl') {   // 除外回数の多い順（同じ回数は抽選。オープンは収得賞金順に準じる）。新馬は5頭分を優先にあてない
    const op = exclKindOf(p) === 'op23';
    m = pool.filter(c => exclValid(c.excl, p, now)).map(c => mk(c, op ? [-c.excl.n, -c.sk] : [-c.excl.n]));
    if (!op) limit = Math.max(0, cap - R.exclFreeSlots);
  }
  return { list: m.sort(cmpKey), limit };
}

// ---- 出走馬の決定（一般事項Ⅴ2。GⅠは重賞競走一覧の選定方法） ----
// race: 番組のレース（PROGRAM の要素か raceOf の結果）、candidates: 申込馬の配列、rng: 抽選の乱数
// opt: { cap: 出走可能頭数, now: レースの通しの週, year, lean: 境目（line）だけ要る（出られる見込みの entrySamples。除外の理由の文・notes・border は作らない。乱数は同じに引く） }。
// 戻り値の reason は 'lottery'（非当選）・'rank'（非抽選）・'ineligible'
function selectRunners(race, candidates, rng = Math.random, opt = {}) {
  const p = race, plan = entryPlan(p), cap = opt.cap ?? fullGate(p), lean = !!opt.lean;
  const now = opt.now ?? raceAbsWeek(p), year = opt.year ?? Math.floor(now / WEEKS.length);
  const excluded = [], via = {}, notes = [];
  let pool = [];
  for (const c of candidates) { const why = entryBar(c, p); if (why) excluded.push({ c, reason: 'ineligible', text: why }); else pool.push(c); }
  const n = pool.length, head = lean ? '' : `申込${n}頭・${isFinite(cap) ? `フルゲート${cap}頭` : '頭数の制限なし'}`;
  if (plan.open || n <= cap) {
    pool.forEach(c => { via[c.id] = 'all'; });
    if (!lean) notes.push(`${head}。全頭が出走${plan.open ? '（海外は登録・招待で決まる）' : ''}`);
    return { runners: pool, excluded, via, notes, cap, n, over: false, border: null };
  }
  // 抽選の札：同じ順位の馬は札の小さい順に入る（同じ順位の中だけの抽選と同じ）
  const tick = new Map(pool.map(c => [c, rng()]));
  let fanOf = c => c.fan ?? 99;
  if (plan.stages.includes('fan')) {
    const jra = pool.filter(c => kindOf(c) === 'jra');
    if (jra.some(c => c.fan == null)) {   // 順位がそろっていなければ、人気の目安で申込馬の中の順位を付ける
      const rk = new Map([...jra].sort((a, b) => fanPtsOf(b) - fanPtsOf(a) || tick.get(a) - tick.get(b)).map((c, i) => [c, i + 1]));
      fanOf = c => rk.get(c) ?? 99;
    }
  }
  const ctx = { p, cap, now, year, tick, fanOf, g1: !!plan.g1 };
  const runners = [], parts = [];
  // 段階ごとの境目（出られる見込みの計算に使う。entryChance）: 段階・上限・残りの枠・入れた数・最後に入れた馬の順位の鍵、順位の段の残りの枠・ボーダー
  const line = { stages: [], rankLeft: 0, rankN: 0, rankLast: null, rankLastC: null, fanPts: plan.stages.includes('fan') ? pool.filter(c => kindOf(c) === 'jra').map(fanPtsOf).sort((a, b) => b - a) : null };
  let border = null;
  // 枠が尽きたところで切る。同じ順位の馬が枠の内と外に分かれたら、外れた馬は非当選
  const cut = (list, take, label, textOf) => {
    if (lean) return;
    const last = list[take - 1], tie = list.filter(m => last && sameKey(m, last)), inTie = tie.filter(m => list.indexOf(m) < take).length;
    for (const m of list.slice(take)) {
      const lot = !!last && sameKey(m, last);
      excluded.push({ c: m.c, reason: lot ? 'lottery' : 'rank', text: lot ? `${textOf(m.c)}の${tie.length}頭で${inTie}枠の抽選に外れた（非当選）` : `${textOf(m.c)}では順位が足りない（非抽選。${label}）` });
    }
    border = last ? { stage: label, c: last.c, text: tie.length > inTie ? `${textOf(last.c)}の${tie.length}頭で${inTie}枠を抽選` : `${textOf(last.c)}まで`, lottery: tie.length > inTie } : { stage: label, c: null, text: '優先の馬で枠が埋まった', lottery: false };
  };
  for (const st of plan.stages) {
    const left = cap - runners.length;
    if (left <= 0) break;
    const { list, limit } = stageList(st, pool, ctx);
    if (!list.length) continue;
    const take = Math.min(limit, list.length, left), inn = new Set(list.slice(0, take).map(m => m.c));
    line.stages.push({ st, limit, left, take, last: take ? list[take - 1].k : null });
    for (const c of inn) { runners.push(c); via[c.id] = st; }
    pool = pool.filter(c => !inn.has(c));
    parts.push(`${STAGE_JP[st]}${take}頭`);
    if (take === left && (list.length > take || pool.length)) {   // 優先の馬だけで枠が埋まった。残りは全部除外
      if (!lean) {
        const rest = list.slice(take), restSet = new Set(rest.map(m => m.c));
        cut(list, take, `${STAGE_JP[st]}の馬で枠が埋まった`, () => STAGE_JP[st]);
        for (const c of pool.filter(c => !restSet.has(c))) excluded.push({ c, reason: 'rank', text: `優先出走の馬で枠が埋まった（非抽選）` });
      }
      pool = [];
      break;
    }
  }
  if (pool.length) {
    const left = cap - runners.length;
    const ranked = pool.map(c => ({ c, k: restKey(c, plan.rest, p, now), t: tick.get(c) })).sort(cmpKey);
    ranked.slice(0, left).forEach(m => { runners.push(m.c); via[m.c.id] = 'rank'; });
    Object.assign(line, { rankLeft: left, rankN: ranked.length, rankLast: left > 0 && ranked.length >= left ? ranked[left - 1].k : null, rankLastC: left > 0 && ranked.length >= left ? ranked[left - 1].c : null });
    if (left > 0) parts.push(`順位で${Math.min(left, ranked.length)}頭`);
    if (ranked.length > left && !lean) cut(ranked, left, left > 0 ? `ボーダーは${rankText(ranked[left - 1].c, plan.rest, p, now)}` : '優先の馬で枠が埋まった', c => rankText(c, plan.rest, p, now));
  }
  if (!lean) notes.push(`${head}。${parts.join('・')}${border ? `（${border.text}）` : ''}。除外${excluded.filter(e => e.reason !== 'ineligible').length}頭`);
  return { runners, excluded, via, notes, cap, n, over: true, border, rest: plan.rest, line };
}

// 出走できた理由・除外の理由の文（画面・レポート用）
function viaText(res, c, p, now = raceAbsWeek(p)) {
  const v = res.via[c.id];
  if (!v) { const e = res.excluded.find(x => x.c === c); return e ? e.text : ''; }
  return v === 'rank' ? rankText(c, res.rest || rankType(p), p, now) : STAGE_JP[v];
}

// ---- 混み具合（申込頭数）とフィラー ----
// 混み具合の区分（js/data/entry.js の DEMAND）
function demandKey(p) {
  if (p.nar) return isG1(p) ? 'narG1' : 'nar';
  const m = WEEKS[p.wk] ? WEEKS[p.wk].m : +p.md.slice(0, 2), y = youngAge(p);
  if (p.cls === 'shinba') return p.age === '3' ? (m <= 1 ? 'shinba3a' : 'shinba3b') : m <= 7 ? 'shinba2a' : m <= 9 ? 'shinba2b' : 'shinba2c';
  if (p.cls === 'mishori') return p.age === '2' ? (m <= 9 ? 'mishori2a' : 'mishori2b') : m <= 2 ? 'mishori3a' : m <= 6 ? 'mishori3b' : 'mishori3c';
  if (p.cls === 'c1') return y ? 'c1y' : 'c1';
  if (p.cls === 'c2' || p.cls === 'c3') return p.cls;
  const g = p.g === 'G1' ? 'G1' : p.g === 'G2' ? 'G2' : p.g === 'G3' ? 'G3' : p.g === 'L' ? 'L' : 'op';
  return y ? g + 'y' : g === 'G3' && p.wt === 'ハンデ' ? 'G3h' : g;
}
// 申込頭数を1回引く（フルゲート × exp(μ + σ×N(0,1))）
// 名前のある馬（1世代1,000頭。牡馬はおよそ2勝クラス・牝馬は1勝クラスの水準まで）がその水準の馬の全部とみるレース: JRA の2勝・3勝クラスと
// オープン（リステッド・重賞・GⅠ）。地方・海外のレース（JRA の申込枠）はいままでどおり
const namedLevel = p => !p.extra && !p.abroad && !p.nar && (p.cls === 'c2' || p.cls === 'c3' || p.cls === 'op');
function sampleDemand(p, rng, cap = fullGate(p)) {
  if (!isFinite(cap)) return 0;
  const [mu, sg] = DEMAND[demandKey(p)] || [0, 0.3];
  return Math.max(1, Math.round(cap * Math.exp(mu + sg * gaussOf(rng))));
}
// 海外の大レースに遠征する JRA の馬の頭数を1回引く（平均 ABROAD_JP のポアソン分布）
function abroadDemand(p, rng) {
  const m = ABROAD_JP[p.nm] ?? ABROAD_JP_MIN, u = rng();
  let k = 0, q = Math.exp(-m), s = q;
  while (u > s && k < 20) { k++; q *= m / k; s += q; }
  return k;
}

// 2・3歳の重賞の1着賞金の中央値（フィラーの収得賞金に使う）
const G_PRIZE = {};
function typicalPrize(age, g) {
  const k = age + g;
  if (G_PRIZE[k] === undefined) {
    const v = PROGRAM.filter(q => !q.extra && q.age === String(age) && q.g === g).map(q => q.prize).sort((a, b) => a - b);
    G_PRIZE[k] = v.length ? v[Math.floor(v.length / 2)] : { G1: 13000, G2: 5400, G3: 4000 }[g];
  }
  return G_PRIZE[k];
}
const gTier = g => g === 'G1' || g === 'Jpn1' ? 'G1' : g === 'G2' || g === 'Jpn2' ? 'G2' : g === 'G3' || g === 'Jpn3' ? 'G3' : g === 'L' ? 'L' : 'op';

// 2・3歳のオープンに申し込む馬の経歴（収得賞金）。新馬・未勝利の1勝に、1勝クラス・オープン・重賞の分を確率で足す。強い馬ほど足しやすい
function youngCareer(p, age, z, rng) {
  const g = gTier(p.g), P = FILL.young[age === 2 ? 2 : 3][g === 'L' || g === 'op' ? 'OP' : g], boost = Math.exp(0.5 * z);
  const turfP = p.sf === '芝' ? FILL.turfShare : 1 - FILL.turfShare;
  let sk = 400, skTurf = 0, w = 1, ow = 0, gw = 0;
  const add = (v, win) => { sk += v; if (rng() < turfP) skTurf += v; if (win) w++; };
  const gradeOf = () => g === 'G1' ? pickOf(rng, [['G3', .5], ['G2', .35], ['G1', .15]]) : g === 'G2' ? pickOf(rng, [['G3', .6], ['G2', .35], ['G1', .05]]) : g === 'G3' ? pickOf(rng, [['G3', .8], ['G2', .2]]) : 'G3';
  const gGain = pos => Math.floor(typicalPrize(age, gradeOf()) * (pos === 1 ? 1 : 0.4) / 2 / 10) * 10;
  if (rng() < Math.min(.95, P[0] * boost)) add(500, true);
  if (rng() < Math.min(.95, P[1] * boost)) { add(age === 2 ? (rng() < .4 ? 800 : 600) : (rng() < .4 ? 1200 : 1000), true); ow++; }
  const g2nd = rng() < Math.min(.95, P[2] * boost);
  if (g2nd) add(gGain(2), false);
  for (const q of [P[3], P[4]]) if (rng() < Math.min(.95, q * boost)) { add(gGain(1), true); gw++; }
  if (!ow && !gw && !g2nd && FILL.opFloor.has(age + g)) { add(rng() < .4 ? 1200 : 1000, true); ow++; }
  const lv = gw || ow || w >= 4 || (age === 2 && w >= 2) ? 4 : Math.min(3, w);
  return { lv, sk, skTurf, dp: sk, starts: w + 1 + Math.floor(rng() * 4) };
}

// フィラーを n 頭作る。opt: { now, cap, ratio: 申込÷フルゲート, known: 名前付きの申込馬（トライアルの権利の数から引く）, shift: 強さを下げる点（entryDraw） }
function entryFillers(p, n, rng, opt = {}) {
  const now = opt.now ?? raceAbsWeek(p), year = Math.floor(now / WEEKS.length), cap = opt.cap ?? fullGate(p), ratio = opt.ratio ?? n / cap;
  const rc = p.str === undefined ? raceOf(p) : p, mo = WEEKS[p.wk] ? WEEKS[p.wk].m : +p.md.slice(0, 2);
  const home = homeBlockOf(p), ek = exclKindOf(p), y = youngAge(p);
  const tier = p.nar ? (y ? 'young' : 'older') : p.cls === 'op' ? (y ? 'young' : p.g ? 'older' : 'opOld') : p.cls;
  const fem = FILL.female[isG1(p) ? 'g1' : isGraded(p) ? 'graded' : p.cls === 'op' ? 'op' : 'cond'];
  const R = { shinba: 0, mishori: 0, c1: 1, c2: 2, c3: 3 }[p.cls] ?? 4;
  const up = p.cls === 'c1' ? (!y && mo >= 9 ? FILL.up.c1late : FILL.up.c1) : p.cls === 'op' ? FILL.up[p.g ? (gTier(p.g) === 'G3' && p.wt === 'ハンデ' ? 'G3h' : gTier(p.g)) : 'op'] || 0 : FILL.up[p.cls] || 0;
  const debut = p.cls === 'mishori' ? FILL.debut[p.age === '2' ? 2 : mo <= 2 ? '3a' : mo <= 5 ? '3b' : '3c'] : 0;
  const gaps = tier === 'older' || tier === 'opOld' || tier === 'young' ? FILL.gapOp : FILL.gap;
  const exclP = ek ? FILL.exclShare[ek] * Math.max(0, (ratio - 1) / ratio) : 0, exclQ = clamp((ratio - 1.3) / (ratio + 1), 0, .6);
  const ref = p.wt === 'ハンデ' ? hcRef(rc) : 0;
  const out = [];
  for (let i = 0; i < n; i++) {
    const z = fillZ(rc, gaussOf(rng)) - (opt.shift || 0) / fillOf(rc), sex = p.sex === 'F' ? 'F' : rng() < fem ? 'F' : 'M';
    const age = p.age === '2' ? 2 : p.age === '3' ? 3 : p.age === '3+' && mo >= 6 && rng() < .3 ? 3 : 4 + Math.floor(rng() * 4);
    const block = home ? (rng() < FILL.home ? home : home === '美浦' ? '栗東' : '美浦') : rng() < .5 ? '美浦' : '栗東';
    const c = { id: `f${i}`, nm: `申込馬${i + 1}`, filler: true, mine: false, kind: 'jra', sex, age, z, block, transfer: false, excl: null, rights: [], lastW: null, lastPos: null };
    if (tier === 'young') Object.assign(c, youngCareer(p, age, z, rng));
    else if (tier === 'older') {
      const lvUp = rng() < up;
      c.lv = lvUp ? 3 : 4; c.starts = 8 + Math.floor(rng() * 16);
      c.dp = lvUp ? 1500 + Math.floor(rng() * 4) * 100 : Math.max(2400, Math.round(FILL.dpMed[gTier(p.g)] * Math.exp(FILL.dpSig * (0.8 * z + 0.6 * gaussOf(rng))) / 10) * 10);
      c.sk = lvUp ? 1500 : 2400 + Math.round((c.dp - 2400) * 0.5 / 10) * 10;
      c.rating = lbsOf(rc.str + fillOf(rc) * z + RT.fillUp - (sex === 'F' ? RT.fAllow * kappa(rc.dist) : 0));   // 名前のある馬と同じ物差し（rating.js の lbsOf）。名前のある馬は52週の最高なので、その分（RT.fillUp）を足す
      c.fanPts = Math.round(c.dp * FILL.fanPerDp * Math.exp(0.3 * gaussOf(rng)));
    } else {
      // 条件戦と古馬のオープン特別：クラス（格上挑戦は1つ下）・出走数
      c.lv = R >= 1 && rng() < up ? (R === 1 ? 0 : R - 1) : R;
      c.starts = p.cls === 'shinba' ? 0 : c.lv === 0 ? (p.cls === 'mishori' ? (rng() < debut ? 0 : 1 + Math.floor(rng() * 6)) : 3 + Math.floor(rng() * 8)) : c.lv * 3 + 2 + Math.floor(rng() * 8);
      c.sk = [0, 400, 900, 1500, 2400][c.lv] + (c.lv === 4 ? Math.round(1200 * Math.exp(0.7 * z) / 10) * 10 : 0);
      c.dp = c.sk;
    }
    if (c.starts > 0) {
      if (rng() < FILL.transfer && tier !== 'young' && tier !== 'older') c.transfer = true;
      else {
        c.lastW = now - pickOf(rng, gaps);
        c.lastPos = rng() < FILL.noJra ? null : rng() < FILL.win1 ? 1 : 2 + Math.floor(rng() * (FILL.posMax - 1));
      }
    }
    if (ek && rng() < exclP) c.excl = { kind: ek, n: 1 + (rng() < exclQ ? 1 + (rng() < exclQ ? 1 : 0) : 0), lastW: now - 1 - Math.floor(rng() * 4) };
    if (p.wt === 'ハンデ') { const Rz = rc.str + fillOf(rc) * z; c.hw = hcWeight(stdWeight(sex, age, rc), Rz, Math.max(ref, Rz), ref, rc); }
    out.push(c);
  }
  // GⅠ：トライアル・前哨戦の権利を取った馬（名前付きの申込馬が持つ分を引く）と、外国馬
  if (isG1(p) && !p.extra) {
    const known = opt.known || [];
    let slots = 0;
    for (const [from, to, top] of PRIORITY_RIGHTS) if (to === p.nm) slots += top;
    slots -= known.filter(c => hasRight(c, p, year)).length;
    const take = FILL.rightsTake[y ? 3 : 'older'];
    let k = 0;
    for (let i = 0; i < slots; i++) if (rng() < take) k++;
    const trials = PRIORITY_RIGHTS.filter(r => r[1] === p.nm);
    for (let i = 0; i < Math.min(k, out.length); i++) { const t = trials[i % trials.length]; out[i].rights = [{ to: p.nm, y: year, from: t[0], pos: 1 + Math.floor(rng() * t[2]) }]; }
    const mf = FILL.foreign[p.nm] || 0;
    if (mf) {   // ポアソン分布で頭数を引き、権利のない馬から外国馬にする
      let f = 0, L = Math.exp(-mf), q = rng(); while (q > L && f < 8) { f++; q *= rng(); }
      for (let i = out.length - 1; i >= 0 && f > 0; i--) if (!out[i].rights.length) { out[i].kind = 'foreign'; out[i].rating = null; f--; }
    }
  }
  return out;
}

// 申込から出走馬までを1回作る：名前付きの申込馬 known に、混み具合から引いた頭数のフィラーを足して選ぶ。
// 混み具合は現実の馬の申込なので、ライバル（現実の馬の代わり）はフィラーと入れ替え、自分の馬（mine）はその上に足す。
// フィラーは実際の申込馬のうちライバル（世代の上位500頭）に入らなかった残りなので、申込馬全体の平均がクラスの基準値になるように、
// 申し込んだライバルの強さ（known の A。週送りで渡す）が基準値を超える分だけ弱くする（docs/design/rivals.md §5.6 の Δ）。
// 重賞も同じ（前は入れておらず、重賞の出走馬の平均が基準値より 2〜6 点高かった。実際の重賞の出走馬の平均は基準値 ±1.5 点。tools/rivals/fit.txt）。
// 下げるのは名前のない馬の強さの SD（fillOf）の FILL_SHIFT_MAX 倍まで
const FILL_SHIFT_MAX = 2;
function entryDraw(p, known, rng, opt = {}) {
  const cap = opt.cap ?? fullGate(p), now = opt.now ?? raceAbsWeek(p);
  // 名前のある馬の水準のレース（namedLevel）は、名前のある馬と自分の馬だけが申し込み、名前のない馬は、実際の頭数（申込の多さ sampleDemand。フルゲートまで）に
  // 足りない分を埋めるだけ（申込の多さのためだけに馬を作らない。名前のない馬が名前のある馬を除外しない）。
  // ほかのレース（新馬・未勝利・1勝クラス）は、名前のある1世代1,000頭より下の馬が実際に大勢いるので、申込の多さから名前のない申込馬を作る。
  // JRA の GⅠ も申込の多さから: ライバルは GⅠ に強い順の10頭までしか申し込まないので（rivals.js の RV.g1Max）、残りの枠を争う名前のある水準の馬の代わり。
  // 見込み（opt.guess: 名前のある申込馬がまだ分からない先の週）の2勝・3勝クラスも申込の多さから（ライバルがその分を実際に申し込んで混むので）。
  // 規則で申し込めない馬（ハンデ戦の通算1走など。entryBar）は頭数に数えない
  const world = sampleDemand(p, rng, cap), rivals = known.filter(c => !c.mine);
  const free = namedLevel(p) && !isG1(p) && !(opt.guess && (p.cls === 'c2' || p.cls === 'c3'));
  const nf = free ? Math.max(0, Math.min(world, cap) - known.filter(c => !entryBar(c, p)).length) : Math.max(0, world - rivals.length);
  const str = p.str ?? raceOf(p).str, over = rivals.reduce((a, c) => a + (c.A != null ? c.A - str : 0), 0);
  const shift = nf && !p.extra ? clamp(over / nf, 0, FILL_SHIFT_MAX * fillOf(p.str === undefined ? raceOf(p) : p)) : 0;
  const fillers = entryFillers(p, nf, rng, { now, cap, ratio: isFinite(cap) ? (nf + known.length) / cap : 1, known, shift });
  return { ...selectRunners(p, [...known, ...fillers], rng, { cap, now, lean: opt.lean }), demand: nf + known.length, fillers };
}

// ---- ゲームの馬から申込馬を作る（自分の馬。ライバルも同じ形の記録なら使える） ----
// 同じ月の同じ名前のレース（番組の順）。戦績の行から番組のレースを探すのに使う（何十万回も引くので、初めて引くときに表を作る）
let PROGRAM_NM_M = null;
function programByNm(nm, m) {
  if (!PROGRAM_NM_M) { PROGRAM_NM_M = new Map(); for (const q of PROGRAM) { const k = q.nm + '|' + q.m; if (!PROGRAM_NM_M.has(k)) PROGRAM_NM_M.set(k, []); PROGRAM_NM_M.get(k).push(q); } }
  return PROGRAM_NM_M.get(nm + '|' + m) || [];
}
// 前走：noteRun で記録した週と着順。古いセーブは戦績（hist）の先頭から、同じ月の同じ名前のレースを探す
function histRace(e) {
  const [, m, nm] = e, list = programByNm(nm, m);
  return list.length ? list.reduce((a, b) => b.wk > a.wk ? b : a) : null;
}
function lastRunOf(h) {
  if (h.lastW != null) return { w: h.lastW, pos: h.lastPos ?? null };
  const e = h.hist && h.hist[0]; if (!e) return null;
  const q = histRace(e);
  const wk = q ? q.wk : Math.max(0, ...WEEKS.filter(w => w.m === e[1]).map(w => w.wk));
  return { w: e[0] * WEEKS.length + wk, pos: q && !q.extra ? e[4] : null };
}
// 戦績から収得賞金の加算を数え直す（noteRun の記録がないとき）。条件戦は名前が同じでも芝とダートがあるので、馬の得意な方を選ぶ
function histGains(h) {
  const out = [];
  for (const e of h.hist || []) {
    const [y, m, nm, , pos] = e;
    let list = programByNm(nm, m);
    if (list.length > 1) { const sf = h.t >= -0.15 ? '芝' : 'ダ', s = list.filter(q => q.sf === sf); if (s.length) list = s; }
    const q = list[0]; if (!q) continue;
    const gain = skGain(q, pos, h);
    if (gain) out.push({ w: y * WEEKS.length + q.wk, gain, q });
  }
  return out;
}
// 芝のオープン・1勝クラスで得た収得賞金（春の3歳GⅠの並べ方）。新馬・未勝利の1勝とダートの分は数えない
function skTurfOf(h) {
  if (h.skT != null) return h.skT;
  return histGains(h).filter(x => x.q.sf === '芝' && (x.q.cls === 'op' || x.q.cls === 'c1')).reduce((a, x) => a + x.gain, 0);
}
// 出走馬決定賞金：収得賞金 ＋ 約1年（52週）に得た加算額 ＋ 約2年（104週）のGⅠで得た加算額
function decisionPrize(h, now = absWeek()) {
  const log = h.skLog ? h.skLog.map(([w, gain, g1]) => ({ w, gain, g1 })) : histGains(h).map(x => ({ w: x.w, gain: x.gain, g1: isG1(x.q) }));
  return (h.r.sk || 0) + log.reduce((a, x) => a + (now - x.w <= 52 ? x.gain : 0) + (x.g1 && now - x.w <= 104 ? x.gain : 0), 0);
}
// レーティング（ポンド）の ratingOf は rating.js（過去52週に得た最高値）
// トライアルの権利：noteRun の記録。古いセーブは今年の戦績から
function rightsOf(h, year) {
  if (h.rights) return h.rights;
  const out = [];
  for (const e of h.hist || []) if (e[0] === year) out.push(...rightsFrom({ nm: e[2] }, e[4], h.r.w === 0, year));
  return out;
}
function entryCandidate(h, p, now = raceAbsWeek(p)) {
  const a = ageOf(h), rc = p.str === undefined ? raceOf(p) : p, x = candOf(h, a, now);
  return {
    id: h.id, nm: h.nm, mine: !!(S && S.horses[h.id]), kind: h.kind || ((h.loc && h.st === 'train') || h.rg === 'nar' ? 'nar' : 'jra'), sex: h.sx, age: a, lv: x.lv, starts: h.r.n,   // 地方の所属の自分の馬は地方馬（locjra.js）
    sk: h.rg === 'nar' ? jraSkOf(h) : h.r.sk || 0, skTurf: x.skTurf, dp: x.dp, lastW: x.lastW, lastPos: x.lastPos,
    transfer: (!!h.transfer && !h.r.n) || !!h.jtf, turf: (h.loc || h.rg === 'nar') && locTurfOk(h, now, p) ? true : undefined, excl: h.excl || null, rights: x.rights, rating: x.rating,
    fan: h.fan, fanPts: (h.r.e || 0) + 5000 * (h.r.g1 || 0), hw: p.wt === 'ハンデ' ? entryWeight(h, rc).w : null,
    block: h.block || (S && S.block) || ENTRY_BLOCK_DEFAULT,
  };
}
// 申込馬の形のうち、レースによらず手間のかかる分（クラス・戦績からの賞金・前走・権利・レーティング）。
// まとめて計る間（ability.js の calcBatch）は馬と週ごとに1回だけ計る（ライバルと調教師の予定は、同じ馬を何十のレースで見る）
function candOf(h, a, now) {
  const c = calcOf(h);
  if (c && c.cand && c.cand.now === now && c.cand.a === a) return c.cand;
  const last = lastRunOf(h), x = { now, a, lv: horseLevel(h, a), skTurf: skTurfOf(h), dp: decisionPrize(h, now), lastW: last ? last.w : null, lastPos: last ? last.pos : null,
    rights: rightsOf(h, Math.floor(now / WEEKS.length)), rating: ratingOf(h, now) };
  if (c) c.cand = x;
  return x;
}

// ---- 馬の記録（除外・前走・トライアルの権利） ----
// トライアル・前哨戦の着順から得る権利。wasMaiden はそのレースの前に未出走・未勝利だったか
function rightsFrom(p, pos, wasMaiden, year) {
  const out = [];
  for (const [from, to, top, topM] of PRIORITY_RIGHTS) if (from === p.nm) { const k = wasMaiden ? topM : top; if (k && pos <= k) out.push({ to, y: year, from, pos }); }
  return out;
}
// 除外されたことを馬に記録し、レポートに出す文を返す。
// 新馬：除外回数を足す（2か月以内の次の新馬戦で優先）。2・3歳オープン：除外の前の4週に走っていなければ付く（優先を使って除外されたら延長）。
// 2・3歳の重賞での除外は「最初の投票」に数えないので2・3歳オープンの優先は残る。それ以外の競走に投票して除外されたら、持っていた優先は消える
function recordExclusion(h, p, now = absWeek()) {
  const k = exclKindOf(p), e = h.excl, live = e && now - e.lastW <= ENTRY_RULE.exclKeepW, last = lastRunOf(h);
  if (k && live && e.kind === k) { e.n++; e.lastW = now; return `次走優先権（${k === 'shinba' ? '新馬' : '2・3歳オープン'}・除外${e.n}回）を2か月延長`; }
  if (k === 'shinba' || (k === 'op23' && (!last || now - last.w > ENTRY_RULE.exclGrantW))) {
    h.excl = { kind: k, n: 1, lastW: now };
    return `次走優先権（${k === 'shinba' ? '新馬' : '2・3歳オープン'}）。2か月以内に同じ種類のレースへ最初に申し込めば優先されます`;
  }
  if (e && live && e.kind === 'op23' && isYoungOp(p) && isGraded(p)) return '重賞での除外なので、2・3歳オープンの次走優先権はそのまま';
  if (e) { delete h.excl; return live ? '別の種類のレースに申し込んだので、次走優先権はなくなりました' : ''; }
  return k === 'op23' ? '除外の前の4週に走っていたので、次走優先権は付きません' : '';
}
// この馬がこのレースで持つ優先（画面用）。{ excl: 除外馬の優先（回数）か null, rights: このGⅠへの権利の配列 }
function entryPriority(h, p, now = raceAbsWeek(p)) {
  const e = h.excl, year = Math.floor(now / WEEKS.length);
  return { excl: exclValid(e, p, now) ? { n: e.n, until: e.lastW + ENTRY_RULE.exclKeepW } : null, rights: rightsOf(h, year).filter(r => r.to === p.nm && r.y === year) };
}
// レースに出たあとの記録（applyResult から呼ぶ）。opt: { now, gain: 収得賞金の加算, wasMaiden: レースの前に未勝利だったか }。得た権利を返す
function noteRun(h, p, pos, opt = {}) {
  const now = opt.now ?? absWeek();
  if (h.skT == null) h.skT = skTurfOf(h);
  if (opt.gain) {
    if (p.sf === '芝' && (p.cls === 'op' || p.cls === 'c1') && !p.nar) h.skT += opt.gain;
    h.skLog = [...(h.skLog || []).filter(([w]) => now - w <= 104), [now, opt.gain, isG1(p)]];
  }
  h.lastW = now; h.lastPos = p.extra ? null : pos;   // 地方・海外は前走の着順の優先に数えない（出走間隔には数える）
  h.runs = [...(h.runs || []).filter(w => w < now), now].slice(-(LOAD_MAX + 1));   // 走った週（放牧までの続けての出走を数える。races.js の campaignN。詰めて使う厩舎は6走まで）
  delete h.excl;
  if (h.jtf && !p.extra) delete h.jtf;   // 地方から移って JRA で初めて走った（転入初出走の順位はここまで。locjra.js の jraMove）
  const year = Math.floor(now / WEEKS.length), got = p.extra ? [] : rightsFrom(p, pos, !!opt.wasMaiden, year);
  if (got.length || h.rights) {   // 今年の権利だけ残す（戦績から数え直した分と重ならないように、同じ権利は1つに）
    const all = [...rightsOf(h, year).filter(r => r.y === year), ...got];
    h.rights = all.filter((r, i) => all.findIndex(x => x.to === r.to && x.from === r.from) === i);
  }
  return got;
}

// ---- 出走登録の画面の見込み ----
// 確実（優先出走権があるか、混まないレース）／当確（9割以上）／抽選（確率%）／除外濃厚（1割以下）。フィラーの模型で OUTLOOK_N 回引いて数える
const OUTLOOK_N = 160;
const outlookCache = new Map();
function entryOutlook(h, p, opt = {}) {
  const now = opt.now ?? raceAbsWeek(p), cap = fullGate(p);
  if (p.abroad) return { label: '確実', p: 1, why: '海外のレースは登録・招待で決まる', cap, over: 0 };
  const c = entryCandidate(h, p, now);
  const own = opt.known ?? (S ? byStatus('train').filter(x => x.id !== h.id && S.entries[x.id] === p.id).map(x => entryCandidate(x, p, now)) : []);
  // 名前のある馬の水準のレースは名前のない申込馬がいないので、その週のライバルの申込（週の初めにもう決めてあるとき）も入れる
  const rv = !opt.known && namedLevel(p) && S && S.rvPlan && S.rvPlan.w === now ? rvPlanOf(p.id).filter(x => x.id !== h.id).map(x => ({ ...entryCandidate(x, p, now), A: effRating(x, raceOf(p)) })) : [];
  const known = [...own, ...rv];
  const key = [p.id, now, JSON.stringify(c), known.map(k => k.id).join()].join('|');
  if (outlookCache.has(key)) return outlookCache.get(key);
  if (outlookCache.size > 400) outlookCache.clear();
  const bar = entryBar(c, p);
  if (bar) { const r = { label: '除外濃厚', p: 0, why: bar, cap, over: 1 }; outlookCache.set(key, r); return r; }
  const N = opt.n || OUTLOOK_N, rng = entryRng(S ? S.seed || 1 : 1, 'outlook', p.id, h.id, now);
  let got = 0, over = 0, prio = 0, lot = 0;
  const viaN = {}, dem = [], bval = [], btext = {}, rest = entryPlan(p).rest, num = { sk: c => c.sk, skTurf: c => c.skTurf ?? c.sk, dp: c => c.dp ?? c.sk }[rest];
  for (let i = 0; i < N; i++) {
    const r = entryDraw(p, [c, ...known], rng, { now, cap });
    dem.push(r.demand); if (r.over) over++;
    const b = r.border && r.border.c;   // 順位で入った最後の馬（ボーダー）
    if (b) { if (num && b.lv === c.lv) bval.push(num(b)); else { const t = rankText(b, rest, p, now); btext[t] = (btext[t] || 0) + 1; } }
    const v = r.via[c.id];
    if (v) { got++; viaN[v] = (viaN[v] || 0) + 1; if (PRIORITY_STAGES.has(v)) prio++; }
    else if ((r.excluded.find(e => e.c === c) || {}).reason === 'lottery') lot++;
  }
  const pr = got / N, top = Object.entries(viaN).sort((a, b) => b[1] - a[1])[0];
  const label = pr >= 0.999 && (prio === N || over === 0) ? '確実' : pr >= 0.9 ? '当確' : pr > 0.1 ? `抽選（${Math.round(pr * 100)}%）` : '除外濃厚';
  let why = top && PRIORITY_STAGES.has(top[0]) && top[1] >= N / 2 ? `${STAGE_JP[top[0]]}で優先出走` : rankText(c, rest, p, now);
  if (over / N < 0.5) why += `（フルゲートを超える見込み${Math.round(100 * over / N)}%）`;
  else if (pr < 0.999 && !(top && PRIORITY_STAGES.has(top[0]))) {   // ボーダーの目安（賞金順なら金額の中央値、順位表ならいちばん多い段）
    bval.sort((a, b) => a - b);
    const bt = Object.entries(btext).sort((a, b) => b[1] - a[1])[0];
    if (bval.length >= N / 4) why += `・ボーダーは${{ sk: '収得賞金', skTurf: '芝の収得賞金', dp: '出走馬決定賞金' }[rest]}${yen(bval[Math.floor(bval.length / 2)])}前後`;
    else if (bt) why += `・ボーダーは${bt[0]}`;
    if (lot / N >= 0.05) why += '（同じ順位の抽選になりやすい）';
  }
  dem.sort((a, b) => a - b);
  const r = { label, p: pr, why, cap, over: over / N, demand: dem[Math.floor(N / 2)], via: top ? top[0] : null };
  outlookCache.set(key, r);
  return r;
}

// ---- 出られる見込み（おまかせ・ローテーション・ライバル・画面で同じ） ----
// レースと週ごとに、申込の混み具合（フィラー）と名前のある申込馬 known で ENTRY_SAMPLES 回の出走馬の決定を引き、段階ごとの境目（selectRunners の line）を覚える。
// 馬1頭の見込みは、その馬がその決定に加わったら入るかを、同じ規則（レーティング上位・GⅠ等優先・ファン投票・ハンデ上位・除外馬の優先 → 順位）で見た割合
const ENTRY_SAMPLES = 12;
const sampleCache = new Map();
// known: 名前のある申込馬（null は分からない。先の週の見込み。entryDraw の guess）
function entrySamples(p, now, known = null) {
  // 鍵にはライバルの世界（S.rv.key）と、申込馬の当日の力 A も入れる（A のない見込みと A のある見込みで、同じ決定を使い回さない）
  const seed = S ? S.seed || 1 : 1, key = [seed, S && S.rv ? S.rv.key : '', p.id, now, known ? known.map(c => c.A != null ? c.id + ':' + c.A.toFixed(2) : c.id).join() : '?'].join('|');
  let out = sampleCache.get(key);
  if (out) return out;
  if (sampleCache.size > 2000) sampleCache.clear();
  out = [];
  for (let i = 0; i < ENTRY_SAMPLES; i++) {
    const r = entryDraw(p, known || [], entryRng(seed, 'line', now, p.id, i), { now, lean: true, guess: !known });
    out.push(r.over ? { over: true, rest: r.rest, cap: r.cap, ...r.line } : { over: false });
  }
  sampleCache.set(key, out);
  return out;
}
// 申込馬 c が、引いた決定 s に加わったら入るか: { v: 1（入る）・0.5（同じ順位の抽選）・0, via: 入る段階, pos: 順位の段での位置（入れない分も） }
function admitIn(c, p, s, now, year) {
  if (!s.over) return { v: 1, via: 'all' };
  // 地方馬の優先（地方の所属の自分の馬。locjra.js）: 名前のない申込馬に地方馬はいないので、引いた決定に地方馬の段はない。地方馬の段は外国馬の次（GⅠはレーティング・権利の次）で、ほぼいつも空きがある
  if (narPrio(c, p, year, isG1(p)) && entryPlan(p).stages.includes('nar')) return { v: 1, via: 'nar' };
  const rt = ENTRY_RULE.rating;
  for (const g of s.stages) {
    let k = null;
    if (g.st === 'rating') { if (kindOf(c) !== 'foreign' && c.rating != null && c.rating >= (c.sex === 'F' ? rt.minF : rt.min)) k = [-(c.rating + (c.sex === 'F' ? rt.fBonus : 0)), -(c.dp ?? c.sk)]; }
    else if (g.st === 'rights') { if (hasRight(c, p, year)) k = [0]; }
    else if (g.st === 'fan') { const rank = 1 + (s.fanPts || []).filter(v => v > fanPtsOf(c)).length; if (kindOf(c) === 'jra' && rank <= FAN_VOTE.within) k = [rank]; }
    else if (g.st === 'topweight') { if (c.hw != null) k = [-c.hw]; }
    else if (g.st === 'excl') { if (exclValid(c.excl, p, now)) k = exclKindOf(p) === 'op23' ? [-c.excl.n, -c.sk] : [-c.excl.n]; }
    if (!k) continue;
    if (g.take < Math.min(g.limit, g.left)) return { v: 1, via: g.st };   // その段階に空きがあった
    if (g.last) {
      const d = cmpKey({ k, t: 0 }, { k: g.last, t: 0 });
      if (d < 0 || (g.st === 'fan' && d === 0)) return { v: 1, via: g.st };   // ファン投票の順位は、加わると後ろの馬が1つ下がる
      if (d === 0) return { v: 0.5, via: g.st };
    }
  }
  if (!s.rankLeft) return { v: 0, via: '' };
  if (s.rankN < s.rankLeft) return { v: 1, via: 'rank' };
  const d = cmpKey({ k: restKey(c, s.rest, p, now), t: 0 }, { k: s.rankLast, t: 0 });
  return { v: d < 0 ? 1 : d === 0 ? 0.5 : 0, via: 'rank' };
}
// 馬 h がレース p（通しの週 now）に出られる見込み: { p: 割合, via: いちばん多い入り方, border: ボーダーの馬（順位の段）, rest: 順位の付け方, c: 申込馬の形 }。
// known: 名前のある申込馬（今週はライバルの申込予定と自分のほかの登録馬。先の週は分からないので空）
// known: 名前のある申込馬。渡さない・null は「分からない」（先の週。2勝・3勝クラスは申込の多さから混み具合を見る）
function entryChance(h, p, now = absWeek(), known = null) {
  const c = entryCandidate(h, p, now), bar = entryBar(c, p);
  if (bar) return { p: 0, via: '', why: bar, c };
  if (p.abroad) return { p: 1, via: 'all', c };
  const year = Math.floor(now / WEEKS.length), ss = entrySamples(p, now, known ? known.filter(x => x.id !== c.id) : null);
  let sum = 0; const vias = {}, borders = [];
  for (const s of ss) {
    const a = admitIn(c, p, s, now, year); sum += a.v;
    vias[a.via || 'out'] = (vias[a.via || 'out'] || 0) + 1;
    if (s.over && s.rankLastC) borders.push(s.rankLastC);
  }
  const via = Object.entries(vias).sort((a, b) => b[1] - a[1])[0][0], over = ss.filter(s => s.over).length / ss.length;
  return { p: sum / ss.length, via, over, borders, rest: entryPlan(p).rest, c };
}
// 見込みの言い方（画面）。「出走可能」（9割以上）・「ボーダー付近（○%）」・「除外の可能性大（理由）」と、理由（優先の段階、順位とボーダー）
const CHANCE_OK = 0.9, CHANCE_LOW = 0.4;
function chanceText(e, p, now) {
  if (e.why) return { label: '出られない', why: e.why, cls: 'bad' };
  const pr = e.p, stage = e.via && e.via !== 'rank' && e.via !== 'all' && e.via !== 'out' ? STAGE_JP[e.via] : '';
  let why = stage ? `${stage}で優先` : e.over < 0.5 ? `フルゲートを超える見込み${Math.round(e.over * 100)}%` : '';
  if (!stage && e.over >= 0.5 && e.borders.length) {
    // ボーダー（順位で入った最後の馬）の目安: 賞金で並べるレースは金額の中央、順位表のレースはいちばん多い段
    const num = { sk: c => c.sk, skTurf: c => c.skTurf ?? c.sk, dp: c => c.dp ?? c.sk }[e.rest];
    const mine = rankText(e.c, e.rest, p, now);
    if (num) {
      const v = e.borders.filter(b => b.lv === e.c.lv).map(num).sort((a, b) => a - b), mid = v.length ? v[Math.floor(v.length / 2)] : null;
      why = `${mine}・ボーダー${mid != null ? `${{ sk: '収得賞金', skTurf: '芝の収得賞金', dp: '出走馬決定賞金' }[e.rest]}${yen(mid)}前後${mid === num(e.c) ? '（同じ額の馬と抽選）' : ''}` : `は${LV_JP[e.borders[0].lv]}`}`;
    }
    else { const t = {}; for (const b of e.borders) { const x = rankText(b, e.rest, p, now); t[x] = (t[x] || 0) + 1; } why = `${mine}・ボーダーは${Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]}`; }
  }
  const label = pr >= CHANCE_OK ? '出走可能' : pr >= CHANCE_LOW ? `ボーダー付近（${Math.round(pr * 100)}%）` : `除外の可能性大（${Math.round(pr * 100)}%）`;
  return { label, why, cls: pr >= CHANCE_OK ? 'turf' : pr >= CHANCE_LOW ? 'warn' : 'bad' };
}
