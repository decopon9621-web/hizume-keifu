// 出走タブ（今週の出走登録と年間番組表。地方の画面と地方の番組表は ui/local.js）
'use strict';

function raceSwitch() {
  const v = S.ui.raceView || 'entry';
  const segs = [['entry', `${weekLabel()}の出走登録`], ['year', '年間番組表'], ['search', 'レースを探す'], ['local', `${locTabName()}${locHorses().length ? ` ${locHorses().length}頭` : ''}`]];
  if (narMode() || locHorses().length || v === 'locyear') segs.push(['locyear', '地方の番組表']);   // 地方の番組表（ui/local.js の locYearView）。地方の始め方か地方の馬がいるとき（ほかは「地方」の画面のボタンから）
  if (narMode()) segs.unshift(...segs.splice(3));   // 地方の始め方では地元の画面と地方の番組表を先に
  return `<div class="seg" role="group" aria-label="出走の表示">${segs.map(([k, l]) => `<button type="button" id="rv-${k}" class="seg-b" data-a="rview" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
}

// Course key for the course viewer: the layout-specific entry when the venue lists one, else the canonical distance.
function courseKey(venue, sf, dist, lay) { const cd = COURSE_DATA[venue]; if (!cd) return null; return lay && cd.d[sf + dist + lay] ? sf + dist + lay : cd.d[sf + dist] ? sf + dist : null; }

const courseText = p => `${p.sf}${p.dist}m${p.lay === '直' ? '・直線' : LAY_JP[p.lay] ? '・' + LAY_JP[p.lay] : ''}`;
const raceWhere = p => `${mdLabel(p.md)} ${p.abroad ? esc(p.abroad) + '・' : ''}${esc(p.venue)}${p.r ? p.r + 'R' : ''}`;
// 地方の交流重賞のJRA出走枠と、海外の遠征費
const extraNote = p => p.slots ? `JRA枠${p.slots}頭` : p.cost ? `遠征費${yen(p.cost)}` : '';
// 番組の出どころの断り: 前年の番組で埋めた週／番組は今年だが、出馬表がまだで頭数を前年の同じレースから仮置きした週
const weekChip = w => w.sub ? '<span class="chip warn" title="この週の番組はまだ発表前のため、前年の同じ時期の番組を使っています">前年の番組</span>'
  : w.hp ? '<span class="chip" title="この週はまだ出馬表が出ていないため、頭数は前年の同じレースのものを仮に使っています">頭数は前年</span>' : '';

// 番組表で「条件に合う」馬: その週の年齢（過ぎた週は来年）で、今の勝ち数のまま出られるか
function fitsLater(h, p) {
  const a = ageOf(h) + (p.wk < S.week ? 1 : 0);
  if (a < 2 || a > 7 || (a === 2 && p.m < 6)) return false;
  return canEnter(h, p, a);
}
const schedPool = () => mine().filter(h => (h.st === 'train' && !h.loc) || (h.st === 'young' && !narMode()));   // 南関東の所属は JRA の番組に出ない（地方の始め方の育成馬も地元に入る）

// Year schedule: every week of the real program — graded and listed races up front,
// the rest of the week's races in a fold that is filled when opened.
function scheduleView() {
  const filt = S.ui.schedF || 'all';
  const won = {};
  for (const h of mine()) for (const t of h.titles || []) { const nm = t.replace(/^\d+\s/, ''); won[nm] = (won[nm] || 0) + 1; }
  const pool = schedPool();
  const cards = WEEKS.map(w => {
    let top = WEEK_RACES[w.wk].filter(p => p.g).sort((a, b) => gradeRank(b.g) - gradeRank(a.g) || a.md.localeCompare(b.md) || a.r - b.r);
    if (filt === 'g1') top = top.filter(p => gradeRank(p.g) === 4);
    const fitsOf = p => pool.filter(h => fitsLater(h, p));
    if (filt === 'mine') top = top.filter(p => fitsOf(p).length);
    const others = WEEK_RACES[w.wk].filter(p => !p.g);
    const othersMine = filt === 'mine' ? others.filter(p => fitsOf(p).length).length : others.length;
    if (filt !== 'all' && !top.length && (filt === 'g1' || !othersMine)) return '';
    const rows = top.map(p => {
      const key = courseKey(p.venue, p.sf, p.dist, p.lay), rn = fitsOf(p);
      return `<li class="sr">${gradeBadge(p)}<span class="sr-n"><b>${esc(p.nm)}</b>${won[p.nm] ? `<span class="chip gold">自家優勝 ${won[p.nm]}回</span>` : ''}</span><span class="sr-p num">${yen(p.prize)}</span>
        <span class="sr-d"><span>${raceWhere(p)}</span>${key ? `<button class="linkish" type="button" data-a="gocourse" data-v="${esc(p.venue)}" data-k="${esc(key)}">${courseText(p)}</button>` : `<span>${courseText(p)}</span>`}<span>${ageLabel(p.age)}${p.sex ? '牝馬' : ''}・${esc(p.wt)}</span>${extraNote(p) ? `<span>${extraNote(p)}</span>` : ''}</span>
        ${rn.length ? `<span class="sr-m">${p.wk < S.week ? '来年 ' : ''}条件に合う馬${regButtons(p, rn)}</span>` : ''}</li>`;
    }).join('');
    const state = w.wk === S.week ? '<span class="chip turf">今週</span>' : w.wk < S.week ? '<span class="chip">次は来年</span>' : '';
    return `<section class="mon${w.wk === S.week ? ' now' : ''}${w.wk < S.week ? ' past' : ''}" id="wk-${w.wk}" aria-label="${weekLabel(w.wk)}">
      <header class="mon-h"><span class="mon-n">${w.m}<small>月第${w.n}週</small></span><span class="mon-v">${w.dates.map(mdLabel).join('・')} ／ ${w.venues.map(esc).join('・')}</span>${state}${weekChip(w)}</header>
      ${rows ? `<ul class="srs">${rows}</ul>` : ''}
      ${othersMine && filt !== 'g1' ? `<details class="cond" data-wk="${w.wk}"><summary>${filt === 'mine' ? `出られる条件戦・オープン ${othersMine}レース` : `条件戦・オープン ${others.length}レース`}</summary><div class="cond-body"></div></details>` : ''}
    </section>`;
  }).filter(Boolean);
  const F = [['all', 'すべて'], ['g1', 'G1だけ'], ['mine', '自分の馬が出られる']];
  const jra = PROGRAM.filter(p => !p.extra), nRaces = jra.length, nGraded = jra.filter(isGraded).length;
  const nNar = PROGRAM.filter(p => p.extra && p.nar).length, nAbroad = PROGRAM.filter(p => p.abroad).length;
  return `<div class="race-top"><h2 class="sec">年間番組表<small>${PROGRAM_YEAR}年のJRA平地番組 ${nRaces.toLocaleString('ja-JP')}レース（重賞${nGraded}）に、地方の交流重賞${nNar}と海外の大レース${nAbroad}を加えて週ごとに。日付は${PROGRAM_YEAR}年のもの。条件に合う馬は今の勝ち数で判定しています</small></h2><button class="btn" type="button" data-a="rview" data-v="search">条件でレースを探す</button></div>
    <div class="filters" role="group" aria-label="絞り込み">${F.map(([k, l]) => `<button class="fchip" type="button" id="sf-${k}" data-a="schedf" data-v="${k}" aria-pressed="${filt === k}">${l}</button>`).join('')}</div>
    <div class="sched">${cards.join('') || '<p class="muted">該当するレースはありません。</p>'}</div>`;
}

