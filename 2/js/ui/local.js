// 地方（南関東4場）の画面: 出走タブの「地方」（開催の暦と、所属馬の今週のレース）・馬の頁の南関東の欄と転厩（core/local.js）
'use strict';

const LOC_AB = { 大井: '大', 船橋: '船', 川崎: '川', 浦和: '浦', 門別: '門' };
// 今週（JRA の週末から次の週末の前の日まで）の月日の範囲 [始め, 終わりの次)
// 1月第1週は、最初の JRA の日より前の正月の開催（川崎 1/1〜）も入る（core/local.js の LOC_DAYS）
const locWeekSpan = (wk = S.week) => [wk === 0 ? '0101' : WEEKS[wk].dates[0], WEEKS[wk + 1] ? WEEKS[wk + 1].dates[0] : '1232'];
// 格の短い名前（牧場の一覧・転厩の画面）
const locGradeShort = g => /^2/.test(g || '') ? '2歳' : g === '3' ? '3歳' : /^3/.test(g || '') ? '3歳条件' : g || '格付けなし';
// 格付けの点の名前（南関東は格付ポイント、門別は番組賞金）
const locPtsText = h => h.loc && isMon(h.loc.at) ? `番組賞金 ${h.loc.pts}万円` : `ポイント ${h.loc.pts}`;
const locDayLabel = d => `${mdLabel(d.md)} ${esc(d.venue)}${d.night ? '☆' : ''}`;
// 地元のレースの1行の説明（日・場・R・コース・1着）
const locRaceWhere = rc => `${mdLabel(rc.md)} ${esc(rc.venue)}${rc.night ? '☆' : ''}${rc.r ? rc.r + 'R' : ''}`;
const locCourse = rc => `${rc.sf || 'ダ'}${rc.dist}m${rc.lay === '内' ? '（内）' : rc.lay === '外' ? '（外）' : rc.lay === '直' ? '（直線）' : ''}`;   // 海外の遠征は芝もある

