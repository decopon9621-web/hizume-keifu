// 系譜タブ
'use strict';

// 系統図で開いている大系統（描き直しても開いたまま。セーブはしない）
const LG_OPEN = new Set();

// 系統図: 三大始祖（FOUNDERS）ごとに、大系統（LINE_GROUPS）を畳んで並べ、中に系統の木。数は牧場の馬（出ていった馬は除く）と種付けできる種牡馬（stallionList）で、
// 同じ大系統の中の下の系統も含む（ネアルコ系の数に、ナスルーラ系などの別の大系統の馬は入れない）。父系が血統表で途切れた馬がいれば、最後に「父系不明」を出す
function lineTree() {
  const all = { ...LINES }; for (const [k, v] of Object.entries(S.lines)) all[k] = { nm: v.nm, p: lineInfo(k).p, own: true, y: v.y };
  const top = k => groupOf(k).k, fOf = g => g.k === 'other' ? 'other' : g.f || 'darley', kids = {}, roots = {};
  for (const [k, v] of Object.entries(all)) {
    if (TREE_KEYS.includes(k) || FOUNDER_KEYS.includes(k)) continue;
    if (v.p && all[v.p] && !TREE_KEYS.includes(v.p) && top(v.p) === top(k)) (kids[v.p] ||= []).push(k); else (roots[top(k)] ||= []).push(k);
  }
  const farm = {}, stud = {}, add = (o, id) => { const l = lineOf(id), g = groupOf(l), t = g.k; for (const k of [...lineChain(l).filter(x => top(x) === t && !FOUNDER_KEYS.includes(x) && (x !== 'other' || l === 'other')), 'g:' + t, 'f:' + fOf(g)]) o[k] = (o[k] || 0) + 1; };
  for (const h of mine()) if (h.st !== 'gone') add(farm, h.id);
  for (const s of stallionList()) add(stud, s.id);
  const cnt = k => `${farm[k] ? `<span class="cnt">牧場 ${farm[k]}</span>` : ''}${stud[k] ? `<span class="cnt st">種牡馬 ${stud[k]}</span>` : ''}`;
  // 大系統の祖につながる系統（ネアルコ系・ベンドア系など）と大系統は、その先の大系統を書く
  const heads = k => TREE_KEYS.filter(x => all[x].p === k).map(x => GROUP_OF.get(x).nm), to = k => { const hd = heads(k); return hd.length ? `<span class="to">→ ${hd.map(esc).join('・')}へ</span>` : ''; };
  const node = k => `<li class="${all[k].own ? 'own' : ''}"><span class="ln">${esc(all[k].nm)}</span>${cnt(k)}${all[k].own ? `<span class="chip gold est">${all[k].y}年 確立</span>` : ''}${to(k)}${kids[k] ? `<ul>${kids[k].map(node).join('')}</ul>` : ''}</li>`;
  // 中に系統のない大系統は畳まない
  const grp = g => { const rs = roots[g.k] || [], other = g.k === 'other' && (farm.other || stud.other) ? `<li class="unk"><span class="ln">父系が血統表で途切れた馬</span>${cnt('other')}</li>` : '';
    const head = `${lgSw(g)}<span class="gn">${esc(g.nm)}</span>${cnt('g:' + g.k)}${to(g.k)}${g.up ? `<span class="up">← ${esc(g.up)}</span>` : ''}`;
    if (!rs.length && !other) return `<div class="lg-grp" data-k="${g.k}"><div class="lg-sum">${head}</div></div>`;
    return `<details class="lg-grp" data-k="${g.k}"${LG_OPEN.has(g.k) ? ' open' : ''}><summary>${head}</summary><ul class="tree">${rs.map(node).join('')}${other}</ul></details>`; };
  const fsec = f => `<section class="lg-f" data-k="${f.k}"><h3 class="lg-fh"><span>${esc(f.nm)}</span><small>${f.y}年生・${esc(lineName(f.k))}</small>${cnt('f:' + f.k)}</h3>${LINE_GROUPS.filter(g => fOf(g) === f.k).map(grp).join('')}</section>`;
  return `<div class="lg-tree">${FOUNDERS.map(fsec).join('')}${farm.other || stud.other ? grp(OTHER_GROUP) : ''}</div>
    <p class="small muted" style="margin:10px 0 0">父系をさかのぼると、どの馬もエクリプス・ヘロド・マッチェムのどれかを通って、三大始祖（${FOUNDERS.map(f => f.nm).join('・')}）のどれかにたどり着きます。上の血筋の矢印は1代ずつ（…は途中の代を略したもの）。色は血統表の「系統で色分け」と同じです。</p>`;
}

