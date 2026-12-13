// クリックなどのイベントと起動
'use strict';

// 登録したレースに出られる見込みが低いときの知らせ（除外されると走れない。出走馬の決め方は entry.js）
function chanceWarn(h, p) {
  if (!p) return '';
  const w = raceAbsWeek(p, p.wk < S.week ? S.year + 1 : S.year), ct = chanceText(rotChance(h, p, w), p, w);
  return ct.cls === 'bad' ? `${p.nm}は${ct.label}です${ct.why ? `（${ct.why}）` : ''}` : '';
}

// 予定を変えたあと: 描き直して保存し、その馬の詳細シートが開いていれば描き直す
function rotDone(h) {
  // 番組表で開いていた条件戦（年間番組表 data-wk）と日ごとの番組（地方の番組表 data-lw）は開いたままに
  const open = [...document.querySelectorAll('details.cond[open]')].map(d => d.dataset.lw ? ['lw', d.dataset.lw] : ['wk', d.dataset.wk]);
  render(); save();
  for (const [k, v] of open) { const d = document.querySelector(`details.cond[data-${k}="${v}"]`); if (d) { (k === 'lw' ? fillLocDays : fillCondList)(d); d.dataset.filled = '1'; d.open = true; } }
  if (modalOn && $('#modal .sheet[data-hid="' + h.id + '"]')) showHorse(h.id);
}

function arm(el) {
  el.classList.add('armed'); el.dataset.orig = el.innerHTML; el.textContent = el.dataset.arm;
  setTimeout(() => { if (el.isConnected && el.classList.contains('armed')) { el.classList.remove('armed'); el.innerHTML = el.dataset.orig; } }, 4000);
}

