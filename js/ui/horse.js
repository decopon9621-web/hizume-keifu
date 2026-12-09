// 馬の詳細シート
'use strict';

function farmComment(h) {
  const s = h.ev;
  const lead = s >= 85 ? 'これは物が違います。間違いなく大物です。' : s >= 78 ? 'バネがあって、走ってきそうな馬体です。' : s >= 71 ? 'まずまずの出来。順調なら勝ち上がれるでしょう。' : s >= 64 ? 'まだ幼いですが、時間をかければ。' : '体質が弱く、競走馬としては苦労しそうです。';
  const dist = h.d >= 2600 ? '長い距離が合いそうです。' : h.d >= 2000 ? '中距離向きの体つきですね。' : h.d >= 1500 ? 'マイル前後が良さそうです。' : 'スピードがあって短距離向き。';
  const surf = h.t < -0.2 ? 'ダートの方が合うかもしれません。' : '';
  const gr = h.gr > 0.33 ? '奥手なので、じっくり育てましょう。' : h.gr < -0.33 ? '仕上がりは早そうです。' : '';
  return lead + dist + surf + gr;
}

// 調教師の選択（おまかせ＝牧場が所属と馬の見立てから選ぶ）。調教師を替えると所属（美浦・栗東）も替わる
const trStat = t => t.last ? `昨年${t.last.w}勝${t.lead && t.lead <= 50 ? `・リーディング${t.lead}位` : ''}` : '新規開業';
// 選択肢に出す持ち味（目立つものを3つまでと、主戦騎手）
const trBrief = t => [...trTags(t).slice(0, 3), trJkTag(t)].filter(Boolean).join('・');
function trainerSelect(h) {
  const y = ppYear(), cur = ensureTrainer(h);
  const group = b => `<optgroup label="${b}">${y.tr.filter(t => t.blk === b).sort((a, c) => (a.lead || 999) - (c.lead || 999)).map(t => `<option value="${t.id}"${!h.trA && h.tr === t.id ? ' selected' : ''}>${esc(t.nm)}（${trStat(t)}）${(s => s ? ` ${esc(s)}` : '')(trBrief(t))}</option>`).join('')}</optgroup>`;
  return `<select data-c="trainer" data-id="${h.id}" aria-label="${esc(h.nm)}の調教師"><option value="auto"${h.trA ? ' selected' : ''}>おまかせ（${esc(cur.nm)}・${cur.blk}）</option>${group('美浦')}${group('栗東')}</select>`;
}
// 厩舎の持ち味（馬の詳細）。目立つ持ち味と主戦騎手。どれも、あってもレースの出来には小さな差（docs/mechanics.md「調教師」）
function trProfile(t) {
  const tags = trTags(t), m = trMainJk(t);
  const jk = m && m.w >= 0.7 ? `主戦は${esc(m.j.nm)}騎手（${m.j.blk}${jkLead(m.j) <= 50 ? `・リーディング${jkLead(m.j)}位` : ''}）` : '決まった主戦騎手はいない';
  return `${tags.length ? tags.join('・') : '目立った癖はない'}。${jk}`;
}
// 騎手の選択（主戦として頼む騎手。おまかせ＝厩舎に任せる）。次のレース（今週の登録か、ローテーションの次走）で厩舎が乗せる予定の騎手を出す。
// 頼んだ騎手がその日乗れないとき（別の場・騎乗停止・印が足りない）は、そのレースは厩舎に任せる
function jockeyPick(h) {
  const y = ppYear(), now = absWeek(), cur = S.entries[h.id], pin = cur && cur !== 'rest' ? PROGRAM_BY_ID.get(cur) : null;
  const next = pin || (rotPlan(h).runs.find(r => r.w >= now) || {}).p, rc = next ? raceOf(next) : null;
  const pj = rc ? plannedJockey(h, rc) : null, when = next ? `${pin ? '今週' : mdLabel(next.md)}の${esc(next.nm)}` : '';
  const auto = `厩舎に任せる${pj && pj.j && !pj.req ? `（${when}は${esc(pj.j.ab)}予定）` : ''}`;
  const group = b => `<optgroup label="${b}">${y.jk.filter(j => j.blk === b && jkActive(j)).sort((a, c) => jkLead(a) - jkLead(c)).map(j => `<option value="${j.id}"${h.jk === j.id ? ' selected' : ''}>${esc(j.nm)}（${jkStat(j)}）</option>`).join('')}</optgroup>`;
  const note = h.jk && pj && !pj.req && pj.miss ? `<p class="small muted" style="margin:2px 0 0">${when}は${esc(pj.miss)}のため厩舎に任せます${pj.j ? `（${esc(pj.j.ab)}予定）` : ''}</p>`
    : pj && pj.req ? `<p class="small muted" style="margin:2px 0 0">${when}も騎乗します</p>` : '';
  return `<label class="pick"><span class="pick-l">▼で主戦の騎手を指名できます</span><select data-c="jockey" data-id="${h.id}" aria-label="${esc(h.nm)}の騎手"><option value="auto"${h.jk ? '' : ' selected'}>${auto}</option>${group('美浦')}${group('栗東')}</select></label>${note}`;
}

