// 画面全体の描画とヘッダー、タブ
'use strict';

const TABS = [['farm', '牧場'], ['race', '出走'], ['rivals', 'ライバル'], ['records', '成績'], ['breed', '種付け'], ['market', '市場'], ['lineage', '系譜'], ['course', 'コース']];

// レースの映像を見終わるまで、後ろの画面（所持金・戦績・記録・出走のタブ）を前のままにする（映像の前に結果が分からないように）
let viewHold = false;
function holdView(on) { viewHold = on; if (!on) render(); }

function render() {
  if (!S) { renderTitle(); return; }
  if (viewHold) return;
  const active = document.activeElement && document.activeElement.id;
  $('#app').innerHTML = header() + `<main class="view wrap" id="view">${({ farm: farmView, race: raceView, rivals: rivalView, records: recordsView, breed: breedView, market: marketView, lineage: lineageView, course: courseView }[S.ui.tab] || farmView)()}</main>`;
  if (S.ui.tab === 'course') paintCourseView();
  if (active) {
    let el = document.getElementById(active);
    if (el && el.disabled && active === 'adv-skip') el = document.getElementById('adv-next');   // 押した「出走まで進む」が使えなくなったら「次の週へ」へ
    if (el && el.closest('#app')) el.focus({ preventScroll: true });
  }
}

function header() {
  const ec = entryCount(), lc = locWeekCount();   // lc: 今週南関東で走る自分の馬（local.js）
  return `<header class="top"><div class="wrap">
    <div class="top-in">
      <div class="brand"><span class="logo">ひづめの系譜</span><span class="farm">${silkSvg(S.silk, 18)}${esc(S.farm)}</span></div>
      <div class="clock" aria-label="${S.year}年${weekLabel()}"><span class="yr">${S.year}<small>年</small></span><span class="mo">${S.month}<small>月</small></span><span class="wkn">第${WEEKS[S.week].n}週</span>${inSeason() ? '<span class="chip turf">種付けシーズン</span>' : ''}</div>
      <div class="purse ${S.money < 0 ? 'neg' : ''}"><small>所持金</small><b>${yen(S.money)}</b><button class="savebtn" type="button" data-a="savesheet" title="自動で保存しています。押すと保存先・書き出し・読み込み">セーブ</button></div>
      <div class="advance">
        <button class="skip" id="adv-skip" data-a="skip" type="button" title="出走する週か、何かが起きる週まで進めます（最大12週）" ${ec || lc ? 'disabled' : ''}>出走まで<br>進む</button>
        <button class="next" id="adv-next" data-a="next" type="button">${cardNow() ? `発走<span>${ec}頭が出走</span>` : `次の週へ<span>${ec ? `${ec}頭が出走・出馬表へ` : lc ? `地方で${lc}頭が出走` : '出走なし'}</span>`}</button>
      </div>
    </div>
    <nav class="tabs" aria-label="画面の切り替え">${TABS.map(([k, l]) => `<button class="tab" type="button" data-a="tab" data-t="${k}" ${S.ui.tab === k ? 'aria-current="page"' : ''}>${l}${tabBadge(k)}</button>`).join('')}</nav>
  </div></header>`;
}

function tabBadge(k) {
  if (k === 'race') { const n = entryCount() + locWeekCount(); return n ? `<span class="bd">${n}</span>` : ''; }
  if (k === 'breed' && inSeason()) { const n = byStatus('mare').filter(m => canBreed(m).ok).length; return n ? `<span class="bd">${n}</span>` : ''; }
  return '';
}