const ACT = {
  tab: el => { S.ui.tab = el.dataset.t; if (modalOn) { MQ.length = 0; closeModal(); } render(); if (!scrollToWeek()) window.scrollTo(0, 0); save(); },
  next: () => advanceWeek(),
  go: () => { MQ.length = 0; closeModal(); nextWeek(); },
  card: () => queueModal(showCard),
  skip: () => skipWeeks(),
  horse: el => openHorse(el.dataset.id),
  rres: el => { const res = rresLoad(el.dataset.k), id = el.dataset.id; if (res) showReplay(res, () => showHorse(id)); },   // 戦績の表から、走ったレースの結果の表と映像（races.js の rresLoad）。閉じたら馬の頁へ戻る
  mkinfo: el => queueModal(() => showHorse(S.market.find(x => x.id === el.dataset.id))),
  buildbox: () => { if (buildBoxes()) {
 render(); save(); toast(`厩舎を建てました。馬房は${S.box}です`); } },   // 牧場の馬房（core/season.js）
  loan: () => { if (locLoan()) { render(); save(); toast(`銀行から${yen(LOC_LOAN.amt)}の融資を受けました（年${LOC_LOAN.rate * 100}%・5年で、毎週返します）`); } },   // 地方の始め方（core/local.js）
  // 現役馬の市場（core/local.js の actLots・actBuy）
  actinfo: el => { const h = actLots().find(x => x.id === el.dataset.id); if (h) queueModal(() => showHorse(h)); },
  actbuy: el => {
    const r = actBuy(el.dataset.id, S.ui.locAt && S.ui.locAt.act);
    if (r === 'money') { toast('資金が足りません', 'bad'); return; }
    if (!r) return;
    render(); save(); queueModal(() => showHorse(r.id));
    toast(`${r.nm}を購入しました。${r.loc.at}の${r.loc.tr}厩舎に入ります（厩舎は馬の頁で替えられます）`);
  },
  close: () => closeModal(),
  mare: el => { S.ui.bMare = el.dataset.id; render(); },
  sire: el => { S.ui.bSire = el.dataset.id; render(); if (window.innerWidth < 900) { const d = $('#diag'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
  filt: el => { S.ui.bLine = el.dataset.v; S.ui.bSub = 'all'; render(); },
  bsub: el => { S.ui.bSub = el.dataset.v; render(); },
  bsrc: el => { S.ui.bSrc = el.dataset.v; render(); },
  bsurf: el => { S.ui.bSurf = el.dataset.v; render(); },
  bdist: el => { S.ui.bDist = el.dataset.v; render(); },
  bview: el => { S.ui.bView = el.dataset.v; render(); },
  siremore: () => { S.ui.sShow = Math.max(SIRE_PAGE, S.ui.sShow || 0) + SIRE_PAGE; render(); },   // 種牡馬の一覧をさらに見る（breed.js）
  sirepick: el => { S.ui.bSire = el.dataset.id; S.ui.bView = 'mate'; render(); const d = $('#diag'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  breed: () => doBreed(),
  auto: () => { if (cardNow()) return; const n = rotAll(); render(); save(); toast(`${n}頭を調教師の予定に戻しました（「自分で決める」の馬はそのまま）`); },
  // 出走の登録と調教師の予定（rotation.js）
  enter: el => {
    const h = S.horses[el.dataset.id]; if (!h || !rotEnter(h, el.dataset.v)) return;
    rotDone(h); const p = PROGRAM_BY_ID.get(el.dataset.v), w = chanceWarn(h, p);
    if (w) toast(w, 'bad');
  },
  pin: el => {
    const h = S.horses[el.dataset.id], p = PROGRAM_BY_ID.get(el.dataset.v); if (!h || !p) return;
    const on = rotToggle(h, p); if (on === null) { toast('今週は出馬投票を済ませたので変えられません', 'bad'); return; }
    rotDone(h); const w = on ? chanceWarn(h, p) : '';
    toast(on ? `${h.nm}を${p.nm}（${mdLabel(p.md)}）に登録しました${w ? `。${w}` : ''}` : `${h.nm}の${p.nm}の登録を外しました`, w ? 'bad' : undefined);
  },
  rotskip: el => { const h = S.horses[el.dataset.id]; if (h) { rotSkip(h, +el.dataset.w); rotDone(h); } },
  rotunpin: el => { const h = S.horses[el.dataset.id]; if (h) { rotUnpin(h, +el.dataset.w); rotDone(h); } },
  rotmode: el => { const h = S.horses[el.dataset.id]; if (h) { rotMode(h, el.dataset.v === '1'); rotDone(h); } },
  // レースを探す（search.js）。条件を変えたら最初の40件から
  rsg: el => { const f = rsOf(), v = el.dataset.v; f.g = f.g.includes(v) ? f.g.filter(x => x !== v) : [...f.g, v]; f.n = RS_DEF.n; render(); },
  rsset: el => { const f = rsOf(); f[el.dataset.k] = el.dataset.v; f.n = RS_DEF.n; render(); },
  rsmore: () => { rsOf().n += RS_DEF.n; render(); },
  lotmore: el => { lotMore(el.dataset.k); render(); },   // セールの上場馬をさらに見る（market.js）
  rsreset: () => { S.ui.rs = { ...RS_DEF, hid: rsOf().hid }; render(); },
  rsfor: el => { S.ui.rs = { ...rsOf(), hid: el.dataset.id, fit: true, n: RS_DEF.n }; S.ui.tab = 'race'; S.ui.raceView = 'search'; if (modalOn) { MQ.length = 0; closeModal(); } render(); window.scrollTo(0, 0); save(); },
  buyMare: el => { buyMare(el.dataset.id); if (modalOn) closeModal(); },
  buySale: el => { buySaleMare(el.dataset.id); if (modalOn) closeModal(); },
  buyOvs: el => { if (modalOn) { MQ.length = 0; closeModal(); } buyOvs(el.dataset.id); },   // 海外のセール（ovssale.js）
  consignOvs: el => consignOvs(el.dataset.id, el.dataset.k),
  // 国内のセールへの上場（consign.js）。シートの最低落札価格の欄は cr-セール-年
  consopen: el => { const back = modalOn && !!$('#modal .sheet[data-hid]'); if (modalOn) { MQ.length = 0; modalClose = null; closeModal(); } queueModal(() => showConsign(el.dataset.id, back)); },
  consign: el => { const d = el.dataset, v = $(`#cr-${d.k}-${d.y}`); if (consign(d.id, d.k, d.y, v ? v.value : 0)) { render(); save(); showConsign(d.id); } },
  consrsv: el => { const d = el.dataset, v = $(`#cr-${d.k}-${d.y}`); if (consSetRsv(d.id, d.k, d.y, v ? v.value : 0)) { save(); showConsign(d.id); toast('最低落札価格を変えました'); } },
  conscancel: el => { const d = el.dataset, r = consCancel(d.id, d.k, d.y); if (r) { render(); save(); showConsign(d.id); toast(`上場を取り下げました（上場料は戻りません${r.wd ? `。違約金 ${yen(r.wd)}` : ''}）`); } },
  buyYoung: el => { if (modalOn) { MQ.length = 0; closeModal(); } buyYoung(el.dataset.id); },
  sell: el => sellHorse(el.dataset.id),
  retire: el => manualRetire(el.dataset.id, el.dataset.k),
  rename: el => renameHorse(el.dataset.id),
  hpic: () => hpicPaint(true),   // 自分の現役馬の絵の「絵を見る」: 映像の絵を読んで戻してから描く（ui/horse.js）
  replay: el => { const res = lastRep && lastRep.races[+el.dataset.i]; if (res) showReplay(res, () => showReport(lastRep)); },
  reveal: el => { if (!lastRep) return; for (const [i, r] of lastRep.races.entries()) if (el.dataset.i === 'all' || +el.dataset.i === i) r.seen = true; showReport(lastRep); },   // 映像を見ずに結果を出す
  rskip: () => { if (replay && !replay.done) replay.finish(); else closeModal(); },
  continue: el => { if (modalOn) { MQ.length = 0; closeModal(); } el.disabled = true; loadSave(el.dataset.v); },
  slot: el => { if (!S && slotSwitch(el.dataset.v)) renderTitle(); },   // タイトル: 中央と地方のセーブを切り替える（save.js）
  cv: el => { S.ui.cvV = el.dataset.v; S.ui.cvK = null; render(); },
  ck: el => { S.ui.cvK = el.dataset.v; render(); },
  demo: () => demoRace(),
  lastrep: () => { if (lastRep) queueModal(() => showReport(lastRep)); },
  rview: el => { S.ui.raceView = el.dataset.v; render(); scrollToWeek(); save(); },
  // 地方（南関東）: 今週のレースの選び（おまかせ・休み・レース）と転厩（core/local.js・ui/local.js）
  locent: el => { const h = S.horses[el.dataset.id]; if (!h || !h.loc) return; if (!locSet(h.id, el.dataset.v)) { toast('出馬投票を済ませたので、今週は変えられません', 'bad'); return; } render(); save(); },
  // 地方の馬の先の目標（レースか休みの週。同じものをもう一度押すと外す）と、先のレースの一覧を開く・閉じる（core/local.js の locPinSet・ui/local.js の locAheadView）
  locpin: el => {
    const h = S.horses[el.dataset.id]; if (!h || !h.loc) return;
    const w = +el.dataset.w, msg = locPinSet(h, w, el.dataset.v);
    if (!msg) { toast(w === absWeek() && locCardRid(h) ? '出馬投票を済ませたので、今週は変えられません' : 'このレースは目標にできません（出られる条件から外れているか、ほかの目標と合いません。同じ開催のレースや、新馬戦の目標の前に走るレースなど）', 'bad'); return; }
    rotDone(h); toast(msg);
  },
  locpins: el => { const h = S.horses[el.dataset.id]; if (!h) return; S.ui.lpOpen = S.ui.lpOpen === h.id ? null : h.id; rotDone(h); },
  // 自分の馬（JRA・地方）の海外の招待競走の相談に答える（core/expedition.js の tripAnswer。JRA の馬は出走タブの「出走登録」、地方の馬は「地方」から）
  tripinv: el => { const h = tripInvPress(el.dataset.id, el.dataset.k, el.dataset.v); if (!h) return; render(); save(); toast(el.dataset.v === 'yes' ? `${h.nm}を招待競走に登録しました` : `${h.nm}は招待を見送ります`); },
  locmove: el => {
    const h = S.horses[el.dataset.id]; if (!h) return;
    const from = h.loc ? h.loc.at : null, at = (S.ui.locAt && S.ui.locAt[h.id]) || locMoveDefault(h);   // 地方の馬は門別 ⇄ 南関東の移籍（ui/local.js）
    if (!locMove(h, at, { tr: S.ui.locTr && S.ui.locTr[h.id] })) { toast(from ? '移籍できませんでした' : '転厩できませんでした', 'bad'); return; }
    if (S.ui.locAt) delete S.ui.locAt[h.id];
    if (S.ui.locTr) delete S.ui.locTr[h.id];
    S.ui.raceView = 'local'; render(); save(); showHorse(h.id);
    toast(`${h.nm}が${at}へ${from ? '移籍' : '転厩'}しました（${h.loc.g ? locGradeText(h) : ''}・${locPtsText(h)}）`);
  },
  // 地方の馬を JRA へ移籍（core/locjra.js・ui/locjra.js）
  jramove: el => {
    const h = S.horses[el.dataset.id]; if (!h || !h.loc) return;
    const from = h.loc.at, r = jraMove(h);
    if (!r) { toast('JRA へ移籍できませんでした', 'bad'); return; }
    S.ui.raceView = 'entry'; render(); save(); showHorse(h.id);
    toast(`${h.nm}が${from}から JRA の${r.tr.nm}厩舎へ移籍しました（${LV_JP[r.lv] || '未勝利'}・${LOC_JRA.wait}週後から出走できます）`);
  },
  schedf: el => { S.ui.schedF = el.dataset.v; render(); },
  lyf: el => { S.ui.lyF = el.dataset.v; render(); },   // 地方の番組表の絞り込みと場（ui/local.js の locYearView）
  lyv: el => { S.ui.lyV = el.dataset.v; render(); },
  rvage: el => { S.ui.rvAge = el.dataset.v; S.ui.rvShow = 0; render(); },
  rvnar: el => { S.ui.rvNar = el.dataset.v; S.ui.rvShow = 0; render(); },   // ライバルのタブの地方の地区（rivals.js）
  rvmore: () => { S.ui.rvShow = Math.max(RV_SHOW, S.ui.rvShow || 0) + RV_SHOW; render(); },
  // 成績タブ: 表の種類・年・並べ方（同じ列をもう一度押すと逆順）・すべて表示・人の成績
  ldk: el => { S.ui.ldK = el.dataset.v; S.ui.ldS = 'rank'; S.ui.ldA = false; S.ui.ldAll = false; render(); },
  ldy: el => { S.ui.ldY = +el.dataset.v; render(); },
  rry: el => { S.ui.rrY = +el.dataset.v; render(); },   // 重賞の勝ち馬の年（records.js の rrView）
  ldsort: el => { const v = el.dataset.v; if ((S.ui.ldS || 'rank') === v) S.ui.ldA = !S.ui.ldA; else { S.ui.ldS = v; S.ui.ldA = false; } render(); },
  ldall: () => { S.ui.ldAll = !S.ui.ldAll; render(); },
  ldwho: el => openWho(el.dataset.k, el.dataset.id),
  // 成績タブの中央と地方の切り替えと、地方の表（narrecords.js）: 表の種類・年・地区・人の成績
  ldside: el => { S.ui.ldSide = el.dataset.v; S.ui.ldS = 'rank'; S.ui.ldA = false; S.ui.ldAll = false; render(); },
  nlk: el => { S.ui.nlK = el.dataset.v; S.ui.ldS = 'rank'; S.ui.ldA = false; S.ui.ldAll = false; render(); },
  nly: el => { S.ui.nlY = +el.dataset.v; render(); },
  nlc: el => { S.ui.nlC = el.dataset.v; S.ui.ldAll = false; render(); },
  nlwho: el => openNlWho(el.dataset.k, el.dataset.id),
  // 成績タブのレーティング: 年・日本と世界・年齢・芝ダート・牝馬だけ・すべて表示
  rty: el => { S.ui.rtY = +el.dataset.v; render(); },
  rtsc: el => { S.ui.rtSc = el.dataset.v; S.ui.rtAll = false; render(); },
  rta: el => { S.ui.rtA = el.dataset.v; S.ui.rtAll = false; render(); },
  rtsf: el => { S.ui.rtSf = el.dataset.v; S.ui.rtAll = false; render(); },
  rtfm: el => { S.ui.rtFm = !!el.dataset.v; S.ui.rtAll = false; render(); },
  rtall: () => { S.ui.rtAll = !S.ui.rtAll; render(); },
  gocourse: el => { S.ui.cvV = el.dataset.v; S.ui.cvK = el.dataset.k; S.ui.tab = 'course'; render(); window.scrollTo(0, 0); },
  pedcolor: () => setPedColor(!pedColorOn()),
  pedfocus: el => pedFocus(el),
  reset: () => resetGame(),
  // セーブファイル（lineage.js）
  expfile: () => exportSave(),
  // 画面の上の「セーブ」: 保存先と時刻（modal.js の showSaveSheet）。いま保存するは自動の保存を待たずに書く
  savesheet: () => showSaveSheet(),
  // どこに書けたかを、そのまま知らせる（書けなかったのに「保存しました」と出さない）
  savenow: async () => { const r = await saveNow(); if (r.msg) toast(r.msg, r.ok ? '' : 'bad'); if (S) showSaveSheet(); },
  // 保存できないときの知らせ（modal.js の saveAlertUpdate）: 読み込み直す・このタブの進みで上書きする・知らせを閉じる
  svreload: () => { try { window.location.reload(); } catch (e) { toast('ページを読み込み直してください', 'bad'); } },
  // デスクトップのアプリにする（「セーブ」の画面。save.js の deskInstall はクリックのうちに request を呼ぶ）
  deskinst: el => { deskInstall().then(r => { toast(DESK_MSG[r] || DESK_MSG.failed, r === 'installed' || r === 'cancelled' ? '' : 'bad'); if (r === 'installed') el.remove(); }); },
  svforce: async () => { const r = await saveOverwrite(); toast(r && (r.local === 'ok' || r.local === 'same') ? 'このタブの進みで上書きしました' : 'まだ保存できていません（「セーブ」でくわしく見られます）', r && (r.local === 'ok' || r.local === 'same') ? '' : 'bad'); },
  svhide: () => hideSaveAlert(),
  // 読み込めなかったとき（modal.js の showLoadFail）: ライバルの世界を作り直して続ける・読めなかった中身を書き出す
  rvrebuild: el => { MQ.length = 0; closeModal(); loadSave(el.dataset.v, { rebuild: true }); },
  rawexp: async el => { const c = [...localCands(), ...remoteCands()].find(x => x.k === el.dataset.v); if (!c) return; const r = await exportRaw(c); toast(r.ok ? '読めなかったセーブの中身を書き出しました' : DL_MSG[r.code] || 'この画面では、ファイルへの書き出しが使えません', r.ok ? '' : 'bad'); },
  impfile: () => { const i = $('#imp-file'); if (i) i.click(); },
  impok: () => importApply(),
  exphintoff: () => { S.ui.noExpHint = true; save(); const b = $('#exp-hint'); if (b) b.remove(); toast('書き出しのおすすめを止めました（系譜タブの「設定とデータ」で戻せます）'); },
};

// 番組表の条件戦は、開いたときに中身を作る。系統図の大系統は開いたかを覚える（toggle は泡立たないので捕捉で拾う）
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches && d.matches('details.cond[data-wk]') && d.open && !d.dataset.filled) { fillCondList(d); d.dataset.filled = '1'; }
  if (d.matches && d.matches('details.cond[data-lw]') && d.open && !d.dataset.filled) { fillLocDays(d); d.dataset.filled = '1'; }   // 地方の番組表の日ごとの番組（ui/local.js）
  if (d.matches && d.matches('details.lg-grp')) { if (d.open) LG_OPEN.add(d.dataset.k); else LG_OPEN.delete(d.dataset.k); }
  if (d.matches && d.matches('details.rs-rv') && d.open && !d.dataset.filled) { fillRivals(d); d.dataset.filled = '1'; }
}, true);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  if (el.dataset.arm !== undefined && !el.classList.contains('armed')) { e.preventDefault(); arm(el); return; }
  const f = ACT[el.dataset.a]; if (f) { e.preventDefault(); f(el, e); }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (['entry', 'plan', 'jockey'].includes(el.dataset.c) && cardNow()) { render(); return; }   // 出馬投票のあとは変えられない
  if (el.dataset.c === 'rs') { rsChange(el); return; }
  if (el.dataset.c === 'entry') { const h = S.horses[el.dataset.id]; if (h && rotEnter(h, el.value)) rotDone(h); }
  else if (el.dataset.c === 'plan') { const h = S.horses[el.dataset.id]; if (h) { h.plan = el.value === 'auto' ? undefined : el.value; render(); save(); } }
  else if (el.dataset.c === 'jockey') { const h = S.horses[el.dataset.id]; if (h) { if (el.value === 'auto') delete h.jk; else h.jk = el.value; rotDone(h); const j = jkGet(h.jk); toast(j ? `${h.nm}の主戦に${j.nm}騎手を頼みました` : `${h.nm}の騎手を厩舎に任せました`); } }
  else if (el.dataset.c === 'trainer') { const h = S.horses[el.dataset.id]; if (h) { const t = setTrainer(h, el.value); render(); save(); showHorse(h.id); if (t) toast(`${h.nm}の調教師を${t.nm}（${t.blk}）にしました`); } }
  else if (el.dataset.c === 'bsort') { S.ui.bSort = el.value; render(); }
  else if (el.dataset.c === 'ssort') { S.ui.sSort = el.value; S.ui.sShow = null; render(); }
  else if (el.dataset.c === 'mssort') { S.ui.msSort = el.value; render(); }
  else if (el.dataset.c === 'dmsort') { S.ui.dmSort = el.value; render(); }
  else if (el.dataset.c === 'ysort') { S.ui.ySort = el.value; render(); }   // セールの若駒の並べ替えと牡牝（market.js の lotView）
  else if (el.dataset.c === 'ysx') { S.ui.ySx = el.value; render(); }
  else if (el.dataset.c === 'locmtr') { (S.ui.locTr ||= {})[el.dataset.id] = el.value === 'auto' ? null : el.value; showHorse(el.dataset.id); }   // 移籍・転厩の先の厩舎（ui/local.js の locMoveView）
  else if (el.dataset.c === 'loctr') { const h = S.horses[el.dataset.id]; if (h) { const msg = locTrainerSet(h, el.value); render(); save(); showHorse(h.id); if (msg) toast(msg); } }   // 預ける南関東の厩舎（core/local.js）
  else if (el.dataset.c === 'locat') {   // 転厩する場・現役馬の行き先（ui/local.js）。地方の始め方では、市場の行き先が新しく入る馬の預け先の既定（S.home）にもなる
    (S.ui.locAt ||= {})[el.dataset.id] = el.value;
    if (el.dataset.id === 'act') { if (narMode() && LOC_ALL.includes(el.value)) S.home = el.value; render(); save(); } else showHorse(el.dataset.id);
  }
  else if (el.dataset.c === 'lat') {   // 地方の始め方の育成馬の預ける競馬場（ui/horse.js。その場の名簿にない厩舎はおまかせに戻す）
    const h = S.horses[el.dataset.id];
    if (h && LOC_ALL.includes(el.value)) { h.lat = el.value; if (h.ltr && !locTrainerOf(h.lat, h.ltr)) delete h.ltr; render(); save(); showHorse(h.id); }
  }
  else if (el.dataset.c === 'ng') updateNgPreview();
  else if (el.dataset.c === 'ngm') updateNgMode();   // 始め方と地元（title.js）
  else if (el.dataset.c === 'impfile') { const f = el.files && el.files[0]; el.value = ''; if (f) importPick(f); }
  else if (el.dataset.c === 'exphint') { S.ui.noExpHint = !el.checked; save(); }
  else if (el.dataset.c === 'allrep') { S.ui.allReplays = el.checked; save(); }
  else if (el.dataset.c === 'realnm') { S.ui.realNm = el.checked; applyNames(); render(); save(); toast(el.checked ? '最初の世代のライバルを実名で表示します' : 'ライバルをゲームの名前で表示します'); }
});

