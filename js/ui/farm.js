// 牧場タブ
'use strict';

function monthNotes() {
  const n = [];
  const gr = WEEK_RACES[S.week].filter(p => p.g && p.g !== 'L').sort((a, b) => gradeRank(b.g) - gradeRank(a.g));
  if (gr.length) n.push(['重賞', `今週の重賞：${gr.map(p => `${esc(p.nm)}（${gradeText(p)}）`).join('、')}`]);
  if (inSeason()) { const open = byStatus('mare').filter(m => canBreed(m).ok).length; n.push(['種付け', open ? `種付けできる繁殖牝馬が${open}頭います（6月まで）` : '種付けシーズン中（6月まで）']); }
  const due = {}; for (const m of byStatus('mare')) if (m.preg && m.preg.due === S.year && !pregBorn(m.preg)) due[pregFm(m.preg)] = (due[pregFm(m.preg)] || 0) + 1;
  if (Object.keys(due).length) n.push(['出産', `出産予定：${Object.entries(due).map(([mo, k]) => `${mo}月 ${k}頭`).join('・')}`]);
  const debut = byStatus('train').filter(h => !h.loc && ageOf(h) === 2 && S.month < 6).length;   // 南関東の2歳は5月の開催から（地方の画面）
  if (debut) n.push(['2歳', `${debut}頭の2歳馬が6月のデビューに向けて調整中`]);
  // セール: 今週開いているもの（今週かぎり）と、来週のもの
  for (const r of salesOpen()) { const s = SALE_BY[r.k]; n.push(['市場', `${esc(s.nm)}（${saleWhat(s)}）開催中。今週かぎりです`]); }
  const nx = upcomingSales().filter(x => x.w === absWeek() + 1);
  if (nx.length) n.push(['市場', `来週は${nx.map(x => `${esc(x.s.nm)}（${saleWhat(x.s)}）`).join('と')}`]);
  // 自分の上場馬（今週のセール）と、今週が締切のセールに出せる馬（ui/consign.js）
  const myNow = mine().filter(h => h.st !== 'gone' && consOf(h).some(c => c.w === absWeek()));
  if (myNow.length) n.push(['上場', `今週のセールにあなたの${myNow.map(h => esc(h.nm)).join('・')}が出ます。週が終わると結果が出ます`]);
  n.push(...consNotes());
  // 地方の始め方: 資金が少ないとき・マイナスのとき（core/local.js の locLoan・locMoney）
  if (narMode() && S.over) n.push(['資金', '<b class="neg">牧場をたたみました。</b>セーブは見られますが、週はもう進められません']);
  else if (narMode() && (S.money < 0 || locLoanCan())) n.push(['資金', `${S.money < 0 ? `<b class="neg">資金がマイナスです（${S.negW || 0}週）。</b>マイナスのまま52週たつと牧場をたたみます。` : '資金が少なくなりました。'}${locLoanCan() ? ` <button class="btn sm" type="button" data-a="loan" data-arm="${yen(LOC_LOAN.amt)}の融資を受ける（年${LOC_LOAN.rate * 100}%・5年で返す）">銀行の融資を受ける（1度だけ）</button>` : S.loan && S.loan.left > 0 ? `融資の残り ${yen(Math.round(S.loan.left))}。` : ''}`]);
  else if (narMode() && S.loan && S.loan.left > 0) n.push(['資金', `銀行の融資の残り ${yen(Math.round(S.loan.left))}（毎週、元金と利息で約${yen(Math.round(LOC_LOAN.amt / LOC_LOAN.weeks + S.loan.left * LOC_LOAN.rate / 52))}を返します）`]);
  return n;
}

