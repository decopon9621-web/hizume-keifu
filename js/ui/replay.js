// レース映像とコースの描画
// 映像は js/ui/racefx（動き・上空から・横から・騎手目線・放送の演出）。ここはモーダルと、コースタブの静止画（drawCourse）。
// 映像のファイルは index.html では読まず、はじめて映像を開くときまでに読む（js/ui/fxload.js）。映像のコードを呼ぶのはここの startReplay と、馬の詳細の絵（js/ui/horse.js の hpicDraw）だけ
'use strict';

let replay = null;

const RVIEWS = [['A', '上空から'], ['B', '横から'], ['E', '騎手目線']];
const rViewOf = () => RVIEWS.some(([k]) => k === S.ui.rView) ? S.ui.rView : 'A';
const RSPEEDS = [1, 2, 4, 8];
const rSpeedOf = () => RSPEEDS.includes(S.ui.rSpeed) ? S.ui.rSpeed : 2;

// 見せ方は S.ui に覚える: rView（'A' 上空から / 'B' 横から / 'E' 騎手目線）、rNoD（放送の演出を外す）、rSpeed（速さ 1・2・4・8倍。はじめは2倍。レースの途中でも変えられる）、
// rSlow（ゴール前スロー。はじめはオフ。写真判定とリプレイはこれと関係なく出る）、rNoMap（横から・騎手目線の右上のコース図を消す）。「◀◀ 10秒」「10秒 ▶▶」で巻き戻しと早送り（覚えない）
// 騎手目線は、自分の馬がいればその馬、いなければ1番人気の目線から。「目線」で変えられる（レースごと）
function showReplay(res, then) {
  res.seen = true;   // 映像を開いたら、レポートでもこのレースの結果を出す
  const rc = res.rc, v = rViewOf();
  showModal(`<div class="sheet race-sheet" role="dialog" aria-label="${esc(rc.nm)}">
    <div class="race-head"><div class="rh-l">${gradeBadge(rc)}<h2>${esc(rc.nm)}</h2></div>
      <p>${esc(res.venue)} ${rc.sf}${rc.dist}m ・ ${LEFT_TURN.has(res.venue) ? '左回り' : '右回り'} ・ ${res.weather} ・ ${rc.sf}${GOING[res.going]} ・ ${res.runners.length}頭${res.pace ? ` ・ ${res.pace}ペース` : ''}</p></div>
    <div class="fx-rbar">
      <div class="fx-seg fx-view" role="group" aria-label="映像の見せ方">${RVIEWS.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${k === v}">${l}</button>`).join('')}</div>
      <label class="fx-sw fx-who" ${v === 'E' ? '' : 'hidden'}>目線<select id="rW"></select></label>
      <div class="fx-seg fx-spd" role="group" aria-label="速さ">${RSPEEDS.map(k => `<button type="button" data-s="${k}" aria-pressed="${k === rSpeedOf()}">${k}倍</button>`).join('')}</div>
      <div class="fx-seg fx-jump" role="group" aria-label="巻き戻しと早送り"><button type="button" data-j="-10" aria-label="10秒戻す">◀◀ 10秒</button><button type="button" data-j="10" aria-label="10秒送る">10秒 ▶▶</button></div>
      <label class="fx-sw"><input type="checkbox" id="rD" ${S.ui.rNoD ? '' : 'checked'}>放送の演出</label>
      <label class="fx-sw"><input type="checkbox" id="rS" ${S.ui.rSlow ? 'checked' : ''}>ゴール前スロー</label>
      <label class="fx-sw"><input type="checkbox" id="rM" ${S.ui.rNoMap ? '' : 'checked'}>コース図</label>
    </div>
    <div class="fx-stage" id="rstage"><canvas id="rcv" aria-hidden="true"></canvas></div>
    <p class="call" id="rcall" aria-live="polite">各馬ゲートに収まりました…</p>
    <div id="rbody"><ol class="live" id="rlive"></ol></div>
    <div class="sheet-foot"><button class="btn primary" type="button" data-a="rskip" id="rbtn">結果へ</button></div></div>`,
    () => { if (replay) replay.stop(); replay = null; if (then) { then(); return 'keep'; } });
  // 映像を作れなかったときも、結果の表は見られるようにする（週のレポートへも進める）。ラップは、映像のファイルを読んでいれば映像と同じ値（rLaps）
  const cv = document.getElementById('rcv'), table = () => { rLaps(res); document.getElementById('rbody').innerHTML = resultTable(res); };
  const noVideo = why => { replay = null; document.getElementById('rcall').textContent = why; table(); };
  const begin = () => { try { replay = startReplay(res); } catch (e) { noVideo('映像を作れませんでした。結果だけを出します'); } };
  if (fxVideoReadyNow()) { begin(); return; }
  // はじめて映像を開くとき: 映像のファイルを読み、絵を画像に戻すまで待つ（js/ui/fxload.js。タイトルのあと裏で読んでいれば、絵を戻すだけ）。
  // 待つあいだは見せ方の切り替えを押せないようにする（押しても映像に届かず、印と S.ui が食い違う）。
  // 「結果へ」を押したら結果を出し、閉じたり、ほかのシート（セーブのくわしく など）に替わったりしたら、読み終えても映像を始めない
  const ctl = [...document.querySelectorAll('.fx-rbar button, .fx-rbar input, .fx-rbar select')];
  for (const el of ctl) el.disabled = true;
  document.getElementById('rcall').textContent = '映像を読み込んでいます…';
  const wait = replay = {
    done: false, loading: true,
    finish() {
      this.done = true; if (!cv.isConnected) return;
      document.getElementById('rcall').textContent = ''; table(); const b = $('#rbtn'); if (b) b.textContent = '閉じる';
      // 映像のファイルをまだ読んでいなければ、読んでから表のラップを映像と同じ値にする
      if (!res.laps) fxVideoLoad().then(() => { if (cv.isConnected && replay === wait) table(); }, () => {});
    },
    stop() { this.done = true; },
  };
  const live = () => { if (wait.done || replay !== wait) return false; if (cv.isConnected) return true; wait.done = true; replay = null; return false; };
  fxVideoReady().then(() => { if (!live()) return; for (const el of ctl) el.disabled = false; document.getElementById('rcall').textContent = '各馬ゲートに収まりました…'; begin(); },
    () => { if (!live()) return; wait.done = true; noVideo('映像を読み込めませんでした。結果だけを出します'); });
}

// 結果の表のラップと前半3F・上がり3F（映像の通過時刻から。映像を出さなくても、映像のファイルを読んでいれば同じ値にする。読めないときは結果の表のままの値）
function rLaps(res) {
  if (res.laps || typeof fxMotion !== 'function') return;
  try { const mo = fxMotion(res); res.laps = mo.laps; res.lapF3 = mo.f3; res.lapL3 = mo.l3; } catch (e) { /* 結果の表のままの値 */ }
}

function liveHtml(order) { return order.slice(0, 8).map(r => `<li class="${r.mine ? 'me' : ''}"><i style="--c1:${SILK_COLORS[r.silk.c1][1]};--c2:${SILK_COLORS[r.silk.c2][1]}"></i>${esc(r.nm)}</li>`).join(''); }

function resultTable(res) {
  const mineR = res.runners.map((r, i) => [r, i]).filter(([r]) => r.mine);
  // 騎手は減量の印つき、調教師は所属（美・栗、地方は競馬場、海外は国）つき。馬体重は前走からの増減（初出走は増減なし）
  const trCell = r => trTag(r) ? `<small class="muted">${esc(trTag(r))}</small> ${esc(r.trNm)}` : esc(r.trNm || '');
  return `<div class="tbl-wrap"><table class="tb"><thead><tr><th>着</th><th>枠</th><th>馬番</th><th>馬名</th><th>性齢</th><th>斤量</th><th>騎手</th><th>タイム</th><th>指数</th><th>着差</th><th>通過</th><th>上がり</th><th>人気</th><th>単勝</th><th>馬体重</th><th>調教師</th><th>馬主</th></tr></thead><tbody>
    ${res.runners.map((r, i) => `<tr class="${r.mine ? 'me' : ''}"><td class="n ${i === 0 ? 'p1' : ''}">${r.stop ? '中止' : i + 1}</td><td class="n">${r.waku ? `<span class="waku w${r.waku}">${r.waku}</span>` : ''}</td><td class="n">${r.no}</td><td>${esc(r.nm)}</td><td>${r.sx === 'F' ? '牝' : r.gel ? 'セ' : '牡'}${r.age || ''}</td><td class="n">${r.w ? r.w + (r.inc ? `<small>+${r.inc}</small>` : '') : ''}</td><td>${esc(jkLabel(r))}</td><td class="n">${r.stop ? '—' : fmtTime(Math.round(r.time * 10) / 10)}</td><td class="n">${r.stop || r.ti == null ? '' : r.mine ? tiCell(r.ti, tiStd(res.rc)) : r.ti}</td><td>${r.stop ? '' : r.margin}</td><td class="n small">${r.stop ? '' : r.passTxt || r.style}</td><td class="n">${r.up && !r.stop ? r.up.toFixed(1) : ''}</td><td class="n">${r.pop}</td><td class="n">${r.odds.toFixed(1)}</td><td class="n">${r.bw ? bwText(r.bw, r.bwd) : ''}</td><td>${trCell(r)}</td><td class="small">${esc(r.owNm || '')}</td></tr>`).join('')}
    </tbody></table></div>${res.runners.some(r => r.stop) ? `<p class="small" style="margin:8px 0 0">${res.runners.filter(r => r.stop).map(r => `${esc(r.nm)}は${stopWhere(r, res.rc)}で競走を中止しました`).join('。')}</p>` : ''}${(res.fouls || []).length ? `<p class="small" style="margin:6px 0 0">${res.fouls.map(foulText).join('<br>')}</p>` : ''}${res.f3 ? `<p class="small muted" style="margin:8px 0 0">前半3F ${(res.lapF3 ?? res.f3).toFixed(1)} ・ 上がり3F ${(res.lapL3 ?? res.l3).toFixed(1)}（${res.pace}ペース）${res.laps && res.laps.length > 1 ? `<br>ラップ ${res.laps.map(v => v.toFixed(1)).join('-<wbr>')}` : ''}</p>` : ''}${mineR.some(([r]) => r.take) ? `<p style="margin:10px 0 0">${mineR.filter(([r]) => r.take).map(([r, i]) => `${esc(r.nm)} ${i + 1}着 <b class="pos">+${yen(r.take)}</b>`).join('　')}</p>` : ''}`;
}

// Each loop is drawn as a stadium shape whose lap length and home straight match the real course.
// The finish line sits at x=0 on the home straight; races are traced backwards from it, so starts land where they really are.
function courseInfo(venue, sf, dist, lay) {
  const v = COURSE_DATA[venue];
  const d = v && ((lay && v.d[sf + dist + lay]) || v.d[sf + dist]);
  if (d) return { v, d };
  return { v: { dir: LEFT_TURN.has(venue) ? 'L' : 'R', loops: { [sf]: [1800, 350, 40] } }, d: { lp: sf, st: 'main', ch: 0, c1: null, area: '', cn: null }, fallback: true };
}

function makeLoop(lp, yoff) {
  const lap = lp[0];
  let home = lp[1], f = lp[2] != null ? lp[2] : Math.max(20, home * 0.08), S = home + f, r = (lap - 2 * S) / (2 * Math.PI);
  if (r < lap * 0.075) { r = lap * 0.075; S = (lap - 2 * Math.PI * r) / 2; f = clamp(f, 10, S - 40); home = S - f; }
  const A = f, B = A + Math.PI * r, C = B + S, E = C + Math.PI * r;
  const at = (s, off = 0) => {
    s = ((s % lap) + lap) % lap; let x, y, nx, ny;
    if (s < A) { x = s; y = yoff; nx = 0; ny = 1; }
    else if (s < B) { const th = (s - A) / r; x = A + r * Math.sin(th); y = yoff - r + r * Math.cos(th); nx = Math.sin(th); ny = Math.cos(th); }
    else if (s < C) { x = A - (s - B); y = yoff - 2 * r; nx = 0; ny = -1; }
    else if (s < E) { const th = (s - C) / r; x = -home - r * Math.sin(th); y = yoff - r - r * Math.cos(th); nx = -Math.sin(th); ny = -Math.cos(th); }
    else { x = -home + (s - E); y = yoff; nx = 0; ny = 1; }
    return [x + nx * off, y + ny * off, nx, ny];
  };
  return { lap, home, f, r, yoff, at, corners: [A + Math.PI * r * .25, A + Math.PI * r * .75, C + Math.PI * r * .25, C + Math.PI * r * .75] };
}

function drawCourse(cv, width, venue, sf, dist, lay) {
  const { v, d } = courseInfo(venue, sf, dist, lay);
  const W = Math.max(260, Math.round(width));
  const cs = getComputedStyle(document.documentElement), tok = n => cs.getPropertyValue(n).trim();
  const C = { field: tok('--field'), turf: tok('--track'), dirt: tok('--dirt'), rail: tok('--rail'), ink: tok('--ink'), muted: tok('--muted'), surface: tok('--surface'), stand: tok('--surface-2'), bad: tok('--bad'), gold: tok('--gold') };
  // loops in metres: turf loops share the home straight; the dirt loop sits centred inside the turf
  const keys = Object.keys(v.loops), loops = {};
  let rT = 0;   // radius of the innermost turf loop: the dirt course sits inside it
  for (const k of keys) if (k[0] === '芝' && !k.endsWith('直')) { loops[k] = makeLoop(v.loops[k], 0); rT = rT ? Math.min(rT, loops[k].r) : loops[k].r; }
  for (const k of keys) if (k[0] === 'ダ') { const t = makeLoop(v.loops[k], 0); loops[k] = makeLoop(v.loops[k], rT ? -Math.max(0, rT - t.r) : 0); }
  const straight = d.st === 'straight';
  const L = loops[d.lp] || loops[Object.keys(loops)[0]];
  // pocket length: as stated, else the run to the first corner when that corner is close, else a short spur
  const chute = straight ? 0 : (d.st === 'pocket' || d.st === 'turf_start') ? clamp(d.ch || (d.c1 && d.c1 <= 260 ? d.c1 : 100), 40, Math.min(450, dist - 100)) : 0;
  const join = L ? -(dist - chute) : 0;
  const tanAt = s => { const a = L.at(s - 2), b = L.at(s + 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // race position m (0..dist, may overshoot) -> metres + outward normal
  const posM = (m, off) => {
    if (straight) return [m - dist, off, 0, 1];
    if (m < chute) { const [jx, jy, nx, ny] = L.at(join), [tx, ty] = tanAt(join), back = chute - m; return [jx - tx * back + nx * off, jy - ty * back + ny * off, nx, ny]; }
    return L.at(join + (m - chute), off);
  };
  // bounding box (metres)
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const grow = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const lpp of Object.values(loops)) for (let s = 0; s < lpp.lap; s += 20) { const [x, y] = lpp.at(s); grow(x, y); }
  for (let m = 0; m <= Math.max(chute, straight ? dist : 0); m += 20) { const [x, y] = posM(m, 0); grow(x, y); }
  const padX = 30, padTop = 26, padBot = 46;
  const scale = (W - 2 * padX) / Math.max(1, x1 - x0);
  const Hh = Math.round(clamp((y1 - y0) * scale + padTop + padBot, W * 0.3, W * 0.72));
  const sc2 = Math.min(scale, (Hh - padTop - padBot) / Math.max(1, y1 - y0));
  const flip = v.dir === 'R';
  const ox = (W - (x1 - x0) * sc2) / 2, oy = padTop + (Hh - padTop - padBot - (y1 - y0) * sc2) / 2;
  const toPx = (x, y) => [flip ? W - (ox + (x - x0) * sc2) : ox + (x - x0) * sc2, oy + (y - y0) * sc2];
  const tw = clamp(W * 0.034, 11, 22);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = Hh * dpr; cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pxOff = px => px / sc2;
  const loopPath = (lpp, offPx) => { ctx.beginPath(); for (let s = 0; s <= lpp.lap + 1; s += 6) { const [x, y] = lpp.at(s, pxOff(offPx)); const [X, Y] = toPx(x, y); s ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.closePath(); };
  const segPath = (from, to, offPx) => { ctx.beginPath(); for (let m = from, i = 0; m <= to + 0.1; m += 6, i++) { const [x, y] = posM(Math.min(m, to), pxOff(offPx)); const [X, Y] = toPx(x, y); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } };
  const pos = (m, offPx) => { const [x, y] = posM(m, pxOff(offPx)); return toPx(x, y); };
  const surfColor = k => k[0] === 'ダ' ? C.dirt : C.turf;
  function paint() {
    ctx.clearRect(0, 0, W, Hh);
    const outer = Object.values(loops).reduce((a, b) => (!a || b.lap > a.lap ? b : a), null);
    if (outer) { ctx.fillStyle = C.field; loopPath(outer, -tw / 2); ctx.fill(); }
    // stand below the home straight
    const [sx1, sy1] = toPx(-(L ? L.home : dist) * 0.75, 0), [sx2] = toPx(Math.max(20, L ? L.f : 20), 0);
    ctx.fillStyle = C.stand; ctx.fillRect(Math.min(sx1, sx2), sy1 + tw / 2 + 7, Math.abs(sx2 - sx1), 9);
    ctx.fillStyle = C.muted; ctx.font = `500 10px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.fillText('スタンド', (sx1 + sx2) / 2, sy1 + tw / 2 + 28);
    // inactive loops thin, active loop full width
    for (const [k, lpp] of Object.entries(loops)) { if (lpp === L && !straight) continue; ctx.globalAlpha = .55; ctx.strokeStyle = surfColor(k); ctx.lineWidth = Math.max(4, tw * 0.35); loopPath(lpp, 0); ctx.stroke(); ctx.globalAlpha = 1; }
    if (straight) { ctx.strokeStyle = C.turf; ctx.lineWidth = tw; segPath(0, dist, 0); ctx.stroke(); ctx.strokeStyle = C.rail; ctx.lineWidth = 1.2; segPath(0, dist, -tw / 2); ctx.stroke(); segPath(0, dist, tw / 2); ctx.stroke(); }
    else {
      ctx.strokeStyle = surfColor(d.lp); ctx.lineWidth = tw; loopPath(L, 0); ctx.stroke();
      ctx.strokeStyle = C.rail; ctx.lineWidth = 1.2; loopPath(L, -tw / 2); ctx.stroke(); loopPath(L, tw / 2); ctx.stroke();
      if (chute) { ctx.strokeStyle = d.st === 'turf_start' ? C.turf : surfColor(d.lp); ctx.lineWidth = tw; ctx.lineCap = 'butt'; segPath(0, chute, 0); ctx.stroke(); ctx.strokeStyle = C.rail; ctx.lineWidth = 1.2; segPath(0, chute, -tw / 2); ctx.stroke(); segPath(0, chute, tw / 2); ctx.stroke(); }
      ctx.fillStyle = C.ink; ctx.font = `700 10px ${FONT_BODY}`; ctx.textAlign = 'center';
      L.corners.forEach((s, i) => { const [x, y] = L.at(s, pxOff(tw / 2 + 11)); const [X, Y] = toPx(x, y); ctx.globalAlpha = .75; ctx.fillText(`${i + 1}角`, X, Y + 4); ctx.globalAlpha = 1; });
    }
    // furlong poles every 200m before the finish
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.globalAlpha = .5;
    for (let rem = 200; rem < Math.min(dist, 1200); rem += 200) { const [a, b] = pos(dist - rem, tw / 2), [c2, e] = pos(dist - rem, tw / 2 + 5); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, e); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // finish post and starting gate
    const [f1x, f1y] = pos(dist, -tw / 2 - 2), [f2x, f2y] = pos(dist, tw / 2 + 6);
    ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f1x, f1y); ctx.lineTo(f2x, f2y); ctx.stroke();
    const [g1x, g1y] = pos(0, -tw / 2 - 1), [g2x, g2y] = pos(0, tw / 2 + 1);
    ctx.strokeStyle = C.gold; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(g1x, g1y); ctx.lineTo(g2x, g2y); ctx.stroke();
    ctx.font = `700 11px ${FONT_BODY}`; ctx.textAlign = 'center';
    const lab = (t, m, off, col) => { const [X, Y] = pos(m, off); ctx.fillStyle = col; ctx.fillText(t, clamp(X, 24, W - 24), clamp(Y + 4, 12, Hh - 4)); };
    lab('ゴール', dist, -tw / 2 - 12, C.rail);
    lab('スタート', 0, straight || chute ? -tw / 2 - 12 : -tw / 2 - 12, C.gold);
  }
  paint();
  return { ctx, W, H: Hh, C, tw, pos, paint, lap: L ? L.lap : dist, straight, area: d.area || '', info: d, venueInfo: v };
}