// レースを探すの条件（選択・チェック）。距離と月は数に。レース名は打つたびに少し待って絞る（描き直しても続けて打てるように、欄に戻す）
const RS_NUM = new Set(['dmin', 'dmax', 'm1', 'm2']);
function rsChange(el) {
  const f = rsOf(), k = el.dataset.k;
  f[k] = el.type === 'checkbox' ? el.checked : RS_NUM.has(k) ? +el.value : el.value;
  if (k === 'hid' && !f.hid && f.sort === 'value') f.sort = 'date';
  f.n = RS_DEF.n; render(); save();
}
let rsTimer = null;
document.addEventListener('input', e => {
  const el = e.target; if (el.id !== 'rs-q') return;
  clearTimeout(rsTimer);
  rsTimer = setTimeout(() => {
    const pos = el.selectionEnd, f = rsOf(); f.q = el.value; f.n = RS_DEF.n; render();
    const q = $('#rs-q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
  }, 300);
});

document.addEventListener('submit', e => { if (e.target.id === 'ng') { e.preventDefault(); startNew(); } });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOn) closeModal();
  if (e.key === 'Enter' && e.target.id && e.target.id.startsWith('rn-')) { e.preventDefault(); renameHorse(e.target.id.slice(3)); }
});

$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

let started = false;

