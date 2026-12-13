// モーダルの順番待ちと、月次レポート・年間総括・系統確立
'use strict';

const MQ = []; let modalOn = false, modalClose = null;

function queueModal(fn) { MQ.push(fn); if (!modalOn) nextModal(); }

function nextModal() {
  const fn = MQ.shift(), m = $('#modal');
  if (!fn) { modalOn = false; m.hidden = true; m.innerHTML = ''; document.body.classList.remove('locked'); if (viewHold) holdView(false); return; }   // 順番待ちが途中で消えても、後ろの画面を止めたままにしない
  modalOn = true; fn();
}

function showModal(html, onClose) { const m = $('#modal'); m.innerHTML = html; m.hidden = false; modalOn = true; document.body.classList.add('locked'); modalClose = onClose || null; m.scrollTop = 0; }

function closeModal() { const c = modalClose; modalClose = null; const r = c ? c() : null; if (r === 'keep') return; nextModal(); }

// レース後のコメント（騎手・調教師）。結果の行の中に置く（結果と一緒に見せる）。文は comments.js で作ったもの（レース名は作るときに esc 済み）
const cmtBlock = c => c ? `<div class="cmts"><p><b>${esc(c.jn)}騎手</b>「${c.jk}」</p><p><b>${esc(c.tn)}調教師</b>「${c.tr}」</p></div>` : '';

// 週のレポート。映像をまだ見ていないレース（res.seen なし）は結果を隠し、「映像」か「結果を見る」で出す。
// 隠しているレースがあるあいだは、結果の分かるできごと・賞金も隠し、後ろの画面も前の週のまま（レポートを閉じるか、全部を出したら戻す）
function showReport(rep) {
  const hidden = rep.races.some(r => !r.seen);
  const races = rep.races.map((res, i) => `<li><div class="rr-h">${gradeBadge(res.rc)}<b>${esc(res.rc.nm)}</b><span class="small muted">${mdLabel(res.rc.md)} ${esc(res.venue)}${res.rc.night ? '☆' : ''}${res.rc.r ? res.rc.r + 'R' : ''} ${res.rc.sf}${res.rc.dist}m ・ ${res.runners.length}頭</span><button class="btn sm${res.seen ? '' : ' primary'}" type="button" data-a="replay" data-i="${i}">映像</button>${res.seen ? '' : `<button class="btn sm" type="button" data-a="reveal" data-i="${i}">結果を見る</button>`}</div>
      <ul>${res.seen ? res.runners.map((r, j) => r.mine ? `<li><b class="${j === 0 ? 'p1' : ''}">${r.stop ? '中止' : `${j + 1}着`}</b> ${esc(r.nm)} <span class="muted small">${r.pop}番人気</span>${r.stop ? '' : ` <span class="small">${fmtTime(Math.round(r.time * 10) / 10)} ・ 指数${tiCell(r.ti, tiStd(res.rc))}</span>`}${r.fuV ? ' <span class="small">不利</span>' : ''}${r.take ? ` <b class="pos">+${yen(r.take)}</b>` : ''}${cmtBlock(r.cmt)}</li>` : '').join('')
        : `<li class="small muted">${res.runners.filter(r => r.mine).map(r => esc(r.nm)).join('・')}：結果は映像のあとで</li>`}</ul></li>`).join('');
  const done = () => { if (viewHold) holdView(false); };
  if (!hidden) done();
  showModal(`<div class="sheet" role="dialog" aria-label="週のレポート">
    <div class="sheet-head"><div><p class="eyebrow">週のレポート</p><h2>${rep.y}年${weekLabel(rep.wk)}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      ${rep.races.length ? `<section><h3>レース結果</h3><ul class="rep-races">${races}</ul>${hidden && rep.races.length > 1 ? '<p style="margin:8px 0 0"><button class="btn sm" type="button" data-a="reveal" data-i="all">すべての結果を見る</button></p>' : ''}</section>` : '<p class="muted" style="margin:0">今週の出走はありませんでした。</p>'}
      ${hidden ? '<p class="small muted" style="margin:0">牧場のできごとと賞金は、結果を見たあとに出ます。</p>' : `${rep.notes.length ? `<section><h3>牧場のできごと</h3><ul class="notes">${rep.notes.map(n => `<li>${n}</li>`).join('')}</ul></section>` : ''}
      ${rep.lead ? leadSection(rep.lead) : ''}
      <dl class="ledger"><dt>賞金（馬主の取り分）</dt><dd class="pos">+${yen(rep.prize)}</dd>${rep.allow ? `<dt>出走手当・奨励金</dt><dd class="pos">+${yen(rep.allow)}</dd>` : ''}${rep.income ? `<dt>種付け料収入</dt><dd class="pos">+${yen(rep.income)}</dd>` : ''}${rep.cons ? `<dt>セールへの上場（手取り・主取の手数料）</dt><dd class="${rep.cons > 0 ? 'pos' : 'neg'}">${rep.cons > 0 ? '+' : ''}${yen(rep.cons)}</dd>` : ''}<dt>預託料・飼養費</dt><dd class="neg">−${yen(rep.cost)}</dd>${rep.farm ? `<dt>牧場の維持費（施設・人）</dt><dd class="neg">−${yen(rep.farm)}</dd>` : ''}</dl>`}
    </div>
    <div class="sheet-foot"><button class="btn primary" type="button" data-a="close">${S.year}年${weekLabel()}へ</button></div></div>`, done);
}