// 調教師・騎手・馬主・馬体重の行（自分の現役馬・育成馬）
function stableFacts(h, owned) {
  if (!owned || (h.st !== 'train' && h.st !== 'young')) return h.bwL ? [['馬体重', `${h.bwL}kg（最後のレース）`]] : [];
  if (h.loc && h.st === 'train') return [['馬主', esc(S.farm)], ['生産者', h.home ? `${esc(S.farm)}（自家生産）` : esc(bdOf(h).nm)], ...locFacts(h)];   // 南関東の所属（ui/local.js）
  // 地方の始め方の育成馬: 2歳の1月に、選んだ競馬場（南関東4場か門別。core/local.js の locWantAt）の厩舎へ（JRA の調教師は選ばない。season.js の newYear）
  if (narMode() && h.st === 'young') {
    const at = locWantAt(h), atSel = `<select data-c="lat" data-id="${h.id}" aria-label="預ける競馬場">${LOC_ALL.map(v => `<option value="${v}"${v === at ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    return [['馬主', esc(S.farm)], ['生産者', h.home ? `${esc(S.farm)}（自家生産）` : esc(bdOf(h).nm)], ['預ける競馬場', atSel],
      ['調教師', `${locTrainerSelect(h, at, locTrainerOf(at, h.ltr) ? h.ltr : null, true)}<br><span class="small muted">2歳の1月に${esc(at)}のこの厩舎に入ります。主戦騎手はその厩舎の騎手</span>`]];
  }
  const out = [['調教師', trainerSelect(h)], ['馬主', esc(S.farm)], ['生産者', h.home ? `${esc(S.farm)}（自家生産）` : esc(bdOf(h).nm)]];
  if (h.st === 'train') {
    out.push(['騎手', jockeyPick(h)], ['馬体重', h.bwL ? `${h.bwL}kg（前走）` : `${round2(bwBase(h) - bwDeficit(h.sx, ageOf(h), S.month))}kg前後（見込み）`]);
    // 調子は厩舎の見立て（外れることもある）。最近8週の流れは古い順
    out.push(['調子', `${condChip(h)}<span class="cond-tr" aria-label="最近8週の調子（左が古い）">${condTrend(h)}</span><br><span class="small muted">厩舎の見立て。左から8週前→今週</span>`]);
  }
  out.push(['厩舎の持ち味', trProfile(ensureTrainer(h)), 'wide']);   // 1行を使う
  return out;
}

// 馬名を押したとき。出馬表や詳細シート（data-back のあるシート）の中から開いたときは、閉じると元のシートに戻る
function openHorse(id) {
  if (!modalOn) { queueModal(() => showHorse(id)); return; }
  const m = $('#modal');
  for (const b of m.querySelectorAll('[data-arm].armed')) { b.classList.remove('armed'); b.innerHTML = b.dataset.orig; }   // 確かめ待ちのボタンは戻してから写す
  const back = m.querySelector('.sheet[data-back]') ? { html: m.innerHTML, close: modalClose, top: m.scrollTop } : null;
  showHorse(id);
  if (back) modalClose = () => { showModal(back.html, back.close); $('#modal').scrollTop = back.top; return 'keep'; };
}

// 同じ馬のシートを描き直すとき（名前の変更・引退・調教師の変更など）は、閉じたときの戻り先を残す
function showHorse(x) {
  let h = typeof x === 'string' ? (H(x) || S.market.find(m => m.id === x)) : x; if (!h) return;
  if (h.st === 'past' && S.ext && S.ext[h.id] && S.ext[h.id].hist.length) h = S.ext[h.id];   // 世界を去ったライバルは、戦績の残る控えがあればそちら
  const keep = modalOn && $('#modal .sheet[data-hid]')?.dataset.hid === h.id ? modalClose : null;
  showModal(horseSheet(h)); if (keep) modalClose = keep;
}

function horseSheet(h) {
  const owned = S.horses[h.id] === h && h.st !== 'gone';
  const realStock = h.real && !owned;
  // 現役のライバル: 走りぶりで分かること（戦績・脚質・馬体重）と、血統・厩舎・馬主を見せる（能力や隠れた性質は見せない）
  const racer = !owned && !h.real && h.st === 'train' && rvGet(h.id) === h;
  const lot = !owned && !!h.act;   // 現役馬の市場の上場馬（core/local.js の actLots）: 能力は見せず、市場の見込みを見せる
  const hidden = h.mk || h.st === 'young' || lot;
  const pv = preview(h.si, h.da), sire = H(h.si), dam = H(h.da), ds = dam ? H(dam.si) : h.dam ? H(h.dam.si) : null, fam = familyOf(h);
  const a = ageOf(h);
  const out = h.real && (h.era || h.stand) && h.stock === 'sire' && studOut(h).y <= S.year ? studOut(h) : null;   // 種付けをやめた2026年の種牡馬（供用中の名馬も）
  // 名馬の実際の供用の年（horses.js の STUD_LIFE）。2026年も供用中の馬は、ゲームでやめるまで「から供用」
  const life = h.real && h.stock === 'sire' && typeof STUD_LIFE === 'object' && STUD_LIFE[h.id], lifeTxt = life && !out ? ` ・ ${life[0]}年${life[1] ? `〜${life[1]}年に供用${life[2] ? `・${life[2]}年に死亡` : ''}` : 'から供用'}` : '';
  // 海外の種牡馬は国、持込馬（海外で付けて日本で生まれた仔）はその国（world.js）
  const sub = realStock ? `${h.sx === 'M' ? '牡' : '牝'} ・ ${h.by}年生 ・ ${esc(h.coat)}${lifeTxt}${out ? ` ・ ${out.y}年に${out.died ? '死亡' : '種牡馬を引退'}（${out.age}歳）` : ''}` :`${sexAge(h)} ・ ${esc(h.coat || '鹿毛')} ・ ${h.by}年生${h.st === 'gone' ? ' ・ 牧場を離れました' : ''}${h.mochi ? ` ・ 持込馬（${esc(h.mochi)}で種付け）` : h.ovs && S.horses[h.id] === h ? ` ・ 外国産（${esc(h.ovs)}のセールで購入）` : ''}`;
  // 市場の若駒は名簿（H）にいないので、父系は父から引く
  const blood = [['父', sire ? esc(sire.nm) : '—'], ['母', dam ? esc(dam.nm) : h.dam ? esc(h.dam.nm) : '—'], ['母父', ds ? esc(ds.nm) : '—'], ['父系', esc(lineName(lineOf(H(h.id) ? h.id : h.si)))], ['牝系', fam ? `${esc(fam.nm)}の一族` : '—']];
  // 地方・海外の馬（world.js）は地元の所属・厩舎・馬主・主戦騎手
  const stable = !racer ? [] : h.rg ? (p => [['所属', `${esc(RG[h.rg].nm)}・${esc(p.lab)}`], ['厩舎', esc(p.tr)], ['馬主', esc(p.ow.nm)], ['主戦', esc(p.jk)], ...(h.st === 'train' && nrGradeText(h) ? [['格付け', esc(nrGradeText(h))]] : [])])(rgPeople(h))
    : [['厩舎', (t => `${t.blk} ${esc(t.nm)}${(s => s ? `<br><span class="small muted">${esc(s)}</span>` : '')(trBrief(t))}`)(rvTrainer(h))], ['馬主', esc(ownerOf(h).nm)], ['生産者', esc(bdOf(h).nm)]];
  const facts = racer ? [...blood, ...stable, ['脚質', h.plan || styleOf(h)], ['レーティング', rtFact(h)], ...(h.bwL ? [['馬体重', `${h.bwL}kg（前走）`]] : []), ...(h.tdn ? [['脚元', `屈腱炎${h.tdn}回`]] : [])] : [
    ...blood, ['距離', hidden ? distHint(h.d) : distRange(h.d)], ['馬場', surfStr(h.t)], ['成長型', growthName(h.gr)],
    ['気性', temperStr(h.tm)], ['体質', healthStr(h.hl) + (h.tdn ? `（屈腱炎${h.tdn}回${h.ijl ? `・力 −${h.ijl}` : ''}）` : '')], ...(hidden ? [] : [['脚質', styleOf(h)]]), ...(h.st === 'train' || h.mudSeen ? [['道悪', mudLabel(h)]] : []),
    ...CA_KIND.flatMap((c, i) => h.st === 'train' || caSeen(h, i) ? [[c.nm, caLabel(h, i)]] : []),
    ...(h.st === 'train' && !hidden ? [['レーティング', rtFact(h)]] : []),
    ...stableFacts(h, owned),
  ];
  let stats;
  if (racer) stats = '';
  else if (lot) stats = `<section><h3>市場の見込み</h3><p style="margin:0">${mark(h.act.seen - actOpp(h.act.g, h.act.src === 'nar' ? h.loc.at : narMode() ? S.home : '大井') - fieldMax(12))} ・ 値段 ${yen(h.price)}</p><p class="small muted" style="margin:0">能力の詳細は、買って厩舎に入ってから分かります。見込みは、入る格の相手と比べた市場の見立て（外れることもあります）。</p></section>`;
  else if (hidden) stats = `<section><h3>牧場長の見立て <span class="stars">${stars(h.ev)}</span></h3><p class="comment"><b>コメント</b>${esc(farmComment(h))}</p><p class="small muted" style="margin:0">能力の詳細は入厩（2歳）してから分かります。</p></section>`;
  else stats = `<section><h3>能力 ${h.st === 'train' ? `<span class="small muted" style="letter-spacing:0">濃い色が現在、薄い色が素質（成長 ${Math.round(curMul(h) * 100)}%）</span>` : ''}</h3>${statBlock(h, h.st === 'train' ? curMul(h) : 0)}${h.f && h.f.length ? `<div class="titles">${factorChips(h)}</div>` : ''}</section>`;
  let career = '';
  // 自分の現役馬: 調教師の予定と登録（今週から先）
  if (owned && h.st === 'train' && h.loc) career += locCareer(h) + locMoveView(h) + jraMoveView(h);   // 地方の所属と、門別 ⇄ 南関東の移籍（ui/local.js）・JRA へ移籍（ui/locjra.js）
  else if (owned && h.st === 'train') career += locMoveView(h) + `<section><h3>ローテーション <span class="small muted" style="letter-spacing:0">${rotLocked(h) ? '自分で決めた登録' : '調教師の予定と登録'}</span></h3>${rotModeSeg(h)}${rotList(h)}<p style="margin:6px 0 0"><button class="btn sm" type="button" data-a="rsfor" data-id="${h.id}">この馬のレースを探す</button></p>
    <p class="small muted" style="margin:4px 0 0">今週のレースは「出走」タブで、先のレースは年間番組表の馬の名前のボタンで登録できます。×で予定から外すと、その週は休ませて組み直します。</p></section>`;
  if (h.lhist && !h.loc) career += lhistView(h);   // 地方から JRA へ移った馬の地方の成績（ui/locjra.js）
  if (realStock || (h.real && h.note)) career = `<section><h3>プロフィール</h3><p style="margin:0">${esc(h.note || '')}</p>${h.ovs ? `<p class="small muted" style="margin:0">${esc(h.ovs.ctry)}で供用 ・ 種付け料 ${ovsFeeText(h)}（いまの為替で${yen(feeNow(h))}）${ovsBreedable(h) ? ` ・ 牝馬を送る費用 ${yen(ovsTrip(h))}` : ' ・ 南半球の時期の種付けのため、付けられません'}</p>` : ''}${h.fee && !h.ovs ? `<p class="small muted" style="margin:0">種付け料 ${yen(feeNow(h))}${feeNow(h) !== h.fee0 && h.era ? `（2026年は${yen(h.fee0)}）` : ''}</p>` : ''}</section>`;
  if (racer && !h.r.n) career = '<section><h3>競走成績</h3><p class="small muted" style="margin:0">まだ出走していません。</p></section>';
  if (h.r && h.r.n) {
    // ライバルは、記録を残す前のレース（ゲームを始める前の戦績など）が表にないことがある
    const gap = h.st !== 'past' && (rvGet(h.id) === h || (S.ext && S.ext[h.id] === h) || h.wasRival) ? h.r.n - h.hist.length : 0;
    career += `<section><h3>競走成績</h3><p style="margin:0">${h.r.n}戦${h.r.w}勝 <span class="rec">［${recStr(h)}］</span> ・ 獲得賞金（本賞金）${yen(h.r.e)}${h.r.sk ? ` ・ 収得賞金 ${yen(h.r.sk)}` : ''}${h.r.gw ? ` ・ 重賞${h.r.gw}勝` : ''}${h.lg ? ` ・ 地元の重賞${h.lg}勝` : ''}</p>
      ${(h.titles || []).length ? `<div class="titles">${h.titles.map(t => `<span class="chip gold">${esc(t)}</span>`).join('')}</div>` : ''}${typeof nlAwChips === 'function' ? nlAwChips(h) : ''}${gap > 0 ? `<p class="small muted" style="margin:0">${h.rg ? `表は交流重賞・海外の大レースと地元の重賞${nrCirc(h) ? `、地元のふだんのレースの直近${NRV.hist}走` : ''}だけです。ほかの${gap}戦は地元のふだんのレースと、ゲームを始める前の戦績です。` : `表にない${gap}戦は、記録を残す前のレースです（ゲームを始める前の戦績など）。`}</p>` : ''}
      <div class="tbl-wrap"><table class="tb"><thead><tr><th>年月</th><th>場</th><th>レース</th><th>着順</th><th>人気</th><th>騎手</th><th>斤量</th><th>馬体重</th><th>コース・馬場</th><th>タイム</th><th>指数</th><th title="そのレースのレーティング（ポンド）">R</th><th>着差</th><th>上がり</th></tr></thead><tbody>${h.hist.map(e => { const [y, m, nm, g, pos, n, pop, kg, no, gd, tm, up, cs, mg, jk, bw, bwd, fu] = e; return `<tr><td class="n">${y}.${String(m).padStart(2, '0')}</td><td>${esc(histVenue(e)) || '—'}</td><td>${g ? gradeBadge(g) + ' ' : ''}${esc(nm)}${e[23] ? `<br><small class="muted">${esc(e[23])}</small>` : ''}${rresHas(e[24]) ? ` <button class="btn sm" type="button" data-a="rres" data-k="${esc(e[24])}" data-id="${h.id}">結果・映像</button>` : ''}</td><td class="n ${pos === 1 ? 'p1' : ''}">${posText(pos)}/${n}頭${fu ? ' <small class="muted">不利</small>' : ''}</td><td class="n">${pop}番人気</td><td>${jk ? esc(jk) : '—'}</td><td class="n">${kg ? kg + 'kg' : '—'}</td><td class="n">${bw ? bwText(bw, bwd) : '—'}</td><td>${cs ? esc(cs) + ' ' : ''}${gd || '—'}</td><td class="n">${tm ? fmtTime(tm) : '—'}</td><td class="n">${tiCell(e[20], e[21])}</td><td class="n">${e[22] ?? ''}</td><td>${mg? esc(mg) : pos === 1 && tm ? '—' : ''}</td><td class="n">${up ? up.toFixed(1) : '—'}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small muted" style="margin:4px 0 0">指数はタイム指数（走破タイムから、コース・距離・馬場・季節の分を引いて能力の点数に直したもの）。判定はそのクラスの勝ち馬の水準と比べた「優秀・速い・平凡・遅い」です。R はそのレースのレーティング（ポンド。オープン・重賞の4着まで、GⅠは全着順に付きます）。</p></section>`;
    // レース後のコメント（自分の馬の最近のレース。戦績の19番目 [騎手, 調教師, 調教師の名前]）
    const cm = h.hist.filter(e => e[18]);
    if (cm.length) career += `<section><h3>レース後のコメント</h3><ul class="cmt-list">${cm.map(e => `<li><p class="cmt-h">${e[0]}.${String(e[1]).padStart(2, '0')} ${esc(histVenue(e))} ${e[3] ? gradeBadge(e[3]) + ' ' : ''}${esc(e[2])} <b class="${e[4] === 1 ? 'p1' : ''}">${posText(e[4])}</b>${e[20] != null ? ` <span class="small muted">指数</span>${tiCell(e[20], e[21])}` : ''}</p>${cmtBlock({ jn: e[14] || '', jk: e[18][0], tn: e[18][2] || '', tr: e[18][1] })}</li>`).join('')}</ul></section>`;
  }
  if (h.st === 'stud' || h.st === 'mare' || h.wasStud) {
    const ks = kidsOf(h.id), rk = rvKidsOf(h.id), rkTop = rk.slice(0, 12);
    const o = S.horses[h.id] && h.sx === 'M' ? offStats(h.id) : null, bk = h.st === 'stud' && S.horses[h.id] ? h.bk : null;
    career += `<section><h3>産駒 ${ks.length + rk.length}頭${h.st === 'stud' ? ` ・ 種付け料 ${yen(h.fee)}` : ''}</h3>${h.preg ? `<p style="margin:0">受胎中：父 ${esc(H(h.preg.si)?.nm)}（${h.preg.due}年${pregFm(h.preg)}月 出産予定）</p>` : ''}
      ${o && o.n ? `<p class="small" style="margin:0">通算の産駒 ${o.n}頭（ライバルの世界の産駒も） ・ ${o.w}勝${o.gw ? `・重賞${o.gw}勝` : ''}${o.g1 ? `・G1 ${o.g1}勝` : ''} ・ 本賞金 ${yen(o.e)}</p>` : ''}
      ${bk ? `<p class="small" style="margin:0">${bk.y}年の種付け：外の繁殖牝馬${bk.n}頭（うちライバルの世界の群れの牝馬${bk.h}頭）${bk.p != null ? `・種付け料を受け取る${bk.p}頭（流産・死産の払い戻しを引いた生きた仔の分）` : ''} ・ 種牡馬の値打ち ${yen(valueOf(h))}</p>` : ''}
      ${ks.length ? `<div class="list">${ks.map(hrow).join('')}</div>` : ''}${!ks.length && !rk.length ? '<p class="small muted" style="margin:0">まだ産駒はいません。</p>' : ''}
      ${rk.length ? `<p class="small muted" style="margin:6px 0 2px">ライバルの世界の産駒 ${rk.length}頭（獲得賞金の多い順${rk.length > rkTop.length ? `に${rkTop.length}頭` : ''}）</p><div class="tbl-wrap"><table class="tb"><tbody>${rkTop.map(k => `<tr><td><button class="linkish" type="button" data-a="horse" data-id="${k.id}">${esc(k.nm)}</button>${k.r.g1 ? ` <span class="chip gold">G1 ${k.r.g1}勝</span>` : ''}</td><td>${k.sx === 'F' ? '牝' : k.gel ? 'セ' : '牡'}${ageOf(k)}</td><td class="small">${esc((H(h.sx === 'F' ? k.si : k.da) || {}).nm || '—')}</td><td class="n">${k.r.n}戦${k.r.w}勝${k.r.gw ? `・重賞${k.r.gw}勝` : ''}</td><td class="n">${yen(k.r.e)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>`;
  }
  // 血統の評価（仔に伝える力の推定）。種牡馬・繁殖牝馬・自家の馬に出す
  if (h.g && !racer && (h.st === 'stud' || h.st === 'mare' || h.st === 'train' || h.real || h.wasStud)) {
    const e = ebvOf(h), xp = h.xp ? ` ・ 経験の上積み +${xpBonus(h).toFixed(1)}` : '';
    const sp = stallionList().includes(h) ? sireBvPos(h) : null;
    career += `<section><h3>血統の評価（仔に伝える力）</h3><p style="margin:0">繁殖評価 <b>${bvGrade(e.v)}</b> ・ 信頼度 ${relWord(e.rel)}${xp}</p>
      ${sp ? `<p style="margin:0">伝える力 ${bvCell(sp)}（種付けできる種牡馬${stallionList().length}頭の中）</p>` : ''}
      <p class="small muted" style="margin:0">走った成績とは別に、仔にどれだけ能力を伝えるかの見立てです。産駒が走るほど確かになります。</p></section>`;
  }
  const ped = `<section><h3>5代血統表 ・ 近交係数 ${pctStr(pv.F)}</h3>${pedTable(pv.gens, crossMap(pv))}${crossList(pv)}${pv.nicks.length ? `<ul class="nicks">${pv.nicks.map(n => `<li>◆ ${esc(n.nm)}</li>`).join('')}</ul>` : ''}</section>`;
  let acts = '';
  if (owned) {
    const v = quickPrice(h);   // 庭先ですぐ売る値段（consign.js）
    if (h.st === 'train') acts = (h.sx === 'F' ? `<button class="btn" type="button" data-a="retire" data-k="mare" data-id="${h.id}" data-arm="引退して繁殖入りを確定">引退して繁殖入り</button>` : studOK(h) ? `<button class="btn" type="button" data-a="retire" data-k="stud" data-id="${h.id}" data-arm="種牡馬入りを確定">引退して種牡馬入り</button>` : `<button class="btn" type="button" data-a="retire" data-k="out" data-id="${h.id}" data-arm="引退を確定">引退（乗馬に）</button>`);
    if (h.st === 'mare' || h.st === 'stud') acts = `<button class="btn" type="button" data-a="retire" data-k="pension" data-id="${h.id}" data-arm="功労馬にする">功労馬として引退</button>`;
    if (consCan(h)) acts += `<button class="btn" type="button" data-a="consopen" data-id="${h.id}">セールに上場${consOf(h).length ? '（申し込み済み）' : ''}</button>`;   // 国内のセール（ui/consign.js）
    if (h.st !== 'stud') acts += `<button class="btn" type="button" data-a="sell" data-id="${h.id}" data-arm="${yen(v)}で売却を確定">${h.st === 'young' || h.st === 'mare' ? '庭先で売る' : '売却'}（${yen(v)}）</button>`;
  } else if (h.mk && S.market.includes(h)) acts = `<button class="btn primary" type="button" data-a="buyYoung" data-id="${h.id}" data-arm="購入を確定" ${S.money < h.price ? 'disabled' : ''}>${yen(h.price)}で購入</button>`;
  else if (h.stock === 'mare' && !S.horses[h.id] && !meisinHerd(h.id)) acts = `<button class="btn primary" type="button" data-a="buyMare" data-id="${h.id}" data-arm="購入を確定" ${S.money < h.price ? 'disabled' : ''}>${yen(h.price)}で迎える</button>`;
  else if (h.st === 'mare' && (saleLots().includes(h) || rvGet(h.id) === h)) { const imp = importCost(h), p = salePrice(h) + imp; acts = `<button class="btn primary" type="button" data-a="buySale" data-id="${h.id}" data-arm="購入を確定" ${S.money < p ? 'disabled' : ''}>${yen(p)}で${imp ? '輸入して' : ''}迎える</button>${imp ? `<span class="small muted">（うち輸入の費用 ${yen(imp)}）</span>` : ''}`; }
  const rename = owned && !h.real ? `<div class="rename"><label class="small muted" for="rn-${h.id}">馬名</label><input id="rn-${h.id}" value="${esc(h.nm)}" maxlength="12"><button class="btn sm" type="button" data-a="rename" data-id="${h.id}">名前を変更</button></div>` : '';
  return `<div class="sheet" data-back data-hid="${h.id}" role="dialog" aria-label="${esc(h.nm)}">
    <div class="sheet-head"><div style="min-width:0"><p class="eyebrow">${owned ? (h.st === 'train' ? `競走馬 ・ ${h.loc ? `${esc(h.loc.at)}所属 ・ ${esc(locGradeText(h))}` : CLS[horseClass(h)].nm}` : h.st === 'young' ? '育成馬' : h.st === 'mare' ? '繁殖牝馬' : '種牡馬') : racer ? `ライバル ・ ${CLS[horseClass(h)].nm}` : h.mk ? 'セリ上場馬' : h.stock === 'sire' ? '種牡馬' : h.stock === 'mare' ? (rvGet(h.id) === h && h.st === 'mare' ? '名牝 ・ ライバルの繁殖牝馬' : '名牝') : h.sale === 1 ? '繁殖牝馬セールの上場馬' : h.st === 'stud' ? 'ライバルの種牡馬' : h.st === 'mare' ? 'ライバルの繁殖牝馬' : h.st === 'past' ? '世界を去ったライバル' : '血統'}</p>
      <h2>${coatDot(h)}${esc(h.nm)}${h.r && h.r.g1 ? `<span class="g1n">G1 ${h.r.g1}勝</span>` : ''}</h2><p class="sub">${sub}${isInj(h) ? ' ・ <span class="neg">故障療養中</span>' : ''}${!owned && h.sold && SALE_BY[h.sold[0]] ? ` ・ <span class="chip gold">${h.sold[1]}年の${esc(SALE_BY[h.sold[0]].nm)}であなたが売った馬（${yen(h.sold[2])}）</span>` : ''}${owned ? consChip(h) : ''}</p></div>
      <button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      ${rename}
      <dl class="facts">${facts.map(([k, v, c]) => `<div${c ? ` class="${c}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${stats}${career}${ped}
    </div>
    <div class="sheet-foot"><span class="spacer"></span>${acts}<button class="btn ghost" type="button" data-a="close">閉じる</button></div>
  </div>`;
}
