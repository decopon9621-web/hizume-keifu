// 成績タブの「地方」: 地方のリーディング（騎手・調教師・馬主・生産者・種牡馬。全国と、騎手・調教師は地区ごと）、地方の年度表彰、自分の牧場の地方の成績。
// 数は js/core/narleading.js。表の列と並べ方は中央の表（records.js の LD_COLS・ldsort・ldall）と同じ
'use strict';

const NL_VIEWS = [...NL_KINDS, ['aw', '表彰'], ['me', '自分の牧場']];
// 中央と地方の切り替え（地方の始め方では地方が先）
const ldSide = () => S.ui.ldSide === 'jra' || S.ui.ldSide === 'nar' ? S.ui.ldSide : narMode() ? 'nar' : 'jra';
function ldSideSeg() {
  const v = ldSide(), b = (k, l) => `<button class="seg-b" type="button" data-a="ldside" data-v="${k}" aria-pressed="${v === k}">${l}</button>`;
  return `<div class="seg ld-seg ld-side" role="group" aria-label="中央と地方">${narMode() ? b('nar', '地方') + b('jra', '中央（JRA）') : b('jra', '中央（JRA）') + b('nar', '地方')}</div>`;
}

// 自分に関わる行: 'me' 自分の牧場、'rel' いまの地方の所属の自分の馬の主戦騎手・厩舎・自家の種牡馬
function nlMarks(k, y) {
  const row = new Map([['me', 'me']]), cur = y === S.year;
  const rec = cur ? S.nl && S.nl.y === y ? S.nl : null : (S.nlH || []).find(x => x.y === y);
  const add = ids => { for (const id of ids) if (id && !row.has(id)) row.set(id, 'rel'); };
  // 地方の人の鍵はフルネーム（narleading.js の nlKey。略名と馬の所属から引く）
  if (cur && k === 'j') add(locHorses().map(h => nlKey('j', h.loc.jk, locBlock(h.loc.at))));
  if (cur && k === 't') add(locHorses().map(h => nlKey('t', h.loc.tr, locBlock(h.loc.at))));
  if (k === 's') add(mine().filter(h => h.wasStud || h.st === 'stud').map(h => h.id));
  const my = (rec && (k === 'j' ? rec.mj : k === 't' ? rec.mt : null)) || {};
  return { row, my, has: id => row.has(id) || !!my[id] };
}
function nlNameCell(k, r, y, my = 0) {
  const id = r[0], w = k === 's' ? { nm: r[2], h: H(id) } : nlWho(k, id, y);
  const nm = k === 's' ? (w.h ? `<button class="linkish" type="button" data-a="horse" data-id="${esc(id)}">${esc(w.nm)}</button>${w.h.st === 'stud' && S.horses[id] ? ' <span class="chip gold">自家</span>' : ''}` : esc(w.nm))
    : `<button class="linkish" type="button" data-a="nlwho" data-k="${k}" data-id="${esc(id)}">${esc(w.nm)}</button>`;
  const tag = k === 'j' || k === 't' ? (w.jra ? '<small class="muted">JRA</small>' : w.blk ? `<small class="muted">${esc(w.blk === '北海道' ? '北海道' : w.blk)}</small>` : '')
    : k === 'o' && w.jra ? '<small class="muted">JRA</small>' : '';
  const silk = k === 'o' ? (w.me ? silkSvg(S.silk, 14) : w.silk ? silkSvg(w.silk, 14) : '') : '';
  return `<td class="nm"><span class="rk">${r[1]}</span>${silk}${nm}${tag}${my ? ` <span class="ld-my" title="あなたの馬の出走">自${my}</span>` : ''}</td>`;
}
function nlTableHtml(k, y, c) {
  const all = nlTable(k, y, c), marks = nlMarks(k, y), sk = S.ui.ldS || 'rank', asc = !!S.ui.ldA, num = r => r.slice(nlOff(k));
  if (!all.length) return `<p class="muted">${y === S.year ? 'まだ地方のレースを走らせていません。' : 'この年の記録はありません。'}</p>`;
  const col = LD_COLS.find(x => x[0] === sk);
  let rows = all;
  if (col) {
    const v = r => col[2](num(r)), few = r => (sk === 'wr' || sk === 'qr') && num(r)[0] < LD_RATE_MIN ? 1 : 0;
    rows = [...all].sort((a, b) => few(a) - few(b) || (asc ? v(a) - v(b) : v(b) - v(a)) || a[1] - b[1]);
  } else if (asc) rows = [...all].reverse();
  const shown = S.ui.ldAll ? rows : rows.slice(0, LD_SHOW), extra = S.ui.ldAll ? [] : rows.slice(LD_SHOW).filter(r => marks.has(r[0]));
  const cols = LD_COLS.map(x => x[0] === 'g1' ? [x[0], 'JpnI', x[2], x[3]] : x);   // 地方は JpnI・G1 の勝ち（東京大賞典は G1）
  const th = x => `<th class="n"><button class="ld-sort" type="button" data-a="ldsort" data-v="${x[0]}" aria-pressed="${sk === x[0]}">${x[1]}${sk === x[0] ? (asc ? '▲' : '▼') : ''}</button></th>`;
  const tr = r => { const x = num(r), mk = marks.row.get(r[0]); return `<tr${mk ? ` class="${mk}"` : ''}>${nlNameCell(k, r, y, marks.my[r[0]] || 0)}${k === 's' ? `<td class="n">${r[3]}</td>` : ''}${cols.map(q => `<td class="n">${(q[3] || String)(q[2](x))}</td>`).join('')}</tr>`; };
  const nCols = cols.length + (k === 's' ? 2 : 1);
  return `<div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th class="nm"><button class="ld-sort" type="button" data-a="ldsort" data-v="rank" aria-pressed="${sk === 'rank'}">順位${sk === 'rank' && asc ? '▲' : ''}</button></th>${k === 's' ? '<th class="n">頭数</th>' : ''}${cols.map(th).join('')}</tr></thead>
    <tbody>${shown.map(tr).join('')}${extra.length ? `<tr class="sep"><td colspan="${nCols}" class="small muted">${LD_SHOW}位より下のあなたに関わる行</td></tr>${extra.map(tr).join('')}` : ''}</tbody></table></div>
    ${all.length > LD_SHOW ? `<p style="margin:8px 0 0"><button class="btn sm" type="button" data-a="ldall">${S.ui.ldAll ? `上位${LD_SHOW}だけにする` : `すべて表示（${all.length.toLocaleString('ja-JP')}）`}</button></p>` : ''}`;
}
function nlSummary(k, y, c) {
  const cur = y === S.year, rec = cur ? (S.nl && S.nl.y === y ? S.nl : null) : (S.nlH || []).find(x => x.y === y);
  // 数に入った人数（過去の年は閉じたときの数。残した行より多い）
  const n = rec ? rec.n : 0, cnt = cur || !rec ? nlTable(k, y, c).length : c === 'all' ? rec.N[k] : (rec.Nc || {})[k + c] ?? nlTable(k, y, c).length, who = (NL_KINDS.find(x => x[0] === k) || [, ''])[1];
  const area = c === 'all' ? '' : `${c === '北海道' ? 'ホッカイドウ' : c}の所属の`;
  return `ゲームで走らせた地方のレース ${n.toLocaleString('ja-JP')}（南関東 ${(rec ? rec.ns : 0).toLocaleString('ja-JP')}・門別 ${(rec ? rec.nh : 0).toLocaleString('ja-JP')}・ほかは交流重賞と遠征）・${area}${who} ${cnt.toLocaleString('ja-JP')}`;
}
const nlYears = () => [S.year, ...(S.nlH || []).map(x => x.y).filter(y => y !== S.year).sort((a, b) => b - a)];