// 1月のレポートの種牡馬リーディング（season.js の leadingYear）: 上位10頭と、自家の種牡馬、種付け料の大きく動いた種牡馬
function leadSection(L) {
  const fee = r => r.f0 > 0 ? (r.f1 !== r.f0 ? `${yen(r.f0)} → <b>${yen(r.f1)}</b>` : yen(r.f0)) : '—';
  const cls = r => r.f1 > r.f0 ? 'up' : r.f1 < r.f0 ? 'dn' : '';
  const row = (r, i) => `<tr${r.kind === 'own' ? ' class="me"' : ''}><td class="n">${i}</td><td>${esc(r.s.nm)}${r.kind === 'legend' ? ' <small class="muted">名馬</small>' : ''}</td><td class="n">${r.n}</td><td class="n">${r.w}</td><td class="n">${r.gw}</td><td class="n">${r.g1}</td><td class="n">${yen(r.e)}</td><td class="n ${cls(r)}">${fee(r)}</td></tr>`;
  const rank = new Map(Object.entries(S.leadLast && S.leadLast.y === L.y ? S.leadLast.rank : {}).map(([id, v]) => [id, v[0]]));
  const extra = [...L.own, ...L.moves].filter((r, i, a) => a.indexOf(r) === i && !L.top.includes(r)).sort((x, y) => (rank.get(x.id) || 1e9) - (rank.get(y.id) || 1e9));
  return `<section><h3>${L.y}年の種牡馬リーディングと種付け料の見直し</h3>
    <div class="tbl-wrap"><table class="tb lead-tb"><thead><tr><th>順位</th><th>種牡馬</th><th>出走頭数</th><th>勝利</th><th>重賞</th><th>G1</th><th>産駒の本賞金</th><th>種付け料</th></tr></thead>
      <tbody>${L.top.map((r, i) => row(r, i + 1)).join('')}${extra.length ? `<tr><td colspan="8" class="small muted">自家の種牡馬と、種付け料の大きく動いた種牡馬</td></tr>` : ''}${extra.map(r => row(r, rank.get(r.id) || '—')).join('')}</tbody></table></div>
    <p class="small muted" style="margin:6px 0 0">ライバルと自分の牧場の産駒の成績。種付け料は、産駒の出来（同じ年齢の馬と比べた本賞金）が種付け料からの見込みを上回れば上がり、下回れば下がります（1年に±30%ほどまで）。時代を越えた名馬（「名馬」）は変わりません。伝える力は種付け料が動いても変わりません。</p></section>`;
}

