// レースを探す（出走タブ）。条件の欄と結果の一覧。馬を選ぶと、出られるか・見込み・出られる見込み・今の予定とのつながりと、予定に入れるボタン
'use strict';

const RS_JRA = ['札幌', '函館', '福島', '新潟', '東京', '中山', '中京', '京都', '阪神', '小倉'];
const rsSel = (k, opts, cur, label) => `<label class="pick"><span class="pick-l">${label}</span><select data-c="rs" data-k="${k}">${opts.map(([v, l]) => `<option value="${esc(String(v))}"${String(cur) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;

function searchForm(f) {
  const pool = schedPool(), nar = [...new Set(PROGRAM.filter(p => p.nar).map(p => p.venue))], abroad = [...new Set(PROGRAM.filter(p => p.abroad).map(p => p.venue))];
  const venue = `<label class="pick"><span class="pick-l">競馬場</span><select data-c="rs" data-k="v"><option value="">すべて</option><option value="JRA"${f.v === 'JRA' ? ' selected' : ''}>JRAの全場</option><option value="nar"${f.v === 'nar' ? ' selected' : ''}>地方（交流重賞）</option><option value="abroad"${f.v === 'abroad' ? ' selected' : ''}>海外</option>
    ${[['JRA', RS_JRA], ['地方', nar], ['海外', abroad]].map(([g, vs]) => `<optgroup label="${g}">${vs.map(v => `<option value="${esc(v)}"${f.v === v ? ' selected' : ''}>${esc(v)}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
  const months = [[0, '指定なし'], ...Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1}月`])], dists = [[0, '指定なし'], ...RS_DISTS.map(d => [d, `${d}m`])];
  return `<form class="rs-form" onsubmit="return false" aria-label="レースの条件">
    <div class="rs-row">
      ${rsSel('hid', [['', '馬を選ばない'], ...pool.map(h => [h.id, `${h.nm}（${sexAge(h)}・${CLS[horseClass(h)].nm}）`])], f.hid, '馬')}
      ${f.hid ? `<label class="rs-chk"><input type="checkbox" data-c="rs" data-k="fit"${f.fit ? ' checked' : ''}> この馬が出られるレースだけ</label>` : ''}
      ${rsSel('sort', [['date', '日付順'], ['prize', '1着賞金の高い順'], ...(f.hid ? [['value', '調教師の評価の高い順']] : [])], f.sort, '並び')}
    </div>
    <label class="pick rs-q"><span class="pick-l">レース名</span><input id="rs-q" type="search" data-c="rs" data-k="q" value="${esc(f.q)}" placeholder="例: 記念、ステークス、桜花賞" autocomplete="off"></label>
    <div class="rs-row"><span class="pick-l">格・クラス</span><span class="rs-chips">${RS_GRADES.map(([k, l]) => `<button type="button" class="fchip" data-a="rsg" data-v="${k}" aria-pressed="${f.g.includes(k)}">${l}</button>`).join('')}</span></div>
    <div class="rs-row">
      <div class="pick"><span class="pick-l">馬場</span><div class="seg mini" role="group" aria-label="芝・ダート">${[['', 'すべて'], ['芝', '芝'], ['ダ', 'ダート']].map(([v, l]) => `<button type="button" class="seg-b" data-a="rsset" data-k="sf" data-v="${v}" aria-pressed="${f.sf === v}">${l}</button>`).join('')}</div></div>
      ${rsSel('dmin', dists, f.dmin, '距離（から）')}${rsSel('dmax', dists, f.dmax, '距離（まで）')}${venue}
    </div>
    <div class="rs-row">
      ${rsSel('m1', months, f.m1, '月（から）')}${rsSel('m2', months, f.m2, '月（まで）')}
      ${rsSel('age', [['', 'すべて'], ['2', '2歳'], ['3', '3歳'], ['3+', '3歳以上'], ['4+', '4歳以上']], f.age, '年齢')}
      ${rsSel('sex', [['', 'すべて'], ['F', '牝馬限定'], ['open', '牝馬限定を除く']], f.sex, '性別')}
      <button class="btn sm" type="button" data-a="rsreset">条件を戻す</button>
    </div>
  </form>`;
}

// 予定とのつながりの1行と、気をつけること
function rsFitLine(h, x) {
  const t = rsFit(h, x), when = r => r.past ? `前走（${weekLabel(r.w % WEEKS.length)}）` : `${mdLabel(r.p.md)} ${esc(r.p.nm)}`;
  const parts = [];
  if (t.prev) parts.push(`${t.prev.past ? when(t.prev) : `前の予定（${when(t.prev)}）`}から${t.ivPrev <= 0 ? '連闘' : `中${t.ivPrev}週`}`);
  if (t.next) parts.push(`次の予定（${when(t.next)}）まで${t.ivNext <= 0 ? '連闘' : `中${t.ivNext}週`}`);
  parts.push(`疲労の見込み ${t.f}（${t.lim}まで）`);
  const warn = [t.inj && '<span class="chip bad">故障の療養中</span>', t.same && `<span class="chip warn">同じ週に ${esc(t.same.p.nm)} の予定（入れると替わる）</span>`, t.tired && '<span class="chip warn">疲れが残る</span>',
    t.nextTired && `<span class="chip warn">次の予定に疲れが残る（疲労${t.fn}）</span>`, t.brk && '<span class="chip warn">続けて5走目のあと。放牧が先</span>', t.summer && '<span class="chip warn">夏休みの時期</span>'].filter(Boolean);
  return { t, html: `<p class="rs-fit small">${parts.join(' ・ ')}</p>${warn.length ? `<p class="rs-warn">${warn.join('')}</p>` : ''}` };
}