// 番組表の「条件戦・オープン」を開いたときに中身を作る（全レースを最初から描くと重いため）
function fillCondList(det) {
  const wk = +det.dataset.wk, mineOnly = (S.ui.schedF || 'all') === 'mine', pool = schedPool();
  const groups = new Map();
  for (const p of WEEK_RACES[wk]) {
    if (p.g) continue;
    const rn = pool.filter(h => fitsLater(h, p));
    if (mineOnly && !rn.length) continue;
    const k = p.md + '|' + p.venue;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push([p, rn]);
  }
  det.querySelector('.cond-body').innerHTML = [...groups.entries()].map(([k, list]) => {
    const [md, venue] = k.split('|');
    return `<div class="cg"><p class="cg-h">${mdLabel(md)} ${esc(venue)}</p><ul class="cl">${list.map(([p, rn]) => `<li><span class="cl-r num">${p.r}R</span><span class="cl-n">${esc(p.nm)}${p.cls === 'op' ? '<span class="chip">OP</span>' : ''}</span><span class="cl-c">${courseText(p)}・${ageLabel(p.age)}${p.sex ? '牝' : ''}</span><span class="cl-p num">${yen(p.prize)}</span>${rn.length ? `<span class="cl-m">${regButtons(p, rn)}</span>` : ''}</li>`).join('')}</ul></div>`;
  }).join('') || '<p class="small muted">該当するレースはありません。</p>';
}

// In the year schedule, bring this week's card just below the sticky header (taller on phones, offset by any safe area).
function scrollToWeek() {
  const c = S.ui.tab === 'race' && S.ui.raceView === 'year' && $('#wk-' + S.week), top = $('.top');
  if (c) window.scrollTo(0, Math.max(0, c.getBoundingClientRect().top + window.scrollY - (top ? top.getBoundingClientRect().bottom : 0) - 12));
  return !!c;
}

function raceView() {
  if (S.ui.raceView === 'year') return raceSwitch() + scheduleView();
  if (S.ui.raceView === 'search') return raceSwitch() + searchView();
  if (S.ui.raceView === 'local') return raceSwitch() + locView();   // 地方（ui/local.js）
  if (S.ui.raceView === 'locyear') return raceSwitch() + locYearView();   // 地方の番組表（ui/local.js）
  return raceSwitch() + entryView();
}