// 月の暦（月〜日）。開催のある日に場の略と昼夜（☆ナイター）、交流重賞と S重賞の名前。今週の範囲を囲む
function locMonth(y, m) {
  const first = new Date(PROGRAM_YEAR, m - 1, 1), days = new Date(PROGRAM_YEAR, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const [a, b] = locWeekSpan(), cells = [];
  for (let i = 0; i < lead; i++) cells.push('<td class="lc-x"></td>');
  for (let d = 1; d <= days; d++) {
    const md = String(m).padStart(2, '0') + String(d).padStart(2, '0'), ds = LOC_DAYS.filter(x => x.md === md && locCalShow(x.venue)), now = md >= a && md < b;
    const marks = ds.map(x => {
      const big = [...x.dx.map(id => PROGRAM_BY_ID.get(id)).filter(Boolean).map(p => `<span class="lc-g">${gradeBadge(p)}${esc(p.nm)}</span>`), ...LOC_SG.filter(s => s.venue === x.venue && s.md === md).map(s => `<span class="lc-g"><span class="gr gs">${esc(s.sg)}</span>${esc(s.nm)}</span>`)];
      return `<span class="lc-v${x.night ? ' n' : ''}" title="${esc(x.venue)} ${locDayText(x)}${x.night ? '（ナイター）' : '（昼）'}">${LOC_AB[x.venue]}${x.night ? '☆' : ''}</span>${big.join('')}`;
    }).join('');
    cells.push(`<td class="${now ? 'lc-now' : ''}${ds.length ? ' lc-on' : ''}"><span class="lc-d">${d}</span>${marks}</td>`);
  }
  while (cells.length % 7) cells.push('<td class="lc-x"></td>');
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
  return `<div class="lc-m"><p class="lc-t">${y}年${m}月</p><table class="lcal"><thead><tr>${['月', '火', '水', '木', '金', '土', '日'].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

// 暦に出す場: 門別は、門別を地元にしたときか門別の所属の馬がいるとき。南関東は、門別を地元にしても出す（2歳の冬の移籍先）
const locCalMon = () => (narMode() && isMon(S.home)) || locHorses().some(h => isMon(h.loc.at));
const locCalShow = v => !isMon(v) || locCalMon();
// 出走タブの地方の札: 地元と所属の地区から（南関東だけなら「地方（南関東）」、門別だけなら「地方（門別）」、両方なら「地方」）
function locTabName() {
  const c = new Set(locHorses().map(h => locCircOf(h.loc.at)));
  if (narMode()) c.add(locCircOf(S.home));
  if (!c.size) c.add('南関東');
  return c.size > 1 ? '地方' : c.has('北海道') ? '地方（門別）' : '地方（南関東）';
}
// 出走タブの「地方」
function locView() {
  const hs = locHorses().sort((a, b) => ageOf(b) - ageOf(a) || b.loc.pts - a.loc.pts), wk = WEEKS[S.week], days = LOC_WEEK[S.week].filter(d => locCalShow(d.venue)), mon = locCalMon();
  const [a, b] = locWeekSpan(), m2 = S.month === 12 ? 1 : S.month + 1;
  const prev = md => { const d = new Date(PROGRAM_YEAR, +md.slice(0, 2) - 1, +md.slice(2) - 1); return String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
  const title = `<div class="race-top"><h2 class="sec">${mon ? '地方' : '南関東'}の開催<small>今週 ${mdLabel(a)}〜${mdLabel(prev(b))} ／${days.length ? [...new Set(days.map(d => d.venue))].map(v => `${esc(v)} ${days.filter(d => d.venue === v).map(d => mdLabel(d.md).replace(/^\d+\//, '')).join('・')}`).join('、') : '開催なし'}</small></h2><button class="btn" type="button" data-a="rview" data-v="locyear">地方の番組表</button></div>`;   // 地方の番組表（locYearView）へ
  const next = LOC_DAYS.find(d => d.md >= b && d.wk > S.week && locCalShow(d.venue));
  const cal = `<div class="lc-wrap">${locMonth(S.year, S.month)}${locMonth(S.month === 12 ? S.year + 1 : S.year, m2)}</div>
    <p class="small muted">${(mon ? LOC_ALL : LOC_SOUTH).map(v => `${LOC_AB[v]}＝${esc(v)}`).join('・')}、☆はナイター。囲みが今週（JRA の土日から次の金曜まで）です。週送り1回で、JRA のレースのあとに今週の地方の開催日を日付の順に走らせます。${next ? `次の週の開催は${mdLabel(next.md)}の${esc(next.venue)}からです。` : ''}<br>大井はナイターと昼、船橋と川崎はナイター（川崎の正月は昼）、浦和は昼（薄暮）。B3 より下と2・3歳のレースは、大井は大井の馬だけ、船橋・川崎・浦和はこの3場の馬が出られます（A1〜B2 と重賞は4場から）。${mon ? '<br>門別は4月半ばから11月半ばまでの火・水・木（ナイター）で、門別の馬だけが出られます（南関東の馬は地方交流の重賞だけ。遠征）。冬は開催がないので、門別の馬は牧場で休ませるか、南関東へ移籍して走らせます。' : ''}</p>`;
  if (!hs.length && narMode()) return `${title}${cal}<div class="empty"><p style="margin:0">地方に所属する馬はまだいません。市場で現役馬を買うと、行き先に選んだ競馬場（南関東4場か門別）の厩舎に入って走ります。生産した仔は、馬の頁で選んだ競馬場に2歳の1月に入厩し、南関東は5月の開催から、門別は4月半ばの開幕からデビューします。</p><button class="btn" type="button" data-a="tab" data-t="market">市場を見る</button></div>`;
  if (!hs.length) return `${title}${cal}<div class="empty"><p style="margin:0">地方に所属する馬はいません。JRA の現役馬の頁の「地方へ転厩」で、大井・船橋・川崎・浦和・門別へ移せます。南関東は2〜6歳に中央の本賞金の下限があり（4〜6歳は勝ち数でも移れます。7・8歳は A級に格付けされる馬だけ）、門別は下限がなく番組賞金で格付けされます。まだ走っていない2・3歳は地方でデビュー。市場の「現役馬」で、中央を出た馬や地方の馬を買うこともできます。</p></div>`;
  return `${title}${cal}<ul class="entries">${hs.map(locRow).join('')}</ul>
    <p class="small muted">「おまかせ」は、疲れが抜けていれば出られるレースから勝ち負けの見込みと賞金・手当で選びます（在厩の場の出走奨励金が厚い）。1つの開催に1回まで、週に1走までです。「次走予定」はおまかせの先の見込みで、「先のレースから選ぶ」で目標のレースや休みの週を決めると、おまかせがそれに合わせて組みます。南関東で開く交流重賞には、古馬は A級、3歳は B1 の下限以上、2歳は1勝以上で地方の枠から出られます。${mon ? '門別の交流重賞には、門別の馬が出られます（古馬は A級、3歳は番組賞金350万円超、2歳は1勝以上）。' : ''}地方の所属のまま出られる JRA のレース（認定馬などの特別指定交流競走、ダートの交流重賞など）は「JRA」の札で並び、JRA の馬と同じ決め方で出走馬が決まります（おまかせは勝ち負けの見込みがあるときだけ選びます）。<br>
    遠征: ほかの地区の交流重賞（同じ格の条件に、他地区の枠の選定。実績は本賞金）、ほかの地区の地方全国交流の重賞（自分の地区の重賞と同じ条件）、海外の大レース（G1 は G1・JpnI の勝ちか重賞2勝、G2・G3 は重賞の勝ちか地区の重賞3勝。NAR の奨励金あり）にも出られます。サウジ・ドバイ・香港・韓国の招待競走は、招待が来ると調教師から「登録しますか」と相談があり（8週前から）、登録したレースだけに出ます。米国・欧州・豪州は自分で選びます。輸送費は主催者の補助の上限を超えた分だけ払います（海外は遠征費）。格付けの点は、南関東はダートグレードが表のポイント・地方の競走は1〜5着の本賞金の万円・海外は本賞金の万円（満額）、門別は他場の賞金の割合（表3）。おまかせは海外を選びません。</p>`;
}
// 次走予定（core/local.js の locPlan）: 今週から先の LOC_ROT.show 走と、そのあいだの休みの目標。目標・予定・休みの札と、外す・休ませる ×
function locPlanView(h, ch) {
  const pl = locPlan(h, ch), now = absWeek(), lock = !!locCardRid(h);
  const runs = pl.runs.filter(r => r.rc).slice(0, LOC_ROT.show), end = runs.length >= LOC_ROT.show ? runs[runs.length - 1].w : Infinity;
  const items = pl.runs.filter(r => r.rc ? runs.includes(r) : r.w <= end);
  const xb = (w, v, lab, t) => `<button class="rot-x" type="button" data-a="locpin" data-id="${h.id}" data-w="${w}" data-v="${esc(v)}" aria-label="${esc(lab)}" title="${t}">×</button>`;
  const li = items.map(r => {
    const wl = r.w === now ? '今週' : r.rc ? mdLabel(r.rc.md) : `${weekOf(r.w).m}月第${weekOf(r.w).n}週`, x = r.w === now && lock ? '' : r.pin ? xb(r.w, r.rest ? 'rest' : r.rc.id, '目標を外す', '目標を外す（おまかせに戻す）') : r.w > now ? xb(r.w, 'rest', `${r.rc.nm}を予定から外す`, 'この週は休ませる') : '';
    if (r.rest) return `<li class="rot-rest"><span class="rot-w">${wl}</span><span><span class="chip">休み</span> 休ませる週</span>${x}</li>`;
    const rc = r.rc, nm = rc.loc ? locRaceFor(rc, [h]).nm : rc.nm;
    const tag = r.pin ? '<span class="chip turf">目標</span>' : '<span class="chip">予定</span>', warn = (r.maybe ? '<span class="chip warn">選ばれないことも</span>' : '') + (r.pin && r.f > REST_FAT ? '<span class="chip warn">疲れが残る</span>' : '');
    return `<li class="rot-i${r.w === now ? ' now' : ''}${r.pin ? ' pin' : ''}"><span class="rot-w">${wl}</span><span class="rot-n">${gradeBadge(rc)}<b>${esc(nm)}</b><small class="muted">${esc(rc.venue)}${rc.r ? rc.r + 'R' : ''} ${locCourse(rc)}</small>${tag}${warn}</span>${x}</li>`;
  }).join('');
  return `<div style="margin:6px 0 0"><p class="small" style="margin:0"><b>次走予定</b> <span class="muted">${LOC_ROT.weeks}週先までの見込み</span></p>${li ? `<ol class="rot">${li}</ol>` : `<p class="small muted rot-none">${LOC_ROT.weeks}週先までに出られる見込みのレースはありません</p>`}${locAheadView(h)}</div>`;
}
// 先のレースから選ぶ（core/local.js の locAhead・locPinSet）: 来週から LOC_ROT.weeks 週の出られる見込みのレースを週と日ごとに。押すと目標（もう一度押すと外す）、週ごとに休み。
// 開いた馬の分だけ描く（S.ui.lpOpen。地方の画面は全部の馬を描くので）
function locAheadView(h) {
  const open = S.ui.lpOpen === h.id, tog = `<button class="linkish small" type="button" data-a="locpins" data-id="${h.id}" aria-expanded="${open}">${open ? '先のレースを閉じる' : '先のレースから選ぶ'}</button>`;
  if (!open) return `<p style="margin:4px 0 0">${tog}</p>`;
  const P = (h.loc && h.loc.pins) || {}, plan = new Set(locPlan(h).runs.filter(r => r.rc && !r.pin).map(r => r.w + '|' + r.rc.id));
  const reg = (w, v, on, body, t) => `<button class="reg${on ? ' on' : plan.has(w + '|' + v) ? ' plan' : ''}" type="button" data-a="locpin" data-id="${h.id}" data-w="${w}" data-v="${esc(v)}" aria-pressed="${on}" title="${t}">${on ? '✓' : '＋'}${body}</button>`;
  const weeks = locAhead(h).map(({ w, list }) => {
    const W = weekOf(w), days = new Map();
    for (const rc of list) { const k = rc.md + rc.venue; if (!days.has(k)) days.set(k, []); days.get(k).push(rc); }
    const rows = [...days.values()].map(rs => `<p class="small" style="margin:3px 0 0">${mdLabel(rs[0].md)} ${esc(rs[0].venue)}${rs[0].night ? '☆' : ''}<span class="regs">${rs.map(rc => {
      const nm = rc.loc ? locRaceFor(rc, [h]).nm : rc.nm, on = P[w] === rc.id, maybe = tripHomeRace(h, rc);
      return reg(w, rc.id, on, `${rc.r ? rc.r + 'R ' : ''}${gradeBadge(rc)}${esc(nm)}<small>${rc.dist}m・1着${yen(rc.prize)}${maybe ? '・選ばれないことも' : ''}</small>`, on ? '目標を外す' : plan.has(w + '|' + rc.id) ? 'おまかせの予定に入っています。押すと目標にします' : '目標にする');
    }).join('')}</span></p>`).join('');
    return `<div style="margin:8px 0 0"><p class="cg-h" style="margin:0">${W.m}月第${W.n}週 ${reg(w, 'rest', P[w] === 'rest', '休み', P[w] === 'rest' ? '休みを外す' : 'この週は休ませる')}</p>${rows || '<p class="small muted" style="margin:2px 0 0">出られる見込みのレースはありません</p>'}</div>`;
  }).join('');
  return `<p style="margin:4px 0 0">${tog}</p>${weeks}
    <p class="small muted" style="margin:6px 0 0">目標にしたレースは、その週に疲れが残っていても出ます。その前の週のおまかせは、目標に疲れ（${REST_FAT}まで）を残さず同じ開催にかからないレースから選び、なければ休ませます。一覧と予定は今の点のままの見込みです。格は週ごとに付け直すので、出られなくなった目標は週の終わりに外して週のレポートに書きます。交流重賞の JpnI は地元の地方の枠の選定があり、選ばれないこともあります。</p>`;
}

// ---- 地方の番組表（出走タブの「地方の番組表」） ----
// ユーザー「地方の番組表がみれない」から。南関東4場と門別の番組を、今週から LOC_ROT.prog 週ぶん週ごとに（年間番組表と同じ形）。
// 地方の重賞と、南関東・門別で開く交流重賞は先に並べ、日ごとの番組は開いたときに作る（fillLocDays。全部の日を最初から作ると重いため）。
// 出られる自分の地方の馬の名前のボタンは「先のレースから選ぶ」と同じ目標の置き方（locpin → locPinSet。見込みは locPinCan）で、目標を置ける LOC_ROT.far 週先まで。
// 番組は hashU だけで作るので、開いても乱数は引かない
const LOC_SG_DAY = new Set(LOC_SG.map(s => s.venue + s.md));   // 地方の重賞のある日（場+月日）
const lyF = () => (S.ui.lyF === 'mine' && !locHorses().length) ? 'all' : S.ui.lyF || 'all';   // 絞り込み: all・sg（重賞だけ）・mine（自分の馬が出られる）
const lyV = () => LOC_ALL.includes(S.ui.lyV) ? S.ui.lyV : '';   // 見る場（'' はすべて）
const lyDays = (wk, v) => LOC_WEEK[wk].filter(d => !v || d.venue === v);
// 馬ごとの先の予定（locPlan は覚えた値を探す前に今週の選び locChoice を計算して重いので、描くたびに1頭1回だけ引いて週ごとに使う）
const lyBase = () => locHorses().map(h => ({ h, pl: locPlan(h), P: h.loc.pins || {}, card: !!locCardRid(h) }));
// 通しの週 w に目標を置けるかを見る馬の用意（locPinSet と同じ確かめ: 来週より先は今週のあとの開催と走る数、今週は今のまま。出馬表に入った今週は変えられない）。base: lyBase（なければ引く）
function lyPool(w, base) {
  const now = absWeek(); if (w < now || w > now + LOC_ROT.far) return [];
  return (base || lyBase()).filter(b => !(w === now && b.card)).map(({ h, pl, P }) => {
    const dn = w > now ? pl.dn0 : 0, r = pl.runs.find(x => x.w === w && x.rc && !x.pin);   // r: その週のおまかせの予定
    return { h, dn, kai: w > now ? pl.kai0 : h.loc.kai, A: locAt(h, w, dn), P, plan: r ? r.rc.id : null };
  });
}
const lyFit = (pool, rc, w) => pool.filter(x => locPinCan(x.h, rc, w, x.dn, x.kai, x.A));
// 出られる馬のボタン（押すと目標。もう一度押すと外す。おまかせの予定に入っているレースは点線）
function lyRegs(fit, rc, w) {
  if (!fit.length) return '';
  return `<span class="regs">${fit.map(({ h, P, plan }) => {
    const on = P[w] === rc.id, pl = !on && plan === rc.id;
    return `<button class="reg${on ? ' on' : pl ? ' plan' : ''}" type="button" data-a="locpin" data-id="${h.id}" data-w="${w}" data-v="${esc(rc.id)}" aria-pressed="${on}" title="${on ? '目標を外す' : pl ? 'おまかせの予定に入っています。押すと目標にします' : '目標にする'}">${on ? '✓' : '＋'}${esc(h.nm)}${pl ? '<small>予定</small>' : ''}</button>`;
  }).join('')}</span>`;
}
// その日のレース（交流重賞は11Rの位置に）と、出られる格の短い文（重賞は札、門別の名前のある番組は名前のとおり、JRA 交流は JRA の条件。札と同じ文なら出さない）
const lyRaces = (d, y) => [...d.dx.map(id => raceOf(PROGRAM_BY_ID.get(id))).filter(Boolean), ...locProgram(d, y)].sort((a, b) => (a.r || 11) - (b.r || 11));
const lyBadgeText = rc => gradeBadge(rc).replace(/<[^>]+>/g, '');
function lyCond(rc) {
  if (rc.sg || !rc.loc) return '';
  if (rc.jx) return `JRA交流（${esc(rc.jx.jra)}）`;
  const k = locKind(rc.lk); if (!k) return '';
  const c = k.nm ? (k.sel ? '選抜' : '') : locCondName(rc);
  return c === lyBadgeText(rc) ? '' : esc(c);
}
// 名前のない番組（名前が格の名前だけ: C3・3歳・2歳新馬など）。日ごとの番組では名前の代わりに出られる格を出す
const lyPlain = rc => rc.loc && !rc.sg && !rc.rnm && !rc.jx && (rc.nm === locKindNm(rc.lk || '') || rc.nm === (rc.lk || '').slice(1));
const lyWhere = (d, rc) => `${mdLabel(d.md)} ${esc(d.venue)}${d.night ? '☆' : ''}${rc.r ? rc.r + 'R' : ''}`;
// 1週のカード: 見出し（開催日と場）・重賞・日ごとの番組（開いたら作る）。base: lyBase
function lyWeek(w, f, v, base) {
  const { y, wk } = locWk(w), now = absWeek(), W = WEEKS[wk], days = lyDays(wk, v);
  if (!days.length || (f === 'mine' && w > now + LOC_ROT.far)) return '';
  const pool = lyPool(w, base);
  let big = [];
  for (const d of days) {
    for (const rc of d.dx.map(id => raceOf(PROGRAM_BY_ID.get(id))).filter(Boolean)) big.push([d, rc]);
    if (LOC_SG_DAY.has(d.venue + d.md)) for (const rc of locProgram(d, y)) if (rc.sg) big.push([d, rc]);
  }
  big = big.map(([d, rc]) => [d, rc, lyFit(pool, rc, w)]);
  if (f === 'mine') big = big.filter(x => x[2].length);
  // 自分の馬が出られるレースの数（絞り込みが mine のときだけ。その週の日を全部作る）
  const nMine = f === 'mine' ? days.reduce((s, d) => s + lyRaces(d, y).filter(rc => lyFit(pool, rc, w).length).length, 0) : 0;
  if (f === 'mine' && !nMine) return '';
  const rows = big.map(([d, rc, fit]) => {
    const regs = lyRegs(fit, rc, w), ex = rc.loc ? '' : extraNote(rc);
    return `<li class="sr">${gradeBadge(rc)}<span class="sr-n"><b>${esc(rc.nm)}</b></span><span class="sr-p num">${yen(rc.prize)}</span>
      <span class="sr-d"><span>${lyWhere(d, rc)}</span><span>${locCourse(rc)}</span><span>${ageLabel(rc.age)}${rc.sex === 'F' ? '牝馬' : ''}</span>${ex ? `<span>${ex}</span>` : ''}</span>
      ${regs ? `<span class="sr-m">出られる馬${regs}</span>` : ''}</li>`;
  }).join('');
  if (f === 'sg' && !rows) return '';   // 重賞だけ: 重賞のない週は出さない（年間番組表の「G1だけ」と同じ）
  const vs = [...new Set(days.map(d => d.venue))].map(x => `${esc(x)} ${days.filter(d => d.venue === x).map(d => mdLabel(d.md).replace(/^\d+\//, '') + (d.night ? '☆' : '')).join('・')}`).join('、');
  const state = w === now ? '<span class="chip turf">今週</span>' : y !== S.year ? `<span class="chip">${y}年</span>` : '';
  return `<section class="mon${w === now ? ' now' : ''}" id="lw-${w}" aria-label="${y}年${weekLabel(wk)}の地方の番組">
    <header class="mon-h"><span class="mon-n">${W.m}<small>月第${W.n}週</small></span><span class="mon-v">${mdLabel(days[0].md)}〜${mdLabel(days[days.length - 1].md)} ／ ${vs}</span>${state}</header>
    ${rows ? `<ul class="srs">${rows}</ul>` : ''}
    ${f === 'sg' ? '' : `<details class="cond" data-lw="${w}"><summary>${f === 'mine' ? `出られるレース ${nMine}` : `日ごとの番組 ${days.length}日`}</summary><div class="cond-body"></div></details>`}
  </section>`;
}
// 日ごとの番組を開いたときに中身を作る（main.js の toggle）。絞り込みが mine なら出られるレースだけ
function fillLocDays(det) {
  const w = +det.dataset.lw, { y, wk } = locWk(w), mineOnly = lyF() === 'mine', pool = lyPool(w);
  det.querySelector('.cond-body').innerHTML = lyDays(wk, lyV()).map(d => {
    const rows = lyRaces(d, y).map(rc => {
      const fit = lyFit(pool, rc, w); if (mineOnly && !fit.length) return '';
      const plain = lyPlain(rc), cond = lyCond(rc), age = ageLabel(rc.age) + (rc.sex === 'F' ? '牝' : '');   // 年齢は札と同じ（3歳戦の「3歳」）なら出さない
      return `<li><span class="cl-r num">${rc.r ? rc.r + 'R' : ''}</span><span class="cl-n">${gradeBadge(rc)}${plain ? cond : esc(rc.nm)}</span><span class="cl-c">${[plain ? '' : cond, locCourse(rc), age === lyBadgeText(rc) ? '' : age].filter(Boolean).join('・')}</span><span class="cl-p num">${yen(rc.prize)}</span>${fit.length ? `<span class="cl-m">${lyRegs(fit, rc, w)}</span>` : ''}</li>`;
    }).join('');
    return rows ? `<div class="cg"><p class="cg-h">${mdLabel(d.md)} ${esc(d.venue)}${d.night ? '☆ナイター' : ''} ${locDayText(d)}</p><ul class="cl">${rows}</ul></div>` : '';
  }).join('') || '<p class="small muted">該当するレースはありません。</p>';
}
function locYearView() {
  const f = lyF(), v = lyV(), now = absWeek(), base = lyBase(), nLoc = base.length, cards = [];
  for (let i = 0; i < LOC_ROT.prog; i++) cards.push(lyWeek(now + i, f, v, base));
  const F = [['all', 'すべて'], ['sg', '重賞だけ'], ...(nLoc ? [['mine', '自分の馬が出られる']] : [])], V = [['', 'すべての場'], ...LOC_ALL.map(x => [x, x])];
  return `<div class="race-top"><h2 class="sec">地方の番組表<small>南関東（大井・船橋・川崎・浦和）と門別の番組 ${LOC_DAYS.length}日を、今週から${LOC_ROT.prog}週ぶん週ごとに。地方の重賞と、南関東・門別で開く交流重賞を先に並べ、ほかは「日ごとの番組」を開くと出ます。日付は${PROGRAM_YEAR}年のもの（後の年も同じ日付・同じ番組）。☆はナイター</small></h2><button class="btn" type="button" data-a="rview" data-v="local">今週の地方のレース</button></div>
    <div class="filters" role="group" aria-label="絞り込み">${F.map(([k, l]) => `<button class="fchip" type="button" id="lyf-${k}" data-a="lyf" data-v="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}</div>
    <div class="filters" role="group" aria-label="競馬場">${V.map(([k, l]) => `<button class="fchip" type="button" id="lyv-${k || 'all'}" data-a="lyv" data-v="${k}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>
    <div class="sched">${cards.join('') || '<p class="muted">該当するレースはありません。</p>'}</div>
    <p class="small muted">${nLoc ? `出られる馬は、今の点のままのその週の格と年齢での見込みです（「先のレースから選ぶ」と同じ）。名前を押すとその週の目標になり、もう一度押すと外します（目標は${LOC_ROT.far}週先まで。点線は、おまかせの予定に入っているレース）。今週の目標を置くと、地方の画面で自分で選んだレースや休みはやめて、目標を走ります。` : '地方に所属する馬がいれば、出られるレースに馬の名前のボタンが出て、押すと目標にできます。'}門別は4月半ばから11月半ばまでの開催です。</p>`;
}
function locRow(h) {
  // auto: おまかせのときに走るレース（今週の目標・相談で登録した招待競走があればそれ。core/local.js の locAuto。locPick は海外を選ばない）
  const L = h.loc, opts = locOptions(h), cur = locSel(h), pick = locAuto(h), ch = locChoice(h), a = ageOf(h), pv = locPinNow(h);
  let state;
  if (isInj(h)) state = `<span class="chip bad">故障療養中（あと${injLeft(h)}週）</span>`;
  else if (absWeek() < L.ready) state = `<span class="small muted">${locReadyText(h)}</span>`;
  else if (!L.g) state = '<span class="small muted">格付けがありません</span>';
  else if (!opts.length) state = `<span class="small muted">今週は出られるレースがありません${isMon(L.at) && (locMdNow() >= '1113' || locMdNow() < '0415') ? '（門別は冬の休み。4月半ばの開幕まで。南関東へ移籍すれば冬も走れます）' : a === 2 && S.month < 5 && !isMon(L.at) ? '（2歳戦は5月の開催から）' : ''}</span>`;
  else {
    // 目標に向けて休ませる週（目標がなければ走るレースがある）。自分で決めた休み・休みの目標は下の文が先
    const wait = !ch && cur !== 'rest' && pv !== 'rest' && h.fat <= REST_FAT && locKeepFn(h) && locPick(h) ? locNextPin(h, absWeek()) : null;
    state = ch ? `<span class="chip turf">今週 出走</span> <b>${esc(ch.nm)}</b> <span class="small muted">${locRaceWhere(ch)}・${cur && cur !== 'rest' ? '自分で選んだレース' : tripNeedInvite(ch) ? '招待を受けて登録したレース' : pv === ch.id ? '目標にしたレース' : 'おまかせ'}</span>` : `<span class="chip">今週 休み</span> <span class="small muted">${cur === 'rest' ? '休ませると決めています' : pv === 'rest' ? '休ませる週と決めています' : h.fat > REST_FAT ? `疲れを抜いています（疲労${h.fat}）` : wait ? `目標の${esc(wait.rc.nm)}（${mdLabel(wait.rc.md)}）に向けて休ませます` : '合うレースがありません'}</span>`;
  }
  const btn = (v, on, m, nm, d) => `<button class="ropt${v === 'rest' ? ' rest' : ''}" type="button" data-a="locent" data-id="${h.id}" data-v="${v}" aria-pressed="${on}"><span class="ro-m">${m}</span><span class="ro-b"><span class="ro-n">${nm}</span><span class="ro-d">${d}</span></span></button>`;
  const raceBtn = rc => { const x = rc.loc ? locRaceFor(rc, [h]) : rc, jra = !rc.loc && !rc.extra, tn = tripNote(h, rc); return btn(rc.id, cur === rc.id, mark(markMargin(h, x)), `${gradeBadge(x)}<b>${esc(x.nm)}</b>${jra ? '<span class="chip">JRA</span>' : ''}${rc.jx ? `<span class="chip">JRA交流（${esc(rc.jx.jra)}）</span>` : ''}${rc.id === (pick && pick.id) ? '<span class="chip turf">おまかせの選び</span>' : ''}`, `${jra ? locJraRaceNote(h, x) : `${locRaceWhere(x)} ・ ${locCourse(x)}`} ・ ${weightText(entryWeight(h, x))} ・ 1着${yen(x.prize)}${tn ? ` ・ ${tn}` : x.loc && x.venue !== L.at ? ' ・ 他場' : ''}`); };   // JRA のレースは ui/locjra.js、tn: 遠征（expedition.js）
  const cr = locCardRid(h), crc = cr && raceFromId(cr);   // 出馬投票の出馬表に入った交流重賞（変えられない）
  if (crc) state = `<span class="chip turf">今週 出走</span> <b>${esc(crc.nm)}</b> <span class="small muted">${raceDay(crc)}・出馬表のとおり（出馬投票のあとは変えられません）</span>`;
  const ctl = crc ? '' : opts.length && !isInj(h) ? `<div class="ropts" role="group" aria-label="${esc(h.nm)}の今週の地方のレース">
    ${btn('auto', !cur, '任', '<b>おまかせ</b>', pick ? `いまの選び: ${locRaceWhere(pick)} ${esc(pick.loc ? locRaceFor(pick, [h]).nm : pick.nm)}${tripNeedInvite(pick) ? '（招待を受けて登録したレース）' : ''}` : '今週は休ませます')}
    ${btn('rest', cur === 'rest', '休', '<b>今週は休み</b>', '')}</div>
    <details class="ro-more"${cur && cur !== 'rest' ? ' open' : ''}><summary>レースを選ぶ ${opts.length}</summary><div class="ropts">${opts.map(raceBtn).join('')}</div></details>` : '';
  const r = L.r, miss = crc ? [] : tripMissed(h);   // 他地区の枠に選ばれない見込みの交流重賞（expedition.js）
  const missLine = miss.length ? `<p class="small muted" style="margin:4px 0 0">${miss.map(x => `${esc(x.p.nm)}（${esc(x.p.venue)}）は、${x.home ? '地元の地方の枠' : '他地区の枠'}${x.n}頭に${x.pri ? '優先出走権の馬の中で' : ''}実績（${x.p.age === '3' ? '地方の本賞金' : '本賞金'}）で${x.rank}番目のため選ばれない見込みです`).join('。')}</p>` : '';
  const pri = (L.pri || []).filter(([, y]) => y >= S.year), priLine = pri.length ? `<p class="small" style="margin:4px 0 0">優先出走権: ${pri.map(([t, y]) => `${esc(t)}${y > S.year ? `（${y}年）` : ''}`).join('・')}</p>` : '';
  const gl = gdjLine(h), gdj = gl ? `<p class="small" style="margin:4px 0 0">${esc(gl)}</p>` : '';   // グランダム・ジャパン（expedition.js）
  const invBox = tripInvites(h).map(x => tripInvHtml(h, x)).join('');   // 海外の招待の相談（expedition.js）
  return `<li class="entry" id="le-${h.id}">
    <div class="e-top">
      <button class="ename" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b><span class="small muted">${sexAge(h)} ・ ${esc(L.at)}所属 ・ ${esc(locGradeText(h))} ・ ${locPtsText(h)} ・ 地方 ${r[0]}戦${r[1]}勝 ・ 通算 ${recStr(h)} ・ ダ${h.d}m前後</span></button>
      <div class="e-side"><div class="efat">${fatBar(h, true)}${condChip(h)}</div></div>
    </div>
    <p class="e-st">${state}</p>
    ${ctl}${missLine}${priLine}${gdj}${invBox}${locPlanView(h, ch)}
    <p class="small muted" style="margin:4px 0 0">${esc(L.tr)}調教師（${esc(L.at)}）・主戦 ${esc(L.jk)}騎手</p>
  </li>`;
}

// 海外の招待の相談の1件（core/expedition.js の tripInvites の1つ）: 調教師の言葉と、登録する・見送る
function tripInvHtml(h, x) {
  const tr = h.loc ? h.loc.tr : (ensureTrainer(h) || {}).ab || '';
  const btn = (v, lab) => `<button class="btn sm${x.ans === v ? ' primary' : ''}" type="button" data-a="tripinv" data-id="${h.id}" data-k="${esc(x.key)}" data-v="${v}" aria-pressed="${x.ans === v}">${lab}</button>`;
  // NAR の奨励金は馬ごとに1年に1回（core/expedition.js の tripNarAid）。招待のレースの年 x.y にもう受け取っていれば額を出さない
  const aid = !h.loc || !(h.r.gw >= 1 || (ratingOf(h) ?? 0) >= TRIP_NAR_AID.rt) ? '' : h.loc.aidY === x.y ? `・NAR の奨励金は${x.y}年分を受け取り済み` : `・NAR の奨励金 ${yen(Math.min(TRIP_NAR_AID.amt, x.p.cost || 0))}（1年に1回）`;
  const after = x.ans === 'yes' ? (h.loc ? '登録しました。その週は自分で別のレースか休みを選ばなければ出ます' : '登録しました。調教師の予定のその週に入れました') : x.ans === 'no' ? '見送ります' : '答えなければ見送りになります';
  return `<div class="lc-inv" style="margin:6px 0 0"><p class="small" style="margin:0"><b>${esc(tr)}調教師から相談</b>${h.loc ? '' : `（${esc(h.nm)}）`}: 「${esc(x.p.nm)}（${mdLabel(x.p.md)} ${esc(x.p.venue)}・海外${gradeLabel(x.p.g)}・${x.d}週後）の招待が来ています${x.why ? `（${esc(x.why)}）` : ''}。登録しますか？」
    <span class="muted">遠征費 ${yen(x.p.cost || 0)}${aid}。${after}</span></p>
    <p style="margin:4px 0 0">${btn('yes', '登録する')} ${btn('no', '見送る')}</p></div>`;
}
// 出走登録（ui/race.js の entryView）: 自分の JRA の馬への海外の招待の相談
function tripConsultView(hs) {
  const rows = hs.flatMap(h => tripInvites(h).map(x => tripInvHtml(h, x)));
  return rows.length ? `<section style="margin:8px 0"><h3 style="margin:0">調教師からの相談（海外の招待）</h3>${rows.join('')}<p class="small muted" style="margin:6px 0 0">サウジ・ドバイ・香港・韓国の招待競走とケンタッキーダービーは、招待を受けて登録したときだけ出られます（8週前から相談があります。ケンタッキーダービーは Japan Road と Euro/Mideast の道の点で招待）。</p></section>` : '';
}

// 馬の頁: 地方（南関東・門別）の所属の欄
// 預ける厩舎の選び（core/local.js の locTrainers・locTrainerSet）。auto: 「おまかせ」を出す（入厩・転厩の前）
// dc: 選んだときの動き（loctr: いまの厩舎を替える・育成馬の入厩の先、locmtr: 移籍・転厩の先）。名簿にない厩舎（前の版のセーブなど）は、そのまま1行目に出す
function locTrainerSelect(h, at, cur, auto, dc = 'loctr') {
  const L = locTrainers(at), miss = cur && !L.some(t => t.nm === cur);
  return `<select data-c="${dc}" data-id="${h.id}" aria-label="${esc(h.nm)}を預ける${esc(at)}の厩舎">${auto ? `<option value="auto"${cur ? '' : ' selected'}>おまかせ（入るときに牧場が選ぶ）</option>` : ''}${miss ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : ''}${L.map(t => `<option value="${esc(t.nm)}"${t.nm === cur ? ' selected' : ''}>${esc(t.nm)}（昨年${t.w}勝・${t.rank}位・主戦 ${esc(t.jk)}）</option>`).join('')}</select>`;
}
function locFacts(h) {
  const L = h.loc, r = L.r;
  return [['所属', `${esc(L.at)}（${L.y0}年から）`], ['調教師', `${locTrainerSelect(h, L.at, L.tr, false)}<br><span class="small muted">厩舎を替えると、主戦はその厩舎の騎手になります</span>`], ['主戦', `${esc(L.jk)}騎手`], ['格付け', `${esc(locGradeText(h))}・${locPtsText(h)}`],
    ['地方', `${r[0]}戦${r[1]}勝（${r[1]}-${r[2]}-${r[3]}-${r[0] - r[1] - r[2] - r[3]}）・本賞金 ${yen(Math.round(r[4] * 10) / 10)}${L.sw ? `・地方重賞 ${L.sw}勝` : ''}`],
    ['馬体重', h.bwL ? `${h.bwL}kg（前走）` : '—'], ['調子', condChip(h)]];
}
// 馬の頁: 今週の地方の予定と次走予定・先の目標（ローテーション）と、地方の重賞の勝ち
function locCareer(h) {
  const L = h.loc, ch = locChoice(h), ti = L.ti && L.ti.length ? `<div class="titles">${L.ti.map(t => `<span class="chip gold">${esc(t)}</span>`).join('')}</div>` : '';
  const st = absWeek() < L.ready ? locReadyText(h) : ch ? `今週は${locRaceWhere(ch)}の${esc(ch.nm)}（${locCourse(ch)}）に出ます` : '今週は休みです';
  return `<section><h3>${locCircOf(L.at)}の予定 <span class="small muted" style="letter-spacing:0">${esc(L.at)}所属</span></h3><p style="margin:0">${st}</p>${locPlanView(h, ch)}${ti}
    <p class="small muted" style="margin:4px 0 0">今週のレースは「出走」タブの「地方」で選べます（おまかせ・休み・レースを選ぶ）。先の週は「先のレースから選ぶ」で目標のレースや休みの週を決めると、おまかせがそれに合わせて組みます。JRA へは下の「JRA へ移籍」で移せます。</p></section>`;
}
// 移る先のふつう: 中央の馬と門別の馬は大井、南関東の馬は門別
const locMoveDefault = h => h.loc && !isMon(h.loc.at) ? '門別' : '大井';
// 馬の頁: 地方へ転厩（JRA の現役馬。南関東4場か門別）と、地方の馬の地区の移籍（門別 ⇄ 南関東。2歳の冬に門別から南関東へ移るのがよくある形）。
// 場を選び、入る格・点（南関東はポイント、門別は番組賞金）・預託料・最初に走れる週を見てから確定
function locMoveView(h) {
  if (narMode() && !h.loc && !h.lhist) return '';   // 地方の始め方では、自分の現役馬はみな地方の所属（JRA へ移籍した馬は戻せる。core/locjra.js）
  const targets = !h.loc ? LOC_ALL : isMon(h.loc.at) ? LOC_SOUTH : ['門別'];
  let at = (S.ui.locAt && S.ui.locAt[h.id]) || locMoveDefault(h); if (!targets.includes(at)) at = targets[0];
  const c = locMoveCheck(h, at);
  if (!c.ok && !c.pts && c.why && /現役|所属/.test(c.why)) return '';
  const mon = isMon(at), a = ageOf(h), fee = mon ? MON_TRACK.fee : LOC_TRACK[at].fee, verb = h.loc ? '移籍' : '転厩';
  const sel = targets.length > 1 ? `<select data-c="locat" data-id="${h.id}" aria-label="移る場">${targets.map(v => `<option value="${v}"${v === at ? ' selected' : ''}>${v}</option>`).join('')}</select>` : `<b>${esc(at)}</b>`;
  const trSel = locTrainerSelect(h, at, locTrainerOf(at, S.ui.locTr && S.ui.locTr[h.id]) ? S.ui.locTr[h.id] : null, true, 'locmtr');   // 預ける厩舎（場を替えると、その場の名簿にない名前はおまかせに戻る）
  const pt = mon ? `番組賞金 ${c.pts}万円。${h.loc ? (h.loc.mb != null ? '前に門別にいたときの番組賞金から' : '南関東の賞金から') : '中央の収得賞金と総賞金から'}`
    : `ポイント ${c.pts}。${h.loc ? '門別などの1〜5着の本賞金' : '中央の本賞金'} ${yen(Math.round(h.r.e))} から`;
  const gName = g => mon ? monGradeName(g, monSub(c.pts, g)) : g === '3' ? '3歳（格付け前）' : locGradeShort(g);
  const rt = locReadyText(h, locReadyWeek(h), locNeedTest(h) ? (h.r.n ? '調教試験' : '能力試験') : '', at);   // 移ったあとの最初に走れる週（locMove が入れる値）
  const what = c.debut ? `${esc(at)}でデビュー（${rt}）` : c.g ? `入る格 <b>${esc(gName(c.g))}</b>（${pt}）${rt ? `・${rt}` : ''}` : '';
  const note = mon ? `門別は4月半ばから11月半ばまでの開催で、冬は休み（牧場で週${MON_TRACK.winter}万円）。門別の馬だけの番組（2歳戦が多い）と、門別の交流重賞に出られます。` : '南関東の地元のレースと、南関東で開く交流重賞に出られます。';
  return `<section><h3>${h.loc ? (mon ? '門別へ移籍' : '南関東へ移籍') : '地方へ転厩'} <span class="small muted" style="letter-spacing:0">${targets.join('・')}</span></h3>
    <p style="margin:0">${sel} ${what}</p>
    <p style="margin:6px 0 0">厩舎 ${trSel}</p>
    <p class="small muted" style="margin:4px 0 0">預託料 週${fee}万円（いまは週${h.loc ? locFee(h) : 14}万円）・輸送費 ${yen(LOC_MOVE.cost)}。厩舎はその場の名簿から選べます（おまかせなら牧場が選ぶ。主戦騎手はその厩舎の騎手）。${note}${h.loc ? '' : '地方から JRA へ戻すには、地方での収得賞金（JRA の数え方）か勝ち数が要ります。'}${!h.loc && a < 4 ? '2・3歳は地方の2歳戦・3歳戦から。' : ''}</p>
    ${c.ok ? `<p style="margin:6px 0 0"><button class="btn" type="button" data-a="locmove" data-id="${h.id}" data-arm="${esc(at)}への${verb}を確定">${esc(at)}へ${verb}</button></p>` : `<p class="small neg" style="margin:6px 0 0">${esc(c.why)}</p>`}</section>`;
}

// 市場: 現役馬（中央を出た馬と南関東の馬。core/local.js の actLots）。毎週入れ替わる。地方の始め方では市場の先頭に
function actView() {
  const lots = actLots(), at = (S.ui.locAt && S.ui.locAt.act) || (narMode() ? locWantAt(null) : '大井');
  const sel = `<label class="small muted">行き先 <select data-c="locat" data-id="act" aria-label="買った馬の行き先">${LOC_ALL.map(v => `<option value="${v}"${v === at ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`;
  const row = h => {
    const s = H(h.si), m = H(h.da), dmNm = m ? m.nm : h.dam ? h.dam.nm : '—', nar = h.act.src === 'nar';
    // 入る格と見込み: 地方の馬はその地区のまま、中央の馬は行き先の地区で（門別を地元にした地方の始め方の上場は、門別の格で作ってある）
    const to = nar ? h.loc.at : at, mon = isMon(to), c = !nar && mon ? locMoveCheck(h, to) : null, g = c ? c.g : h.act.g;
    const rec = nar ? `${locCircOf(h.loc.at)}（${esc(h.loc.at)}）${h.r.n}戦${h.r.w}勝` : `中央 ${h.r.n}戦${h.r.w}勝・本賞金 ${yen(h.r.e)}${h.act.south === false ? '・南関東には入れない' : ''}`;
    const lay = absWeek() - h.lastW > 26 ? '・半年以上休み（調教試験のあと）' : '';
    const gt = mon ? monGradeName(g, monSub(c ? c.pts : h.act.pts, g)) : g === '3' ? '3歳（格付け前）' : locGradeShort(g);
    return `<li class="mk"><div class="mk-main">
      <div class="ttl"><button class="linkish" type="button" data-a="actinfo" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="small muted">${sexAge(h)} ・ ${esc(h.coat)}</span><span class="chip">${nar ? `${locCircOf(h.loc.at)}の馬` : '中央を出た馬'}</span></div>
      <span class="mk-ped">父 <b>${esc(s ? s.nm : '—')}</b> × 母 <b>${esc(dmNm)}</b></span>
      <span class="small muted">${rec} ・ 入る格 <b>${esc(gt)}</b>（見込み ${mark(h.act.seen - actOpp(g, to) - fieldMax(12))}） ・ ${distHint(h.d)}${lay}</span></div>
      <div class="mk-buy"><b class="price">${yen(h.price)}</b><button class="btn primary sm" type="button" data-a="actbuy" data-id="${h.id}" data-arm="購入を確定" ${S.money < h.price + LOC_MOVE.cost ? 'disabled' : ''}>購入</button></div></li>`;
  };
  const monHome = narMode() && isMon(S.home);
  return `<h2 class="sec">現役馬<small>中央を出た馬と${monHome ? '門別' : '南関東'}の馬。毎週入れ替わります（今週${lots.length}頭）。買うと選んだ地方の場へ移り、最後のレースから半年以内なら来週から走れます（輸送費 ${yen(LOC_MOVE.cost)}${monHome ? '。門別の冬（11月半ば〜4月半ば）は開幕から' : ''}）。値段は楽天のサラブレッドオークションの落札（2026年の中央未勝利の3歳は中央値121万円）に合わせてあります${monHome ? '。南関東に入れない中央の馬は6割ほどの値段です' : ''}。</small></h2>
    ${sel ? `<div class="filters">${sel}</div>` : ''}
    <ul class="mk-list">${lots.length ? lots.map(row).join('') : '<li class="muted" style="padding:12px 0">今週の上場はありません。</li>'}</ul>`;
}

// 地方の始め方で牧場をたたんだ（core/local.js の locMoney）: これまでのまとめ。セーブは残る。週はもう進められない
function showOver() {
  const tot = Object.values(S.ys || {}).reduce((a, y) => ({ n: a.n + (y.n || 0), w: a.w + (y.w || 0), e: a.e + (y.e || 0) }), { n: 0, w: 0, e: 0 });
  // いちばん上の格: 地区ごとの並びで（門別の C3 と南関東の C3 は別）。地元の地区を先に
  const gl = h => isMon(h.loc.at) ? MON_GRADES : LOC_GRADES, rk = h => gl(h).indexOf(h.loc.g) / gl(h).length;
  const bh = mine().filter(h => h.loc && gl(h).includes(h.loc.g)).sort((a, b) => rk(a) - rk(b))[0], best = bh ? `${bh.loc.g}（${bh.loc.at}）` : '';
  const sw = mine().reduce((a, h) => a + ((h.loc && h.loc.sw) || 0), 0);
  showModal(`<div class="sheet" role="dialog" aria-label="牧場をたたみました">
    <div class="sheet-head"><div><p class="eyebrow">地方の馬主・牧場</p><h2>${esc(S.farm)}は、牧場をたたみました</h2></div></div>
    <div class="sheet-body"><p>資金がマイナスのまま1年がたちました（${S.over.y}年）。</p>
      <p>通算 ${tot.n}戦${tot.w}勝・本賞金 ${yen(tot.e)}${best ? `・いちばん上の格 ${esc(best)}` : ''}${sw ? `・地方重賞 ${sw}勝` : ''}。</p>
      <p class="small muted">セーブは残ります（見ることはできますが、週はもう進められません）。タイトルの「新しく牧場を開く」から、もう一度始められます。</p></div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn" type="button" data-a="close">閉じる</button></div></div>`);
}
