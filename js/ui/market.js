// 市場タブ
'use strict';

const DSORT = [['high', '値段の高い順'], ['low', '値段の安い順'], ['pot', '能力の高い順'], ['bv', '繁殖評価の高い順'], ['young', '新しい順']];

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
    return `<h2 class="sec">${s ? esc(s.nm) : '若駒セール'}<small>${old}${s ? `${saleDays(s)}・${saleWhat(s)}${s.k === 'select' ? '（良血。いま繁殖している名牝の仔も出る）' : ''}。${saleRealText(s)}の値段に合わせています` : ''}</small></h2><ul class="mk-list">${s ? consMarketRows(s.k) : ''}${g.map(yRow).join('')}</ul>`;
  }).join('');
  const mRows = mares.map(m => `<li class="mk"><div class="mk-main">
      <div class="ttl"><button class="linkish" type="button" data-a="horse" data-id="${m.id}"><b>${esc(m.nm)}</b></button><span class="small muted">${m.by}年生</span></div>
      ${famLine(m)}
      <span class="mk-note">${esc(m.note)}</span>
      <span class="mk-grades">${STATS.map((k, i) => `<span>${STAT_JP[k]}<i class="lt ${letter(m.g[i])}">${letter(m.g[i])}</i></span>`).join('')}<span>${m.t >= -0.15 ? '芝' : 'ダ'}${m.d}m</span><span>繁殖評価<i class="lt ${bvGrade(ebvOf(m).v)}">${bvGrade(ebvOf(m).v)}</i></span></span></div>
      <div class="mk-buy"><b class="price">${yen(m.price)}</b><button class="btn primary sm" type="button" data-a="buyMare" data-id="${m.id}" data-arm="購入を確定" ${S.money < m.price ? 'disabled' : ''}>迎える</button></div></li>`).join('');
  return `${saleNowView()}${consPlanView()}${youngHtml}${mareSaleView()}${ovsSaleView()}${saleCalView()}${saleLogView()}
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
  const ms = S.mareSale, sort = MSORT.some(([k]) => k === S.ui.msSort) ? S.ui.msSort : 'high';
  if (!ms || ms.closed) return '';
  const s = SALE_BY[ms.k] || SALE_BY.js, key = { high: m => -salePrice(m), low: m => salePrice(m), bv: m => -ovOf(ebvOf(m).v), young: m => -m.by };
  const lots = saleLots().sort((a, b) => key[sort](a) - key[sort](b) || salePrice(b) - salePrice(a)), st = saleStats(lots);
  const who = ms.real ? `実際の${ms.real.slice(0, 4)}年${+ms.real.slice(5, 7)}月${+ms.real.slice(8)}日のジェイエス繁殖馬セールの上場馬（名前・血統・年齢・戦績・受胎・落札額は実際、主取の馬は相場の値段）` : '名前のない繁殖牝馬と、引退したライバルの牝馬';
  return `<h2 class="sec">${esc(s.nm)}<small>${ms.old ? '前の版のセーブから残っていた売れ残りです（今週まで買えます）。' : `${saleDays(s)}・今週かぎり。`}${who}。受胎馬は${S.month >= 3 ? '来春' : 'この春'}に仔が生まれます</small></h2>
    ${lots.length ? `<div class="filters"><span class="small muted">残り${st.n}頭 ・ 中間 ${yen(st.med)} ・ 最高 ${yen(st.max)} ・ 最低 ${yen(st.min)}${ms.real ? '' : `（${saleRealText(s)}）`}</span>
      <select id="mssort" data-c="mssort" aria-label="並び替え">${MSORT.map(([k, l]) => `<option value="${k}"${sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <ul class="mk-list">${consMarketRows(ms.k)}${lots.map(m => mareRow(m, salePrice(m))).join('')}</ul>` : `${consMarketRows(ms.k) ? `<ul class="mk-list">${consMarketRows(ms.k)}</ul>` : ''}<p class="muted">上場馬はすべて買いました。</p>`}`;
}

// 実際のセールの成績の1行（r: [上場, 売却, 中間, 平均, 最高]。万円・税別）
const realLine = r => `上場${r[0].toLocaleString()}頭・売却${r[1].toLocaleString()}頭${r[2] ? `・中間${yen(r[2])}` : ''}・平均${yen(r[3])}・最高${yen(r[4])}`;
const saleRealText = s => `実際の2026年は${s.mare ? realLine(MSALE[s.mare].real) : s.mk.map(k => (s.mk.length > 1 ? (MK[k].age ? '1歳 ' : '当歳 ') : '') + realLine(MK[k].real)).join('／')}`;
// 実際の上場頭数と平均（日程の表）
function realShort(s) {
  if (s.ovs) return `${s.ovs.ctry}・2025年の中央値 ${CUR_SIGN[s.ovs.cur] || ''}${s.ovs.med.toLocaleString()}${s.ovs.gns ? 'ギニー' : ''}`;   // 海外のセール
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
