// 種付けタブ: 配合（繁殖牝馬ごとの種牡馬選びと配合診断）と、種牡馬の一覧
'use strict';

// 大系統（BIG_LINES）。そのどれにも入らない種牡馬は、その大系統（LINE_GROUPS。種牡馬のいる分だけ bfilt で足す）。選ぶと、その下の小系統が出る
const BFILT = [['all', 'すべての系統'], ['sunday', 'サンデー系'], ['roberto', 'ロベルト系'], ['ndancer', 'ノーザンダンサー系'], ['mrp', 'ミスプロ系'], ['nasrullah', 'ナスルーラ系']];
// 出どころ（sireKind）
const BSRC = [['all', 'すべて'], ['now', '2026年の種牡馬'], ['ovs', '海外の種牡馬'], ['legend', '時代を越えた名馬'], ['own', '自家'], ['rv', 'ライバル']];
// 系統の大系統（LINES の木をたどって最初に出る BIG_LINES。なければ LINE_GROUPS の大系統）
const bigOf = k => lineChain(k).find(x => BIG_LINES.includes(x)) || groupOf(k).k;
const inBig = (id, big) => { const ks = maleKeys(id); return BIG_LINES.includes(big) ? ks.has(big) : !BIG_LINES.some(k => ks.has(k)) && groupOf(lineOf(id)).k === big; };
// 絞り込みの大系統: BFILT と、BIG_LINES に入らない種牡馬の大系統（LINE_GROUPS の順）
function bfilt() {
  const ex = new Set(stallionList().filter(s => !BIG_LINES.some(k => maleKeys(s.id).has(k))).map(s => groupOf(lineOf(s.id)).k));
  return [...BFILT, ...[...LINE_GROUPS, OTHER_GROUP].filter(g => ex.has(g.k)).map(g => [g.k, g.nm])];
}
// 小系統の候補: その大系統の下の系統で、種牡馬のいるもの（多い順）。own は自分で確立した系統（S.lines）も入る。三大始祖の系統は出さない
function subLines(big, sires) {
  const keys = new Map(sires.map(s => [s.id, maleKeys(s.id)]));
  const all = [...Object.keys(LINES), ...Object.keys(S.lines)].filter(k => k !== big && !FOUNDER_KEYS.includes(k) && bigOf(k) === big);
  return all.map(k => [k, sires.filter(s => keys.get(s.id).has(k)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
}
const BSURF = [['all', '芝・ダート'], ['turf', '芝'], ['dirt', 'ダート']];
// 距離の区分は牧場長の言い方（distHint）と同じ境目
const BDIST = [['all', 'すべての距離'], ['s', '短距離'], ['m', 'マイル'], ['i', '中距離'], ['l', '長距離']];
const distBand = d => d >= 2600 ? 'l' : d >= 2000 ? 'i' : d >= 1500 ? 'm' : 's';
const SSORT = [['fee', '種付け料の高い順'], ['cheap', '種付け料の安い順'], ['pot', '能力の高い順'], ['bv', '伝える力の高い順'], ['lead', '前年のリーディング順'], ['dist', '適距離の短い順'], ['young', '若い順']];
const KIND_JP = { now: '2026年の種牡馬', ovs: '海外の種牡馬', legend: '時代を越えた名馬', own: '自家', rv: 'ライバル' };
// 海外の種牡馬は国（world.js の ovsOf。海外の世界の米国・欧州の種牡馬は走っていた国）。輸入したライバルの種牡馬（rivals.js の RV_STUD.imp）も走っていた国
const kindChip = (k, s) => k === 'ovs' && s ? `<span class="chip">海外・${esc(ovsOf(s).ctry)}</span>` : k === 'own' ? '<span class="chip gold">自家</span>' : k === 'rv' ? `<span class="chip">${s && s.imp ? `輸入・${esc(s.blk || '')}` : 'ライバル'}</span>` : k === 'legend' ? '<span class="chip">名馬</span>' : '';

// 絞り込み（出どころ・系統・馬場・距離）。配合と一覧で同じ選び方を使う
function sireFilter(list) {
  const src = S.ui.bSrc || 'all', big = S.ui.bLine || 'all', sub = S.ui.bSub || 'all', surf = S.ui.bSurf || 'all', dist = S.ui.bDist || 'all';
  return list.filter(s => {
    if (src !== 'all' && sireKind(s) !== src) return false;
    if (surf !== 'all' && (s.t >= -0.15) !== (surf === 'turf')) return false;
    if (dist !== 'all' && distBand(s.d) !== dist) return false;
    if (!BIG_LINES.includes(big) && !GROUP_KEYS.includes(big) && big !== 'other') return true;   // all と、前の版の保存値（own・rv・etc＝その他）
    return inBig(s.id, big) && (sub === 'all' || maleKeys(s.id).has(sub));
  });
}

function sireFilterBar(sortSel) {
  const chips = (a, cur, opts) => opts.map(([k, l]) => `<button class="fchip" type="button" data-a="${a}" data-v="${k}" aria-pressed="${cur === k}">${l}</button>`).join('');
  const opts = bfilt(), big = opts.some(([k]) => k === S.ui.bLine) ? S.ui.bLine : 'all', subs = big !== 'all' ? subLines(big, stallionList().filter(s => inBig(s.id, big))) : [];
  return `<div class="filters" role="group" aria-label="出どころで絞り込み">${chips('bsrc', S.ui.bSrc || 'all', BSRC)}</div>
    <div class="filters" role="group" aria-label="大系統で絞り込み">${chips('filt', big, opts)}</div>
    ${subs.length ? `<div class="filters sub" role="group" aria-label="小系統で絞り込み">${chips('bsub', S.ui.bSub || 'all', [['all', `すべての${lineName(big)}`], ...subs.map(([k, n]) => [k, `${esc(lineName(k))} ${n}`])])}</div>` : ''}
    <div class="filters" role="group" aria-label="馬場と距離で絞り込み">${chips('bsurf', S.ui.bSurf || 'all', BSURF)}<span class="fsep" aria-hidden="true"></span>${chips('bdist', S.ui.bDist || 'all', BDIST)}${sortSel}</div>`;
}

// 海外の種牡馬は現地の通貨の額と、その年の為替の円、牝馬を送る費用（world.js）
const sireFee = s => sireKind(s) === 'own' ? '無料（自家）' : ovsOf(s) ? `${ovsFeeText(s)}（${yen(feeOf(s))}）<br><small class="muted">送る費用 ${yen(ovsTrip(s))}</small>` : yen(feeOf(s));
// 前年の種牡馬リーディング（S.leadLast）の順位と、1月の見直しで種付け料が動いたか
const leadOf = s => S.leadLast && S.leadLast.rank[s.id] ? { rank: S.leadLast.rank[s.id][0], f0: S.leadLast.rank[s.id][1], f1: S.leadLast.rank[s.id][2] } : null;
const feeMove = s => { const l = leadOf(s); return l && l.f0 > 0 && l.f1 !== l.f0 ? `<span class="${l.f1 > l.f0 ? 'pos' : 'neg'}" title="${S.leadLast.y + 1}年1月の見直し（前は${yen(l.f0)}）">${l.f1 > l.f0 ? '▲' : '▼'}</span>` : ''; };
// 伝える力: 数（総合で何点。仔の平均はこの半分だけ上がる）・種牡馬の中の棒・等級と上位何%
const bvCell = (p, bar = true) => `${bar ? `<span class="bar bvbar" aria-hidden="true"><i style="width:${Math.round(100 * clamp((p.v - p.lo) / Math.max(1, p.hi - p.lo), 0.03, 1))}%"></i></span>` : ''}<b class="num">${p.v >= 0 ? '+' : ''}${p.v.toFixed(1)}</b> <i class="lt ${p.g}">${p.g}</i> <small class="muted">上位${Math.max(1, Math.round(p.pct * 100))}%</small>`;
const sireLine = s => `${esc(lineName(lineOf(s.id)))} ・ ${s.t >= -0.15 ? '芝' : 'ダ'}${s.d}m`;
const sireGrades = s => `<span class="sgrades" aria-label="能力">${STATS.map((k, i) => `<i class="lt ${letter(s.g[i])}" title="${STAT_JP[k]}">${letter(s.g[i])}</i>`).join('')}</span>`;

function breedView() {
  const mares = byStatus('mare');
  const season = inSeason();
  const head = `<h2 class="sec">種付け<small>${season ? `シーズン中（${S.month}月）。6月まで、1頭につき月1回挑戦できます` : `種付けシーズンは2〜6月です。配合診断はいつでも見られます`}</small></h2>`;
  if (!mares.length) return head + `<div class="empty slim"><p style="margin:0">繁殖牝馬がいません。市場で繁殖牝馬を迎えるか、現役の牝馬を引退させて繁殖入りさせましょう。種牡馬の一覧は下で見られます。</p><button class="btn primary" type="button" data-a="tab" data-t="market">市場へ</button></div>` + sireCatalog(false);
  const view = S.ui.bView === 'list' ? 'list' : 'mate';
  const sw = `<div class="seg" role="group" aria-label="種付けの表示">${[['mate', '配合'], ['list', `種牡馬の一覧（${stallionList().length}頭）`]].map(([k, l]) => `<button type="button" class="seg-b" data-a="bview" data-v="${k}" aria-pressed="${view === k}">${l}</button>`).join('')}</div>`;
  if (view === 'list') return head + sw + sireCatalog(true);
  if (!mares.find(m => m.id === S.ui.bMare)) S.ui.bMare = (mares.find(m => canBreed(m).ok) || mares[0]).id;
  const m = S.horses[S.ui.bMare];
  const strip = `<div class="mare-strip" role="group" aria-label="繁殖牝馬">${mares.map(x => { const c = canBreed(x); return `<button class="mchip" type="button" data-a="mare" data-id="${x.id}" aria-pressed="${x.id === m.id}"><b>${esc(x.nm)}</b><span>${ageOf(x)}歳 ・ 父 ${esc(H(x.si)?.nm || '—')}</span><span>${x.preg ? `受胎済み（父 ${esc(H(x.preg.si)?.nm)}）` : c.ok ? '種付けできます' : esc(season ? c.why : '空胎')}</span></button>`; }).join('')}</div>`;
  const sl = stallionList();   // 伝える力の位置（sireBvPos）にも渡す（1頭ごとに作り直さない）
  let rows = sireFilter(sl.filter(s => s.id !== m.id)).map(s => { const pv = preview(s.id, m.id); return { s, pv, e: expectOf(s, m, pv) }; });
  const sort = S.ui.bSort || 'match';
  // 相性の良い順は、近親（CLOSE_KIN）を下に置く。初めに選ぶ種牡馬も近親でない馬（近親も選べば付けられる）
  rows.sort((a, b) => sort === 'fee' ? feeOf(b.s) - feeOf(a.s) : sort === 'pot' ? overall(b.s) - overall(a.s) : sort === 'dist' ? a.s.d - b.s.d : (a.pv.F >= CLOSE_KIN) - (b.pv.F >= CLOSE_KIN) || b.e.p.grd - a.e.p.grd || b.e.ov - a.e.ov);
  if (!S.ui.bSire || !standsNow(H(S.ui.bSire)) || S.ui.bSire === m.id) S.ui.bSire = (rows.find(r => r.pv.F < CLOSE_KIN) || rows[0] || {}).s?.id || null;
  const sortSel = `<select id="bsort" data-c="bsort" aria-label="並び替え">${[['match', '相性の良い順'], ['fee', '種付け料の高い順'], ['pot', '能力の高い順'], ['dist', '適距離の短い順']].map(([k, l]) => `<option value="${k}"${sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const list = `${sireFilterBar(sortSel)}
    <ul class="slist">${rows.map(({ s, pv, e }) => {
      const kind = sireKind(s), bad = pv.F >= CLOSE_KIN;
      const badges = [bad ? `<span class="chip bad">近親・近交係数${pctStr(pv.F)}</span>` : '', `<span class="chip">見込み ${letter(e.ov)}・重賞級 ${pctFine(e.p.grd)}</span>`, `<span class="chip">伝える力 ${sireBvPos(s, sl).g}</span>`, pv.miracle ? '<span class="chip gold">奇跡の血量</span>' : '', pv.nicks.length ? '<span class="chip turf">ニックス</span>' : '', pv.out ? '<span class="chip turf">アウトブリード</span>' : '', pv.divB ? '<span class="chip turf">血の多様さ</span>' : '', !bad && pv.F >= .0625 ? '<span class="chip warn">近交注意</span>' : ''].join('');
      return `<li><button class="srow" type="button" data-a="sire" data-id="${s.id}" aria-pressed="${s.id === S.ui.bSire}">
        <span class="sname">${esc(s.nm)}${kindChip(kind, s)}</span>
        ${sireGrades(s)}
        <span class="sfee">${kind === 'own' ? '無料' : yen(feeOf(s))}${feeMove(s)}</span>
        <span class="sline">${sireLine(s)}</span>
        <span class="sbadges">${badges}</span></button></li>`;
    }).join('') || '<li class="small muted" style="padding:12px">この条件の種牡馬はいません。</li>'}</ul>`;
  return head + sw + strip + `<div class="breed"><div>${list}</div>${diagPanel(m, H(S.ui.bSire))}</div>`;
}

// 小さい確率も見分けられるように（G1級は安い種牡馬で0.3%、一流で3%ほど）
const pctFine = p => p < 0.001 ? '0.1%未満' : p < 0.1 ? `${(p * 100).toFixed(1)}%` : `${Math.round(p * 100)}%`;
// 近交で仔が下がる分（配合の見込みに入っている）: 全能力 −30×近交係数（genetics.js の foalGenes）、体質 −80×近交係数と、血量25%超のクロスでさらに −6（breeding.js の hlAdj）
const inbredDrop = pv => ({ g: 30 * pv.F, hl: -hlAdj({ ...pv, out: false }) });
// 近い順のクロス（父方と母方の両方に出る祖先）を2つまで。「キタサンブラック 1×2」
const crossShort = pv => pv.crosses.filter(c => c.both).slice(0, 2).map(c => `${H(c.id)?.nm || '?'} ${c.s.join('・')}×${c.d.join('・')}`).join('・');

// 種牡馬の一覧: 頭数・種付け料の幅、伝える力、標準の繁殖牝馬との仔の見込み（種付け料で何が買えるか）、前年のリーディング、系統・適距離・能力。
// canMate なら行から配合診断へ移れる
// 種牡馬は SIRE_PAGE 頭ずつ見せる（「さらに見る」で S.ui.sShow を増やす。並べ替えを変えると戻す）。仔の見込み（expectOf）は見せる行だけ計る
// （並べ替えには使わない）。伝える力の位置（sireBvPos）には種牡馬の表を渡す。前は全部の種牡馬で見込みを計り、伝える力の位置も1頭ごとに種牡馬の表を作り直していて、
// ライバルの種牡馬が200頭（全部で400頭）になると開くのに約1.1秒かかった（配合の画面も同じ）
const SIRE_PAGE = 50;
function sireCatalog(canMate) {
  const all = stallionList(), sort = SSORT.some(([k]) => k === S.ui.sSort) ? S.ui.sSort : 'fee', ref = refMare();
  const info = new Map(sireFilter(all).map(s => [s, { p: sireBvPos(s, all), lead: leadOf(s) }]));
  const key = { fee: s => -feeOf(s), cheap: s => feeOf(s), pot: s => -overall(s), bv: s => -info.get(s).p.v, lead: s => info.get(s).lead ? info.get(s).lead.rank : 1e9, dist: s => s.d, young: s => -s.by };
  const rows = [...info.keys()].sort((a, b) => key[sort](a) - key[sort](b) || feeOf(b) - feeOf(a) || a.by - b.by);
  const n = k => all.filter(s => sireKind(s) === k).length, fees = all.map(feeOf).filter(f => f > 0);
  const kinds = ['now', 'ovs', 'legend', 'own', 'rv'].filter(k => n(k)).map(k => `${KIND_JP[k]} ${n(k)}頭`).join('・');
  const sortSel = `<select id="ssort" data-c="ssort" aria-label="並び替え">${SSORT.map(([k, l]) => `<option value="${k}"${sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const show = Math.max(SIRE_PAGE, S.ui.sShow || 0), left = rows.length - show;
  const body = rows.slice(0, show).map(s => {
    const kind = sireKind(s), { p, lead } = info.get(s), o = expectOf(s, ref, REF_PV), price = foalPrice(s, ref, o);
    return `<tr><td><button class="linkish" type="button" data-a="horse" data-id="${s.id}"><b>${esc(s.nm)}</b></button> ${kindChip(kind, s)}</td>
      <td class="n">${sireFee(s)}</td><td>${bvCell(p)}</td>
      <td class="n"><i class="lt ${letter(o.ov)}">${letter(o.ov)}</i> ${Math.round(o.ov)}</td><td class="n">${pctFine(o.p.grd)}</td><td class="n">${pctFine(o.p.g1)}</td><td class="n">${yen(price.p)}</td>
      <td class="n">${lead ? `${lead.rank}位` : '—'}${feeMove(s)}</td>
      <td class="n">${s.by}</td><td>${esc(lineName(lineOf(s.id)))}</td><td>${s.t >= -0.15 ? '芝' : 'ダ'} ${distRange(s.d)}</td><td>${sireGrades(s)}</td><td class="n">${Math.round(overall(s))}</td>
      ${canMate ? `<td><button class="btn sm" type="button" data-a="sirepick" data-id="${s.id}">配合を見る</button></td>` : ''}</tr>`;
  }).join('');
  const lt = S.leadLast ? `${S.leadLast.y}年` : '前年';
  return `<h2 class="sec">種牡馬の一覧<small>${all.length}頭（${kinds}）・種付け料 ${fees.length ? `${yen(Math.min(...fees))}〜${yen(Math.max(...fees))}` : '—'}${rows.length < all.length ? ` ・ 条件に合うのは${rows.length}頭` : ''}</small></h2>
    ${sireFilterBar(sortSel)}
    ${rows.length ? `<div class="tbl-wrap"><table class="tb stb"><thead><tr><th>馬名</th><th>種付け料</th><th>伝える力</th><th title="標準の繁殖牝馬との仔の素質の平均">仔の平均</th><th>重賞級</th><th>G1級</th><th title="仔が1歳のセールに出たときの中央の見込み">1歳の値段</th><th title="${lt}の種牡馬リーディング（産駒の本賞金）の順位。▲▼は1月の見直しで種付け料が動いた">${lt}</th><th>生年</th><th>系統</th><th>適距離</th><th>能力</th><th>総合</th>${canMate ? '<th></th>' : ''}</tr></thead><tbody>${body}</tbody></table></div>
      ${left > 0 ? `<p style="margin:8px 0 0"><button class="btn" type="button" id="siremore" data-a="siremore">さらに${Math.min(SIRE_PAGE, left)}頭を見る（あと${left}頭）</button></p>` : ''}`
      : '<p class="small muted">この条件の種牡馬はいません。</p>'}
    <p class="small muted" style="margin:8px 0 0"><b>伝える力</b>は仔に伝える能力の見立て（総合で何点。仔の素質の平均は父と母の伝える力の平均だけ上がります）。棒と等級は種付けできる種牡馬の中での位置で、S は上位5%・A は20%まで・B は45%まで・C は70%まで・D は90%まで。2026年の種牡馬と名馬の伝える力は2026年の種付け料で決まっていて、そのあと種付け料が動いても変わりません。
      <b>仔の平均・重賞級・G1級・1歳の値段</b>は、いまの繁殖牝馬セールの牝馬（平均）と配合したときの見込みです（1歳の値段は、見立てが平均どおりのときのセールの中央。セールは、1歳で出せて審査を通るセールのうち相場のいちばん高いセール。セレクトは名牝の仔か血統の良い仔、セレクションは父の種付け料100万円以上で値打ちの高い仔）。
      種付け料は毎年1月に、前の年の産駒の成績（種牡馬リーディング）で見直します（1年に±30%ほどまで。時代を越えた名馬は変わりません）。
      能力はスピード・スタミナ・パワー・瞬発力・根性・賢さの順で、走ったときの力（総合は得意な距離・馬場での力）。2026年の種牡馬の能力は競走成績から決まった式で付けた値です。「名馬」（時代を越えた名馬）は、もう供用されていない（引退した・死んだ）実在の名種牡馬で、時代を越えて種付けできます。2026年も供用されている名馬（キタサンブラック・イクイノックスなど9頭）は、ゲームの中でやめるまで2026年の種牡馬です。ライバルの種牡馬は、毎年引退したライバルから成績の良い順に日本で約30頭（海外から輸入した馬を含む）。米国・欧州で種牡馬になったライバルは海外の種牡馬に入ります。</p>`;
}

function diagPanel(m, s) {
  if (!s) return '<section class="diag" id="diag"><p class="muted">種牡馬を選んでください。</p></section>';
  const pv = preview(s.id, m.id), e = expectOf(s, m, pv), c = canBreed(m, s), ds = H(m.si);
  const close = pv.F >= CLOSE_KIN, dr = inbredDrop(pv), xs = crossShort(pv);
  const bonusTxt = Object.entries(pv.bonus).filter(([, v]) => v > 0).map(([k, v]) => `${STAT_JP[k]}+${v}`).join('　');
  // 全能力に足す分（奇跡の血量・アウトブリード・血の多様さ）
  const allTxt = [pv.miracle ? '奇跡の血量 +2' : '', pv.out ? `アウトブリード +${OUTBREED.all}（体質も +${OUTBREED.hl}）` : '', pv.divB ? `血の多様さ +${pv.divB}（4代の16頭に${pv.div}系統）` : ''].filter(Boolean).join('　');
  const sp = sireBvPos(s), mv = ovOf(e.em.v), price = foalPrice(s, m, e);
  // くらべ: 同じ母に、種付け料50万円未満の2026年の種牡馬をつけたときの平均（血統の相性は入れない）
  const cheap = SIRES.filter(x => x.era && feeNow(x) > 0 && feeNow(x) < 50 && x.id !== s.id).map(x => expectOf(x, m, REF_PV)), avg = f => cheap.reduce((a, o) => a + f(o), 0) / cheap.length;
  return `<section class="diag" id="diag" aria-label="配合診断">
    <div><p class="eyebrow">配合診断</p><h3><span class="sx">${esc(s.nm)}</span><span class="x">×</span><span class="dx">${esc(m.nm)}</span></h3>
      <p class="small muted" style="margin:2px 0 0">母父 ${esc(ds?.nm || '—')} ・ 父系 ${esc(lineName(lineOf(s.id)))} ・ <button class="linkish small" type="button" data-a="horse" data-id="${s.id}">${esc(s.nm)}の詳細</button></p></div>
    <div><p class="eyebrow" style="margin-bottom:6px">生まれる仔の見込み（推定）</p>
      <p class="small" style="margin:0 0 6px">平均 <b>${letter(e.ov)}</b>（${Math.round(e.ov)}）　よく出れば ${letter(e.hi)}（${Math.round(e.hi)}）　外れると ${letter(e.lo)}（${Math.round(e.lo)}）<br>
        オープン級 ${pctFine(e.p.op)}　重賞級 ${pctFine(e.p.grd)}　G1級 ${pctFine(e.p.g1)}</p>${expBlock(e)}</div>
    <div class="bvbox"><p class="eyebrow" style="margin-bottom:6px">伝える力（仔の平均は父と母の平均だけ上がる）</p>
      <p class="small" style="margin:0">父 ${bvCell(sp)}（種牡馬の中。信頼度 ${relWord(e.es.rel)}）<br>
        母 <b class="num">${mv >= 0 ? '+' : ''}${mv.toFixed(1)}</b> <i class="lt ${bvGrade(e.em.v)}">${bvGrade(e.em.v)}</i>（信頼度 ${relWord(e.em.rel)}）</p></div>
    <div><p class="eyebrow" style="margin-bottom:6px">種付け料 ${sireFee(s)} で</p>
      <p class="small" style="margin:0">1歳のセールに出せば 約<b>${yen(price.p)}</b>（${esc(MK[price.k].nm)}の相場の中央。見立てが平均どおりのとき）${cheap.length ? `<br>
        <span class="muted">くらべ: 種付け料50万円未満の種牡馬だと 平均 ${letter(avg(o => o.ov))}（${Math.round(avg(o => o.ov))}）・重賞級 ${pctFine(avg(o => o.p.grd))}・G1級 ${pctFine(avg(o => o.p.g1))}</span>` : ''}</p></div>
    <dl class="facts small">
      <div><dt>距離</dt><dd>${distRange(e.d)}</dd></div><div><dt>馬場</dt><dd>${surfStr(e.t)}</dd></div>
      <div><dt>成長</dt><dd>${growthName(e.gr)}寄り</dd></div><div><dt>気性 / 体質</dt><dd>${temperStr(e.tm)} / ${healthStr(e.hl)}</dd></div>
    </dl>
    <div><p class="eyebrow" style="margin-bottom:6px">インブリード ・ 近交係数 ${pctStr(pv.F)}</p>${crossList(pv)}
      ${close ? `<p class="warnline" style="margin-top:6px">近親配合です（親子・全きょうだいに当たる近さ）。近交の分 全能力 −${dr.g.toFixed(1)}・体質 −${Math.round(dr.hl)} を上の見込みに入れています</p>`
        : dr.g >= 0.1 || dr.hl >= 1 ? `<p class="small muted" style="margin:6px 0 0">近交の分 全能力 −${dr.g.toFixed(1)}・体質 −${Math.round(dr.hl)}（上の見込みに入っています）</p>` : ''}</div>
    ${pv.nicks.length ? `<div><p class="eyebrow" style="margin-bottom:6px">ニックス</p><ul class="nicks">${pv.nicks.map(n => `<li>◆ ${esc(n.nm)}</li>`).join('')}</ul></div>` : ''}
    ${bonusTxt ? `<p class="small" style="margin:0"><b>配合ボーナス</b>　${bonusTxt}</p>` : ''}
    ${allTxt ? `<p class="small" style="margin:0"><b>全能力</b>　${allTxt}</p>` : ''}
    ${pv.divB ? '' : `<p class="small muted" style="margin:0">血の多様さ: 4代の16頭の父系は${pv.div}系統（${DIVERSE[DIVERSE.length - 1][0]}系統から全能力に足す）</p>`}
    <details class="pedd"><summary>仔の5代血統表</summary>${pedTable(pv.gens, crossMap(pv))}</details>
    <div class="diag-foot">
      <div><small>種付け料</small><b>${sireFee(s)}</b></div>
      <div><small>受胎率（1回）</small><b>${Math.round(conceiveRate(m) * 100)}%</b></div>
      <button class="btn primary" type="button" data-a="breed" data-arm="${close ? esc(`近交係数${pctStr(pv.F)}${xs ? `（${xs}）` : ''}の近親配合。もう一度押して確定`) : 'もう一度押して確定'}" ${c.ok ? '' : 'disabled'}>種付けする</button>
    </div>
    ${c.ok ? `<p class="small muted" style="margin:0">種付け料は受胎したときに払い、早期の胚の死滅・流産・死産・生まれてまもない死のときは払い戻されます（受胎確認後払い）。いまから6月まで毎月付けると、受胎の見込み 約${Math.round(fertOutlook(m, S.year, S.month).conc * 100)}%・生きた仔が生まれる見込み 約${Math.round(fertOutlook(m, S.year, S.month).live * 100)}%（早期の胚の死滅・流産・死産を引いた分）。付けた月の11か月後ほどに生まれます。</p>` : `<p class="warnline">${esc(c.why)}</p>`}
  </section>`;
}