function entryView() {
  ensureEntries();
  const hs = byStatus('train').filter(h => !h.loc).sort((a, b) => ageOf(b) - ageOf(a) || b.r.w - a.r.w), nLoc = locHorses().length;
  const locNote = nLoc ? `<p class="small muted" style="margin:6px 0">地方に所属する馬が${nLoc}頭います（<button class="linkish small" type="button" data-a="rview" data-v="local">${locTabName()}</button>で今週のレースを選べます）。</p>` : '';
  const w = WEEKS[S.week];
  const top = WEEK_RACES[S.week].filter(p => p.g).sort((a, b) => gradeRank(b.g) - gradeRank(a.g));
  const g1line = top.length ? `<p class="g1line">${top.map(p => `<span>${gradeBadge(p)} ${esc(p.nm)} <small>${p.abroad ? esc(p.abroad) + '・' : ''}${esc(p.venue)}${courseText(p)}・${ageLabel(p.age)}${p.sex ? '牝馬' : ''}</small></span>`).join('')}</p>` : '';
  const lastBtn = lastRep ? `<button class="btn" type="button" data-a="lastrep">${lastRep.y}年${weekLabel(lastRep.wk)}の結果と映像</button>` : '';
  const title = `<h2 class="sec">${S.year}年${weekLabel()}の出走登録<small>${w.dates.map(mdLabel).join('・')} ／ ${w.venues.map(esc).join('・')}${w.sub ? '（前年の番組）' : w.hp ? '（頭数は前年の同じレースの仮置き）' : ''}</small></h2>`;
  if (!hs.length) return `<div class="race-top">${title}${lastBtn}</div>${g1line}${locNote}<div class="empty"><p style="margin:0">${nLoc ? `JRA に登録できる現役馬はいません（地方の馬は「${locTabName()}」でレースを選べます）。` : '現役の競走馬がいません。市場で2歳馬を買うか、生まれた仔の成長を待ちましょう。'}</p><button class="btn" type="button" data-a="tab" data-t="market">市場を見る</button></div>`;
  const voted = !!cardNow(), nAuto = hs.filter(h => !rotLocked(h)).length;
  return `<div class="race-top">${title}<div style="display:flex;gap:8px;flex-wrap:wrap">${lastBtn}${voted ? '<button class="btn primary" type="button" data-a="card">出馬表を見る</button>' : nAuto ? `<button class="btn" type="button" data-a="auto" title="「自分で決める」にした馬のほかは、登録を消して調教師の予定に戻します">おまかせで全部（${nAuto}頭）</button>` : ''}</div></div>
    ${g1line}${locNote}${tripConsultView(hs)}
    ${voted ? '' : lowChanceNote(hs)}
    ${voted ? '<p class="small" style="margin:8px 0">出馬投票を済ませました。出走馬・枠順・騎手は出馬表のとおりで、今週の登録・作戦・騎手はもう変えられません（来週から先の予定は変えられます）。「発走」で今週のレースを走らせます。</p>' : ''}
    ${dayBar()}
    ${upcomingView(hs)}
    <ul class="entries">${hs.map(entryRow).join('')}</ul>
    <p class="small muted">レースを押すと今週の出走に登録します（もう一度「休み」を押せば取り消し）。先の週のレースは「年間番組表」の馬の名前のボタンで登録できます。登録したレースは調教師もそのまま守り、そのまわりに予定を組みます。「自分で決める」にした馬は、登録した週だけ走ります。</p>
    <p class="small muted">印は相手関係を含めた見込みです（◎有力 ○勝ち負け ▲上位争い △一発に期待 ✕厳しい）。今週は申込予定のライバル（今週の想定）の強さも入っています。1走すると疲労が34〜50（厩舎の使い方で2割ほど増減）たまり、走らない週に8ずつ抜けます。調教師は疲労が${REST_FAT}を超える馬は休ませ（条件戦のあとは中3週、重賞のあとは中4週。G1だけは${G1_FAT}まで向かうので、前哨戦から中2週で本番へ行けます。G1 の前に残っていた疲れは G1 のあと半分だけ残るので、G1 から中3週の G1 へも続けて使えます）、${BREAK_W}週あけずに${LOAD_MAX}走したら放牧に出し、G1馬・重賞2勝以上の馬は7・8月を夏休みにします（G1・G2と、G1の優先出走権がかかる前哨戦は別）。間隔を詰めて使う厩舎は1走でたまる疲労が少なく（次に使えるまでが短い）、${LOAD_MAX + 1}走まで続けて使い、間隔をあけて使う厩舎は疲労が多く、${LOAD_MAX - 1}走で放牧に出します（調教師の持ち味は馬の詳細で見られます）。クラスより上のレースは勝ち負けの見込みがあるときだけ挑みます。疲労が40を超えて走ると能力が落ち、45を超えると故障しやすくなります。</p>`;
}