function searchItem(x, h, vmax) {
  const p = x.p, s = S.week + x.k, next = s >= WEEKS.length, fits = h ? [] : schedPool().filter(y => fitsLater(y, p));
  const head = `<div class="rs-h"><span class="rs-w">${x.k === 0 ? '<span class="chip turf">今週</span>' : next ? '<span class="chip">来年</span>' : ''}${mdLabel(p.md)}</span>${gradeBadge(p)}<b class="rs-n">${esc(p.nm)}</b><span class="rs-p num">${yen(p.prize)}</span></div>
    <p class="rs-d small muted">${p.abroad ? esc(p.abroad) + '・' : ''}${esc(p.venue)}${p.r ? p.r + 'R' : ''} ・ ${courseText(p)} ・ ${ageLabel(p.age)}${p.sex ? '牝馬' : ''}・${esc(p.wt)} ・ ${isFinite(fullGate(p)) ? `フルゲート${fullGate(p)}頭` : '頭数の制限なし'}${extraNote(p) ? ' ・ ' + extraNote(p) : ''}</p>`;
  if (!h) return `<li class="rs-i">${head}${fits.length ? `<p class="small" style="margin:2px 0 0">条件に合う馬${regButtons(p, fits)}</p>` : ''}</li>`;
  const ok = x.a >= 2 && x.a < 8 && canEnter(h, p, x.a), mv = ok ? rsValue(h, x) : null, ch = ok ? rsChance(h, x) : null, fit = ok ? rsFitLine(h, x) : null;
  const stars = mv && vmax > 0 ? Math.max(1, Math.round(5 * Math.max(0, mv.v) / vmax)) : 0, voted = x.k === 0 && !!cardNow();
  const st = fit && fit.t.pinned ? '<span class="chip turf">登録済み</span>' : fit && fit.t.planned ? '<span class="chip">調教師の予定</span>' : '';
  const btn = !ok ? '' : `<button class="btn sm${fit.t.pinned ? '' : ' primary'}" type="button" data-a="pin" data-id="${h.id}" data-v="${p.id}"${voted ? ' disabled' : ''}>${fit.t.pinned ? '予定から外す' : x.k === 0 ? '今週の出走に登録' : fit.t.planned ? '登録して固定する' : '予定に入れる'}</button>`;
  return `<li class="rs-i${fit && (fit.t.pinned || fit.t.planned) ? ' on' : ''}">${head}
    ${ok ? `<p class="rs-m"><span class="rs-mk" title="見込みの印">${mark(mv.mk ?? mv.margin)}</span><span class="small">調教師の評価 <span class="stars">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</span></span><span class="chip ${ch.cls}" title="出られる見込み（出走馬の決め方）${ch.why ? '：' + esc(ch.why) : ''}">${ch.label}</span>${st}</p>${ch.p < CHANCE_OK && ch.why ? `<p class="small muted" style="margin:0">出走の見込み: ${esc(ch.why)}</p>` : ''}${fit.html}`
      : `<p class="small muted" style="margin:2px 0 0">${esc(h.nm)}はこのレースに出られません（${x.a < 2 || x.a >= 8 ? '年齢' : canEnter(h, p, x.a) ? '' : 'クラス・年齢・性別の条件'}）</p>`}
    <div class="rs-act">${btn}<details class="rs-rv" data-p="${p.id}" data-k="${x.k}"><summary>ライバル</summary><div class="rs-rvb small"></div></details></div></li>`;
}

// 結果のライバル（開いたときに作る。先の週は申込が分からないので、出られる馬の中の強い順）
function fillRivals(det) {
  const p = PROGRAM_BY_ID.get(det.dataset.p), k = +det.dataset.k, r = rsRivals({ p, k, w: absWeek() + k });
  det.querySelector('.rs-rvb').innerHTML = r.list.length ? `${r.plan ? '今週の申込予定' : '出られる馬の中の強い順（申込はまだ分かりません）'}：${r.list.map(([h]) => `<button class="linkish" type="button" data-a="horse" data-id="${h.id}">${esc(h.nm)}</button>${h.r.g1 ? '（G1馬）' : h.r.gw ? '（重賞馬）' : ''}`).join('、')}` : r.plan ? '今週この馬のレースに申し込む予定のライバルはいません' : '出られるライバルはいません';
}

function searchView() {
  const f = rsOf(); if (f.hid && (!S.horses[f.hid] || S.horses[f.hid].loc)) f.hid = '';   // 南関東へ移した馬は JRA のレースを探さない
  const h = f.hid ? S.horses[f.hid] : null, all = raceSearch(f), shown = all.slice(0, f.n);
  const vmax = h ? Math.max(0, ...shown.filter(x => x.a >= 2 && canEnter(h, x.p, x.a)).map(x => rsValue(h, x).v)) : 0;
  return `<div class="race-top"><h2 class="sec">レースを探す<small>今週から1年先までの番組から。馬を選ぶと、出られるか・見込み・出られる見込みと、今の予定（前後の間隔・疲労）とのつながりが出ます</small></h2></div>
    ${searchForm(f)}
    <p class="small muted rs-sum">${all.length}レース${all.length > shown.length ? `（${shown.length}件を表示）` : ''}${h ? ` ・ ${esc(h.nm)}の今の予定は出走タブのローテーションに出ます` : ''}</p>
    ${shown.length ? `<ul class="rs-list">${shown.map(x => searchItem(x, h, vmax)).join('')}</ul>` : '<p class="muted">条件に合うレースはありません。</p>'}
    ${all.length > shown.length ? `<p style="text-align:center"><button class="btn" type="button" data-a="rsmore">もっと見る（あと${all.length - shown.length}件）</button></p>` : ''}`;
}