function nlRecordsView() {
  const k = NL_VIEWS.some(v => v[0] === S.ui.nlK) ? S.ui.nlK : 'j';
  const seg = `<div class="seg ld-seg" role="group" aria-label="表の種類">${NL_VIEWS.map(([v, l]) => `<button class="seg-b" type="button" data-a="nlk" data-v="${v}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>`;
  const years = nlYears(), y = years.includes(+S.ui.nlY) ? +S.ui.nlY : S.year;
  const chips = years.map(v => `<button class="fchip" type="button" data-a="nly" data-v="${v}" aria-pressed="${v === y}">${v === S.year ? `${v}年（${S.month}月まで）` : `${v}年`}</button>`).join('');
  if (k === 'me') return seg + nlFarmView();
  if (k === 'aw') return `${seg}<div class="filters" role="group" aria-label="年">${chips}</div>${nlAwView(y)}`;
  const c = (k === 'j' || k === 't') && NL_CIRCS.some(x => x[0] === S.ui.nlC) ? S.ui.nlC : 'all';
  const circ = k === 'j' || k === 't' ? `<div class="filters" role="group" aria-label="地区">${NL_CIRCS.map(([v, l]) => `<button class="fchip" type="button" data-a="nlc" data-v="${v}" aria-pressed="${v === c}">${l}</button>`).join('')}</div>` : '';
  return `${seg}<div class="filters" role="group" aria-label="年">${chips}</div>${circ}
    <p class="small muted" style="margin:0 0 8px">${nlSummary(k, y, c)}${y !== S.year ? `。過去の年は上位${NL_TOP}（騎手・調教師は地区ごとの上位も）とあなたに関わる行だけを残しています` : ''}</p>
    ${nlTableHtml(k, y, c)}
    <p class="small muted" style="margin:8px 0 0">${k === 'j' || k === 't' ? '地区の表は、騎手・調教師の所属（南関東4場・北海道）で分け、地方のどのレースも数えます。JRA の騎手・調教師は交流重賞の分です。' : k === 's' ? '種牡馬は、ゲームにいる名前のある馬（地方の馬と、地方の重賞に出た JRA の馬）の産駒だけ。頭数は年の終わりにいる馬で数えます。' : k === 'b' ? '生産者の名前は架空です（中央の表と同じ牧場）。' : ''}名前のある地元の馬だけのレースは、着順を軽く決めて数えています。本賞金は1〜5着の賞金（馬主の取り分を引く前）。</p>`;
}