// 年間総括のリーディングの順位（[順位, 数に入った数]。出走がなければ none）
const ldRankLine = (lab, r, none) => r ? `${lab}　<b class="goldt" style="font-size:20px">${r[0]}位</b> <span class="small muted">／${r[1].toLocaleString('ja-JP')}</span>` : `${lab}　<span class="muted">${none}</span>`;
function showYear(y) {
  // 地方のリーディングの順位と表彰（narleading.js・narrecords.js）。地方の始め方では中央より先に
  const nar = y.ld && y.ld.nar && typeof nlYearHtml === 'function' ? nlYearHtml(y.ld.nar) : '';
  showModal(`<div class="sheet" role="dialog" aria-label="シーズン総括">
    <div class="sheet-head"><div><p class="eyebrow">シーズン総括</p><h2>${y.y}年の${esc(S.farm)}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      <div class="kpis"><div><small>出走</small><b>${y.n}</b></div><div><small>勝利</small><b>${y.w}</b></div><div><small>重賞勝利</small><b>${y.gw}</b></div><div><small>G1勝利</small><b>${y.g1}</b></div><div><small>獲得賞金</small><b>${yen(y.e)}</b></div><div><small>種付け料収入</small><b>${yen(y.stud)}</b></div></div>
      ${y.titles.length ? `<section><h3>今年のG1</h3><ul class="notes">${y.titles.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
      ${narMode() ? nar : ''}
      <section>${nar ? '<h3>中央（JRA）</h3>' : ''}
      <p style="margin:0">${ldRankLine('生産者リーディング', y.lb, '自家生産馬のJRAの出走はありませんでした')}</p>
      <p style="margin:4px 0 0">${ldRankLine('馬主リーディング', y.lo, 'JRAの出走はありませんでした')}</p>
      <p class="small muted" style="margin:6px 0 0">順位は本賞金の順（ゲームで走らせたJRAのレース）。成績タブで騎手・調教師・種牡馬のリーディングと、ほかの年も見られます</p></section>
      ${narMode() ? '' : nar}
      ${exportHint()}
    </div>
    <div class="sheet-foot"><button class="btn primary" type="button" data-a="close">${y.y + 1}年へ</button></div></div>`);
}

// シーズン総括で、セーブの書き出しを勧める（1年以上書き出していないとき。「今後は知らせない」で止め、系譜タブの設定で戻せる）
const exportDue = () => !S.ui.noExpHint && absWeek() - (S.ui.lastExport ?? -1e9) >= WEEKS.length;
function exportHint() {
  if (!exportDue()) return '';
  const w = S.ui.lastExport, when = w != null ? `前にセーブを書き出してから${Math.floor((absWeek() - w) / WEEKS.length)}年たちました（${Math.floor(w / WEEKS.length)}年${weekLabel(w % WEEKS.length)}）。` : 'まだセーブをファイルに書き出していません。';
  return `<div class="exp-hint" id="exp-hint"><p style="margin:0">${when}このブラウザのデータを消すと、このブラウザのセーブも消えます。ときどきファイルに書き出しておくと、そこから続きを遊べます。</p>
    <p style="margin:8px 0 0"><button class="btn sm primary" type="button" data-a="expfile">セーブを書き出す</button> <button class="btn sm" type="button" data-a="exphintoff">今後は知らせない</button></p></div>`;
}

// セーブファイルを読み込む前に、中身を見せて確かめる（lineage.js の importPick）。置き換えるボタンは2回押し
function showFileConfirm(rf) {
  const f = rf.file, at = new Date(f.at), l = !S ? bestSave() : null, r = remoteSave();
  const cur = S ? `いま遊んでいるゲーム（${esc(S.farm)}・${S.year}年${weekLabel()}）は、このファイルの内容に置き換わります。`
    : l ? `このブラウザ${r ? 'か claude.ai' : ''}にあるセーブ（${esc(l.label || '')}）は、次に保存したときに上書きされます。` : '';
  showModal(`<div class="sheet" role="dialog" aria-label="セーブを読み込む">
    <div class="sheet-head"><div><p class="eyebrow">セーブを読み込む</p><h2>${esc(f.label || '')}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      <dl class="ledger"><dt>牧場</dt><dd>${esc(f.farm || '')}</dd><dt>ゲームの日付</dt><dd>${f.year}年${WEEKS[f.week] ? weekLabel(f.week) : ''}</dd><dt>書き出した日時</dt><dd>${isNaN(at) ? '—' : at.toLocaleString('ja-JP')}</dd><dt>ライバル</dt><dd>${rf.nRv.toLocaleString('ja-JP')}頭</dd></dl>
      ${cur ? `<p style="margin:0">${cur}</p>` : ''}
      <p class="small muted" style="margin:6px 0 0">読み込んだあとは、いつものように${store.db && !store.lock.save ? 'このブラウザと claude.ai' : 'このブラウザ'}に保存します。前の版のゲームで書き出したファイルも、いまの版に直して読み込みます。</p>
    </div>
    <div class="sheet-foot"><button class="btn" type="button" data-a="close">やめる</button><button class="btn primary" type="button" data-a="impok" data-arm="本当に置き換える">このセーブで続ける</button></div></div>`, () => { fileWait = null; });
}

function showLine(id) {
  const h = H(id), l = S.lines[id]; if (!h || !l) { nextModal(); return; }
  showModal(`<div class="sheet" role="dialog" aria-label="系統確立"><div class="line-hero"><p class="eyebrow">系統確立</p><h2>${esc(l.nm)}</h2>
    <p>${esc(h.nm)}を祖とする父系が、${l.y}年に${esc(lineName(l.p))}から独立しました。これから先、${esc(h.nm)}の父系に連なる馬はすべて「${esc(l.nm)}」として系統図に刻まれます。</p></div>
    <div class="sheet-foot"><button class="btn primary" type="button" data-a="close">続ける</button></div></div>`);
}

// セーブ（画面の上の「セーブ」）: 保存先ごとの最後の結果、いま保存する・書き出す・読み込む。ふだんは操作のたびに自動で保存している（save.js の save）。
// 書けなかったときは「保存しました」と出さず、どこに書けていないか・どの版が残っているかを出す
const saveDestText = () => store.db && !store.lock.save ? 'claude.ai（あなた専用・どの端末からでも続きから遊べます）とこのブラウザ'
  : store.db ? `このブラウザだけ（${esc(LOCK_MSG[store.lock.save] || '今回は claude.ai に保存しません')}）` : 'このブラウザ';
function saveStateRows() {
  const l = store.st.local, c = store.st.cloud, tm = t => new Date(t).toLocaleTimeString('ja-JP'), no = s => `<b class="neg">${s}</b>`;
  const lt = store.stale ? `${no('保存していません')}（別のタブでこのゲームが保存されたため。新しい進みを上書きしないよう、このタブでは保存をやめています）`
    : store.lock.local ? `${no('保存していません')}（${esc(LOCAL_MSG[store.lock.local] || LOCAL_MSG.error)}）`
    : !l ? 'まだ（次の操作で保存します）' : l.ok ? `保存しました（${tm(l.t)}・${esc(l.label || '')}）`
    : `${no('保存できていません')}（${esc(LOCAL_MSG[l.why] || LOCAL_MSG.error)}）${l.okLabel ? `。このブラウザに残っているのは ${esc(l.okLabel)} のセーブです` : ''}`;
  const ct = !store.db ? (store.ready ? '使っていません（claude.ai のページの外か、ログインしていないとき）' : '読み込み中…')
    : store.lock.save ? `${no('保存していません')}（${esc(LOCK_MSG[store.lock.save] || '今回は claude.ai に保存しません')}）`
    : !c ? 'まだ（次の操作で保存します）' : c.ok ? `保存しました（${tm(c.t)}・${esc(c.label || '')}）`
    : `${no('保存できませんでした')}（通信に失敗しました。少しあとで、もう一度試します）`;
  return `<dt>このブラウザ</dt><dd>${lt}</dd><dt>claude.ai</dt><dd>${ct}</dd>`;
}
function showSaveSheet() {
  showModal(`<div class="sheet" role="dialog" aria-label="セーブ">
    <div class="sheet-head"><div><p class="eyebrow">セーブ</p><h2>${esc(S.farm)}・${S.year}年${weekLabel()}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      <p style="margin:0">ゲームは操作のたびに自動で保存しています。保存のボタンを押す必要はありません。</p>
      <dl class="ledger">${saveStateRows()}
        <dt>前回の書き出し</dt><dd>${S.ui.lastExport != null ? `${Math.floor(S.ui.lastExport / WEEKS.length)}年${weekLabel(S.ui.lastExport % WEEKS.length)}（ゲームの中の日付）` : 'まだ'}</dd></dl>
      <p class="small muted" style="margin:6px 0 0">「セーブを書き出す」でファイルに残しておくと、ブラウザのデータを消したときや別の場所でも、そのファイルから続けられます。</p>
      <div class="datarow" style="margin-top:8px"><button class="btn sm primary" type="button" data-a="savenow">いま保存する</button>${fileButtons()}${deskApp && deskApp.state === 'available' ? '<button class="btn sm" type="button" data-a="deskinst" title="Claude のデスクトップアプリに、このゲームを自分のウィンドウとアイコンで入れます（セーブは claude.ai のまま）">デスクトップのアプリにする</button>' : ''}</div>
    </div>
    <div class="sheet-foot"><button class="btn" type="button" data-a="close">閉じる</button></div></div>`);
}

// 「デスクトップのアプリにする」（save.js の deskInstall。Claude のデスクトップアプリで開いた claude.ai のページだけボタンを出す）の結果
const DESK_MSG = {
  installed: 'デスクトップのアプリにしました。アプリのウィンドウでも、claude.ai のセーブから続けられます',
  cancelled: 'デスクトップのアプリにするのをやめました',
  unavailable: 'この画面では、デスクトップのアプリにできません',
  failed: 'デスクトップのアプリにできませんでした',
};

// 「続きから」で読み込めなかったとき（save.js の loadSave）: 何が読めなかったかと、続ける道（ほかのセーブ・セーブファイル・作り直す）を出す。
// 読めなかったセーブは消さない（「読めなかったセーブを書き出す」で中身をそのままファイルに残せる）
function showLoadFail(c, e, step) {
  const where = x => x.src === 'remote' ? 'claude.ai' : 'このブラウザ', norv = !!e && e.code === 'norv';
  const others = saveOptions().list.concat([...localCands(), ...remoteCands()]).filter((x, i, a) => !x.newer && x.k !== c.k && a.findIndex(y => y.k === x.k) === i);
  const msg = norv ? `このセーブ（${esc(c.label || '')}）と組のライバルの世界の写しが、このブラウザにも claude.ai にも見つかりません。前の版では、保存の場所が足りないと、ライバルの写しが消えることがありました。`
    : `${where(c)}のセーブ（${esc(c.label || '')}）を${step === 'migrate' ? '、いまの版に直す途中で' : ''}読み込めませんでした（${esc((e && e.message) || '理由が分かりません')}）。${where(c)}のセーブは消していません。`;
  queueModal(() => showModal(`<div class="sheet" role="dialog" aria-label="セーブを読み込めません">
    <div class="sheet-head"><div><p class="eyebrow">セーブ</p><h2>${norv ? 'ライバルの世界が見つかりません' : 'セーブを読み込めませんでした'}</h2></div><button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      <p style="margin:0">${msg}</p>
      <p class="small muted" style="margin:6px 0 0">次のどれかで続けられます。</p>
      <div class="datarow" style="margin-top:6px">${others.map(x => `<button class="btn sm primary" type="button" data-a="continue" data-v="${x.k}">${where(x)}のセーブ（${esc(x.label || '')}）で続ける</button>`).join('')}
        ${norv ? `<button class="btn sm" type="button" data-a="rvrebuild" data-v="${c.k}" data-arm="もう一度押すと作り直します">ライバルの世界を作り直して続ける</button>` : ''}
        <button class="btn sm" type="button" data-a="rawexp" data-v="${c.k}">読めなかったセーブを書き出す</button>${fileButtons()}</div>
      <p class="small muted" style="margin:6px 0 0">${norv ? '作り直すと、ライバルは2026年の型からの新しい世界になり、殿堂とライバルの戦績はなくなります（自分の馬・所持金・記録はそのまま）。書き出したセーブファイルがあれば、「セーブを読み込む」でそこから続けるほうが確かです。'
        : '「読めなかったセーブを書き出す」で、中身をそのままファイルに残せます（直すときの手がかりになります）。「セーブを読み込む」で、書き出したセーブファイルから続けることもできます。'}</p>
    </div>
    <div class="sheet-foot"><button class="btn" type="button" data-a="close">閉じる</button></div></div>`));
}

// 保存できていないときの知らせ。画面の上に出したままにする（描き直しで消えないよう #app の外に置く）。
// 別のタブが新しく保存した（このタブは保存をやめた）・このブラウザに書けない・claude.ai に書けない（上限・別の端末の新しい版・新しい版の形）
let saveAlertOff = '';
function saveAlertState() {
  if (!S) return null;
  if (store.stale) return { key: 'stale', kind: 'stale' };
  if (store.lock.local) return { key: 'local:' + store.lock.local, kind: 'local', why: store.lock.local };
  const l = store.st.local; if (l && !l.ok && l.why !== 'stale') return { key: 'local:' + l.why, kind: 'local', why: l.why };
  if (['quota', 'stale', 'newer'].includes(store.lock.save)) return { key: 'cloud:' + store.lock.save, kind: 'cloud', why: store.lock.save };
  return null;
}
function saveAlertHtml(a) {
  const b = (act, txt, x = '') => `<button class="btn sm${x}" type="button" data-a="${act}">${txt}</button>`;
  const exp = b('expfile', 'セーブを書き出す', ' primary'), more = b('savesheet', 'くわしく'), off = b('svhide', '閉じる');
  const force = txt => `<button class="btn sm" type="button" data-a="svforce" data-arm="もう一度押すと上書きします">${txt}</button>`;
  const p = (msg, btns) => `<p style="margin:0">${msg}</p><p style="margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px">${btns}</p>`;
  if (a.kind === 'stale') return p('<b>別のタブでこのゲームが保存されました。</b>新しい進みを上書きしないよう、このタブの進みは保存していません。', `${b('svreload', '新しいほうを読み込む', ' primary')}${force('このタブの進みで上書きする')}${exp}`);
  if (a.kind === 'local') {
    if (a.why === 'newer' || a.why === 'idb') return p(`<b>${esc(LOCAL_MSG[a.why])}</b>`, `${b('svreload', '読み込み直す', ' primary')}${exp}`);
    const cOk = store.st.cloud && store.st.cloud.ok && !store.lock.save, l = store.st.local;
    return p(`<b>${esc(LOCAL_MSG[a.why] || LOCAL_MSG.error)}。</b>${cOk ? 'claude.ai には保存しています。' : `${l && l.okLabel ? `このブラウザに残っているのは ${esc(l.okLabel)} のセーブで、` : ''}このまま閉じると、それより後の進みは残りません。セーブを書き出してください。`}`, `${exp}${more}${off}`);
  }
  if (a.why === 'stale') return p(`<b>${esc(LOCK_MSG.stale)}</b>`, `${b('svreload', '読み込み直して選ぶ', ' primary')}${force('この進みで claude.ai を上書きする')}${off}`);
  if (a.why === 'newer') return p(`<b>${esc(LOCK_MSG.newer)}</b>`, `${b('svreload', '読み込み直す', ' primary')}${off}`);
  return p(`<b>${esc(LOCK_MSG[a.why] || '')}</b>セーブを書き出しておくと安心です。`, `${exp}${more}${off}`);
}
function saveAlertUpdate() {
  const a = saveAlertState(); let el = document.getElementById('save-alert');
  if (!a || a.key === saveAlertOff) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'save-alert'; el.className = 'exp-hint'; el.setAttribute('role', 'alert');
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(8px + env(safe-area-inset-top,0px));z-index:45;width:min(94vw,560px);margin:0;box-shadow:var(--shadow);border:1px solid var(--bad)';
    document.body.appendChild(el);
  }
  el.innerHTML = saveAlertHtml(a);
}
// 閉じた知らせは、中身が変わるまで出さない（別のタブの保存は閉じられない）
function hideSaveAlert() { const a = saveAlertState(); if (a && a.kind !== 'stale') saveAlertOff = a.key; saveAlertUpdate(); }