// ---- 出走の予定（調教師のローテーションとプレイヤーの登録） ----
const raceDay = p => `${mdLabel(p.md)} ${p.abroad ? esc(p.abroad) + '・' : ''}${esc(p.venue)}${p.r ? p.r + 'R' : ''}`;
// 予定の1行（週・格・レース・コース・理由）。w: 通しの週
const weekOf = w => WEEKS[((w % WEEKS.length) + WEEKS.length) % WEEKS.length];
// その馬の今週と先の予定（今週は登録のとおり、先は調教師の予定と登録）。[{ w, p, pin, why, ch }]
function horseRuns(h, plan = rotPlan(h)) {
  const now = absWeek(), cur = S.entries[h.id], p0 = cur && cur !== 'rest' ? PROGRAM_BY_ID.get(cur) : null;
  const r0 = plan.runs.find(r => r.w === now);
  const head = p0 ? [{ w: now, p: p0, pin: !!(h.rot && h.rot.pins[now] === cur), why: r0 && r0.id === cur ? r0.why : '', ch: r0 && r0.id === cur ? r0.ch : 1 }] : [];
  return [...head, ...plan.runs.filter(r => r.w > now)];
}
// 出走の見込みの短い印（優先出走権の前哨戦や、賞金順で除外されそうなとき）
const chanceChip = ch => ch < 0.5 ? '<span class="chip warn">除外の恐れ</span>' : ch < 0.9 ? '<span class="chip">抽選</span>' : '';
// ローテーションの一覧（今週から先。休みの区切りも）。edit: 外すボタンを付ける
function rotList(h, edit = true) {
  const plan = rotPlan(h), now = absWeek(), runs = horseRuns(h, plan), voted = !!cardNow();
  const items = [...runs.map(r => ({ w: r.w, r })), ...plan.rests.map(s => ({ w: s.from, s }))].sort((a, b) => a.w - b.w || (a.s ? -1 : 1));
  if (!items.length) return `<p class="small muted rot-none">${rotLocked(h) ? '「自分で決める」馬です。今週のレースを押すか、年間番組表で先のレースを登録してください。' : '先の予定はまだありません（出られるレースがないか、休ませています）。'}</p>`;
  return `<ol class="rot">${items.map(({ r, s }) => {
    if (s) return `<li class="rot-rest"><span class="rot-w">${mdLabel(weekOf(s.from).dates[0])}〜</span><span>${esc(s.why)}（${s.to - s.from + 1}週）</span></li>`;
    const p = r.p, tag = r.pin ? '<span class="chip turf">登録</span>' : r.why ? `<span class="chip${r.why.startsWith('目標') ? ' gold' : ''}">${esc(r.why)}</span>` : '<span class="chip">予定</span>';
    const x = edit && !(r.w === now && voted) ? (r.pin ? `<button class="rot-x" type="button" data-a="rotunpin" data-id="${h.id}" data-w="${r.w}" aria-label="${esc(p.nm)}の登録を外す" title="登録を外す（調教師に任せる）">×</button>`
      : `<button class="rot-x" type="button" data-a="rotskip" data-id="${h.id}" data-w="${r.w}" aria-label="${esc(p.nm)}を予定から外す" title="この週は休ませる">×</button>`) : '';
    const win = r.ifWin ? '<span class="chip" title="前のレースを勝ってクラスが上がったときの予定">勝ち上がれば</span>' : '';
    return `<li class="rot-i${r.w === now ? ' now' : ''}${r.pin ? ' pin' : ''}"><span class="rot-w">${r.w === now ? '今週' : mdLabel(p.md)}</span><span class="rot-n">${gradeBadge(p)}<b>${esc(p.nm)}</b><small class="muted">${esc(p.venue)} ${courseText(p)}</small>${tag}${win}${chanceChip(r.ch ?? 1)}</span>${x}</li>`;
  }).join('')}</ol>`;
}
// これからの出走予定（12週）。週ごとに、走る予定の馬とレース
function upcomingView(hs) {
  const now = absWeek(), by = new Map();
  for (const h of hs) for (const r of horseRuns(h)) if (r.w < now + 12) { if (!by.has(r.w)) by.set(r.w, []); by.get(r.w).push([h, r]); }
  if (!by.size) return '';
  const rows = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([w, list]) => {
    const W = weekOf(w);
    return `<li${w === now ? ' class="now"' : ''}><span class="upc-w">${w === now ? '今週' : `${W.m}月第${W.n}週`}<small>${W.dates.map(mdLabel).join('・')}</small></span><span class="upc-r">${list.map(([h, r]) => `<button class="upc-e${r.pin ? ' pin' : ''}" type="button" data-a="horse" data-id="${h.id}" title="${r.pin ? '登録したレース' : '調教師の予定'}"><b>${esc(h.nm)}</b>${gradeBadge(r.p)}${esc(r.p.nm)}<small>${esc(r.p.venue)}${courseText(r.p)}${r.pin ? '・登録' : r.ifWin ? '・勝ち上がれば' : ''}</small></button>`).join('')}</span></li>`;
  }).join('');
  return `<section class="upc" aria-label="これからの出走予定"><h3 class="upc-h">これからの出走予定<small>12週先まで。<b>登録</b>はプレイヤーが決めたレース、ほかは調教師の予定</small></h3><ol class="upc-l">${rows}</ol></section>`;
}
// おまかせ／自分で決める の切り替え
const rotModeSeg = h => `<div class="seg mini" role="group" aria-label="${esc(h.nm)}のレースの決め方">${[['0', 'おまかせ'], ['1', '自分で決める']].map(([v, l]) => `<button type="button" class="seg-b" data-a="rotmode" data-id="${h.id}" data-v="${v}" aria-pressed="${(v === '1') === rotLocked(h)}">${l}</button>`).join('')}</div>`;
// 番組表のレースに、条件に合う自分の馬を登録するボタン（登録済みは押すと外す）
function regButtons(p, hs) {
  if (!hs.length) return '';
  const year = p.wk < S.week ? S.year + 1 : S.year, w = raceAbsWeek(p, year), locked = w === absWeek() && !!cardNow();
  return `<span class="regs">${hs.map(h => {
    const on = !!(h.rot && h.rot.pins[w] === p.id) || (w === absWeek() && S.entries[h.id] === p.id), plan = h.st === 'train' && !on && rotPlan(h).runs.some(r => r.w === w && r.id === p.id);
    return `<button class="reg${on ? ' on' : plan ? ' plan' : ''}" type="button" data-a="pin" data-id="${h.id}" data-v="${p.id}" aria-pressed="${on}"${locked ? ' disabled' : ''} title="${on ? '登録を外す' : plan ? '調教師の予定に入っています。押すと登録として固定します' : 'このレースに登録する'}">${on ? '✓' : '＋'}${esc(h.nm)}${plan ? '<small>予定</small>' : ''}</button>`;
  }).join('')}</span>`;
}

