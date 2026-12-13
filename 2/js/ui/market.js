// 市場タブ
'use strict';

const DSORT = [['high', '値段の高い順'], ['low', '値段の安い順'], ['pot', '能力の高い順'], ['bv', '繁殖評価の高い順'], ['young', '新しい順']];

// セールの上場馬の一覧（若駒・繁殖牝馬。国内と海外）: 頭数が多い（サマー約100頭・キーンランド9月約280頭）ので、並べ替え・牡牝（若駒）と、LOT_PAGE 頭ずつのページ分け。
// 並べ替えと牡牝は若駒と繁殖牝馬で1つずつ（S.ui.ySort・ySx、繁殖牝馬は S.ui.msSort）、見せる頭数はセールごと（S.ui.lotShow。そのセールが開くときに消す。sales.js の openSale）。
// 並べ替えの行は上場馬が2頭以上なら出す（出さない小さいセールで、ほかのセールで選んだ牡牝の絞り込みが黙って効かないように）
const YSORT = [['high', '値段の高い順'], ['low', '値段の安い順'], ['ev', '見立ての高い順'], ['young', '若い順']];
const LOT_PAGE = 20;
// k: セールの鍵、lots: 上場馬、price: 並べ替えに使う値段（円）、row: 1頭の行、kind: 'young' | 'mare'。返り値 { bar: 並べ替えの行, rows: 行と「さらに」のボタン（絞り込みで0頭ならその知らせ）, n: 見せる条件の頭数 }。
// select とボタンの id はセールごと（描き直したあとフォーカスを戻す。app.js の render）
function lotView(k, lots, price, row, kind) {
  const u = S.ui, young = kind === 'young', sorts = young ? YSORT : MSORT, bar0 = lots.length >= 2;
  const sort = bar0 && sorts.some(([x]) => x === (young ? u.ySort : u.msSort)) ? (young ? u.ySort : u.msSort) : 'high';
  const sx = bar0 && young && ['M', 'F'].includes(u.ySx) ? u.ySx : 'all';
  const key = { high: h => -price(h), low: h => price(h), ev: h => -(h.ev || 0), bv: h => -ovOf(ebvOf(h).v), young: h => -h.by };
  const xs = lots.filter(h => sx === 'all' || h.sx === sx).sort((a, b) => key[sort](a) - key[sort](b) || price(b) - price(a));
  const show = Math.max(LOT_PAGE, (u.lotShow || {})[k] || 0), left = xs.length - show;
  const bar = bar0 ? `<div class="filters"><span class="small muted">${sx === 'all' ? '' : `${sx === 'M' ? '牡' : '牝'}${xs.length}頭${xs.length ? ' ・ ' : ''}`}${xs.length ? `${yen(Math.min(...xs.map(price)))}〜${yen(Math.max(...xs.map(price)))}` : ''}</span>
      ${young ? `<select id="ysx-${k}" data-c="ysx" aria-label="牡牝">${[['all', '牡牝とも'], ['M', '牡だけ'], ['F', '牝だけ']].map(([v, l]) => `<option value="${v}"${sx === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}
      <select id="${young ? 'ysort' : 'mssort'}-${k}" data-c="${young ? 'ysort' : 'mssort'}" aria-label="並び替え">${sorts.map(([v, l]) => `<option value="${v}"${sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : '';
  const more = left > 0 ? `<li class="mk-more"><button class="btn" type="button" id="lotmore-${k}" data-a="lotmore" data-k="${k}">さらに${Math.min(LOT_PAGE, left)}頭を見る（あと${left}頭）</button></li>` : '';
  const none = lots.length && !xs.length ? `<li class="muted" style="padding:12px 0">この条件の馬はいません（牡牝ともにすると${lots.length}頭）。</li>` : '';
  return { bar, rows: none + xs.slice(0, show).map(row).join('') + more, n: xs.length };
}
// 「さらに見る」: そのセールの見せる頭数を LOT_PAGE 増やす（閉じたセールの分は消す。押したセールは、記録のない古いセーブの売れ残りでも残す）
function lotMore(k) {
  const open = new Set(salesOpen().map(r => r.k)), show = {};
  for (const [x, n] of Object.entries(S.ui.lotShow || {})) if (open.has(x) || x === k) show[x] = n;
  show[k] = Math.max(LOT_PAGE, show[k] || 0) + LOT_PAGE; S.ui.lotShow = show;
}

function marketView() {
  if (saleStock()) save();   // 今週のセールの上場馬は、はじめて見るときに作る
  const dsort = DSORT.some(([k]) => k === S.ui.dmSort) ? S.ui.dmSort : 'high';
  const dkey = { high: m => -m.price, low: m => m.price, pot: m => -overall(m), bv: m => -ovOf(ebvOf(m).v), young: m => -m.by };
  const meisinNow = rvAll().filter(h => REAL[h.id] && h.stock === 'mare' && h.st === 'mare'), meisinLater = DAMS.filter(d => MEISIN_26[d.id] && MEISIN_26[d.id][0] === 'race' && !rvGet(d.id) && !S.horses[d.id] && !(S.rv && (S.rv.mo || []).includes(d.id))).length;   // 群れの名牝（herd.js）
  const shop = meisinShop(), mares = shop.filter(d => !S.horses[d.id]).sort((a, b) => dkey[dsort](a) - dkey[dsort](b) || b.price - a.price);
  const yRow = h => {
    const s = H(h.si), m = H(h.da), a = ageOf(h), dmNm = m ? m.nm : h.dam ? h.dam.nm : '—', dsNm = H(m ? m.si : h.dam && h.dam.si)?.nm;
    return `<li class="mk"><div class="mk-main">
      <div class="ttl"><button class="linkish" type="button" data-a="mkinfo" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="small muted">${h.sx === 'M' ? '牡' : '牝'}${a <= 0 ? '・当歳' : a} ・ ${esc(h.coat)}</span>${m && m.stock === 'mare' ? '<span class="chip gold">名牝の仔</span>' : ''}</div>
      <span class="mk-ped">父 <b>${esc(s.nm)}</b> × 母 <b>${esc(dmNm)}</b>${dsNm ? `<span class="small muted">（母父 ${esc(dsNm)}）</span>` : ''}</span>
      <span class="small muted">${esc(lineName(lineOf(s.id)))} ・ 見立て <span class="stars">${stars(h.ev)}</span> ・ ${distHint(h.d)} ・ ${h.st === 'train' ? '今年6月にデビュー可' : a <= 0 ? '再来年1月に入厩' : '来年1月に入厩'}</span></div>
      <div class="mk-buy"><b class="price">${yen(h.price)}</b><button class="btn primary sm" type="button" data-a="buyYoung" data-id="${h.id}" data-arm="購入を確定" ${S.money < h.price ? 'disabled' : ''}>購入</button></div></li>`;
  };
  // 今週のセールごとにまとめる（前の版のセーブの売れ残りはセールの記録がない）
  const groups = [...new Set(S.market.filter(h => !h.ovs).map(h => SALE_OF_MK[h.sale] || null))];   // 海外のセールの上場馬は ovsSaleView（ovssale.js）
  const youngHtml = groups.map(s => {
    const g = S.market.filter(h => (SALE_OF_MK[h.sale] || null) === s), old = g.some(h => h.old) ? '前の版のセーブから残っていた売れ残りです（今週まで買えます）。' : '';
    const L = lotView(s ? s.k : '-', g, h => h.price, yRow, 'young');
    return `<h2 class="sec">${s ? esc(s.nm) : '若駒セール'}<small>${old}${s ? `${saleDays(s)}・${saleWhat(s)}${s.k === 'select' ? '（良血。いま繁殖している名牝の仔も出る）' : ''}。残り${g.length}頭。${saleRealText(s)}の値段に合わせています` : ''}</small></h2>${L.bar}<ul class="mk-list">${s ? consMarketRows(s.k) : ''}${L.rows}</ul>`;
  }).join('');
  const mRows = mares.map(m => `<li class="mk"><div class="mk-main">
      <div class="ttl"><button class="linkish" type="button" data-a="horse" data-id="${m.id}"><b>${esc(m.nm)}</b></button><span class="small muted">${m.by}年生</span></div>
      ${famLine(m)}
      <span class="mk-note">${esc(m.note)}</span>
      <span class="mk-grades">${STATS.map((k, i) => `<span>${STAT_JP[k]}<i class="lt ${letter(m.g[i])}">${letter(m.g[i])}</i></span>`).join('')}<span>${m.t >= -0.15 ? '芝' : 'ダ'}${m.d}m</span><span>繁殖評価<i class="lt ${bvGrade(ebvOf(m).v)}">${bvGrade(ebvOf(m).v)}</i></span></span></div>
      <div class="mk-buy"><b class="price">${yen(m.price)}</b><button class="btn primary sm" type="button" data-a="buyMare" data-id="${m.id}" data-arm="購入を確定" ${S.money < m.price ? 'disabled' : ''}>迎える</button></div></li>`).join('');
  return `${narMode() ? actView() : ''}${saleNowView()}${consPlanView()}${youngHtml}${mareSaleView()}${ovsSaleView()}${narMode() ? '' : actView()}${saleCalView()}${saleLogView()}
    <h2 class="sec">名牝<small>時代を越えて迎えられる実在の名牝・名繁殖（${shop.length}頭）。各馬1頭限り。2026年に足した${shop.filter(m => m.era).length}頭は、能力を競走成績から決まった式で、値段を能力から決めています。2026年に繁殖している名牝はライバルの世界の繁殖牝馬で、いま${meisinNow.length}頭をライバルのタブから同じ値段で迎えられます${meisinLater ? `（まだ走っている${meisinLater}頭は引退すると加わります）` : ''}</small></h2>
    ${mares.length ? `<div class="filters"><span class="small muted">残り${mares.length}頭 ・ ${yen(Math.min(...mares.map(m => m.price)))}〜${yen(Math.max(...mares.map(m => m.price)))}</span>
      <select id="dmsort" data-c="dmsort" aria-label="並び替え">${DSORT.map(([k, l]) => `<option value="${k}"${dsort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
    <ul class="mk-list">${mRows || '<li class="muted" style="padding:12px 0">すべての名牝を迎えました。</li>'}</ul>`;
}

const MSORT = [['high', '値段の高い順'], ['low', '値段の安い順'], ['bv', '繁殖評価の高い順'], ['young', '若い順']];
// 繁殖牝馬の血統の1行: 父 × 母（母父）
const famLine = m => { const d = H(m.da), ds = d && H(d.si); return `<span class="mk-ped">父 <b>${esc(H(m.si)?.nm || '—')}</b> × 母 <b>${esc(d ? d.nm : '—')}</b>${ds ? `<span class="small muted">（母父 ${esc(ds.nm)}）</span>` : ''}</span>`; };
const recText = r => r.n ? `${r.n}戦${r.w}勝${r.gw ? `・重賞${r.gw}勝` : ''}${r.g1 ? `・G1 ${r.g1}勝` : ''}` : '未出走';

// 繁殖牝馬1頭の行（セールとライバルのタブで使う）
function mareRow(m, price) {
  const e = ebvOf(m), pg = m.preg && H(m.preg.si);
  return `<li class="mk"><div class="mk-main">
      <div class="ttl"><button class="linkish" type="button" data-a="horse" data-id="${m.id}"><b>${esc(m.nm)}</b></button><span class="small muted">牝${ageOf(m)}</span>${m.sale === 1 ? '' : '<span class="chip">元ライバル</span>'}${(m.titles || []).slice(-2).map(t => `<span class="chip gold">${esc(t)}</span>`).join('')}</div>
      ${famLine(m)}
      <span class="mk-note">${recText(m.r)} ・ ${pg ? `受胎（父 ${esc(pg.nm)}、${m.preg.due}年${pregFm(m.preg)}月に出産予定）` : '空胎'}</span>
      <span class="mk-grades">${STATS.map((k, i) => `<span>${STAT_JP[k]}<i class="lt ${letter(m.g[i])}">${letter(m.g[i])}</i></span>`).join('')}<span>${m.t >= -0.15 ? '芝' : 'ダ'}${m.d}m</span><span>繁殖評価<i class="lt ${bvGrade(e.v)}">${bvGrade(e.v)}</i></span></span></div>
      <div class="mk-buy"><b class="price">${yen(price)}</b><button class="btn primary sm" type="button" data-a="buySale" data-id="${m.id}" data-arm="購入を確定" ${S.money < price ? 'disabled' : ''}>購入</button></div></li>`;
}

// 繁殖牝馬セール（開いている週だけ。sales.js の SALES）
function mareSaleView() {
  const ms = S.mareSale;
  if (!ms || ms.closed) return '';
  const s = SALE_BY[ms.k] || SALE_BY.js, lots = saleLots(), st = saleStats(lots), L = lotView(ms.k, lots, salePrice, m => mareRow(m, salePrice(m)), 'mare');
  const who = ms.real ? `実際の${ms.real.slice(0, 4)}年${+ms.real.slice(5, 7)}月${+ms.real.slice(8)}日のジェイエス繁殖馬セールの上場馬（名前・血統・年齢・戦績・受胎・落札額は実際、主取の馬は相場の値段）` : '名前のない繁殖牝馬と、引退したライバルの牝馬';
  return `<h2 class="sec">${esc(s.nm)}<small>${ms.old ? '前の版のセーブから残っていた売れ残りです（今週まで買えます）。' : `${saleDays(s)}・今週かぎり。`}${who}。受胎馬は${S.month >= 3 ? '来春' : 'この春'}に仔が生まれます</small></h2>
    ${lots.length ? `<p class="small muted" style="margin:0 0 6px">残り${st.n}頭 ・ 中間 ${yen(st.med)} ・ 最高 ${yen(st.max)} ・ 最低 ${yen(st.min)}${ms.real ? '' : `（${saleRealText(s)}）`}</p>${L.bar}
      <ul class="mk-list">${consMarketRows(ms.k)}${L.rows}</ul>` : `${consMarketRows(ms.k) ? `<ul class="mk-list">${consMarketRows(ms.k)}</ul>` : ''}<p class="muted">上場馬はすべて買いました。</p>`}`;
}

// 実際のセールの成績の1行（r: [上場, 売却, 中間, 平均, 最高]。万円・税別）
const realLine = r => `上場${r[0].toLocaleString()}頭・売却${r[1].toLocaleString()}頭${r[2] ? `・中間${yen(r[2])}` : ''}・平均${yen(r[3])}・最高${yen(r[4])}`;
const saleRealText = s => `実際の2026年は${s.mare ? realLine(MSALE[s.mare].real) : s.mk.map(k => (s.mk.length > 1 ? (MK[k].age ? '1歳 ' : '当歳 ') : '') + realLine(MK[k].real)).join('／')}`;
// 実際の上場頭数と平均（日程の表）
function realShort(s) {
  if (s.ovs) return `${s.ovs.ctry}・${s.ovs.yr || 2025}年 上場${s.ovs.lots[0].toLocaleString()}頭・中央値 ${CUR_SIGN[s.ovs.cur] || ''}${s.ovs.med.toLocaleString()}${s.ovs.gns ? 'ギニー' : ''}`;   // 海外のセール（イースターは2026年）
  const rs = s.mare ? [MSALE[s.mare].real] : s.mk.map(k => MK[k].real), n = rs.reduce((a, r) => a + r[0], 0), sold = rs.reduce((a, r) => a + r[1], 0);
  return `上場${n.toLocaleString()}頭・平均${yen(Math.round(rs.reduce((a, r) => a + r[1] * r[3], 0) / sold))}`;
}

// 今週のセール（開いていなければ次のセール）
function saleNowView() {
  const open = salesOpen();
  if (open.length) return `<ul class="notes-bar">${open.map(r => { const s = SALE_BY[r.k]; return `<li><span class="chip gold">開催中</span><span><b>${esc(s.nm)}</b>（${saleDays(s)}・${saleWhat(s)}・上場${r.n}頭）。今週を過ぎると、買われなかった馬はほかの買い手が落札するか主取になり、もう買えません</span></li>`; }).join('')}</ul>`;
  const nx = upcomingSales(1)[0];
  return nx ? `<ul class="notes-bar"><li><span class="chip">市場</span><span>今週はセールがありません。次は${nx.y !== S.year ? `${nx.y}年` : ''}${weekLabel(nx.s.wk)}の<b>${esc(nx.s.nm)}</b>（${saleDays(nx.s)}・${saleWhat(nx.s)}）で、あと${nx.w - absWeek()}週です</span></li></ul>` : '';
}

// これから1年のセールの日程
function saleCalView() {
  const now = absWeek(), open = salesOpen(), nOf = (s, w) => { const r = w === now && open.find(x => x.k === s.k); return r ? r.n : saleSize(s); };   // 開いているセールは並んだ頭数
  const rows = upcomingSales().map(({ s, w, y }) => `<tr${w === now ? ' class="me"' : ''}><td>${y !== S.year ? `${y}年` : ''}${weekLabel(s.wk)}</td><td>${w === now ? '今週' : `あと${w - now}週`}</td><td>${saleDays(s)}</td><td>${esc(s.nm)}</td><td>${saleWhat(s)}</td><td class="n">${nOf(s, w)}頭</td><td class="small muted">${realShort(s)}</td></tr>`).join('');
  return `<h2 class="sec">セールの日程<small>実際の2026年の日程の週に毎年開きます。買えるのはその週だけで、買われなかった馬はほかの買い手が落札するか主取になります。上場はゲームの頭数で、値段は実際のセールの成績（税別）に合わせています</small></h2>
    <div class="tbl-wrap"><table class="tb"><thead><tr><th>週</th><th></th><th>日程</th><th>セール</th><th>馬</th><th>上場</th><th>実際（2026年）</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// 終わったセールの結果（新しい順）
function saleLogView() {
  const L = S.saleLog || [];
  return L.length ? `<h2 class="sec">セールの結果<small>終わったセール（新しい順）</small></h2><ul class="notes-bar">${L.map(e => `<li><span class="chip">${e.y}年${weekLabel(e.wk)}</span><span>${saleSummary(e)}</span></li>`).join('')}</ul>` : '';
}