// ---- 人の成績のシート（地方） ----
function nlWhoSheet(k, id) {
  const w = nlWho(k, id), lab = { j: '騎手', t: '調教師', o: '馬主', b: '生産者' }[k];
  const rows = nlYears().map(y => [y, nlTable(k, y).find(r => r[0] === id)]).filter(([, r]) => r);
  const sub = w.me ? 'あなたの牧場' : w.jra ? 'JRA（地方の交流重賞の成績）' : (k === 'j' || k === 't') && w.blk ? `${w.blk}の所属` : k === 'b' ? ({ big: '大きな生産牧場', own: '馬主の牧場', small: '生産牧場' }[w.kind] || '') : '地方の馬主';
  const tbl = rows.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>年</th><th class="n">順位</th>${LD_COLS.map(c => `<th class="n">${c[0] === 'g1' ? 'JpnI' : c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(([y, r]) => `<tr><td>${y}${y === S.year ? '（途中）' : ''}</td><td class="n">${r[1]}</td>${LD_COLS.map(c => `<td class="n">${(c[3] || String)(c[2](r.slice(2)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin:4px 0 0">過去の年は、上位${NL_TOP}かあなたに関わった年だけが残っています。</p>` : '<p class="muted" style="margin:0">記録が残っている年はありません。</p>';
  // その人の名前のある現役の地方の馬（主戦・厩舎・馬主・生産）と、自分の地方の所属の馬
  const nar = rgActive('nar'), P = h => rgPeople(h);
  let hs = [];
  const mk = (x, h) => nlKey(k, x, h.loc ? locBlock(h.loc.at) : h.blk) === id;
  if (k === 'j') hs = [...locHorses().filter(h => mk(h.loc.jk, h)), ...nar.filter(h => mk(P(h).jk, h))];
  if (k === 't') hs = [...locHorses().filter(h => mk(h.loc.tr, h)), ...nar.filter(h => mk(P(h).tr, h))];
  if (k === 'o') hs = id === 'me' ? locHorses() : nar.filter(h => P(h).ow.nm === id);
  if (k === 'b') hs = [...locHorses(), ...nar].filter(h => nlBdOf(h).id === id);
  hs.sort((a, b) => b.r.e - a.r.e);
  const hsHtml = hs.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>馬名</th><th>性齢</th><th>所属</th><th class="n">戦績</th><th class="n">獲得賞金</th></tr></thead><tbody>${hs.slice(0, 15).map(h => `<tr${S.horses[h.id] === h ? ' class="me"' : ''}><td><button class="linkish" type="button" data-a="horse" data-id="${h.id}">${esc(h.nm)}</button></td><td>${h.sx === 'F' ? '牝' : h.gel ? 'セ' : '牡'}${ageOf(h)}</td><td class="small">${esc(h.loc ? h.loc.at : trackOf(h))}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="n">${yen(h.r.e)}</td></tr>`).join('')}</tbody></table></div>${hs.length > 15 ? `<p class="small muted" style="margin:4px 0 0">ほか${hs.length - 15}頭</p>` : ''}`
    : `<p class="muted" style="margin:0">${w.jra ? 'JRA の人です（中央の表で見られます）。' : '名前のある現役の地方の馬はいません（ほかの馬は、名前のない馬として走っています）。'}</p>`;
  const hsHead = { j: '主戦の名前のある馬', t: '預かっている名前のある馬', o: '持っている名前のある馬', b: '生産した名前のある現役の地方の馬' }[k];
  return `<div class="sheet" data-back role="dialog" aria-label="${esc(w.nm)}の地方の成績">
    <div class="sheet-head"><div style="min-width:0"><p class="eyebrow">地方の${lab}</p><h2>${k === 'o' ? silkSvg(w.me ? S.silk : w.silk || S.silk, 22) : ''}${esc(w.full ? w.full.replace(' ', '') : w.nm)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body"><section><h3>年ごとの地方の成績</h3>${tbl}</section><section><h3>${hsHead}</h3>${hsHtml}</section></div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn ghost" type="button" data-a="close">閉じる</button></div></div>`;
}
function openNlWho(k, id) { if (modalOn) showModal(nlWhoSheet(k, id)); else queueModal(() => showModal(nlWhoSheet(k, id))); }

// ---- 表彰 ----
// その年の表彰（閉じた年は S.nlH の aw。今年は途中までの成績で選んだ候補）
const nlAwOfYear = y => y === S.year ? (S.nl && S.nl.y === y ? nlAwards(S.nl, y) : []) : ((S.nlH || []).find(x => x.y === y) || {}).aw || [];
function nlAwRowHtml(a, y) {
  const [, cat, id, nm, by, info, why, my] = a, horse = by > 0, h = horse && H(id) && H(id).by === by ? H(id) : null;
  const [sx, circ] = (info || '').split('|'), mineH = horse && S.horses[id];
  const who = !id ? `<span class="muted">${nlAwKind(cat) ? '該当者なし' : '該当馬なし'}</span>` : horse ? (h ? `<button class="linkish" type="button" data-a="horse" data-id="${esc(id)}">${esc(nm)}</button>` : esc(nm)) : `<button class="linkish" type="button" data-a="nlwho" data-k="${nlAwKind(cat) || 'j'}" data-id="${esc(id)}">${esc(nm)}</button>`;
  const sub = horse ? `${sx === 'F' ? '牝' : sx === 'G' ? 'セ' : '牡'}${y - by}・${circ === '北海道' ? 'ホッカイドウ' : esc(circ || '')}` : esc(info === '北海道' ? 'ホッカイドウ' : info || '');
  const myTxt = my ? `<div class="small muted">あなたの<button class="linkish" type="button" data-a="horse" data-id="${esc(my[0])}">${esc(my[1])}</button>はこの部門の${my[2]}番手</div>` : '';
  return `<tr${mineH || id === 'me' ? ' class="me"' : ''}><td class="nm">${esc(nlAwCat(a[0], cat))}</td><td>${who}${id ? ` <small class="muted">${sub}</small>` : ''}${myTxt}</td><td class="small">${esc(why || '')}</td></tr>`;
}
function nlAwView(y) {
  const aw = nlAwOfYear(y), cur = y === S.year;
  const groups = NL_AW_GROUPS.map(([g, nm]) => {
    const rows = aw.filter(a => a[0] === g); if (!rows.length) return '';
    return `<h3 class="ld-h">${esc(nm)}</h3><div class="tbl-wrap"><table class="tb ld-tb nl-aw"><thead><tr><th class="nm">部門</th><th>受賞</th><th>おもな成績</th></tr></thead><tbody>${rows.map(a => nlAwRowHtml(a, y)).join('')}</tbody></table></div>`;
  }).join('');
  // 地区のリーディング1位（南関東・門別。ホッカイドウ競馬に独自の年度表彰は見つからなかった）
  const lead = [['南関東', '南関東'], ['北海道', 'ホッカイドウ（門別）']].flatMap(([c, l]) => [['j', '騎手'], ['t', '調教師']].map(([k, kl]) => { const r = nlTable(k, y, c)[0]; return r ? `<tr><td class="nm">${l}の${kl}</td><td><button class="linkish" type="button" data-a="nlwho" data-k="${k}" data-id="${esc(r[0])}">${esc(nlWho(k, r[0], y).nm)}</button> <small class="muted">${esc(nlBlk(k, r[0]))}</small></td><td class="small">${r[3]}勝（${r[2]}戦）</td></tr>` : ''; })).join('');
  const head = cur ? `<p class="small muted" style="margin:0 0 8px">${y}年の途中までの成績で選んだ候補です。表彰は12月の最後の週のあと（年の締め）に決まります（実際の発表は NAR グランプリが1月中ごろ、南関東が2月中ごろ）。</p>` : '';
  return `${head}${groups || `<p class="muted">${cur ? 'まだ地方の重賞が終わっていません。' : 'この年の表彰の記録はありません。'}</p>`}
    ${lead ? `<h3 class="ld-h">地区のリーディング1位</h3><div class="tbl-wrap"><table class="tb ld-tb nl-aw"><tbody>${lead}</tbody></table></div>` : ''}
    <p class="small muted" style="margin:8px 0 0">NAR グランプリの馬の部門は地方の所属の馬から、その年の重賞の3着までの点（JpnI・G1 100・40・25点、JpnII 60点、JpnIII 40点、地元の最上位の重賞 SI・H1 など 45点、その下 30点・20点）の多い馬を選びます。重賞を勝っていない馬は選びません。年度代表馬は JpnI・G1 か地元の最上位の重賞を勝った馬から。最優秀短距離馬は1,600m未満、最優秀ターフ馬は芝の点。
      ダートグレード競走特別賞馬は地方の競馬場の JpnI〜III・G1 の点のいちばん多い馬（JRA の馬も）。特別表彰馬は JRA・海外の G1 を勝った地方の馬と、地方の JpnI・G1 と海外の G1 をどちらも勝った JRA の馬。騎手・調教師は地方のリーディングの1位（勝率は${NL_RATE_MIN}戦以上、殊勲賞は地方の JpnI・G1 の勝ち）。南関東の最優秀騎手賞は南関東の所属の騎手の勝利数1位。
      実際は、馬の部門は優秀馬選定委員会の票決、殊勲賞・新人・女性騎手・フェアプレイの賞は選考で（ゲームにはない部門もあります）、馬主・生産者の部門はありません。</p>`;
}
// 馬の頁の受賞（競走成績の勝ち鞍の下）
function nlAwChips(h) {
  const a = typeof nlAwOf === 'function' ? nlAwOf(h) : [];
  return a.length ? `<div class="titles">${a.map(([y, t]) => `<span class="chip gold">${y} ${esc(t)}</span>`).join('')}</div>` : '';
}

// ---- 自分の牧場（地方） ----
function nlFarmView() {
  const now = nlMeNow(), rk = r => r ? `${r[0]}位<small class="muted">／${r[1].toLocaleString('ja-JP')}</small>` : '—';
  const yrs = nlYears(), row = (k, y) => nlTable(k, y).find(r => r[0] === 'me');
  const cur = row('o', S.year), x = cur ? cur.slice(2) : [0, 0, 0, 0, 0, 0, 0];
  const kpi = `<div class="kpis ld-kpis"><div><small>今年の地方の出走</small><b>${x[0]}</b></div><div><small>勝利</small><b>${x[1]}</b></div><div><small>重賞勝利</small><b>${x[5]}</b></div><div><small>本賞金</small><b>${yen(Math.round(x[4]))}</b></div>
    <div><small>地方の馬主リーディング</small><b>${now.o ? `${now.o[0]}位` : '—'}</b></div><div><small>地方の生産者リーディング</small><b>${now.b ? `${now.b[0]}位` : '—'}</b></div></div>`;
  const yTbl = `<div class="tbl-wrap ld-wrap"><table class="tb ld-tb"><thead><tr><th class="nm">年</th><th class="n">出走</th><th class="n">勝利</th><th class="n">勝率</th><th class="n">重賞</th><th class="n">本賞金</th><th class="n">馬主</th><th class="n">生産者</th></tr></thead><tbody>${yrs.map(y => {
    const r = row('o', y), v = r ? r.slice(2) : null, c = y === S.year, ysy = S.ys[y] || {};
    return `<tr${c ? ' class="rel"' : ''}><td class="nm">${y}${c ? '<small class="muted">（途中）</small>' : ''}</td><td class="n">${v ? v[0] : 0}</td><td class="n">${v ? v[1] : 0}</td><td class="n">${v && v[0] ? ldPct(v[1] / v[0]) : '—'}</td><td class="n">${v ? v[5] : 0}</td><td class="n">${v ? yen(Math.round(v[4])) : '—'}</td><td class="n">${rk(c ? now.o : ysy.nlo)}</td><td class="n">${rk(c ? now.b : ysy.nlb)}</td></tr>`;
  }).join('')}</tbody></table></div><p class="small muted" style="margin:4px 0 0">馬主の行（あなたの馬の地方のレース。交流重賞・遠征を含み、JRA と海外は入れない）。生産者の順位は、ほかの馬主の自家生産馬を含みます</p>`;
  // 受賞の歴史と、今年の自分の地方の馬の表彰の点
  const mineAw = (S.nlH || []).flatMap(r => (r.aw || []).filter(a => a[2] === 'me' || S.horses[a[2]]).map(a => [r.y, a]));
  const awHtml = mineAw.length ? `<ul class="notes">${mineAw.reverse().map(([y, a]) => `<li><span class="muted small">${y}年</span> <b>${esc(nlAwTitle(a))}</b> ${a[2] === 'me' ? esc(S.farm) : S.horses[a[2]] ? `<button class="linkish" type="button" data-a="horse" data-id="${esc(a[2])}">${esc(a[3])}</button>` : esc(a[3])}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">まだ地方の表彰を受けていません。</p>';
  // 所属を問わない合計（JRA の馬のときの交流重賞・海外の G1 も。nlTot）。地方の部門の点は地方の所属のときの分だけなので、その点も横に
  const pts = Object.entries((S.nl && S.nl.y === S.year && S.nl.h) || {}).filter(([id, v]) => S.horses[id] && nlTot(v, 0) > 0).sort((a, b) => nlTot(b[1], 0) - nlTot(a[1], 0));
  const ptsHtml = pts.length ? `<div class="tbl-wrap"><table class="tb"><thead><tr><th>馬名</th><th class="n">表彰の点</th><th class="n">重賞勝ち</th><th>おもな成績</th></tr></thead><tbody>${pts.map(([id, v]) => `<tr class="me"><td><button class="linkish" type="button" data-a="horse" data-id="${esc(id)}">${esc(v[0])}</button></td><td class="n">${nlTot(v, 0)}${v[4] !== nlTot(v, 0) ? `<small class="muted">（地方の所属で${v[4]}）</small>` : ''}</td><td class="n">${nlTot(v, 1)}</td><td class="small">${esc(nlAwWhy(v, 'all'))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">今年はまだ重賞の3着以内がありません。</p>';
  return `${kpi}<h3 class="ld-h">年ごとの地方の成績</h3>${yTbl}<div class="cols ld-cols"><section><h3 class="ld-h">地方の表彰</h3>${awHtml}</section><section><h3 class="ld-h">今年の表彰の点（あなたの馬）</h3>${ptsHtml}</section></div>`;
}

// ---- 年間総括（modal.js の showYear） ----
// 地方の順位と、NAR グランプリの馬の部門・あなたの受賞
function nlYearHtml(nar) {
  if (!nar) return '';
  const aw = nar.aw || [], mineAw = aw.filter(a => a[2] && (a[2] === 'me' || S.horses[a[2]]));
  const gp = aw.filter(a => a[0] === 'nar' && NL_AW_HORSE.some(c => c[0] === a[1]) && a[2]);
  const list = gp.length ? `<div class="tbl-wrap"><table class="tb nl-aw"><tbody>${gp.map(a => `<tr${S.horses[a[2]] ? ' class="me"' : ''}><td class="small">${esc(nlAwCat(a[0], a[1]))}</td><td>${esc(a[3])} <small class="muted">${(a[5] || '').split('|')[1] === '北海道' ? 'ホッカイドウ' : esc((a[5] || '').split('|')[1] || '')}</small></td></tr>`).join('')}</tbody></table></div>` : '';
  return `<section><h3>地方（${nar.y}年）</h3>
    ${mineAw.length ? `<ul class="notes">${mineAw.map(a => `<li><b class="goldt">${esc(a[3])}</b>が${esc(nlAwTitle(a))}に選ばれました</li>`).join('')}</ul>` : ''}
    <p style="margin:0">${ldRankLine('地方の馬主リーディング', nar.o, '地方の出走はありませんでした')}</p>
    <p style="margin:4px 0 0">${ldRankLine('地方の生産者リーディング', nar.b, '自家生産馬の地方の出走はありませんでした')}</p>
    ${list ? `<p class="small muted" style="margin:8px 0 4px">NARグランプリ（ゲームの馬から、重賞の着順の点で選んだもの）</p>${list}` : ''}
    <p class="small muted" style="margin:6px 0 0">順位は賞金の順（ゲームで走らせた地方のレース）。騎手・調教師の部門と南関東の表彰は、成績タブの「地方」の「表彰」で見られます（実際の発表は NAR グランプリが1月中ごろ、南関東が2月中ごろ）</p></section>`;
}