// 出馬投票のあとは、登録・作戦・騎手の選択を止める
const lockAttr = () => cardNow() ? ' disabled' : '';

// ---- 出馬表（出馬投票のあと、発走の前） ----
// 前走: 自分の馬とライバルは戦績から、その場の馬は出走馬の決め方で引いた着順と週。間隔は「中n週」（1週あいだなら連闘）
const gapText = w => w == null ? '' : w <= 1 ? '連闘' : `中${w - 1}週`;
function lastRunText(r) {
  const now = absWeek(), h = r.hid ? S.horses[r.hid] : r.rid ? rvGet(r.rid) : null;
  if (h) { const e = h.hist && h.hist[0]; if (!h.r.n) return '初出走'; return `${e ? `${esc(e[2])} ${posText(e[4])}` : `${h.r.n}戦${h.r.w}勝`}${h.lastW != null ? `（${gapText(now - h.lastW)}）` : ''}`; }
  if (r.lw == null) return r.local ? '' : '初出走';
  return `${r.lp ? r.lp + '着' : '地方・海外'}（${gapText(now - r.lw)}）`;
}
// 出馬表の馬名: 自分の馬とライバルは押すと詳細シート（閉じると出馬表に戻る）。その場の馬は名前だけ
const cardName = r => { const id = r.hid || (r.rid && rvGet(r.rid) ? r.rid : null); return id ? `<button class="linkish" type="button" data-a="horse" data-id="${id}">${esc(r.nm)}</button>` : esc(r.nm); };
function cardTable(rc, F) {
  const d = rc.extra ? null : dayOf(rc), going = GOING[morningGoing(rc)];
  const head = `<div class="rr-h">${gradeBadge(rc)}<b>${esc(rc.nm)}</b><span class="small muted">${mdLabel(rc.md)} ${rc.abroad ? esc(rc.abroad) + '・' : ''}${esc(rc.venue)}${rc.r ? rc.r + 'R' : ''} ・ ${courseText(rc)} ・ ${ageLabel(rc.age)}${rc.sex ? '牝馬' : ''}・${esc(rc.wt)} ・ ${F.length}頭 ・ 朝の馬場 ${rc.sf}${going}${d ? ` ・ 降水${Math.round(d.prob * 100)}%` : ''} ・ 1着${yen(rc.prize)}</span></div>`;
  const rows = [...F].sort((a, b) => a.no - b.no).map(r => `<tr class="${r.mine ? 'me' : ''}"><td class="n"><span class="waku w${r.waku}">${r.waku}</span></td><td class="n">${r.no}</td>
    <td>${silkSvg(r.silk, 16)} ${cardName(r)}<br><small class="muted">${lastRunText(r)}</small></td><td>${r.sx === 'F' ? '牝' : r.gel ? 'セ' : '牡'}${r.age}</td><td class="n">${rtShort(r.hid ? S.horses[r.hid] : r.rid ? rvGet(r.rid) : null)}</td>
    <td class="n">${r.w}${r.inc ? `<small>+${r.inc}</small>` : ''}</td><td>${esc(jkLabel(r))}</td><td>${trTag(r) ? `<small class="muted">${esc(trTag(r))}</small> ` : ''}${esc(r.trNm || '')}</td>
    <td class="small">${esc(r.owNm || '')}</td><td class="n">${bwText(r.bw, r.bwd)}</td><td class="n">${r.odds.toFixed(1)}</td><td class="n">${r.pop}</td></tr>${r.mine && S.horses[r.hid] ? `<tr class="me cmt-row"><td colspan="12"><b>${esc(ensureTrainer(S.horses[r.hid]).nm)}調教師</b>「${preComment(S.horses[r.hid], rc)}」</td></tr>` : ''}`).join('');
  return `<section class="card-race">${head}<div class="tbl-wrap"><table class="tb"><thead><tr><th>枠</th><th>馬番</th><th>馬名・前走</th><th>性齢</th><th title="レーティング（ポンド。過去1年に得た最高値。その場の馬は付いていません）">R</th><th>斤量</th><th>騎手</th><th>調教師</th><th>馬主</th><th>馬体重</th><th>単勝</th><th>人気</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
// 出馬表のモーダル。自分の馬が走るレース（格の高い順）と、除外の知らせ
function showCard() {
  const c = cardNow(); if (!c) { nextModal(); return; }
  const races = c.races.map(x => [raceFromId(x.rid), x.F]).filter(([rc, F]) => rc && F.some(r => r.mine)).sort((a, b) => gradeRank(b[0].g) - gradeRank(a[0].g));
  showModal(`<div class="sheet card-sheet" data-back role="dialog" aria-label="出馬表">
    <div class="sheet-head"><div style="min-width:0"><p class="eyebrow">出馬表</p><h2>${S.year}年${weekLabel()}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      ${c.notes.length ? `<ul class="notes">${c.notes.map(n => `<li>${n}</li>`).join('')}</ul>` : ''}
      ${races.length ? races.map(([rc, F]) => cardTable(rc, F)).join('') : '<p class="muted">今週は自分の馬が走るレースがありません。</p>'}
      <p class="small muted" style="margin:8px 0 0">出馬投票を済ませ、枠順と騎手が決まりました。馬体重はレース当日の発表で、括弧の中は前走からの増減です（初出走は増減なし。前走から6kg以上増えた馬は少し割り引かれ、単勝にも入っています）。単勝は発走前のオッズです。投票のあとは登録・作戦・騎手を変えられません。</p>
    </div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn ghost" type="button" data-a="close">閉じる</button><button class="btn primary" type="button" data-a="go">発走</button></div></div>`);
}