// レースの映像を流す（js/ui/racefx の動き・A 上空から・B 横から・D 放送の演出）。返すのは { stop, finish（結果へ飛ばす）, done }
function startReplay(res) {
  const R = res.runners, cv = $('#rcv'), stage = $('#rstage'), call = $('#rcall'), live = $('#rlive'), body = $('#rbody');
  const mo = fxMotion(res), dir = fxDirector(mo), ov = fxOverlay(stage, mo), who = fxJockeyWho(mo);
  res.laps = mo.laps; res.lapF3 = mo.f3; res.lapL3 = mo.l3;   // 結果の表のラップと前半3F・上がり3F（映像の通過時刻から。食い違わない）
  const rs = { A: fxOverhead(cv, mo), B: fxSide(cv, mo), E: fxJockey(cv, mo, { who }) };
  let view = rViewOf(), raf = 0, last = 0, done = false, li = 0, lastLive = -1e9, top = null, prep = null, wasReplay = false;
  // 騎手目線: この先 20秒で使う清書の絵を先に塗ってから進める（はじめ・騎手目線に替えたとき・目線の馬を替えたとき）。塗るあいだは時計を止めて、いまのコマを描く
  // （長くても 4秒。前はスタートの直後に十数頭の絵を一度に塗り、重くなった。2026年12月、ユーザー）
  // 知らせは実況の行に、放送の演出があっても見えるように出す（ふだんは読み上げ用に隠している）。ほかの見せ方にしたら止める。
  // 前の用意の途中で始めたら、前の知らせの前の文を覚えたまま。用意が終わらなくても 4.5秒で時計を進める
  const PREP = '騎手目線の絵を用意しています…';
  let prepText = null;
  const prepEnd = () => { prep = null; if (prepText != null && call.textContent === PREP) call.textContent = prepText; prepText = null; call.classList.toggle('fx-sr', dir.d); };
  const prepE = () => {
    if (typeof fxPartsHold === 'function') fxPartsHold(view === 'E');   // 騎手目線のあいだは、横の映像の絵を焼かない（parts.js）
    if (view !== 'E' || typeof rs.E.prewarm !== 'function') { if (prep && typeof fxJcPrepareStop === 'function') fxJcPrepareStop(); if (prep) prepEnd(); return; }
    if (prepText == null) prepText = call.textContent;
    call.textContent = PREP; call.classList.remove('fx-sr');
    const p = prep = Promise.race([rs.E.prewarm(Math.max(-1.8, dir.st.t || 0)), new Promise(r => setTimeout(r, 4500))]).then(() => {
      if (prep !== p) return;
      prepEnd();
      if (done) redraw();
    }, () => { if (prep === p) prepEnd(); });
  };
  // 絵を戻し終える前に始めたとき（遅い機械で、待つ上限 fxVideoReady を過ぎた）は、戻し終えてから先に焼く仕事を積み直す（積まないと、コマの中で全部焼く）
  if (typeof fxPartsDone === 'function' && !fxPartsDone()) FX_PT.whenReady().then(() => { if (!done) fxPartsWarm(mo); });
  const paint = (s, wdt) => {
    rs[view].frame(s.t, s.dt, { replay: s.replay, cut: s.cut, wdt, top: top ??= ov.top(), map: !S.ui.rNoMap });
    ov.update(s, wdt);   // 放送の演出を外しても、時計は動かす（ov.show で時計だけになる）
  };
  const redraw = () => paint({ ...dir.st, dt: 0, cut: true }, 0);
  // 演出を外すと、実況は映像の下の文、並びは下の一覧で見せる（演出があるときも、実況の文は読み上げ用に流しておく）
  const setD = on => { dir.d = on; ov.show(on); call.classList.toggle('fx-sr', on); live.hidden = on; top = null; };
  dir.speed = rSpeedOf(); dir.slowmo = !!S.ui.rSlow; setD(!S.ui.rNoD);
  const finishCall = () => { const w = R[0], i = R.findIndex(x => x.mine); return w.mine ? `${w.nm}、1着でゴールイン！ ${S.farm}の馬がやりました！` : `${w.nm}が1着でゴールイン。${i >= 0 ? ` ${R[i].nm}は${i + 1}着。` : ''}`; };
  function finish() {
    if (done) return; done = true; cancelAnimationFrame(raf);
    Object.assign(dir.st, { ph: 'done', t: dir.tRace, replay: false, slow: false });
    redraw();
    call.textContent = finishCall();
    body.innerHTML = resultTable(res);
    const b = $('#rbtn'); if (b) b.textContent = '閉じる';
  }
  function frame(ts) {
    if (done) return;
    if (!document.body.contains(cv)) { stop(); return; }
    raf = requestAnimationFrame(frame);
    const wdt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    const s = dir.tick(prep && view === 'E' ? 0 : wdt);
    // リプレイに入った（時刻が前へ戻る）ときも、騎手目線なら先に塗る
    if (s.replay && !wasReplay && view === 'E') prepE();
    wasReplay = !!s.replay;
    paint(s, wdt);
    if (!s.replay) while (li < ov.lines.length && ov.lines[li].t <= s.t) call.textContent = ov.lines[li++].text;
    if (!dir.d && ts - lastLive > 180) { lastLive = ts; live.innerHTML = liveHtml(s.t <= 0 ? R.slice().sort((a, b) => a.no - b.no) : mo.orderAt(s.t)); }
    if (s.ph === 'done') finish();
  }
  // 大きさが替わると、騎手目線の絵の大きさ（hi・lo・xs）も替わるので、先に塗り直す（前の用意が続いていれば、それを止めて始め直す）
  const ro = new ResizeObserver(() => { rs[view].resize(); ov.resize(); top = null; if (done) redraw(); else dir.st.cut = true; if (view === 'E' && prep) prepE(); });
  function stop() {
    done = true; cancelAnimationFrame(raf); ro.disconnect();
    // 閉じたら: 騎手目線の用意を止め、縮めて読んだ組の絵を手放し、横の映像の絵を焼くのを戻す
    if (typeof fxJcPrepareStop === 'function') fxJcPrepareStop();
    if (typeof fxJcFreeSrc === 'function') fxJcFreeSrc();
    if (typeof fxPartsHold === 'function') fxPartsHold(false);
  }
  // 見せ方の切り替え（S.ui に覚えて、次のレースも同じにする）
  for (const b of document.querySelectorAll('.fx-view button')) b.addEventListener('click', () => {
    view = S.ui.rView = b.dataset.v;
    for (const x of document.querySelectorAll('.fx-view button')) x.setAttribute('aria-pressed', String(x === b));
    $('.fx-who').hidden = view !== 'E';
    rs[view].resize(); dir.st.cut = true; if (done) redraw(); prepE(); save();
  });
  // 騎手目線の馬（馬番の順。自分の馬に印）
  const sel = $('#rW');
  sel.innerHTML = mo.R.slice().sort((a, b) => a.no - b.no).map(h => `<option value="${h.i}" ${h.i === who ? 'selected' : ''}>${h.no}番 ${esc(h.nm)}${h.mine ? '（自分の馬）' : ''}</option>`).join('');
  sel.addEventListener('change', () => { rs.E.setWho(+sel.value); dir.st.cut = true; if (done) redraw(); prepE(); });
  $('#rD').addEventListener('change', e => {
    const on = e.target.checked; setD(on); S.ui.rNoD = !on;
    if (!on && ['photo', 'pause', 'replay'].includes(dir.st.ph)) finish(); else if (done) redraw();
    save();
  });
  // 速さ（レースの途中でも変えられる。S.ui に覚える）
  for (const b of document.querySelectorAll('.fx-spd button')) b.addEventListener('click', () => {
    dir.speed = S.ui.rSpeed = +b.dataset.s;
    for (const x of document.querySelectorAll('.fx-spd button')) x.setAttribute('aria-pressed', String(x === b));
    save();
  });
  // 巻き戻しと早送り（レースの10秒）。結果を出したあとでも、戻せばそこからもう一度流す
  for (const b of document.querySelectorAll('.fx-jump button')) b.addEventListener('click', () => {
    dir.jump(+b.dataset.j); ov.reset();
    li = ov.lines.findIndex(l => l.t > dir.st.t); if (li < 0) li = ov.lines.length;
    if (view === 'E') prepE();   // 飛んだ先で使う絵を先に塗る
    if (done && dir.st.ph !== 'done') { done = false; last = 0; const r = $('#rbtn'); if (r) r.textContent = '結果へ'; raf = requestAnimationFrame(frame); }
  });
  $('#rS').addEventListener('change', e => { dir.slowmo = S.ui.rSlow = e.target.checked; save(); });
  $('#rM').addEventListener('change', e => { S.ui.rNoMap = !e.target.checked; if (done) redraw(); save(); });
  rs[view].resize(); ro.observe(stage); prepE();
  paint(dir.tick(0), 0); live.innerHTML = liveHtml(R.slice().sort((a, b) => a.no - b.no));
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) finish(); else raf = requestAnimationFrame(frame);
  return { stop, finish, get done() { return done; } };
}
