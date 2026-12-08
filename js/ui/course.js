// コースタブ（コース図とデモレース）
'use strict';

const LAY_JP = { '外': '外回り', '内': '内回り', '直': '直線' };

const loopName = k => (k[0] === '芝' ? '芝' : 'ダート') + (LAY_JP[k.slice(1)] ? '・' + LAY_JP[k.slice(1)] : '');

function cvSel() {
  const venues = Object.keys(COURSE_DATA);
  let v = S.ui.cvV; if (!COURSE_DATA[v]) v = S.ui.cvV = venues[0];
  const cd = COURSE_DATA[v];
  const keys = Object.keys(cd.d).sort((a, b) => (a[0] === b[0] ? 0 : a[0] === '芝' ? -1 : 1) || parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10) || a.localeCompare(b));
  let k = S.ui.cvK; if (!cd.d[k]) k = S.ui.cvK = keys[0];
  return { venues, v, cd, keys, k, d: cd.d[k], sf: k[0], dist: parseInt(k.slice(1), 10), lay: k.slice(1).replace(/^\d+/, '') };
}

function courseView() {
  if (!Object.keys(COURSE_DATA).length) return '<p class="muted">コースデータがありません。</p>';
  const { venues, v, cd, keys, k, d, sf, dist, lay } = cvSel();
  const loop = cd.loops[d.lp] || [];
  const label = x => `${x[0] === '芝' ? '芝' : 'ダ'}${parseInt(x.slice(1), 10)}${LAY_JP[x.slice(1).replace(/^\d+/, '')] ? '・' + LAY_JP[x.slice(1).replace(/^\d+/, '')] : ''}`;
  const races = PROGRAM.filter(p => p.g && p.venue === v && p.sf === sf && p.dist === dist && courseInfo(v, sf, dist, p.lay).d === d).sort((a, b) => gradeRank(b.g) - gradeRank(a.g) || a.wk - b.wk);
  return `<h2 class="sec">コース<small>実在のコースの1周距離・直線・発走地点をもとにした模式図です。デモレースで実際のレース画面を確かめられます</small></h2>
    <div class="filters" role="group" aria-label="競馬場">${venues.map(x => `<button class="fchip" type="button" data-a="cv" data-v="${esc(x)}" aria-pressed="${x === v}">${esc(x)}</button>`).join('')}</div>
    <div class="filters" role="group" aria-label="コースと距離">${keys.map(x => `<button class="fchip" type="button" data-a="ck" data-v="${esc(x)}" aria-pressed="${x === k}">${label(x)}m</button>`).join('')}</div>
    <div class="cv-wrap">
      <div class="race-stage" id="cvstage"><canvas id="cvc" role="img" aria-label="${esc(v)} ${label(k)}mのコース図"></canvas></div>
      <dl class="facts">
        <div><dt>回り</dt><dd>${cd.dir === 'L' ? '左回り' : '右回り'}</dd></div>
        <div><dt>使うコース</dt><dd>${loopName(d.lp)}</dd></div>
        <div><dt>1周</dt><dd>${loop[0] ? loop[0].toLocaleString('ja-JP') + 'm' : d.st === 'straight' ? '直線のみ' : '—'}</dd></div>
        <div><dt>最後の直線</dt><dd>${loop[1] ? loop[1] + 'm' : d.st === 'straight' ? dist + 'm' : '—'}</dd></div>
        <div><dt>発走地点</dt><dd>${esc(d.area || '—')}</dd></div>
        <div><dt>最初のコーナーまで</dt><dd>${d.c1 ? `約${d.c1}m${d.fc ? `（${esc(d.fc)}）` : ''}` : '—'}</dd></div>
        <div><dt>通るコーナー</dt><dd>${d.cn != null ? d.cn + 'つ' : '—'}</dd></div>
        ${d.ch && d.st !== 'main' ? `<div><dt>${d.st === 'turf_start' ? '芝を走る距離' : 'ポケットから本線まで'}</dt><dd>約${d.ch}m</dd></div>` : ''}
        ${sf === 'ダ' && DIRT_RAIL[v] ? `<div><dt>馬場の癖</dt><dd>${esc(DIRT_RAIL[v].note)}</dd></div>` : ''}
      </dl>
      ${races.length ? `<p class="g1line">${races.map(g => `<span>${gradeBadge(g)} ${esc(g.nm)}</span>`).join('')}</p>` : ''}
      <div><button class="btn primary" type="button" data-a="demo">デモレースを見る</button></div>
      ${cd.src && cd.src.length ? `<p class="small muted" style="margin:0">出典：${cd.src.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join('、')}</p>` : ''}
    </div>`;
}

function paintCourseView() {
  const cv = $('#cvc'), stage = $('#cvstage'); if (!cv || !stage) return;
  const { v, sf, dist, lay } = cvSel();
  drawCourse(cv, Math.min(stage.clientWidth - 24, 900), v, sf, dist, lay);
}

function demoRace() {
  const { v, sf, dist, lay } = cvSel();
  // 同じコースの実際のレースがあれば、その日付と条件を借りる（芝の傷みや斤量の計算に使う）
  const real = PROGRAM.find(p => p.venue === v && p.sf === sf && p.dist === dist && !p.extra) || {};
  const rc = { md: WEEKS[S.week].dates[0], cls: 'op', age: '3+', wt: '定量', sex: '', r: 11, ...real, id: 'demo', nm: `${v} ${sf}${dist}m デモ`, g: null, sf, dist, venue: v, lay, prize: 0, str: 76, field: 16 };
  queueModal(() => showReplay(simulate(rc, [])));
}