function start(data) {
  if (started) return; started = true;
  slotInit(data && data.S);   // 中央と地方のどちらの組か（タイトルの「続きから」と、このブラウザ・claude.ai の読み。save.js）。最初の描画の前に
  // 公開し直しで戻ったゲームは、そのときの元のセーブと、含んでいる claude.ai の版を引き継ぐ（前の形の控えなら、このブラウザの最後のセーブから）。
  // 勝負服の番号は、前のページの表（codes）から直す
  if (data && data.S) {
    const l = localCands()[0] || {};
    try { S = data.S; if (data.codes) S.codes = { silk: data.codes }; store.loadedAt = data.loadedAt ?? l.at ?? 0; store.baseAt = data.baseAt ?? l.base ?? 0; migrate(); KIN.clear(); ensureEntries(); }
    catch (e) { S = null; toast('前のページのゲームを引き継げませんでした。「続きから」で、保存した版から続けてください', 'bad'); }
  }
  render();
  initStore();   // はじめに（待たずに）このブラウザのいまの版（tip）を読む
  hotStale(data);   // 前のページで別のタブに追い越されていたら、このタブは保存をやめて聞く（save.js）
  // レースの映像のファイルは、タイトルが出たあと手のすいた時に裏で読む（js/ui/fxload.js。index.html では読まない。絵は映像を開くときに戻す）
  setTimeout(() => { if (typeof fxVideoPreload === 'function') fxVideoPreload(); }, 1500);
  pwaStart();
}

