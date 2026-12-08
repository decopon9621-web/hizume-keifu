// 成績タブ: 騎手・調教師・馬主・生産者・種牡馬のリーディング（今年と過去の年）と、自分の牧場の年ごとの成績・記録。
// 数は js/core/leading.js（ゲームで走らせたJRAのレース。種牡馬は種付け料の見直しと同じ数え方）
'use strict';

const LD_VIEWS = [...LD_KINDS, ['rt', 'レーティング'], ['gr', '重賞の勝ち馬'], ['me', '自分の牧場']];
const LD_SHOW = 50;   // 表に出す数（「すべて」で全部）
const ldPct = v => (v * 100).toFixed(1) + '%';
// 列: [鍵, 見出し, 値（行の数の部分 x）, 書き方]。勝率・連対率は出走が少ない行を後ろに並べる
const LD_COLS = [
  ['n', '出走', x => x[0]], ['w', '1着', x => x[1]], ['p2', '2着', x => x[2]], ['p3', '3着', x => x[3]],
  ['wr', '勝率', x => x[0] ? x[1] / x[0] : 0, ldPct], ['qr', '連対率', x => x[0] ? (x[1] + x[2]) / x[0] : 0, ldPct],
  ['gw', '重賞', x => x[5]], ['g1', 'G1', x => x[6]], ['e', '本賞金', x => x[4], v => yen(v)],
];
const LD_RATE_MIN = 10;
const ldNum = (k, r) => r.slice(ldOff(k));

// 自分に関わる行: row は色（'me' 自分の牧場、'rel' いまの主戦騎手・預けている調教師・自家の種牡馬）、my はその年に自分の馬に乗った・預けた出走の数（名前の横に出す）
function ldMarks(k, y) {
  const row = new Map([['me', 'me']]), cur = y === S.year;
  const rec = cur ? S.ld && S.ld.y === y ? S.ld : null : (S.ldH || []).find(x => x.y === y);
  const add = ids => { for (const id of ids) if (id && !row.has(id)) row.set(id, 'rel'); };
  if (cur && k === 'j') add(byStatus('train').map(h => h.jk));
  if (cur && k === 't') add(byStatus('train').concat(byStatus('young')).map(h => h.tr));
  if (k === 's') add(mine().filter(h => h.wasStud || h.st === 'stud').map(h => h.id));
  const my = (rec && (k === 'j' ? rec.mj : k === 't' ? rec.mt : null)) || {};
  return { row, my: Array.isArray(my) ? {} : my, has: id => row.has(id) || !!my[id] };
}

function ldNameCell(k, r, y, my = 0) {
  const id = r[0], w = k === 's' ? { nm: r[2], h: H(id) } : ldWho(k, id, y);
  const nm = k === 's' ? (w.h ? `<button class="linkish" type="button" data-a="horse" data-id="${esc(id)}">${esc(w.nm)}</button>${w.h.st === 'stud' && S.horses[id] ? ' <span class="chip gold">自家</span>' : ''}` : esc(w.nm))
    : `<button class="linkish" type="button" data-a="ldwho" data-k="${k}" data-id="${esc(id)}">${esc(w.nm)}</button>`;
  const sub = k === 'j' || k === 't' ? (w.blk ? `<small class="muted">${w.blk === '栗東' ? '栗' : '美'}</small>` : '') : k === 'o' && w.silk ? silkSvg(w.silk, 14) : k === 'o' && w.me ? silkSvg(S.silk, 14) : '';
  return `<td class="nm"><span class="rk">${r[1]}</span>${k === 'o' ? sub : ''}${nm}${k !== 'o' ? sub : ''}${my ? ` <span class="ld-my" title="あなたの馬の出走">自${my}</span>` : ''}</td>`;
}