// 牧場の馬房と維持費（core/season.js の FARM_UPKEEP）と、厩舎を建てるボタン
const man1 = v => v >= 100 ? yen(v) : `${+v.toFixed(1)}万円`;
function farmBar() {
  const U = FARM_UPKEEP, f = farmUpkeep(), o = farmOut(), n = farmHorses().length;
  if (farmLess()) return `<div class="farm-bar"><span>牧場を持たない始め方です。牧場で過ごす馬は、よその牧場に預けます（1頭 週${man1(U.out)}）${n ? `。いま${n}頭` : ''}</span></div>`;
  return `<div class="farm-bar"><span>馬房 ${f.box}（牧場の馬 ${n}頭${o.n ? `・<b class="neg">${o.n}頭はよその牧場に預託</b>` : ''}）</span>`
    + `<span>牧場の維持費 週${man1(f.total)}（施設 ${man1(f.fac)}・${f.staff ? `人 ${f.staff}人 ${man1(f.wage)}` : '牧場長はオーナーが兼ねる'}）</span>`
    + `<button class="btn sm" type="button" data-a="buildbox" data-arm="${yen(U.build)}で建てる（維持費 週+${man1(U.box * U.bStep)}）"${S.money < U.build ? ' disabled' : ''}>厩舎を建てる（${U.bStep}馬房・${yen(U.build)}）</button></div>`;
}

function farmView() {
  const hs = mine().filter(h => h.st !== 'gone');
  const notes = monthNotes();
  let html = (notes.length ? `<ul class="notes-bar">${notes.map(([k, t]) => `<li><span class="chip turf">${k}</span><span>${t}</span></li>`).join('')}</ul>` : '') + farmBar();
  if (!hs.length && narMode()) {   // 地方の始め方（docs/design/nar/start.md）
    html += `<section class="starter" style="margin-top:18px">
      <h2>はじめの一歩（地方の馬主・牧場）</h2>
      <ol class="steps">
        <li><b>市場で現役馬を買う</b><span>中央を出た馬と地方の馬が毎週何頭か出ます（中央の未勝利の3歳は100〜200万円ほど）。「行き先」で南関東4場か門別を選んで買うと、その競馬場の厩舎に入り、来週から走れます。預託料は毎週かかります。</span></li>
        <li><b>繁殖馬セールで安い繁殖牝馬を迎える</b><span>始めの週は実際の繁殖馬セール（2026年10月21日）。安い牝馬は数十万円からあります。2〜6月に、種付け料の安い種牡馬を付けましょう。仔は馬の頁で預ける競馬場を選び、2歳の1月に入厩します。</span></li>
        <li><b>走らせる</b><span>「出走」の「${locTabName()}」で今週のレースを選びます（おまかせでも走ります）。南関東は C3 から勝ってポイントを積むと、門別は番組賞金が増えると格が上がります。門別は11月半ばから4月半ばまで休みなので、冬は南関東へ移籍して走らせることもできます（馬の頁から）。</span></li>
        <li><b>重賞と交流重賞、そして JRA へ</b><span>A級に上がれば、地元の重賞や、JRA の馬が来る交流重賞に地方の枠から出られます。賞金を積めば JRA の馬主資格も取れます。</span></li>
      </ol>
      <div><button class="btn primary" type="button" data-a="tab" data-t="market">市場へ行く</button></div>
    </section>`;
    return html;
  }
  if (!hs.length) {
    html += `<section class="starter" style="margin-top:18px">
      <h2>はじめの一歩</h2>
      <ol class="steps">
        <li><b>セールで馬を手に入れる</b><span>セールは実際の日程の週だけ開きます（市場に日程）。始めの週は実際の繁殖馬セール（2026年10月21日）で、繁殖牝馬を迎えられます。競走馬は来年4〜5月の2歳のセールで買えば、その年の6月からデビューできます。名牝はとても高いので、稼いでから迎える目標にしましょう。</span></li>
        <li><b>2〜6月に種付け</b><span>配合診断でインブリードやニックスを確かめながら、父となる名馬を選びます。</span></li>
        <li><b>走らせて、種牡馬に</b><span>G1を勝った牡馬は種牡馬に。その産駒がG1を3勝し、後継種牡馬が出れば「〇〇系」が確立します。</span></li>
      </ol>
      <div><button class="btn primary" type="button" data-a="tab" data-t="market">市場へ行く</button></div>
    </section>`;
    return html;
  }
  const groups = [['train', '現役競走馬', narMode() ? `地方の厩舎で調整中。今週のレースは「出走」の「${locTabName()}」で選びます` : 'トレセンで調整中。出走レースは「出走」で選びます'], ['young', '育成馬', narMode() ? `2歳の1月に、馬の頁で選んだ競馬場の厩舎に入ります` : '2歳の1月に入厩します'], ['mare', '繁殖牝馬', '2〜6月に種付け'], ['stud', '種牡馬', '毎年6月に外部からの種付け料が入ります']];
  for (const [st, title, sub] of groups) {
    const list = hs.filter(h => h.st === st).sort((a, b) => (b.r.g1 - a.r.g1) || (ageOf(b) - ageOf(a)));
    if (!list.length) continue;
    // 育成馬・繁殖牝馬（と4〜5月の2歳のセールまでの未出走の2歳）は、セールに上場するボタンを横に（ui/consign.js）
    const row = h => consCan(h) ? `<div class="hrow-wrap">${hrow(h)}<button class="btn sm" type="button" data-a="consopen" data-id="${h.id}" title="国内のセールに上場する">上場</button></div>` : hrow(h);
    html += `<h2 class="sec">${title}<small>${list.length}頭 ・ ${sub}</small></h2><div class="list">${list.map(row).join('')}</div>`;
  }
  return html;
}