// ホーム画面に追加して遊ぶ版（tools/artifact.pl が dist/pages の index.html にだけ hizume-sw の印を入れる。claude.ai の公開ページと手元の index.html には入らない）:
// ゲームのファイルを全部この端末に取っておき（pwa/sw.js）、通信がなくても遊べるようにする。
// 新しい版は裏で取ってきて、タイトル画面でまだ何もさわっていないときだけ入れ替える（1回読み直す）。遊んでいる途中・牧場名を打ちかけ・
// セーブファイルを読み込み中などでは替えず、「開き直すと入れ替わります」と出す（開き直すまで、いまの版のファイルだけを使う）
function pwaStart() {
  const m = document.querySelector('meta[name="hizume-sw"]');
  if (!m || !('serviceWorker' in navigator) || window.top !== window.self) return;
  const sw = navigator.serviceWorker, had = !!sw.controller;
  let touched = false, told = false, reloading = false, lastCheck = Date.now();
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { touched = true; }, { capture: true, once: true });
  // 入れ替わったら読み直す（はじめて入れたときは読み直さない）
  sw.addEventListener('controllerchange', () => { if (!had || reloading) return; reloading = true; location.reload(); });
  sw.addEventListener('message', e => { if (e.data && e.data.type === 'probe' && e.data.login) pwaLogin(); });
  const swap = reg => {
    if (!reg.waiting || !sw.controller) return;
    if (!S && !touched) reg.waiting.postMessage('skipWaiting');   // ほかのタブで遊んでいる途中なら、sw.js が入れ替えずに待つ
    else if (!told) { told = true; toast('新しい版を取ってきました。アプリを閉じて開き直すと入れ替わります'); }
  };
  const track = (reg, w) => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') swap(reg); }); };
  sw.register(m.content).then(reg => {
    track(reg, reg.installing); swap(reg);
    reg.addEventListener('updatefound', () => track(reg, reg.installing));
    reg.update().catch(() => {});
    // ホーム画面のアプリは、開き直さずに前の続きから戻ることが多いので、戻ったときにも新しい版を確かめる（1時間に1回まで）
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 3600e3) return;
      lastCheck = Date.now(); reg.update().then(() => swap(reg)).catch(() => {});
    });
  }).catch(() => { /* 入れられないブラウザ: ふつうのページとして遊ぶ */ });
  sw.ready.then(reg => {
    if (!reg.active) return;
    reg.active.postMessage('probe');   // ログインの期限が切れていないか（切れていたら pwaLogin）
    // はじめて開いたとき（sw.js が入る前）に読んだ字（Google Fonts）も取っておく
    const urls = performance.getEntriesByType('resource').map(r => r.name).filter(u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u));
    if (urls.length) reg.active.postMessage({ type: 'fonts', urls });
  });
  // スマホの空きが少ないときに、取っておいたファイルやセーブごと消されにくくする
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});
}
// ログインし直すボタン: 置き場のログイン（Cloudflare Access・ベーシック認証）の期限が切れていると新しい版を取ってこられない（いまの版のまま遊べる）。
// login.html は sw.js がさわらないので、ブラウザのいつものログインになり、済むとゲームに戻る
function pwaLogin() {
  if (document.getElementById('pwa-login')) return;
  const el = document.createElement('div'); el.className = 't'; el.id = 'pwa-login';
  el.innerHTML = '置き場のログインの期限が切れています（いまの版のまま遊べます）。 <button type="button" class="btn">ログインし直す</button>';
  el.querySelector('button').addEventListener('click', () => { saveSync(); location.href = 'login.html'; });
  $('#toast').appendChild(el); setTimeout(() => el.remove(), 15000);
}
// ページを閉じる・隠れるとき: まだ書いていない変更を、このブラウザにすぐ書く（0.5秒の待ちのあいだに閉じても失わない）
window.addEventListener('pagehide', () => saveSync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSync(); });

try {
  const hot = window.claude && window.claude.hot;
  if (hot && typeof hot.snapshot === 'function') hot.snapshot(() => ({ ...hotSnap(), S, loadedAt: store.loadedAt, baseAt: store.baseAt, codes: silkCodes() }));   // hotSnap: まだ書いていない変更を書いてから tip を入れる（save.js）
  if (hot && typeof hot.ready === 'function') { hot.ready(start); setTimeout(() => start({}), 1500); }
  else start((hot && hot.data) || {});
} catch (e) { start({}); }