function ldTableHtml(k, y) {
  const all = ldTable(k, y), marks = ldMarks(k, y), sk = S.ui.ldS || 'rank', asc = !!S.ui.ldA;
  if (!all.length) return `<p class="muted">${y === S.year ? 'まだJRAのレースを走らせていません。' : 'この年の記録はありません。'}</p>`;
  const col = LD_COLS.find(c => c[0] === sk);
  let rows = all;
  if (col) {
    const v = r => col[2](ldNum(k, r)), few = r => (sk === 'wr' || sk === 'qr') && ldNum(k, r)[0] < LD_RATE_MIN ? 1 : 0;
    rows = [...all].sort((a, b) => few(a) - few(b) || (asc ? v(a) - v(b) : v(b) - v(a)) || a[1] - b[1]);
  } else if (asc) rows = [...all].reverse();
  const shown = S.ui.ldAll ? rows : rows.slice(0, LD_SHOW), extra = S.ui.ldAll ? [] : rows.slice(LD_SHOW).filter(r => marks.has(r[0]));  const th = c => `<th class="n"><button class="ld-sort" type="button" data-a="ldsort" data-v="${c[0]}" aria-pressed="${sk === c[0]}">${c[1]}${sk === c[0] ? (asc ? '▲' : '▼') : ''}</button></th>`;
  const tr = r => {
    const x = ldNum(k, r), mk = marks.row.get(r[0]);
    return `<tr${mk ? ` class="${mk}"` : ''}>${ldNameCell(k, r, y, marks.my[r[0]] || 0)}${k === 's' ? `<td class="n">${r[3]}</td>` : ''}${LD_COLS.map(c => `<td class="n">${(c[3] || String)(c[2](x))}</td>`).join('')}</tr>`;
  };
  const nCols = LD_COLS.length + (k === 's' ? 2 : 1);
  return `<div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th class="nm"><button class="ld-sort" type="button" data-a="ldsort" data-v="rank" aria-pressed="${sk === 'rank'}">順位${sk === 'rank' && asc ? '▲' : ''}</button></th>${k === 's' ? '<th class="n">頭数</th>' : ''}${LD_COLS.map(th).join('')}</tr></thead>
    <tbody>${shown.map(tr).join('')}${extra.length ? `<tr class="sep"><td colspan="${nCols}" class="small muted">${LD_SHOW}位より下のあなたに関わる行</td></tr>${extra.map(tr).join('')}` : ''}</tbody></table></div>
    ${all.length > LD_SHOW ? `<p style="margin:8px 0 0"><button class="btn sm" type="button" data-a="ldall">${S.ui.ldAll ? `上位${LD_SHOW}だけにする` : `すべて表示（${all.length.toLocaleString('ja-JP')}）`}</button></p>` : ''}`;
}

// 数えたレースと、数に入った人数
function ldSummary(k, y) {
  const cur = y === S.year, rec = cur ? null : (S.ldH || []).find(x => x.y === y);
  const n = cur ? (S.ld && S.ld.y === y ? S.ld.n : 0) : rec ? rec.n : 0, cnt = cur ? ldTable(k, y).length : rec ? rec.N[k] : 0;
  const jra = PROGRAM.filter(p => !p.extra).length;
  const who = { j: '騎手', t: '調教師', o: '馬主', b: '生産者', s: '種牡馬' }[k];
  return k === 's' ? `産駒が走った種牡馬 ${cnt.toLocaleString('ja-JP')}頭。ライバルと自分の馬の成績（地方・海外のレースを含む。種付け料の見直しと同じ数え方）`
    : `ゲームで走らせたJRAのレース ${n.toLocaleString('ja-JP')}（1年の番組 ${jra.toLocaleString('ja-JP')}レース。名前のない馬だけのレースも走らせる）・${who} ${cnt.toLocaleString('ja-JP')}`;
}

