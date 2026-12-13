// セールへの上場（自分の馬を国内のセールに出す。js/core/consign.js）の画面: 上場のシート、牧場の一覧のボタン、市場の上場馬と予定
'use strict';

// 上場を考えられる馬（状態だけで決める。出せるセールと審査はシートで）
// （現役馬は、未出走の2歳で申し込めるセールがあるときか、申し込んであるときだけ）
const consCan = h => h && S.horses[h.id] === h && (h.st === 'young' || h.st === 'mare' || (h.st === 'train' && ageOf(h) === 2 && !h.r.n && (consOf(h).length > 0 || consOpts(h).length > 0)));
// 申し込みの1行の文字（セール名・日程・最低落札価格）
const consLine = c => { const s = SALE_BY[c.k]; return `${esc(s.nm)}（${c.y !== S.year ? `${c.y}年` : ''}${saleDays(s)}・${c.w <= absWeek() ? '今週' : `あと${c.w - absWeek()}週`}）・最低落札価格 ${c.rsv ? yen(c.rsv) : 'なし'}`; };
// 牧場の一覧と詳細シートの印
const consChip = h => consOf(h).length ? `<span class="chip gold" title="${consOf(h).map(c => SALE_BY[c.k].nm).join('・')}">上場予定 ${esc(SALE_BY[consOf(h)[0].k].nm)}</span>` : '';

// back: 馬の詳細シートから開いた（閉じるとそのシートに戻る）。省くと、いま開いている上場のシートの印のまま（申し込んだあとの描き直し）
function showConsign(id, back = !!$('#modal .sheet[data-cback="1"]')) {
  const h = S.horses[id]; if (!h) { if (modalOn) closeModal(); return; }
  showModal(consignSheet(h).replace('<div class="sheet"', `<div class="sheet" data-cback="${back ? 1 : 0}"`), back ? () => { showHorse(id); return 'keep'; } : null);
}

function consignSheet(h) {
  const now = absWeek(), opts = consOpts(h), ok = opts.filter(o => o.ok && !o.on), no = opts.filter(o => !o.ok), q = quickPrice(h);
  const fees = (s, mk, re) => {
    const c = CONS[s.k], [br, bm] = consPick(c.bo, mk);
    return `上場料 ${yen(consEntry(s, re))}${re ? '（再上場）' : ''}・販売手数料 落札額の${Math.round(consPick(c.com, mk) * 1000) / 10}%・主取の手数料 最低落札価格の${Math.round(br * 1000) / 10}%${bm ? `（${yen(bm)}から）` : ''}・取り下げの違約金 ${c.wd ? yen(c.wd) : 'なし'}（手数料は消費税10%を足す）${c.guess ? '。ジェイエスの決まりは見つからなかったので、HBAのセールにならった' : ''}`;
  };
  const cur = consOf(h).map(c => {
    const s = SALE_BY[c.k], key = `${c.k}-${c.y}`, p = consPrice(h, c.mk), chance = consChance(s, p, c.rsv, h.boN, consFloor(s, c.mk), consCap(c.mk));
    const open = c.w === now;
    return `<li class="mk"><div class="mk-main"><div class="ttl"><b>${esc(s.nm)}</b><span class="chip gold">申し込み済み</span></div>
      <span class="small muted">${consLine(c)} ・ いまの相場の見込み ${yen(p)}（売れる見込み ${Math.round(chance * 100)}%）</span>
      <span class="small muted">${fees(s, c.mk)}</span></div>
      <div class="mk-buy"><label class="small muted">最低落札価格（万円） <input id="cr-${key}" class="cons-in" type="number" min="0"${c.mk ? ` max="${consCap(c.mk)}"` : ""} step="10" value="${c.rsv}" inputmode="numeric"></label>
      <span><button class="btn sm" type="button" data-a="consrsv" data-id="${h.id}" data-k="${c.k}" data-y="${c.y}">変える</button>
      ${open ? '' : `<button class="btn sm" type="button" data-a="conscancel" data-id="${h.id}" data-k="${c.k}" data-y="${c.y}" data-arm="${CONS[c.k].wd ? `違約金${yen(CONS[c.k].wd)}で` : ''}取り下げを確定">取り下げ</button>`}</span></div></li>`;
  }).join('');
  const rows = ok.map(o => {
    const s = o.s, key = `${s.k}-${o.y}`, p = consPrice(h, o.mk), r0 = consRsv0(s, p, o.mk), fl = consFloor(s, o.mk);
    const left = o.dl.w - now;
    return `<li class="mk"><div class="mk-main"><div class="ttl"><b>${esc(s.nm)}</b><span class="small muted">${o.y !== S.year ? `${o.y}年` : ''}${saleDays(s)}・${o.mk ? (MK[o.mk].age >= 2 ? '2歳' : MK[o.mk].age ? '1歳' : '当歳') : '繁殖牝馬'}</span>${left <= 1 ? `<span class="chip warn">締切${left ? '来週' : '今週'}</span>` : ''}</div>
      <span class="small">相場の見込み <b>${yen(p)}</b> ・ 申込の締切 ${o.dl.y !== S.year ? `${o.dl.y}年` : ''}${mdLabel(o.dl.md)}（${left ? `あと${left}週` : '今週'}）</span>
      <span class="small muted">${fees(s, o.mk, o.re)}。開始価格 ${yen(fl)}から。最低落札価格を目安の ${yen(r0)} にすると、売れる見込みは実際の売却率（${Math.round(s.rate * 100)}%）ほどで、落札の平均は相場ほど${o.mk ? `（最低落札価格は${yen(consCap(o.mk))}まで。このセールの値段の上限）` : ""}</span></div>
      <div class="mk-buy"><label class="small muted">最低落札価格（万円） <input id="cr-${key}" class="cons-in" type="number" min="0"${o.mk ? ` max="${consCap(o.mk)}"` : ""} step="10" value="${r0}" inputmode="numeric"></label>
      <button class="btn primary sm" type="button" data-a="consign" data-id="${h.id}" data-k="${s.k}" data-y="${o.y}" data-arm="上場料${yen(consEntry(s, o.re))}で申し込む" ${S.money < consEntry(s, o.re) ? 'disabled' : ''}>${o.re ? '再上場する' : '申し込む'}</button></div></li>`;
  }).join('');
  const why = no.length ? `<p class="small muted" style="margin:6px 0 0">出せないセール：${no.map(o => `${esc(o.s.nm)}（${esc(o.why)}）`).join('・')}</p>` : '';
  const none = !ok.length && !cur ? `<p class="muted" style="margin:0">いま申し込めるセールはありません（締切を過ぎたか、この馬の年齢のセールがまだ先です）。</p>` : '';
  return `<div class="sheet" role="dialog" aria-label="${esc(h.nm)}の上場">
    <div class="sheet-head"><div style="min-width:0"><p class="eyebrow">セールへの上場 ・ ${h.st === 'mare' ? '繁殖牝馬' : sexAge(h)}</p><h2>${esc(h.nm)}</h2>
      <p class="sub">庭先ですぐ売ると ${yen(q)}（セールより安いが、手数料も待ちもない）${h.boN ? ` ・ これまでに主取${h.boN}回（呼び値が下がります）` : ''}</p></div>
      <button class="x-btn" type="button" data-a="close" aria-label="閉じる">×</button></div>
    <div class="sheet-body">
      ${cur ? `<section><h3>申し込んだセール</h3><ul class="mk-list">${cur}</ul></section>` : ''}
      ${rows ? `<section><h3>申し込めるセール</h3><ul class="mk-list">${rows}</ul>${why}</section>` : why}${none}
      <p class="small muted" style="margin:8px 0 0">セールの週が終わると競りの結果が出ます。最高の呼び値が最低落札価格と開始価格に届けば落札で、落札額から販売手数料と消費税を引いた額が入り、馬はライバルの世界に移ります。届かなければ主取で、主取の手数料を払って牧場に戻ります（同じ年のあとのセールに出せます）。自分の馬を競り落とすことはできません。相場はそのセールのほかの上場馬と同じ式で、見立ての変わる1歳の10月や受胎で変わります。</p>
    </div>
    <div class="sheet-foot"><span class="spacer"></span><button class="btn ghost" type="button" data-a="close">閉じる</button></div>
  </div>`;
}

