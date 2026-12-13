// ライバルのタブ: 名前のある架空の競走馬を、世代ごとに獲得賞金の順で。引退したG1馬は殿堂に残す。地方・海外の馬（world.js）は地域ごとの一覧
'use strict';

function rivalView() {
  if (!S.rv) return `<h2 class="sec">ライバル</h2><p class="muted">ライバルの世界がまだありません。</p>`;
  const ages = [...new Set(rvActive().map(h => ageOf(h)))].sort((a, b) => a - b), rgs = Object.keys(RG).filter(rg => rgActive(rg).length);
  const sel = S.ui.rvAge && (S.ui.rvAge === 'hall' || S.ui.rvAge === 'stud' || rgs.includes(S.ui.rvAge) || ages.includes(+S.ui.rvAge)) ? S.ui.rvAge : String(ages.includes(3) ? 3 : ages[0]);
  const chips = [...ages.map(a => [String(a), `${a}歳`]), ...rgs.map(rg => [rg, RG[rg].nm]), ['stud', '種牡馬・繁殖'], ['hall', '殿堂']].map(([k, l]) => `<button class="fchip" type="button" data-a="rvage" data-v="${k}" aria-pressed="${sel === k}">${l}</button>`).join('');
  let body;
  if (sel === 'hall') {
    const hall = [...S.rv.hall].reverse();
    body = hall.length ? `<ul class="notes">${hall.map(e => { const [, by, n, w, g1, titles] = e; return `<li><b>${esc(rvHallName(e))}</b>（${by}年生${e[7] ? `・${esc(e[7])}` : ''}）${n}戦${w}勝・G1 ${g1}勝 ${titles.map(t => `<span class="chip gold">${esc(t)}</span>`).join(' ')}</li>`; }).join('')}</ul>`
      : '<p class="muted">引退したG1馬はまだいません。</p>';
    // 惜しかった馬: G1 を勝たずに引退した JRA の馬のうち、G1 で2着・3着の多かった馬（rivals.js の rvRetire。新しい順に30頭まで見せる）
    const near = [...(S.rv.near || [])].reverse().slice(0, 30);
    if (near.length) body += `<h3 class="sec">G1 に届かなかった馬</h3><p class="small muted" style="margin:0 0 6px">G1 を勝たずに引退した馬のうち、G1 で2着・3着が${RV.nearMin}回以上の馬（新しい順）。</p><ul class="notes">${near.map(e => {
      const [nm, by, n, w, p2, p3, best, rn, tdn, age] = e;
      return `<li><b>${esc(S.ui.realNm && rn ? rn : nm)}</b>（${by}年生・${age}歳で引退${tdn ? `・屈腱炎${tdn}回` : ''}）${n}戦${w}勝・G1 2着${p2}回・3着${p3}回 ${best.map(t => `<span class="chip">${esc(t)}</span>`).join(' ')}</li>`;
    }).join('')}</ul>`;
  } else if (RG[sel]) {
    // 地方・海外の現役: 所属・厩舎・馬主は地元の人。重賞は交流重賞・海外の格付けレース、地元は地元の重賞
    // 地方は地区（南関東・門別・ほかの地方）で分け、獲得賞金の上位から RV_SHOW 頭ずつ（南関東と門別の名前のある地元の馬は千頭を超える。narrival.js）
    let list = rgActive(sel), sub = '';
    if (sel === 'nar') {
      const ks = [['南関東', '南関東'], ['北海道', '門別'], ['他', 'ほかの地方']], cOf = h => nrCirc(h) || '他', k = ks.some(x => x[0] === S.ui.rvNar) ? S.ui.rvNar : '南関東';
      sub = `<div class="filters" role="group" aria-label="地区">${ks.map(([v, l]) => `<button class="fchip" type="button" data-a="rvnar" data-v="${v}" aria-pressed="${k === v}">${l}（${list.filter(h => cOf(h) === v).length}頭）</button>`).join('')}</div>`;
      list = list.filter(h => cOf(h) === k);
    }
    list.sort((a, b) => b.r.e - a.r.e);
    const cap = Math.max(RV_SHOW, S.ui.rvShow || 0), rest = list.length - cap;
    if (rest > 0) list = list.slice(0, cap);
    body = `<p class="small muted" style="margin:0 0 6px">交流重賞・海外の大レース（とジャパンCなどの外国馬の枠）は JRA の馬と同じ計算で走り、地元のふだんのレースは、南関東と門別の馬は自分の馬と同じ番組と格付けで走り（自分の馬のいないレースは着順を軽く決めます）、ほかの地方と海外の馬は週ごとに軽く決めています。最初の世代は2026年に${sel === 'nar' ? '交流重賞を走った実際の地方馬' : '海外の大レースを走った実際の外国馬'}が型です${sel === 'hk' ? '（香港の馬は去勢されていて、引退すると世界を去ります）' : ''}。</p>${sub}
      <div class="tbl-wrap"><table class="tb"><thead><tr><th></th><th>馬名</th><th>性齢</th><th>父・母父</th><th>所属・厩舎</th><th>馬主</th><th>戦績</th><th>重賞</th><th>地元の重賞</th><th title="レーティング（ポンド。過去1年に得た最高値）">R</th><th>獲得賞金</th><th>前走</th></tr></thead><tbody>${list.map(h => {
      const s = H(h.si), ds = H((H(h.da) || {}).si), last = h.hist[0], p = rgPeople(h);
      return `<tr><td>${silkSvg(p.ow.silk, 18)}</td><td><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button>${h.r.g1 ? ` <span class="chip gold">G1 ${h.r.g1}勝</span>` : ''}</td><td>${h.sx === 'F' ? '牝' : h.gel ? 'セ' : '牡'}${ageOf(h)}</td><td>${s ? esc(s.nm) : '—'}<br><small class="muted">母父 ${ds ? esc(ds.nm) : '—'}</small></td>
        <td class="small">${esc(p.lab)} ${esc(p.tr)}${nrCirc(h) ? `<br><span class="muted">${esc(nrGradeShort(h))}</span>` : ''}</td><td class="small">${esc(p.ow.nm)}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="n">${h.r.gw || ''}</td><td class="n">${h.lg || ''}</td><td class="n">${rtShort(h)}</td><td class="n">${yen(h.r.e)}</td><td class="small">${last ? `${esc(last[2])} ${posText(last[4])}` : '—'}</td></tr>`;
    }).join('')}</tbody></table></div>${rest > 0 ? `<p style="margin:6px 0"><button class="btn sm" type="button" data-a="rvmore">さらに${Math.min(RV_SHOW, rest)}頭を見る（あと${rest}頭）</button></p>` : ''}${rgRetired(sel)}`;
  } else {
    const list = sel === 'stud' ? rvAll().filter(h => (h.st === 'stud' || h.st === 'mare') && rgHomeJP(h)) : rvActive().filter(h => String(ageOf(h)) === sel);
    list.sort((a, b) => b.r.e - a.r.e);
    // 現役は厩舎と馬主、引退した種牡馬・繁殖牝馬は種付け料と値段（繁殖牝馬は迎えられる）。地方の種牡馬・繁殖牝馬は所属を添える
    if (!list.length) body = '<p class="muted">ライバルが引退すると、種牡馬と繁殖牝馬になってここに並びます（繁殖牝馬は迎えられます）。まだいません。</p>';
    else body = `<div class="tbl-wrap"><table class="tb"><thead><tr><th></th><th>馬名</th><th>性齢</th><th>父・母父</th><th>厩舎</th><th>馬主</th><th>戦績</th><th>重賞</th>${sel === 'stud' ? '' : '<th title="レーティング（ポンド。過去1年に得た最高値）">R</th>'}<th>獲得賞金</th><th>${sel === 'stud' ? '種付け料・値段' : '前走'}</th></tr></thead><tbody>${list.map(h => {
      const s = H(h.si), ds = H((H(h.da) || {}).si), last = h.hist[0];
      const p = h.st === 'mare' ? salePrice(h) : 0, lp = h.rg || h.imp ? rgPeople(h) : null;   // 輸入した種牡馬（rivals.js の RV_STUD.imp）は走っていた国の人
      const st = sel === 'stud' ? (h.st === 'stud' ? `種牡馬 ・ 種付け料 ${yen(h.fee)}` : `繁殖牝馬 ${h.preg ? `（受胎 父${esc(H(h.preg.si)?.nm || '—')}）` : ''}<button class="btn primary sm" type="button" data-a="buySale" data-id="${h.id}" data-arm="購入を確定" ${S.money < p ? 'disabled' : ''}>${yen(p)}で迎える</button>`) : last ? `${esc(last[2])} ${posText(last[4])}` : '—';
      return `<tr><td>${silkSvg(lp ? lp.ow.silk : rvSilk(h), 18)}</td><td><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button>${h.r.g1 ? ` <span class="chip gold">G1 ${h.r.g1}勝</span>` : ''}</td><td>${h.sx === 'F' ? '牝' : h.gel ? 'セ' : '牡'}${ageOf(h)}</td><td>${s ? esc(s.nm) : '—'}<br><small class="muted">母父 ${ds ? esc(ds.nm) : '—'}</small></td>
        <td class="small">${h.st === 'train' ? (t => `${t.blk === '栗東' ? '栗' : '美'} ${esc(t.ab)}`)(rvTrainer(h)) : lp ? `${esc(RG[h.rg || h.imp].nm)}・${esc(lp.lab)}` : '—'}</td><td class="small">${esc(lp ? lp.ow.nm : ownerOf(h).nm)}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="n">${h.r.gw || ''}</td>${sel === 'stud' ? '' : `<td class="n">${rtShort(h)}</td>`}<td class="n">${yen(h.r.e)}</td><td class="small">${st}</td></tr>`;
    }).join('')}</tbody></table></div>`;
  }
  const n = rvActive().length, nl = rgActive().length;
  return `<h2 class="sec">ライバル<small>名前のある架空の競走馬（JRA の現役${n}頭${nl ? `・地方と海外の現役${nl}頭` : ''}）。自分の馬と同じ規則でレースを選んで走り、年を取って引退します。最初の世代は2026年の実際の馬を型にしています（名前は付け直しています。系譜タブの「実名で表示」で実際の名前に）。馬名を押すと血統表と戦績が見られます</small></h2>
    <div class="filters" role="group" aria-label="世代">${chips}</div>${body}`;
}

