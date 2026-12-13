// タイトル画面と新しいゲーム
'use strict';

function renderTitle() {
  const pv = preview('staygold', 'orientalart');
  const colorOpts = sel => SILK_COLORS.map(([n], i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${n}</option>`).join('');
  $('#app').innerHTML = `<section class="title wrap">
    <div>
      <p class="eyebrow">競走馬 生産・育成シミュレーション</p>
      <h1 class="title-h">ひづめの<br><span>系譜</span></h1>
      <p class="lead">ディープインパクト、エアグルーヴ、ノーザンダンサー。時代を越えた名馬を配合し、生まれた仔を走らせ、強い牡馬を種牡馬に。何代もかけて、あなたの馬の名前がつく系統を打ち立てましょう。</p>
      <div class="seg" role="group" aria-label="続きから遊ぶゲーム" style="margin:0 0 8px">${Object.entries(SLOTS).map(([k, s]) => `<button type="button" class="seg-b" data-a="slot" data-v="${k}" aria-pressed="${SLOT === k}">${s.nm}のゲーム</button>`).join('')}</div>
      <div class="cont" id="cont-slot">${contHtml()}</div>
      <div class="cont-file">${fileButtons()}<span class="small muted">書き出したセーブファイルから続けます（ブラウザのデータを消したときなど）</span></div>
      <form id="ng" class="ng" autocomplete="off">
        <h2>新しく牧場を開く</h2>
        <div class="ng-grid">
          <div class="field"><label for="ng-farm">牧場名</label><input id="ng-farm" value="あおば牧場" maxlength="16" required></div>
          <div class="field"><label for="ng-kan">冠名（馬名の頭につく言葉）</label><input id="ng-kan" value="アオバ" maxlength="6" required></div>
        </div>
        <div class="silk-pick"><span id="ng-silk">${silkSvg({ c1: 5, c2: 0, p: 3 }, 56)}</span>
          <div class="fields">
            <div class="field"><label for="ng-c1">勝負服の胴</label><select id="ng-c1" data-c="ng">${colorOpts(5)}</select></div>
            <div class="field"><label for="ng-c2">袖・柄</label><select id="ng-c2" data-c="ng">${colorOpts(0)}</select></div>
            <div class="field"><label for="ng-p">柄</label><select id="ng-p" data-c="ng">${PATTERNS.map((p, i) => `<option value="${i}"${i === 3 ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
          </div></div>
        <fieldset class="ng-mode"><legend>始め方</legend>
          ${NG_MODES.map(([v, t, d], i) => `<label class="ng-m"><input type="radio" name="ng-mode" value="${v}" data-c="ngm"${v === (SLOT === 'nar' ? 'nar' : 'jra') ? ' checked' : ''}><span><b>${t}</b><span class="small muted">${d}</span></span></label>`).join('')}
        </fieldset>
        <div><button class="btn primary big" type="submit" id="ng-go">牧場を開く（資金 1億円）</button></div>
      </form>
    </div>
    <figure class="title-fig">
      <figcaption><b>オルフェーヴルの5代血統表</b><span class="muted">ノーザンテースト 4×3（18.75%）。古くから「奇跡の血量」と呼ばれる配合です。このゲームでは、因子を持つ名馬をこの濃さでインブリードすると仔の能力が伸びやすくなります。</span></figcaption>
      ${pedTable(pv.gens, crossMap(pv))}
      ${crossList(pv)}
    </figure>
  </section>`;
  updateNgMode();   // 地方の組を開いているときは、始め方も地方に（ボタンの字と地元の欄）
}

// 続きから。このブラウザと claude.ai の両方に、相手にない進みがあるときは、両方を見せて選んでもらう（save.js の saveChoice・saveOptions）。
// 前の版のゲームが、新しい形のセーブのあとから前の形で保存していたときも、両方を見せる。新しい版のゲームのセーブは読み込めないので、そう知らせる
function contHtml() {
  const o = saveOptions(), where = c => c.src === 'remote' ? 'claude.ai' : 'このブラウザ';
  const nw = o.newer.map(c => `<p class="small" style="flex-basis:100%;margin:0 0 6px;color:var(--bad)">${where(c)}に、新しい版のゲームで保存したセーブ（${esc(c.label || '')}）があります。このページは古い版なので読み込めません。ページを読み込み直してください</p>`).join('')
    // このブラウザのセーブは IndexedDB にあるのに、今回は開けなかった（save.js の localLock）: このブラウザには書かないので、新しいゲームも残らない
    + (store.lock.local === 'idb' ? `<p class="small" style="flex-basis:100%;margin:0 0 6px;color:var(--bad)">${esc(LOCAL_MSG.idb)} <button class="btn sm" type="button" data-a="svreload">読み込み直す</button></p>` : '');
  if (!o.def) return nw;
  const nm = c => `${where(c)}のセーブ${c.fmt === 1 && o.list.some(x => x.src === c.src && x.fmt === 2) ? '（前の版のゲームで、あとから保存したもの）' : ''}`;
  if (o.conflict) return nw + `<p class="small" style="flex-basis:100%;margin:0 0 6px">${o.list.length === 2 && new Set(o.list.map(c => c.src)).size === 2 ? 'このブラウザと claude.ai に、別々に進んだセーブがあります。どちらで' : `別々に進んだセーブが${o.list.length}つあります。どれで`}続けますか（選ばなかったほうは、次に保存したときに上書きされます）</p>
    ${o.list.map((c, i) => `<button class="btn${i ? '' : ' primary'}" type="button" data-a="continue" data-v="${c.k}">${nm(c)}</button><span class="small muted">${esc(c.label || '')}</span>`).join('\n    ')}`;
  return nw + `<button class="btn primary big" type="button" data-a="continue">続きから</button><span class="small muted">${esc(o.def.label || '')}${o.def.src === 'remote' ? '（claude.aiに保存）' : ''}</span>`;
}

function updateNgPreview() { const c1 = +$('#ng-c1').value, c2 = +$('#ng-c2').value, p = +$('#ng-p').value; $('#ng-silk').innerHTML = silkSvg({ c1, c2, p }, 56); }

// 始め方は2つ（2026年12月。ユーザー「初期資金2000万の地方馬主牧場モードと1億のJRA馬主資格牧場モードの2つでいいかも」「所属も別に決める必要ない形で」）。
// 地方は、現役馬を買っても繁殖牝馬から生産してもよく、預ける競馬場は馬ごとに南関東4場と門別から選ぶ（地元は選ばない。S.home は新しく入る馬の預け先の既定）。
// 地方で始めても JRA の馬主資格は取れる（core/locjra.js）。前の版の3つの始め方（中央3億円・地方の個人馬主1,000万円・地方の小さな生産牧場2,000万円）のセーブはそのまま続けられる
const NG_MODES = [
  ['jra', '中央の馬主・牧場（資金 1億円）', 'JRA の馬主資格を持って始めます。名馬を配合し、JRA で走らせます。'],
  ['nar', '地方の馬主・牧場（資金 2,000万円・むずかしい）', '現役馬を買っても、安い繁殖牝馬から生産してもかまいません。預ける競馬場は、馬ごとに南関東4場と門別から選びます。賞金を積めば JRA の馬主資格も取れます。'],
];
const NG_MONEY = { jra: 10000, nar: 2000 };
const NG_HOME_NOTE = { 大井: '賞金が高い・ナイター', 船橋: 'ナイター', 川崎: 'ナイター', 浦和: '昼・小回り', 門別: '2歳戦が多い・賞金と預託料が安い・開催は4月半ば〜11月半ば（冬は休み）' };
const ngMode = () => { const el = document.querySelector('input[name="ng-mode"]:checked'); return el ? el.value : 'jra'; };
// 始め方を替えたら、「続きから」もその組（中央・地方）のセーブを見せる（新しく始めると、その組のセーブを置き換えるので、見えないまま上書きしないように）
function updateNgMode() {
  const m = ngMode(), f = $('#ng-home-f'), go = $('#ng-go'); if (!go) return;
  if (!S && slotSwitch(m === 'jra' ? 'jra' : 'nar')) {
    const c = $('#cont-slot'); if (c) c.innerHTML = contHtml();
    document.querySelectorAll('[data-a="slot"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === SLOT)));
  }
  if (f) f.hidden = m === 'jra';
  go.textContent = `牧場を開く（資金 ${yen(NG_MONEY[m] || NG_MONEY.jra)}）`;
}

function startNew() {
  const farm = $('#ng-farm').value.trim() || 'あおば牧場', kan = $('#ng-kan').value.trim() || 'アオバ';
  S = { v: 1, farm, kan, silk: { c1: +$('#ng-c1').value, c2: +$('#ng-c2').value, p: +$('#ng-p').value }, seed: 1 + Math.floor(rnd() * 2147483646), gv: 2, year: GAME_START.y, week: GAME_START.wk, month: WEEKS[GAME_START.wk].m, start: { ...GAME_START }, money: NG_MONEY.jra, horses: {}, nid: 1, entries: {}, market: [], lines: {}, nicks: {}, log: [], ys: {}, ui: { tab: 'market', bMare: null, bSire: null, bLine: 'all', bSort: 'match', allReplays: false } };
  // 新しいゲーム。タイトルで見せたセーブ（claude.ai を読み終えていればそれも）を承知で始めるので、その版を含むとみなす。
  // claude.ai を読み終える前に始めて、見せていない新しい版が claude.ai にあったときは、上書きしない（save.js の initStore）
  // 地方の始め方: 資金と、モード・地元・出発点（中央のときは S の中身を前のまま）
  const mode = ngMode();
  S.box = FARM_UPKEEP.box0;   // 牧場の馬房（core/season.js。読み込みの migrate が「維持費の前のセーブ」と間違えないように、新しいゲームは始めから持つ）
  if (mode !== 'jra') { S.money = NG_MONEY.nar; S.mode = 'nar'; S.home = '大井'; S.kind = 'farm'; S.ui.raceView = 'local'; }   // S.home: 新しく入る馬の預け先の既定（市場の行き先で替わる）
  slotSwitch(slotOf(S));   // 中央と地方は別の置き場所に書く（save.js の SLOT。もう片方のセーブは残る）
  clearGameCaches(); store.loadedAt = 0; store.baseAt = Math.max((bestSave() || {}).at || 0, store.ready && remoteSave() ? remoteSave().at : 0);
  basesReset(); store.wk = null;   // 新しい世界: 次の保存で組の全部を書く
  rvInit(); S.rvKey = S.rv.key;   // 名前のあるライバルの世界
  startSales();   // 始めの週の実際の繁殖馬セール（2026年10月21日）を開く
  log(narMode() ? `${farm}（地方）を始める` : `${farm}を開場`);
  render(); window.scrollTo(0, 0); save();
  if (narMode()) toast(`2026年10月第4週から、地方の馬主・牧場として始めます。市場の現役馬は、選んだ競馬場（南関東4場か門別）の厩舎に入ってすぐ走れます。繁殖馬セール（10月21日）で安い繁殖牝馬を迎えて生産もできます。生産した仔は、馬の頁で選んだ競馬場に2歳の1月に入厩します`);
  else toast('2026年10月第4週、実際のジェイエス繁殖馬セール（10月21日）の週から始まります。セールは開いた週だけ買えます。2歳のセールは来年の4〜5月。日程は市場で見られます');
}