// 作戦の選択（おまかせは能力と気性から決まる）
function planSelect(h) {
  const cur = h.plan && TACTICS.includes(h.plan) ? h.plan : 'auto';
  return `<label class="pick"><span class="pick-l">作戦</span><select class="plan" data-c="plan" data-id="${h.id}" aria-label="${esc(h.nm)}の作戦"${lockAttr()}><option value="auto"${cur === 'auto' ? ' selected' : ''}>作戦：おまかせ（${styleOf(h)}）</option>${TACTICS.map(t => `<option value="${t}"${cur === t ? ' selected' : ''}>作戦：${t}</option>`).join('')}</select></label>`;
}

// その週の場ごとの帯: 開催日目と仮柵・芝の内外の傾向、朝の馬場、日ごとの天気予報
function dayBar() {
  const byV = new Map();
  for (const p of WEEK_RACES[S.week]) { if (!byV.has(p.venue)) byV.set(p.venue, []); byV.get(p.venue).push(p); }
  const parts = [...byV.entries()].map(([v, ps]) => {
    const t = ps.find(p => p.sf === '芝' && p.rail), days = [...new Set(ps.map(p => p.md))].sort();
    const where = t ? ` ${t.kai}回${t.day}日目・${t.rail}コース${t.dr === 1 ? '（替わって1日目）' : ''}・芝の内外 ${trendWord(turfBias(t))}` : ps[0].abroad ? ` ${esc(ps[0].abroad)}` : '';
    const d0 = dayOf(ps[0].md === days[0] ? ps[0] : { venue: v, md: days[0] });
    const going = [ps.some(p => p.sf === '芝') ? `芝${GOING[goingIndex(d0.T)]}` : '', ps.some(p => p.sf === 'ダ') ? `ダ${GOING[goingIndex(d0.D)]}` : ''].filter(Boolean).join('・');
    const fc = days.map(md => { const d = dayOf({ venue: v, md }); return `${mdLabel(md)} 降水${Math.round(d.prob * 100)}%`; }).join('／');
    return `<span><b>${esc(v)}</b>${where} ・ 朝の馬場 ${going} ・ ${fc}</span>`;
  });
  return `<div class="daybar">${parts.join('')}</div>`;
}