// 地域の引退した種牡馬・繁殖牝馬（海外の繁殖牝馬は輸入の費用を足して迎えられる。地方の馬は「種牡馬・繁殖」の一覧にも出る）。
// 米国・欧州の種牡馬は種付けの一覧の海外の種牡馬（world.js の rgOvsStud）で、現地の通貨の種付け料と送る費用。豪州・中東・韓国の種牡馬は日本からは付けられない
function rgRetired(rg) {
  const list = rgAll(rg).filter(h => h.st === 'stud' || h.st === 'mare').sort((a, b) => b.r.e - a.r.e);
  if (!list.length) return RG[rg].studs ? '<p class="small muted" style="margin:8px 0 0">引退した種牡馬・繁殖牝馬はまだいません。</p>' : '';
  return `<h3 style="margin:12px 0 4px">引退した種牡馬・繁殖牝馬</h3><div class="tbl-wrap"><table class="tb"><thead><tr><th>馬名</th><th>性齢</th><th>父</th><th>所属</th><th>戦績</th><th>種付け料・値段</th></tr></thead><tbody>${list.map(h => {
    const s = H(h.si), imp = importCost(h), p = h.st === 'mare' ? salePrice(h) + imp : 0;
    const st = h.st === 'stud' ? `種牡馬 ・ ${rgHomeJP(h) ? `種付け料 ${yen(h.fee)}` : rgOvsStud(h) ? `${esc(h.blk)}で供用 ・ 種付け料 ${ovsFeeText(h)}（${yen(feeOf(h))}）<br><small class="muted">牝馬を送って付けられます（送る費用 ${yen(ovsTrip(h))}）</small>` : `${esc(h.blk)}で供用（日本からは付けられません）`}`
      : `繁殖牝馬 <button class="btn primary sm" type="button" data-a="buySale" data-id="${h.id}" data-arm="購入を確定" ${S.money < p ? 'disabled' : ''}>${yen(p)}で${imp ? '輸入して' : ''}迎える</button>${imp ? `<br><small class="muted">うち輸入の費用 ${yen(imp)}</small>` : ''}`;
    return `<tr><td><button class="linkish" type="button" data-a="horse" data-id="${h.id}"><b>${esc(h.nm)}</b></button>${h.r.g1 ? ` <span class="chip gold">G1 ${h.r.g1}勝</span>` : ''}</td><td>${h.sx === 'F' ? '牝' : '牡'}${ageOf(h)}</td><td>${s ? esc(s.nm) : '—'}</td><td class="small">${esc(h.blk)}</td><td class="n">${h.r.n}戦${h.r.w}勝</td><td class="small">${st}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