function recordsView() {
  // 中央（JRA）と地方（narrecords.js）の切り替え。地方の始め方では地方が先
  if (typeof nlRecordsView === 'function' && ldSide() === 'nar') return `<h2 class="sec">成績・リーディング（地方）<small>騎手・調教師は勝利数、馬主・生産者・種牡馬は賞金の順（NAR の全国リーディングと同じ）。名前を押すと年ごとの成績と馬が見られます。あなたの牧場は金色、いまの地方の所属の馬の主戦騎手・厩舎・自家の種牡馬は緑です</small></h2>${ldSideSeg()}${nlRecordsView()}`;
  const side = typeof ldSideSeg === 'function' ? ldSideSeg() : '';
  const k = LD_VIEWS.some(v => v[0] === S.ui.ldK) ? S.ui.ldK : 'j';
  const seg = `<div class="seg ld-seg" role="group" aria-label="表の種類">${LD_VIEWS.map(([v, l]) => `<button class="seg-b" type="button" data-a="ldk" data-v="${v}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>`;
  const head = `<h2 class="sec">成績・リーディング<small>騎手・調教師は勝ち数、馬主・生産者・種牡馬は本賞金の順。名前を押すと年ごとの成績と馬が見られます。あなたの牧場は金色、いまの主戦騎手・預けている調教師・自家の種牡馬は緑。名前の横の「自3」は、その年にあなたの馬に乗った（預けた）出走の数です</small></h2>`;
  if (k === 'me') return head + side + seg + ldFarmView();
  if (k === 'gr') return `<h2 class="sec">成績・重賞の勝ち馬<small>年ごとの重賞（JRA・交流重賞・海外の大レース）の勝ち馬・騎手・調教師・タイム。名前を押すと馬の詳細が見られます</small></h2>${side}${seg}${rrView()}`;
  if (k === 'rt') return `<h2 class="sec">成績・レーティング<small>JPN サラブレッドランキングと同じ形で、その年に得たレーティング（ポンド）の最高値を、年齢・芝ダート・距離の区分ごとに並べます。あなたの馬は金色です。</small></h2>${side}${seg}${rtView()}`;
  const years = [S.year, ...(S.ldH || []).map(x => x.y).filter(y => y !== S.year).sort((a, b) => b - a)];
  const y = years.includes(+S.ui.ldY) ? +S.ui.ldY : S.year;
  const chips = years.map(v => `<button class="fchip" type="button" data-a="ldy" data-v="${v}" aria-pressed="${v === y}">${v === S.year ? `${v}年（${S.month}月まで）` : `${v}年`}</button>`).join('');
  return `${head}${side}${seg}<div class="filters" role="group" aria-label="年">${chips}</div>
    <p class="small muted" style="margin:0 0 8px">${ldSummary(k, y)}${y !== S.year ? `。過去の年は上位${LD_TOP}とあなたに関わる行だけを残しています` : ''}</p>
    ${ldTableHtml(k, y)}
    <p class="small muted" style="margin:8px 0 0">勝率・連対率で並べるときは、出走${LD_RATE_MIN}回未満を後ろにします。本賞金は1〜5着の賞金（馬主の取り分を引く前）。${k === 'j' || k === 't' ? '騎手・調教師を選ぶ画面の「昨年の勝ち数・リーディング」は、JRAの全レースを見込んだ名簿の数字で、この表（走らせたレースだけ）とは違います。' : ''}${k === 'b' ? '生産者の名前は架空です。' : ''}</p>`;
}