// 市場: 開いているセール k の自分の上場馬の行
function consMarketRows(k) {
  const hs = consLots(k); if (!hs.length) return '';
  return hs.map(h => {
    const c = consOf(h).find(c => c.k === k && c.y === S.year), s = SALE_BY[k], p = consPrice(h, c.mk), d = H(h.da), sr = H(h.si);
    return `<li class="mk mine"><div class="mk-main"><div class="ttl"><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button><span class="chip gold">あなたの上場馬</span><span class="small muted">${h.st === 'mare' ? `牝${ageOf(h)}` : sexAge(h)}</span></div>
      <span class="mk-ped">父 <b>${esc(sr ? sr.nm : '—')}</b> × 母 <b>${esc(d ? d.nm : h.dam ? h.dam.nm : '—')}</b></span>
      <span class="small muted">相場の見込み ${yen(p)} ・ 最低落札価格 ${c.rsv ? yen(c.rsv) : 'なし'}（売れる見込み ${Math.round(consChance(s, p, c.rsv, h.boN, consFloor(s, c.mk), consCap(c.mk)) * 100)}%）・ 週が終わると結果が出ます</span></div>
      <div class="mk-buy"><button class="btn sm" type="button" data-a="consopen" data-id="${h.id}">最低落札価格</button></div></li>`;
  }).join('');
}
// 市場: これからのセールに申し込んである自分の馬
function consPlanView() {
  const hs = mine().filter(h => h.st !== 'gone' && consOf(h).length); if (!hs.length) return '';
  const rows = hs.flatMap(h => consOf(h).map(c => [c.w, `<li><span class="chip gold">上場予定</span><span><button class="linkish" type="button" data-a="consopen" data-id="${h.id}"><b>${esc(h.nm)}</b></button>：${consLine(c)}</span></li>`]))
    .sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
  return `<h2 class="sec">あなたの上場予定<small>セールの週が終わると結果が出ます。馬の名前を押すと最低落札価格を変えたり、取り下げたりできます</small></h2><ul class="notes-bar">${rows}</ul>`;
}
// 牧場の知らせ: 今週が締切のセールに出せる馬
function consNotes() {
  const now = absWeek(), out = [];
  const due = upcomingSales().filter(({ s, y }) => !s.ovs && CONS[s.k] && !CONS[s.k].no && (s.mare ? [null] : s.mk).some(mk => consDeadline(s, mk, y).w === now));
  if (!due.length) return out;
  const hs = mine().filter(consCan);
  for (const { s, y } of due) {
    const can = hs.filter(h => consOpts(h).some(o => o.s === s && o.y === y && o.ok && !o.on));
    if (can.length) out.push(['市場', `${esc(s.nm)}の申込の締切は今週です。出せる馬：${can.map(h => `<button class="linkish" type="button" data-a="consopen" data-id="${h.id}">${esc(h.nm)}</button>`).join('・')}`]);
  }
  return out;
}