function lineageView() {
  const own = Object.entries(S.lines);
  const studs = mine().filter(h => h.wasStud && !h.real && !S.lines[h.id]);
  const hall = mine().filter(h => h.r.g1 > 0).sort((a, b) => b.r.g1 - a.r.g1);
  const ownHtml = own.length ? `<div class="own-lines">${own.map(([id, l]) => { const f = H(id); return `<div class="own-line"><h3>${esc(l.nm)}</h3><p class="small" style="margin:4px 0 0">${l.y}年確立 ・ 祖 ${esc(f?.nm)}（父 ${esc(H(f?.si)?.nm || '—')}）・ ${esc(lineName(lineInfo(id).p))}から分岐</p></div>`; }).join('')}</div>`
    : '<p class="small muted" style="margin:0">まだ自分の系統はありません。自家の種牡馬の産駒がG1を3勝し、その息子から後継種牡馬が1頭出れば「〇〇系」として確立します。</p>';
  const progHtml = studs.length ? `<ul class="prog">${studs.map(h => { const ks = mine().filter(k => k.si === h.id), g1 = ks.reduce((a, k) => a + k.r.g1, 0), sons = ks.filter(k => k.wasStud).length; return `<li><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="pbar">産駒のG1 ${Math.min(g1, 3)}/3<span class="bar"><i style="width:${Math.min(100, g1 / 3 * 100)}%"></i></span></span><span class="pbar">後継種牡馬 ${Math.min(sons, 1)}/1<span class="bar"><i style="width:${sons ? 100 : 0}%"></i></span></span></li>`; }).join('')}</ul>` : '<p class="small muted" style="margin:0">自家の種牡馬が誕生すると、ここで系統確立までの道のりを確認できます。</p>';
  const hallHtml = hall.length ? `<ul class="hall">${hall.map(h => `<li><span><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button> <span class="g1n">G1 ${h.r.g1}勝</span></span><span class="t">${h.titles.map(esc).join(' ／ ')}</span><span class="t">父 ${esc(H(h.si)?.nm)} × 母 ${esc(H(h.da)?.nm || h.dam?.nm || '—')} ・ ${esc(lineName(lineOf(h.id)))}</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">G1を勝った馬がここに刻まれます。</p>';
  return `<div class="cols">
    <section><h2 class="sec">わが系統</h2>${ownHtml}<h2 class="sec">系統確立への道</h2>${progHtml}<h2 class="sec">殿堂</h2>${hallHtml}</section>
    <section><h2 class="sec">系統図<small>大系統ごと。数は牧場の馬と種付けできる種牡馬（下の系統も含む）</small></h2><div class="tree-wrap">${lineTree()}</div></section>
  </div>
  <h2 class="sec">牧場の歩み</h2>
  ${S.log.length ? `<ul class="loglist">${S.log.map(l => `<li class="${l.k}"><time>${l.y}年${l.m}月</time><span>${esc(l.t)}</span></li>`).join('')}</ul>` : '<p class="muted">まだ記録がありません。</p>'}
  <h2 class="sec">設定とデータ</h2>
  <div class="datarow"><label><input type="checkbox" id="allrep" data-c="allrep" ${S.ui.allReplays ? 'checked' : ''}> 条件戦もレース映像で見る</label></div>
  <div class="datarow" style="margin-top:6px"><label><input type="checkbox" id="realnm" data-c="realnm" ${S.ui.realNm ? 'checked' : ''}> 実名で表示</label><span class="small muted">2026年の実際の馬を型にした最初の世代のライバルを、実際の名前で出します（あとの世代は架空の名前のまま）</span></div>
  <div class="datarow" style="margin-top:6px"><label><input type="checkbox" id="exphint" data-c="exphint" ${S.ui.noExpHint ? '' : 'checked'}> 年の初めに、セーブの書き出しを勧める</label><span class="small muted">1年以上書き出していないとき、シーズン総括で知らせます</span></div>
  <div class="datarow" style="margin-top:10px">${fileButtons()}<span class="small muted">前回の書き出し：${S.ui.lastExport != null ? `${Math.floor(S.ui.lastExport / WEEKS.length)}年${weekLabel(S.ui.lastExport % WEEKS.length)}（ゲームの中の日付）` : 'まだありません'}。ブラウザのデータを消したときや、claude.ai に保存できなかったときに、このファイルから続きを遊べます</span></div>
  <div class="datarow" style="margin-top:10px"><span class="muted">保存先：${store.db && !store.lock.save ? 'claude.ai（あなた専用・どの端末からでも続きから遊べます）' : store.db ? `このブラウザだけ（${esc(LOCK_MSG[store.lock.save] || '今回は claude.ai に保存しません')}）` : 'このブラウザ'}</span><button class="btn sm" type="button" data-a="reset" data-arm="本当に最初からやり直す">最初からやり直す</button></div>`;
}