// ---- 人の成績のシート（騎手・調教師・馬主・生産者） ----
function ldWhoSheet(k, id) {
  const w = ldWho(k, id), lab = { j: '騎手', t: '調教師', o: '馬主', b: '生産者' }[k];
  const years = [S.year, ...(S.ldH || []).map(x => x.y).filter(y => y !== S.year).sort((a, b) => b - a)];
  const rows = years.map(y => [y, ldTable(k, y).find(r => r[0] === id)]).filter(([, r]) => r);
  const p = w.p, sub = k === 'j' && p ? `${p.blk} ・ ${S.year - p.by}歳 ・ ${S.year - p.dy + 1}年目 ・ 通算${Math.round(jkWinsAt(p, S.year)).toLocaleString('ja-JP')}勝（今年の初め）`
    : k === 't' && p ? `${p.blk} ・ ${S.year - p.by}歳${p.open ? ` ・ ${p.open}年開業` : ''}` : k === 'o' ? (w.me ? 'あなたの牧場' : w.kind || '')
    : k === 'b' ? (w.me ? 'あなたの牧場' : { big: '大きな生産牧場', own: '馬主の牧場', small: '生産牧場' }[w.kind] || '') : '';
  const tbl = rows.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>年</th><th class="n">順位</th>${LD_COLS.map(c => `<th class="n">${c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(([y, r]) => `<tr><td>${y}${y === S.year ? '（途中）' : ''}</td><td class="n">${r[1]}</td>${LD_COLS.map(c => `<td class="n">${(c[3] || String)(c[2](ldNum(k, r)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin:4px 0 0">過去の年は、上位${LD_TOP}かあなたに関わった年だけが残っています。</p>` : '<p class="muted" style="margin:0">記録が残っている年はありません。</p>';
  // その人の馬（名前のある現役の馬。自分の馬も）
  let hs = [];
  if (k === 'j') hs = byStatus('train').filter(h => h.jk === id);
  if (k === 't') hs = [...byStatus('train'), ...rvActive()].filter(h => h.tr === id);
  if (k === 'o') hs = id === 'me' ? byStatus('train') : rvActive().filter(h => h.ow === id);
  if (k === 'b') hs = [...byStatus('train'), ...rvActive()].filter(h => bdOf(h).id === id);
  hs.sort((a, b) => b.r.e - a.r.e);
  const hsHtml = hs.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>馬名</th><th>性齢</th><th class="n">戦績</th><th class="n">重賞</th><th class="n">獲得賞金</th></tr></thead><tbody>${hs.slice(0, 15).map(h => `<tr${S.horses[h.id] === h ? ' class="me"' : ''}><td><button class="linkish" type="button" data-a="horse" data-id="${h.id}">${esc(h.nm)}</button>${h.r.g1 ? ` <span class="chip gold">G1 ${h.r.g1}勝</span>` : ''}</td><td>${h.sx === 'F' ? '牝' : h.gel ? 'セ' : '牡'}${ageOf(h)}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="n">${h.r.gw || ''}</td><td class="n">${yen(h.r.e)}</td></tr>`).join('')}</tbody></table></div>${hs.length > 15 ? `<p class="small muted" style="margin:4px 0 0">ほか${hs.length - 15}頭</p>` : ''}`
    : `<p class="muted" style="margin:0">${k === 'j' ? 'あなたの馬の主戦ではありません（名前のあるライバルの騎手はレースごとに決まります）。' : '名前のある現役の馬はいません（ほかの馬は、その場の馬として走っています）。'}</p>`;
  const hsHead = { j: 'あなたの馬（主戦）', t: '預かっている名前のある馬', o: '持っている名前のある馬', b: '生産した名前のある現役の馬' }[k];
  return `<div class="sheet" data-back role="dialog" aria-label="${esc(w.nm)}の成績">
    <div class="sheet-head"><div style="min-width:0"><p class="eyebrow">${lab}</p><h2>${k === 'o' ? silkSvg(w.me ? S.silk : w.silk, 22) : ''}${esc(w.nm)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body"><section><h3>年ごとの成績</h3>${tbl}</section><section><h3>${hsHead}</h3>${hsHtml}</section></div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn ghost" type="button" data-a="close">閉じる</button></div></div>`;
}
function openWho(k, id) { if (modalOn) showModal(ldWhoSheet(k, id)); else queueModal(() => showModal(ldWhoSheet(k, id))); }

// ---- 自分の牧場: 年ごとの成績（S.ys）と記録 ----
function ldFarmView() {
  const yrs = Object.keys(S.ys).map(Number).filter(y => y <= S.year).sort((a, b) => b - a), Y = y => S.ys[y];
  const now = ldMeNow(), rk = (r, sfx = '') => r ? `${r[0]}位<small class="muted">／${r[1].toLocaleString('ja-JP')}</small>${sfx}` : '—';
  const tot = yrs.reduce((a, y) => { const v = Y(y); for (const q of ['n', 'w', 'gw', 'g1', 'e', 'stud']) a[q] += v[q] || 0; return a; }, { n: 0, w: 0, gw: 0, g1: 0, e: 0, stud: 0 });
  const kpi = `<div class="kpis ld-kpis"><div><small>通算の出走</small><b>${tot.n.toLocaleString('ja-JP')}</b></div><div><small>勝利</small><b>${tot.w}</b></div><div><small>重賞勝利</small><b>${tot.gw}</b></div><div><small>G1勝利</small><b>${tot.g1}</b></div><div><small>獲得賞金</small><b>${yen(tot.e)}</b></div>
    <div><small>今年の生産者リーディング</small><b>${now.b ? `${now.b[0]}位` : '—'}</b></div><div><small>今年の馬主リーディング</small><b>${now.o ? `${now.o[0]}位` : '—'}</b></div></div>`;
  const yTbl = yrs.length ? `<div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th class="nm">年</th><th class="n">出走</th><th class="n">勝利</th><th class="n">勝率</th><th class="n">重賞</th><th class="n">G1</th><th class="n">獲得賞金</th><th class="n">種付け料収入</th><th class="n">生産者</th><th class="n">馬主</th></tr></thead><tbody>${yrs.map(y => {
    const v = Y(y), cur = y === S.year;
    return `<tr${cur ? ' class="rel"' : ''}><td class="nm">${y}${cur ? '<small class="muted">（途中）</small>' : ''}</td><td class="n">${v.n}</td><td class="n">${v.w}</td><td class="n">${v.n ? ldPct(v.w / v.n) : '—'}</td><td class="n">${v.gw}</td><td class="n">${v.g1}</td><td class="n">${yen(v.e)}</td><td class="n">${v.stud ? yen(v.stud) : '—'}</td><td class="n">${rk(cur ? now.b : v.lb)}</td><td class="n">${rk(cur ? now.o : v.lo)}</td></tr>`;
  }).join('')}</tbody></table></div><p class="small muted" style="margin:4px 0 0">出走・勝利・獲得賞金は地方・海外のレースを含む全部。リーディングの順位はJRAのレース（本賞金の順）。順位を数える前の年は「—」です</p>` : '<p class="muted">まだ記録がありません。</p>';
  // 記録: 年の最高と、馬の最高
  const best = (f, fmt) => { const y = yrs.filter(y => f(Y(y)) > 0).sort((a, b) => f(Y(b)) - f(Y(a)) || a - b)[0]; return y ? `${fmt(f(Y(y)))}（${y}年）` : '—'; };
  const bestRank = q => { const y = yrs.filter(y => Y(y)[q]).sort((a, b) => Y(a)[q][0] - Y(b)[q][0] || a - b)[0]; return y ? `${Y(y)[q][0]}位（${y}年）` : '—'; };
  const racers = mine().filter(h => h.r && h.r.n), top = f => racers.filter(h => f(h) > 0).sort((a, b) => f(b) - f(a) || b.r.e - a.r.e)[0];
  const hLink = h => h ? `<button class="linkish" type="button" data-a="horse" data-id="${h.id}">${esc(h.nm)}</button>` : '—';
  const mw = top(h => h.r.w), me = top(h => h.r.e), mg = top(h => h.r.g1);
  const recs = [['年間の最多勝', best(v => v.w, v => `${v}勝`)], ['年間の最高獲得賞金', best(v => v.e, yen)], ['年間のG1最多', best(v => v.g1, v => `${v}勝`)],
    ['生産者リーディングの最高位', bestRank('lb')], ['馬主リーディングの最高位', bestRank('lo')],
    ['最多勝の馬', mw ? `${hLink(mw)}（${mw.r.w}勝）` : '—'], ['最高獲得賞金の馬', me ? `${hLink(me)}（${yen(me.r.e)}）` : '—'], ['G1最多の馬', mg ? `${hLink(mg)}（G1 ${mg.r.g1}勝）` : '—']];
  const recHtml = `<dl class="facts ld-recs">${recs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
  // G1の記録（年ごとの総括から。手放した馬も残る）と、獲得賞金の上位の馬
  const g1s = yrs.slice().reverse().flatMap(y => (Y(y).titles || []).map(t => [y, ...t.split('｜')]));
  const byNm = new Map(mine().map(h => [h.nm, h]));
  const g1Html = g1s.length ? `<ul class="notes">${g1s.reverse().map(([y, nm, rc]) => `<li><span class="muted small">${y}年</span> <b>${esc(rc || '')}</b> ${byNm.has(nm) ? hLink(byNm.get(nm)) : esc(nm)}${byNm.get(nm) && byNm.get(nm).home ? ' <span class="chip gold">自家生産</span>' : ''}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">まだG1を勝っていません。</p>';
  const earners = racers.sort((a, b) => b.r.e - a.r.e).slice(0, 10);
  const eHtml = earners.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>馬名</th><th>生産</th><th class="n">戦績</th><th class="n">重賞</th><th class="n">G1</th><th class="n">獲得賞金</th></tr></thead><tbody>${earners.map(h => `<tr><td>${hLink(h)} <small class="muted">${h.by}年生</small></td><td class="small">${h.home ? '自家生産' : esc(bdOf(h).nm)}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="n">${h.r.gw || ''}</td><td class="n">${h.r.g1 || ''}</td><td class="n">${yen(h.r.e)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">まだ出走した馬がいません。</p>';
  return `${kpi}<h3 class="ld-h">年ごとの成績</h3>${yTbl}<h3 class="ld-h">記録</h3>${recHtml}<div class="cols ld-cols"><section><h3 class="ld-h">G1の勝利</h3>${g1Html}</section><section><h3 class="ld-h">獲得賞金の多い馬</h3>${eHtml}</section></div>`;
}

// ---- レーティング（rating.js）: その年に得た最高値を、年齢（2歳・3歳・4歳以上）・芝ダート・距離の区分（S・M・I・L・E）ごとに ----
// 日本（JPN サラブレッドランキング）は100以上で、日本の馬の海外のレースも、外国馬は日本のレースだけ。世界（ロンジン・ワールドベストレースホースランキング）は115以上
const RT_SHOW = 50;
// ---- 重賞の勝ち馬（S.rr。leading.js の rrNote）: 年を選んで、番組の順に ----
function rrView() {
  const names = Object.keys(S.rr || {}), years = [...new Set(names.flatMap(nm => rrRows(nm).map(r => r.y)))].sort((a, b) => b - a);
  if (!years.length) return '<p class="muted">まだ記録がありません。重賞が終わると、ここに勝ち馬が残ります。</p>';
  const y = years.includes(+S.ui.rrY) ? +S.ui.rrY : years[0];
  const chips = years.map(v => `<button class="fchip" type="button" data-a="rry" data-v="${v}" aria-pressed="${v === y}">${v === S.year ? `${v}年（${S.month}月まで）` : `${v}年`}</button>`).join('');
  const list = names.map(nm => ({ nm, r: rrRows(nm).find(r => r.y === y), p: PROGRAM.find(q => q.nm === nm) })).filter(x => x.r)
    .sort((a, b) => (a.p ? a.p.wk : 99) - (b.p ? b.p.wk : 99) || (a.p && b.p ? a.p.md.localeCompare(b.p.md) : 0) || a.nm.localeCompare(b.nm));
  const g1 = x => x.p && (x.p.g === 'G1' || x.p.g === 'Jpn1');
  const body = list.map(x => {
    // id の馬は、名前も合うときだけその馬（ライバルの世界を作り直すと、同じ id が別の馬になる）。名前は「実名で表示」に合わせる
    const h0 = x.r.id ? H(x.r.id) : null, h = h0 && [h0.nm, h0.nm0, h0.rn].some(n => n && (rrClean(n) === x.r.hn || rrClean(n) === x.r.rn)) ? h0 : null;
    const nm = h && h.nm ? h.nm : S.ui.realNm && x.r.rn ? x.r.rn : x.r.hn;
    const day = x.p ? `${+x.p.md.slice(0, 2)}/${+x.p.md.slice(2)}` : '';
    return `<tr class="${x.r.me ? 'me' : ''}"><td class="small">${day}</td><td class="nm">${g1(x) ? '<b>' : ''}${esc(x.nm)}${g1(x) ? '</b>' : ''}${x.p ? ` <span class="small muted">${esc(gradeText(x.p))}・${esc(x.r.course || `${x.p.venue}${x.p.sf}${x.p.dist}`)}</span>` : ''}</td>
      <td>${h ? `<button class="linkish" type="button" data-a="horse" data-id="${esc(x.r.id)}">${esc(nm)}</button>` : esc(nm)}</td><td class="small">${esc(x.r.jk)}</td><td class="small">${esc(x.r.tr)}</td><td class="n small">${x.r.tm ? fmtTime(x.r.tm) : '—'}</td></tr>`;
  }).join('');
  return `<div class="filters" role="group" aria-label="年">${chips}</div>
    <p class="small muted" style="margin:0 0 8px">${y}年：${list.length}レース。GⅠ（JpnI・海外のG1）はずっと、ほかの重賞は${RR_KEEP}年分を残します。名前のない馬の勝ちも残ります</p>
    <div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th>日</th><th class="nm">レース</th><th>勝ち馬</th><th>騎手</th><th>調教師</th><th class="n">タイム</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function rtView() {
  const years = rtYears(), y = years.includes(+S.ui.rtY) ? +S.ui.rtY : S.year, t = rtTable(y);
  const sc = S.ui.rtSc === 'world' ? 'world' : 'jpn', a = RT_AGES.some(([v]) => v === S.ui.rtA) ? S.ui.rtA : '4', sf = S.ui.rtSf === 'ダ' ? 'ダ' : '芝', fm = !!S.ui.rtFm;
  const rows = rtRows(t, { sc, a, sf, fm });
  const chip = (act, v, l, on) => `<button class="fchip" type="button" data-a="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  // 途中から数えた年（ゲームを始めた年、この仕組みの前のセーブを読み込んだ年）: その月から
  const from = rtFrom(), first = Math.floor(from / WEEKS.length) === y ? `（${WEEKS[from % WEEKS.length].m}月から）` : '';
  const filters = `<div class="filters" role="group" aria-label="年">${years.map(v => chip('rty', v, v === S.year ? `${v}年（${S.month}月まで）` : `${v}年`, v === y)).join('')}</div>
    <div class="filters" role="group" aria-label="範囲">${[['jpn', '日本（JPN）'], ['world', '世界']].map(([v, l]) => chip('rtsc', v, l, v === sc)).join('')}</div>
    <div class="filters" role="group" aria-label="年齢と馬場">${RT_AGES.map(([v, l]) => chip('rta', v, l, v === a)).join('')}${RT_SFS.map(([v, l]) => chip('rtsf', v, l, v === sf)).join('')}${chip('rtfm', fm ? '' : '1', '牝馬だけ', fm)}</div>`;
  const label = `${y}年${first}・${RT_AGES.find(([v]) => v === a)[1]}・${sf === '芝' ? '芝' : 'ダート'}${fm ? '・牝馬' : ''}`;
  const sum = `<p class="small muted" style="margin:0 0 8px">${label}：${rows.length}頭（${sc === 'jpn' ? '日本: 100ポンド以上。日本で調教されている馬は海外のレースも、外国馬は日本のレースだけ' : '世界: 115ポンド以上。どこのレースも'}）${y !== S.year ? `。過去の年は表ごとの上位${(rtTable(y).thin ? RT.keepOld : RT.keepTop)}頭とあなたの馬だけを残しています` : ''}</p>`;
  if (!rows.length) return `${filters}${sum}<p class="muted">この表に載る馬はまだいません。</p>${rtFoot()}`;
  const shown = S.ui.rtAll ? rows : rows.filter((r, i) => i < RT_SHOW || rtMine(r.e));
  let rank = 0, prev = null;
  const body = rows.map((r, i) => { if (r.best !== prev) { rank = i + 1; prev = r.best; } return [r, rank]; }).filter(([r]) => shown.includes(r)).map(([r, rk]) => {
    // いまの名前とリンク（同じ id の別の馬のときは、残しておいた名前だけ）
    const h0 = H(r.id), h = h0 && h0.by === r.e.by && h0.sx === r.e.sx ? h0 : null, nm = h && h.nm ? h.nm : rtName(r.e), age = y - r.e.by;
    const cell = k => { const x = r.b[k]; return x ? `<td class="n${k === r.bk ? ' p1' : ''}" title="${esc(x[1])}${x[2] ? '（海外）' : ''}">${x[0]}</td>` : '<td class="n muted">—</td>'; };
    return `<tr class="${rtMine(r.e) ? 'me' : ''}"><td class="nm"><span class="rk">${rk}</span>${h ? `<button class="linkish" type="button" data-a="horse" data-id="${r.id}">${esc(nm)}</button>` : esc(nm)}</td>
      <td>${r.e.sx === 'F' ? '牝' : r.e.gl ? 'セ' : '牡'}${age}</td><td class="small">${esc(r.e.o)}</td>${RT_BANDS.map(cell).join('')}<td class="small">${esc(r.b[r.bk][1])}${r.b[r.bk][2] ? ' <span class="muted">（海外）</span>' : ''}</td></tr>`;
  }).join('');
  return `${filters}${sum}<div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th class="nm">馬名</th><th>性齢</th><th>所属</th>${RT_BANDS.map(k => `<th class="n">${k}</th>`).join('')}<th>最高を得たレース</th></tr></thead><tbody>${body}</tbody></table></div>
    ${rows.length > RT_SHOW ? `<p style="margin:6px 0 0"><button class="btn sm" type="button" data-a="rtall">${S.ui.rtAll ? `上位${RT_SHOW}頭だけにする` : `すべて表示（${rows.length}頭）`}</button></p>` : ''}${rtFoot()}`;
}
const rtFoot = () => `<p class="small muted" style="margin:8px 0 0">1走ごとのレーティング（ポンド）は、オープン・リステッド・重賞（交流重賞・海外の大レースを含む）の4着まで、GⅠは全着順に付きます。並びはその年の最高値（金色の数字）の順。距離の区分は S 1000〜1300m・M 1301〜1899m・I 1900〜2100m・L 2101〜2700m・E 2701m以上で、数字に指を置くとレース名が出ます。3歳・4歳は年齢の減量の分を足して古馬と同じ物差しにし、牝馬は実際と同じく約4ポンド低く出ます（古馬GⅠの優先出走では4ポンド足して並べます）。その場の馬（名前のない馬）は載りません。</p>`;