// 選んでいるレースに出られる見込み（JRAの出走馬の決め方。賞金順・優先出走権・抽選）と、持っている優先
function outlookLine(h, rid) {
  const p = rid && rid !== 'rest' ? PROGRAM_BY_ID.get(rid) : null; if (!p) return '';
  // 見込みは、同じレースに登録した自分のほかの馬と、申込予定のライバル（今週の想定）を入れて引く（週送りと同じ顔ぶれ）
  const now = raceAbsWeek(p), e = rotChance(h, p, now), ct = chanceText(e, p, now), pr = entryPriority(h, p);
  const prio = [...pr.rights.map(r => `${esc(r.to)}の優先出走権（${esc(r.from)}${r.pos}着）`), ...(pr.excl ? [`除外馬の優先（${pr.excl.n}回）`] : [])];
  const cls = ct.cls === 'turf' ? 'pos' : ct.cls === 'bad' ? 'neg' : '';
  // 申し込む予定のライバル（レーティングの高い順、なければ強い順に3頭まで名前を出す）
  const rc = raceOf(p), rvs = rvPlanOf(p.id).map(r => [r, ratingOf(r) ?? -1, effRating(r, rc) + dayAdj(r, rc)]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const rvTxt = rvs.length ? `<br>申込予定のライバル ${rvs.length}頭：${rvs.slice(0, 3).map(([r, v]) => `${esc(r.nm)}（${[v >= 0 ? `R${v}` : '', r.r.g1 ? 'G1馬' : r.r.gw ? '重賞馬' : ''].filter(Boolean).join('・') || '—'}）`).join('、')}${rvs.length > 3 ? ' ほか' : ''}` : '';
  return `<p class="small outlook" style="margin:4px 0 0">出走の見込み <b class="${cls}">${esc(ct.label)}</b>${ct.why ? ' ・ ' + esc(ct.why) : ''}${prio.length ? ' ・ ' + prio.join('・') : ''}${rvTxt}</p>`;
}

// 騎手の格の短い説明（昨年の成績とリーディングの順位）
const jkStat = j => j.last ? `昨年${j.last.w}勝${j.lead && j.lead <= 50 ? `・リーディング${j.lead}位` : ''}` : '新人';
// 騎手の選択（厩舎に任せる／その日その場で乗る騎手）。依頼を受けない騎手は選べない。選んだ騎手は次のレースからも主戦として頼む
function jockeySelect(h, rid) {
  const p = rid && rid !== 'rest' ? PROGRAM_BY_ID.get(rid) : null; if (!p) return '';
  const rc = raceOf(p), y = ppYear(), mg = markMargin(h, rc), cur = h.jk ? y.jkById.get(h.jk) : null;
  const pool = (rc.extra ? y.jk.filter(j => jkActive(j)) : jkPool(rc.md, rc.venue)).slice().sort((a, b) => jkLead(a) - jkLead(b));
  if (cur && !pool.includes(cur)) pool.unshift(cur);
  const rows = pool.map(j => ({ j, c: jkCanRide(h, rc, j, mg), al: jkAllow(j, rc) }));
  const opt = ({ j, c, al }) => `<option value="${j.id}"${h.jk === j.id ? ' selected' : ''}${c.ok ? '' : ' disabled'}>${esc(j.nm)}${al ? ` ${al.mk}${al.kg}kg減` : ''}（${j.blk === '美浦' ? '美' : '栗'}・${jkStat(j)}）${c.ok ? '' : ' ・ ' + esc(c.why)}</option>`;
  const ok = rows.filter(x => x.c.ok), ng = rows.filter(x => !x.c.ok);
  // 厩舎に任せたときに乗る騎手（出馬投票と同じ選び方。people.js の plannedJockey）
  const pj = plannedJockey(h, rc), sj = pj && !pj.req && pj.j ? pj.j : null;
  const miss = cur && !jkCanRide(h, rc, cur, mg).ok ? `<p class="small muted" style="margin:4px 0 0">主戦の${esc(cur.nm)}騎手は${esc(jkCanRide(h, rc, cur, mg).why)}のため、このレースは厩舎に任せます${sj ? `（${esc(sj.nm)}騎手の予定）` : ''}</p>` : '';
  return `<label class="pick"><span class="pick-l">騎手（▼で指名できます）</span><select class="plan" data-c="jockey" data-id="${h.id}" aria-label="${esc(h.nm)}の騎手"${lockAttr()}><option value="auto"${h.jk ? '' : ' selected'}>厩舎に任せる${sj ? `（${esc(sj.ab)}予定）` : ''}</option>
    ${ok.length ? `<optgroup label="${rc.extra ? '依頼できる騎手' : `${mdLabel(rc.md)} ${esc(rc.venue)}で乗る騎手`}">${ok.map(opt).join('')}</optgroup>` : ''}${ng.length ? `<optgroup label="依頼できない騎手">${ng.map(opt).join('')}</optgroup>` : ''}</select></label>${miss}`;
}
// 調教師と前走の馬体重（出走登録の馬の行）
function stableLine(h) {
  const t = ensureTrainer(h), tags = trTags(t);
  return `調教師 ${esc(t.nm)}（${t.blk}${tags.length ? `・${tags.slice(0, 3).join('・')}` : ''}）${h.bwL ? ` ・ 前走の馬体重 ${h.bwL}kg` : ''}`;
}

// レースのボタン（押すと今週の出走に登録）。印・R・格・レース名・コース・斤量・1着賞金
function raceOpt(h, rc, cur, tag = '') {
  const on = cur === rc.id, dis = cardNow() ? ' disabled' : '';
  const ct = chanceText(rotChance(h, rc, raceAbsWeek(rc)), rc, raceAbsWeek(rc)), chip = ct.cls === 'turf' ? '' : `<span class="chip ${ct.cls}" title="${esc(ct.why || '')}">${ct.label}</span>`;   // 出走可能のときは出さない
  return `<button class="ropt" type="button" data-a="enter" data-id="${h.id}" data-v="${rc.id}" aria-pressed="${on}"${dis}><span class="ro-m" aria-label="見込み">${mark(markMargin(h, rc))}</span><span class="ro-b"><span class="ro-n">${gradeBadge(rc)}<b>${esc(rc.nm)}</b>${tag}${chip}</span><span class="ro-d">${raceDay(rc)} ・ ${courseText(rc)} ・ ${weightText(entryWeight(h, rc))} ・ 1着${yen(rc.prize)}${extraNote(rc) ? ' ・ ' + extraNote(rc) : ''}</span></span></button>`;
}
// 今週休むときの理由（調教師の予定から）
function restWhy(h, plan) {
  const now = absWeek(), s = plan.rests.find(r => r.from <= now && r.to >= now), next = plan.runs.find(r => r.w > now);
  const nx = next ? `次は${mdLabel(next.p.md)}の${esc(next.p.nm)}` : '';
  if (h.rot && h.rot.pins[now] === 'rest') return '今週は休ませると決めています';
  if (rotLocked(h)) return '今週は登録していません';
  if (s) return `${s.why}中${nx ? `。${nx}` : ''}`;
  if (needBreak(h, now)) return `続けて${loadMax(h)}走したので放牧${nx ? `。${nx}` : ''}`;
  if (h.fat > REST_FAT) return `疲れを抜いています（疲労${h.fat}）${nx ? `。${nx}` : ''}`;
  return nx ? `${nx}へ向けて調整中` : '今週は合うレースがないので休ませます';
}

function entryRow(h) {
  const rs = eligible(h), cur = S.entries[h.id] || 'rest', a = ageOf(h), plan = rotPlan(h), now = absWeek();
  const p0 = plan.runs.find(r => r.w === now), pin = h.rot && h.rot.pins[now] !== undefined;
  let state, ctl = '';
  if (isInj(h)) state = `<span class="chip bad">故障療養中（あと${injLeft(h)}週）</span>`;
  else if (a === 2 && S.month < 6) state = '<span class="small muted">デビューは6月からです</span>';
  else if (!rs.length) state = '<span class="small muted">今週は出られるレースがありません</span>';
  else {
    const byV = rs.map(rc => ({ rc, v: planOf(h, rc).v })).sort((x, y) => y.v - x.v);
    // 調教師の予定・いま選んでいるレース・値打ちの高いもの（合わせて4つまで）。ほかは「ほかのレース」に日・場ごとに
    const top = [];
    const add = rc => { if (rc && !top.includes(rc) && top.length < 4) top.push(rc); };
    add(p0 && rs.find(rc => rc.id === p0.id)); add(rs.find(rc => rc.id === cur));
    for (const { rc } of byV) add(rc);
    const rest = rs.filter(rc => !top.includes(rc)).sort((x, y) => x.md.localeCompare(y.md) || x.venue.localeCompare(y.venue) || x.r - y.r), groups = new Map();
    for (const rc of rest) { const k = `${mdLabel(rc.md)} ${rc.abroad ? rc.abroad + '・' : ''}${rc.venue}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(rc); }
    const tagOf = rc => p0 && !p0.pin && p0.id === rc.id ? `<span class="chip turf">調教師の予定${p0.why ? '・' + esc(p0.why) : ''}</span>` : '';
    ctl = `<div class="ropts" role="group" aria-label="${esc(h.nm)}の今週のレース">${top.map(rc => raceOpt(h, rc, cur, tagOf(rc))).join('')}
      <button class="ropt rest" type="button" data-a="enter" data-id="${h.id}" data-v="rest" aria-pressed="${cur === 'rest'}"${cardNow() ? ' disabled' : ''}><span class="ro-m">休</span><span class="ro-b"><span class="ro-n"><b>今週は休み</b>${!p0 && !pin && !rotLocked(h) ? '<span class="chip turf">調教師の予定</span>' : ''}</span><span class="ro-d">疲労 −8</span></span></button></div>
      ${groups.size ? `<details class="ro-more"><summary>ほかのレース ${rest.length}</summary>${[...groups.entries()].map(([k, list]) => `<p class="cg-h">${esc(k)}</p><div class="ropts">${list.map(rc => raceOpt(h, rc, cur, tagOf(rc))).join('')}</div>`).join('')}</details>` : ''}`;
    const rc = cur !== 'rest' && PROGRAM_BY_ID.get(cur);
    state = rc ? `<span class="chip turf">今週 出走</span> <b>${esc(rc.nm)}</b> <span class="small muted">${raceDay(rc)}・${pin ? '自分で登録' : '調教師の予定'}</span>` : `<span class="chip">今週 休み</span> <span class="small muted">${restWhy(h, plan)}</span>`;
  }
  const racing = rs.length && !isInj(h) && cur !== 'rest';
  return `<li class="entry" id="en-${h.id}">
    <div class="e-top">
      <button class="ename" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b><span class="small muted">${sexAge(h)} ・ ${CLS[horseClass(h)].nm}${rtShort(h) ? ` ・ レーティング ${rtShort(h)}` : ''} ・ ${recStr(h)} ・ ${h.t >= -0.15 ? '芝' : 'ダ'}${h.d}m前後 ・ 作戦 ${h.plan && TACTICS.includes(h.plan) ? h.plan : `おまかせ（${styleOf(h)}）`}</span><span class="small muted">${stableLine(h)}</span></button>
      <div class="e-side"><div class="efat">${fatBar(h, true)}${condChip(h)}</div>${rotModeSeg(h)}</div>
    </div>
    <p class="e-st">${state}</p>
    ${ctl}
    ${racing ? `<p class="pre-cmt">${workChip(h)} <b>${esc(ensureTrainer(h).nm)}調教師</b>「${preComment(h, PROGRAM_BY_ID.get(cur))}」</p><div class="ectl">${planSelect(h)}${jockeySelect(h, cur)}${outlookLine(h, cur)}</div>` : ''}
    <div class="e-rot"><p class="e-rh">ローテーション<button class="linkish small" type="button" data-a="rsfor" data-id="${h.id}">この馬のレースを探す</button>${plan.target && plan.target.w >= now ? `<span class="small">目標 ${gradeBadge(plan.target.p)} ${esc(plan.target.p.nm)}（${mdLabel(plan.target.p.md)}）</span>` : ''}</p>${rotList(h)}</div>
  </li>`;
}

// 今週の登録のうち、出られる見込みの低いもの（出馬投票の前に知らせる。除外されると走れず、次走の優先がつくこともある）
function lowChanceNote(hs) {
  const low = hs.map(h => { const id = S.entries[h.id], p = id && id !== 'rest' ? PROGRAM_BY_ID.get(id) : null; if (!p) return null; const now = absWeek(), ct = chanceText(rotChance(h, p, now), p, now); return ct.cls === 'turf' ? null : [h, p, ct]; }).filter(Boolean);
  if (!low.length) return '';
  return `<div class="notes-bar warn-bar"><p style="margin:0"><b>除外されるかもしれない登録</b>（出馬投票で出走馬を決めるとき、優先出走権・賞金や前走の順位で入れないことがあります）</p><ul class="notes">${low.map(([h, p, ct]) => `<li>${esc(h.nm)}：${esc(p.nm)} <span class="chip ${ct.cls}">${ct.label}</span>${ct.why ? ` <span class="small muted">${esc(ct.why)}</span>` : ''}</li>`).join('')}</ul></div>`;
}