// セーブファイル（save.js の packFile・readFile・applyFile）。書き出しは設定とデータとシーズン総括から、読み込みは設定とデータとタイトルから
const fileButtons = () => `${S ? '<button class="btn sm" type="button" data-a="expfile">セーブを書き出す</button>' : ''}<button class="btn sm" type="button" data-a="impfile">セーブを読み込む</button><input type="file" id="imp-file" data-c="impfile" accept=".json,application/json" hidden>`;
const DL_MSG = {
  declined: 'ファイルの保存を取りやめました',
  rate_limited: 'ほかの保存の確かめが開いています。少し待ってから、もう一度押してください',
  too_large: 'ファイルが大きすぎて保存できませんでした',
  rejected_extension: 'この画面では、このファイルを保存できません',
  extension_not_enabled: 'この画面では、このファイルを保存できません',
};
// 書き出す。書き出した週（S.ui.lastExport）をファイルにも入れる。保存されなかったら（断った・使えない）もとに戻す
let exporting = false;
async function exportSave() {
  if (!S || exporting) return;
  exporting = true;
  const g = S, prev = g.ui.lastExport; g.ui.lastExport = absWeek();
  try {
    const f = await packFile(), r = await saveDownload(f.name, f.text);
    if (!r.ok) { g.ui.lastExport = prev; toast(DL_MSG[r.code] || 'この画面では、ファイルへの書き出しが使えません', r.code === 'declined' ? '' : 'bad'); return; }
    toast(`${f.name} に書き出しました（${(f.text.length / 1024 / 1024).toFixed(1)}MB）`);
    const b = $('#exp-hint'); if (b) b.remove();
    if (S === g) { save(); if (S.ui.tab === 'lineage') render(); }
  } catch (e) { g.ui.lastExport = prev; toast('セーブを書き出せませんでした', 'bad'); }
  finally { exporting = false; }
}
// 選んだファイルを読んで確かめ、よければ置き換えてよいか聞く（いまのゲームはまだ変えない）
let fileWait = null;
async function importPick(file) {
  if (file.size > 64 * 1024 * 1024) { toast(FILE_ERR.app, 'bad'); return; }
  let rf; try { rf = await readFile(await file.text()); } catch (e) { rf = { ok: false, why: 'broken' }; }
  if (!rf.ok) { toast(FILE_ERR[rf.why], 'bad'); return; }
  fileWait = rf; queueModal(() => showFileConfirm(rf));
}
function importApply() {
  const rf = fileWait; fileWait = null; MQ.length = 0; closeModal();
  if (!rf) return;
  if (!applyFile(rf)) { toast('このファイルのセーブを開けませんでした。いまのゲームはそのままです', 'bad'); render(); return; }
  lastRep = null; viewHold = false;
  render(); if (!scrollToWeek()) window.scrollTo(0, 0); save();
  toast(`${rf.file.label} から続けます`);
}