// 現役馬の次の出走（今週の登録か、調教師の予定の次走）。休みの区切りの中なら放牧・夏休み
function rotBadge(h) {
  if (h.loc) { const rc = locChoice(h); return rc ? `<span class="chip turf" title="今週の地方のレース">今週 ${esc(rc.nm)}（${esc(rc.venue)}）</span>` : ''; }   // 地方の所属（ui/local.js）
  const now = absWeek(), cur = S.entries[h.id], p0 = cur && cur !== 'rest' ? PROGRAM_BY_ID.get(cur) : null;
  if (p0) return `<span class="chip turf" title="今週の出走">今週 ${esc(p0.nm)}</span>`;
  const plan = rotPlan(h), next = plan.runs.find(r => r.w > now), s = plan.rests.find(r => r.from <= now && r.to >= now);
  const pin = next && next.pin ? '・登録' : '';
  return `${s ? `<span class="chip">${esc(s.why)}中</span>` : ''}${next ? `<span class="chip" title="次の出走の予定">次走 ${mdLabel(next.p.md)} ${esc(next.p.nm)}${pin}</span>` : ''}`;
}

function hrow(h) {
  let meta = '';
  if (h.st === 'train') meta = `<span class="pill">${h.loc ? esc(h.loc.at) + ' ' + esc(locGradeShort(h.loc.g)) : CLS[horseClass(h)].nm}</span><span class="rec">${recStr(h)}</span>${fatBar(h)}${(c => `<span class="cond c${c.i}" title="調子 ${c.nm}">${c.ar}</span>`)(condMark(h))}${isInj(h) ? '<span class="chip bad">故障療養中</span>' : rotBadge(h)}`;
  else if (h.st === 'young') meta = `<span class="stars" title="牧場長の見立て">${stars(h.ev)}</span>`;
  else if (h.st === 'mare') meta = h.preg ? `<span class="chip dam">受胎 父${esc(H(h.preg.si)?.nm)}</span>` : `<span class="small muted">空胎・${ageOf(h)}歳</span>`;
  else if (h.st === 'stud') { const o = offStats(h.id); meta = `<span class="pill gold">種付け料 ${yen(h.fee)}</span><span class="small muted">産駒${o.n}頭${o.g1 ? `・G1 ${o.g1}勝` : ''}</span>`; }
  meta += consChip(h);   // セールへの上場の予定（ui/consign.js）
  return `<button class="hrow" type="button" data-a="horse" data-id="${h.id}">${coatDot(h)}
    <span class="hmain"><span class="hname">${esc(h.nm)}${h.r.g1 ? `<span class="g1n">G1 ${h.r.g1}勝</span>` : ''}</span><span class="hsub">${sexAge(h)} ・ 父 ${esc(H(h.si)?.nm || '—')} ・ 母 ${esc(H(h.da)?.nm || h.dam?.nm || '—')}</span></span>
    <span class="hmeta">${meta}</span></button>`;
}
