// B: 横からの2.5D映像。外ラチの外を並走するカメラで先頭集団を追う（右回りは右から左へ、左回りは左から右へ走る。スタンドから見た向き）
// 奥から: 空（天気）→ 遠くの山と街 → 内馬場の飾り（向こう正面では対岸のスタンド、直線では大型ビジョンと池）→ 内ラチ → 馬場（芝ダと馬場状態で色）→ 外ラチ
// 馬は画像を使わず fxHorseSide で描き、ゼッケンに馬番。右上の小さな地図は、コーナーでは寄って大きくなり、上からの絵で流れを補う
// 奥行きは「外ラチからの距離 d」。いま馬がいる d の範囲を画面の縦に合わせるので、内ラチ沿いの馬も小さくなりすぎない
'use strict';

// 小さな地図（B と E で使う）。右上に番号つきの点。コーナーでは寄って大きくなり、上からの絵で回り方を補う
// draw(ctx, dpr, W, ord, dt, o, mark): ord は前からの並び、o は { top, cut, replay }、mark は { cam: [x, y] カメラの位置, focus: 目線の馬 }
// 小さな地図（B・E の右上）。o.map === false なら出さない（映像の「コース図」のチェック）
// 馬に重ならないよう小さめにし、mark.boxes（画面の馬の四角 [x0, y0, x1, y1]）が地図の下にあるときは薄くして、下の馬が透けて見えるようにする
function fxMiniMap(mo) {
  const g = mo.g, D = mo.D, N = mo.N, Wt = g.W, T2 = Math.PI * 2, mm = { k: 0, a: 1, ok: false };
  const mmL = g.loops.map(lp => ({ lp, mid: g.poly(lp, lp.W / 2, 8) })), mmS = g.straight ? g.path(-20, D + g.runOut, Wt / 2, 8) : g.chute ? g.path(0, g.chute, Wt / 2, 8) : null;
  return function draw(ctx, dpr, W, ord, dt, o, mark = {}) {
    if (o.map === false) return;
    const ld = mark.focus || ord[0], want = g.curv(ld.m) > 0 && ld.m < D && !o.replay ? 1 : 0;
    const fresh = !mm.ok || o.cut;
    mm.k = fresh ? want : mm.k + (want - mm.k) * (dt > 0 ? 1 - Math.exp(-dt * 1.6) : 0);
    const k = fxSmooth(mm.k), mw = Math.round(fxLerp(Math.min(W * (W < 520 ? 0.28 : 0.2), 170), Math.min(W * (W < 520 ? 0.34 : 0.26), 220), k)), mh = Math.round(mw * 0.62);
    const x0 = W - mw - 10, y0 = (o.top || 10) + 2, b = g.bbox;
    const under = (mark.boxes || []).some(q => q[2] > x0 && q[0] < x0 + mw && q[3] > y0 && q[1] < y0 + mh), aw = under ? 0.28 : 1;
    mm.a = fresh ? aw : mm.a + (aw - mm.a) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 0); mm.ok = true;
    const zO = Math.min((mw - 12) / (b.x1 - b.x0), (mh - 12) / (b.y1 - b.y0)), zL = mw / 130;
    let gx = 0, gy = 0;
    if (mark.focus) { gx = mark.focus.x; gy = mark.focus.y; }
    else { const grp = ord.slice(0, clamp(Math.ceil(N * 0.5), 3, 9)); for (const s of grp) { gx += s.x / grp.length; gy += s.y / grp.length; } }
    const cx = fxLerp((b.x0 + b.x1) / 2, gx, k), cy = fxLerp((b.y0 + b.y1) / 2, gy, k), z = Math.exp(fxLerp(Math.log(zO), Math.log(zL), k));
    ctx.save(); ctx.globalAlpha = mm.a;
    fxRRect(ctx, x0, y0, mw, mh, 8); ctx.fillStyle = 'rgba(16,26,19,.62)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.clip();
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (x0 + mw / 2 - cx * z), dpr * (y0 + mh / 2 - cy * z));
    const pl = (a, close) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]); if (close) ctx.closePath(); };
    ctx.lineJoin = 'round';
    for (const l of mmL) { pl(l.mid, true); ctx.lineWidth = l.lp.W; ctx.strokeStyle = l.lp.s === '芝' ? (l.lp.race ? '#6FB45A' : 'rgba(111,180,90,.45)') : (l.lp.race ? '#C9A372' : 'rgba(201,163,114,.45)'); ctx.stroke(); }
    if (mmS) { pl(mmS); ctx.lineWidth = Wt; ctx.strokeStyle = g.straight || g.turfStart ? '#6FB45A' : '#C9A372'; ctx.stroke(); }
    const a = g.pos(D, -2), c = g.pos(D, Wt + 2); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 / z; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const SX = x => x0 + mw / 2 + (x - cx) * z, SY = y => y0 + mh / 2 + (y - cy) * z, r = fxLerp(2.6, 5.6, k);
    if (mark.cam) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(SX(mark.cam[0]), SY(mark.cam[1]), 2.5, 0, T2); ctx.fill(); }
    ctx.font = `700 ${Math.round(r * 1.5)}px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of ord.slice().reverse().sort((p, q) => (p === mark.focus) - (q === mark.focus))) {
      const X = SX(s.x), Y = SY(s.y), [bg, fg] = fxCap(s.h.waku), me = s === mark.focus;
      if (me) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, r + 3, 0, T2); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(X, Y, r, 0, T2); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = s.h.mine ? 2 : 1; ctx.strokeStyle = s.h.mine ? '#FFD45A' : 'rgba(0,0,0,.6)'; ctx.stroke();
      if (r >= 4.4) { ctx.fillStyle = fg; ctx.fillText(s.h.no, X, Y + 0.5); }
    }
    ctx.restore();
  };
}

function fxSide(cv, mo) {
  const g = mo.g, D = mo.D, N = mo.N, Wt = g.W, f = g.dir === 'R' ? -1 : 1, ctx = cv.getContext('2d'), P = fxScenePal(mo), T2 = Math.PI * 2;
  const rnd = fxRng(hash32('B|' + g.venue + mo.rc.id)), turf = mo.rc.sf === '芝', city = FX_CITY.has(g.venue);
  if (typeof fxPartsWarm === 'function') fxPartsWarm(mo);   // 騎手の色と立ち姿を、手のすいた時に先に焼く（parts.js）
  const Zc = 38;
  let W = 300, H = 200, dpr = 1, yHz = 60, yF = 100, yN = 170, sN = 20, pat = null;
  const cam = { m: 0, span: 30, v: 0, d0: -1, d1: 12, ok: false }, parts = [], acc = new Float32Array(N), drops = [];
  const dOf = lane => g.straight ? lane : Wt - lane;
  // 奥行きの縮め: カメラの枠（cam.d0〜d1）より奥は、内ラチ（dFar）が地平線と枠の奥の線の中ほど（yLim）より上に行かないように、
  // 枠の奥から内ラチまでを dK 倍に縮める（frame で決める。1 なら縮めない）。前は内ラチの線だけを yLim まで下げたので、
  // 枠の外にいる内の馬（外の馬を追っているとき、少し前や後ろの内ラチ沿いの馬）が、内ラチの向こうの内馬場や空に描かれた
  let dK = 1, yRail = 0;   // yRail: 前のコマの内ラチの線の y（テストで読む probe）
  const dv = d => d <= cam.d1 ? d : cam.d1 + (d - cam.d1) * dK;
  const zr = d => Zc + dv(d) - cam.d0, sc = d => sN * Zc / Math.max(4, zr(d));
  const yOf = d => yN - (yN - yF) * (1 / Zc - 1 / Math.max(4, zr(d))) / (1 / Zc - 1 / (Zc + cam.d1 - cam.d0));
  const xOf = (m, d) => W / 2 + f * (m - cam.m) * sc(d), mAtX = (x, d) => cam.m + (x - W / 2) / (f * sc(d));
  const surfAt = m => g.turfStart && m < g.chute ? '芝' : g.straight ? '芝' : mo.rc.sf;
  // 坂: カメラのいる所の高さを基準に、地面・ラチ・馬を持ち上げる。見やすさのため高さを EX 倍にする（どの場も同じ倍率なので、場どうしの大小は変わらない）
  const EX = 3;
  let zRef = 0;
  const lift = (m, d) => (g.z(m) - zRef) * EX * sc(d), yG = (m, d) => yOf(d) - lift(m, d);
  // 背景の飾り（距離 m の位置に置き、遠いものほどゆっくり流れる）
  const items = [];
  for (const s of g.sections) {
    const mid = (s.m0 + s.m1) / 2, len = s.m1 - s.m0;
    if (s.k === 'back' && len > 120) items.push({ k: 'stand', m: mid, w: Math.min(420, len), p: 0.09 });
    if (s.k === 'home' && len > 120) items.push({ k: 'pond', m: mid - 50, w: Math.min(260, len * 0.6), p: 0.28 }, { k: 'vision', m: mid + 30, w: 34, p: 0.11 });
    if (s.k === 'turn' || s.k === 'chute') for (let m = s.m0; m < s.m1; m += 30 + rnd() * 45) items.push({ k: 'trees', m, w: 24 + rnd() * 36, p: 0.16, hh: 0.6 + rnd() * 0.6 });
  }
  for (let m = -300; m < D + 300; m += 50 + rnd() * 80) items.push({ k: 'tree', m, w: 8 + rnd() * 10, p: 0.12, hh: 0.5 + rnd() * 0.7 });
  if (g.venue === 'パリロンシャン') items.push({ k: 'mill', m: 120, w: 22, p: 0.14 });
  items.sort((a, b) => a.p - b.p);
  const seed = hash32(g.venue) % 1000;
  const scene = typeof fxSceneFor === 'function' ? fxSceneFor(mo) : null;   // 場の遠景の絵（scenery.js。絵のない場は null）
  const goal = typeof fxGoalFor === 'function' ? fxGoalFor(mo) : null;      // ゴール板の絵（goalpost.js。絵のない場は null）

  function resize() {
    // 狭い画面（スマホ）は画素を減らして軽くする
    W = Math.max(200, cv.clientWidth); dpr = Math.min(W < 520 ? 1.5 : 2, window.devicePixelRatio || 1); H = Math.max(120, cv.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    yHz = H * 0.3; yF = H * 0.47; yN = H * 0.86; cam.ok = false;
  }

  function aim(st, ord, t, dt, o) {
    const grp = o.replay ? st.filter(s => s.h.i < 3) : ord.slice(0, clamp(Math.ceil(N * 0.4), 3, 7));
    let mx = -1e9, mn = 1e9, vg = 0;
    for (const s of grp) { mx = Math.max(mx, s.m); mn = Math.min(mn, s.m - 3.3); vg += s.v / grp.length; }
    const narrow = W < 560 ? 0.78 : 1;
    // 先頭が画面の進む側の6割あたりに来るように。追いかける遅れ（速さ÷2.4）も先回りしておく
    let span = clamp(mx - mn + 10, 17, 40) * narrow * (o.replay ? 0.9 : 1), tm = Math.max((mx + mn) / 2, mx - span * 0.4) + 1 + vg / 2.4;
    if (t < 0.4) { tm = -1.4; span = 24 * narrow; }
    // 縦: 画面にいる馬の奥行きの範囲
    const half = span * 0.55; let dmin = 1e9, dmax = -1e9;
    for (const s of st) if (Math.abs(s.m - 1.6 - tm) < half) { const d = dOf(s.lane); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
    if (dmin > dmax) { dmin = Wt - 6; dmax = Wt - 1; }
    const d0 = clamp(dmin - 2, -1.2, Wt - 7), d1 = Math.max(dmax + 2, d0 + 7.5);
    if (!cam.ok || o.cut) { Object.assign(cam, { m: tm - vg / 2.4, span, d0, d1, v: 0, ok: true }); return; }
    const k = 1 - Math.exp(-Math.max(0, dt) * 2.4), ks = 1 - Math.exp(-Math.max(0, dt) * 1.1), kd = 1 - Math.exp(-Math.max(0, dt) * 0.8);
    const m0 = cam.m; cam.m += (tm - cam.m) * k; cam.span += (span - cam.span) * ks; cam.d0 += (d0 - cam.d0) * kd; cam.d1 += (d1 - cam.d1) * kd;
    cam.v = dt > 0 ? (cam.m - m0) / dt : cam.v;
  }

  function sky(wdt) {
    const gr = ctx.createLinearGradient(0, 0, 0, yHz + 20); gr.addColorStop(0, P.sky[0]); gr.addColorStop(1, P.sky[1]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, yHz + 24);
    if (P.sun >= 1) { const sx = W * 0.82, sy = yHz * 0.32, gl = ctx.createRadialGradient(sx, sy, 2, sx, sy, H * 0.25); gl.addColorStop(0, 'rgba(255,250,225,.95)'); gl.addColorStop(0.12, 'rgba(255,245,210,.6)'); gl.addColorStop(1, 'rgba(255,245,210,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, yHz + 20); }
    // 雲
    const nC = P.sun >= 1 ? 5 : 11, off = -f * cam.m * sN * 0.004 + performance.now() * 0.004;
    for (let k = 0; k < nC; k++) {
      const u = hashU('cl', seed, k), x = (((u * 1.7 * W + off * (0.6 + u)) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2, y = yHz * (0.12 + 0.55 * hashU('cy', seed, k)), r = W * (0.05 + 0.05 * u);
      ctx.fillStyle = P.sun >= 1 ? 'rgba(255,255,255,.75)' : 'rgba(225,229,233,.55)';
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.45, 0, 0, T2); ctx.ellipse(x + r * 0.7, y - r * 0.25, r, r * 0.4, 0, 0, T2); ctx.fill();
    }
  }

  // 遠景: 山の稜線（とても遅く流れる）と、街の場では建物
  function far(dt, o) {
    // 場の遠景の絵: カメラ（外ラチの 30m 外）から内馬場の方を見た所。横 60度を画面の幅に。読めていなければ下のコードの山と街
    if (scene) { const cp = g.pos(cam.m, g.straight ? -30 : Wt + 30); if (scene.drawB(ctx, { W, yHz, kB: W / 60, x: cp[0], y: cp[1], nx: cp[2], ny: cp[3], dt, cut: o.cut })) return; }
    const off = -f * cam.m * sN * 0.018;
    ctx.fillStyle = P.hill; ctx.beginPath(); ctx.moveTo(0, yHz + 4);
    for (let x = 0; x <= W + 8; x += 8) { const u = (x - off) / 140 + seed; ctx.lineTo(x, yHz - H * (0.045 + 0.035 * Math.sin(u * 0.9) + 0.02 * Math.sin(u * 2.3 + 1.7) + 0.01 * Math.sin(u * 5.1 + 0.3))); }
    ctx.lineTo(W, yHz + 4); ctx.closePath(); ctx.fill();
    if (city) {
      const o2 = -f * cam.m * sN * 0.035, bw = 18;
      ctx.fillStyle = 'rgba(110,122,134,.85)';
      for (let k = Math.floor(o2 / bw) - 1; k * bw - o2 < W + bw; k++) { const u = hashU('bd', seed, k); if (u < 0.35) continue; const h = H * (0.015 + 0.06 * u * u); ctx.fillRect(k * bw - o2, yHz - h, bw * (0.6 + 0.35 * u), h + 2); }
    }
  }

  function item(it, yBase) {
    const X = W / 2 + f * (it.m - cam.m) * sN * it.p, w = it.w * sN * it.p;
    if (X + w < -20 || X - w > W + 20) return;
    const band = yBase - yHz;
    switch (it.k) {
      case 'stand': {
        const h = band * 0.95, y = yHz + band * 0.42;
        ctx.fillStyle = '#A3ABB3'; ctx.fillRect(X - w / 2, y - h * 0.55, w, h * 0.55);
        ctx.fillStyle = '#8D959E'; ctx.beginPath(); ctx.moveTo(X - w / 2 - 6, y - h * 0.55); ctx.lineTo(X + w / 2 + 6, y - h * 0.55); ctx.lineTo(X + w / 2, y - h * 0.7); ctx.lineTo(X - w / 2, y - h * 0.7); ctx.fill();
        ctx.fillStyle = 'rgba(60,70,80,.35)'; for (let k = 0; k < 3; k++) ctx.fillRect(X - w / 2 + 4, y - h * (0.45 - k * 0.13), w - 8, h * 0.05);
        break;
      }
      case 'vision': {
        const h = w * 0.42, y = yHz + band * 0.3;
        ctx.fillStyle = '#3A3F45'; ctx.fillRect(X - w * 0.3, y - h * 0.3, w * 0.05, h * 0.6); ctx.fillRect(X + w * 0.25, y - h * 0.3, w * 0.05, h * 0.6);
        ctx.fillStyle = '#22262B'; ctx.fillRect(X - w / 2 - 3, y - h * 1.3 - 3, w + 6, h + 6);
        const gr = ctx.createLinearGradient(X - w / 2, 0, X + w / 2, 0); gr.addColorStop(0, '#2C5D4A'); gr.addColorStop(0.5, '#5E9E6C'); gr.addColorStop(1, '#2A4F66');
        ctx.fillStyle = gr; ctx.fillRect(X - w / 2, y - h * 1.3, w, h);
        break;
      }
      case 'pond': { const y = yHz + band * 0.62; ctx.fillStyle = P.water; ctx.beginPath(); ctx.ellipse(X, y, w / 2, Math.max(2, band * 0.07), 0, 0, T2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(X - w * 0.3, y - 1, w * 0.5, 1); break; }
      case 'trees': case 'tree': {
        const h = band * 0.55 * it.hh, y = yHz + band * (it.k === 'tree' ? 0.12 : 0.22);
        ctx.fillStyle = it.k === 'tree' ? '#3E6640' : '#335C37';
        for (let k = 0; k < (it.k === 'tree' ? 1 : 4); k++) { const u = hashU('tr', it.m, k); ctx.beginPath(); ctx.ellipse(X + (u - 0.5) * w, y - h * (0.5 + 0.3 * u), w * (it.k === 'tree' ? 0.5 : 0.28), h * (0.6 + 0.3 * u), 0, 0, T2); ctx.fill(); }
        break;
      }
      case 'mill': {
        const y = yHz + band * 0.2, h = band * 1.2;
        ctx.fillStyle = '#E8E2D6'; ctx.beginPath(); ctx.moveTo(X - w * 0.18, y); ctx.lineTo(X + w * 0.18, y); ctx.lineTo(X + w * 0.1, y - h); ctx.lineTo(X - w * 0.1, y - h); ctx.fill();
        ctx.strokeStyle = '#5A4A3A'; ctx.lineWidth = 2; const a0 = performance.now() * 0.0006;
        for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; ctx.beginPath(); ctx.moveTo(X, y - h); ctx.lineTo(X + Math.cos(a) * w * 0.6, y - h + Math.sin(a) * w * 0.6); ctx.stroke(); }
        break;
      }
    }
  }

  function makePattern() {
    const t1 = document.createElement('canvas'); t1.width = t1.height = 48;
    const c1 = t1.getContext('2d'); for (let i = 0; i < 220; i++) { c1.fillStyle = rnd() < 0.5 ? 'rgba(255,248,230,.25)' : 'rgba(60,40,20,.22)'; c1.fillRect(rnd() * 48, rnd() * 48, 1 + rnd() * 2, 1 + rnd()); }
    pat = ctx.createPattern(t1, 'repeat');
  }

  // 蹴り上げ（世界の m・奥行き d・高さ h）
  function emit(s, dt) {
    if (dt <= 0 || s.v < 6) return;
    const i = s.h.i, sand = surfAt(s.m) === 'ダ';
    acc[i] += (sand ? (P.wet > 0.4 ? 10 : 7) : 4 + P.wet * 5) * dt;
    while (acc[i] >= 1) {
      acc[i] -= 1; if (parts.length > 500) continue;
      const d = dOf(s.lane) + (rnd() - 0.5) * 0.5, m = s.m - 3.0 + rnd() * 0.5;
      if (sand && P.wet <= 0.4) parts.push({ m, d, h: 0.2, vm: -0.6 - rnd(), vh: 0.5 + rnd() * 0.4, r: 0.35 + rnd() * 0.25, gr: 1.1, life: 1.3, max: 1.3, col: P.dirtHi, k: 1 });
      else parts.push({ m, d, h: 0.05, vm: -1.5 - rnd() * 2.5, vh: 1.5 + rnd() * 2.5, r: 0.06 + rnd() * 0.08, gr: 0, life: 0.8, max: 0.8, col: sand ? P.dirt2 : rnd() < 0.6 ? '#5A4630' : P.turf2, k: 0 });
    }
  }
  function stepParts(dt) {
    if (dt <= 0) return;
    for (const p of parts) { p.m += p.vm * dt; p.h += p.vh * dt; p.vh -= (p.k ? 0.3 : 9.8) * dt; if (p.h < 0) { p.h = 0; p.vh = 0; p.vm *= 0.5; } p.r += p.gr * dt; p.life -= dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  }

  // ラチ（柱と横木）。横木は坂に沿って曲がる
  function rail(d, h, near, yy) {
    const y = yy ?? yOf(d), s = sc(d), top = y - h * s;
    if (y < yHz - 4 || top > H + 40) return;
    const step = 2.5, mL = cam.m - (W / 2) / s - 3, mR = cam.m + (W / 2) / s + 3, blur = near ? clamp(Math.abs(cam.v) * s * 0.012, 0, 26) : 0;
    ctx.fillStyle = near ? `rgba(245,245,240,${blur > 4 ? 0.55 : 0.95})` : '#EDEDE8';
    for (let m = Math.floor(mL / step) * step; m < mR; m += step) { const X = xOf(m, d), l = lift(m, d); ctx.fillRect(X - s * 0.04 - blur / 2, top - l, s * 0.08 + blur, y - top); }
    const bar = (dy, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let x = -10; x <= W + 10; x += 14) { const Y = top + dy - lift(mAtX(x, d), d); x > -10 ? ctx.lineTo(x, Y) : ctx.moveTo(x, Y); } ctx.stroke(); };
    bar(s * 0.135, Math.max(1, s * 0.05), 'rgba(0,0,0,.18)'); bar(s * 0.03, Math.max(2, s * 0.12), '#FAFAF6');
  }

  const mini = fxMiniMap(mo);

  function weather(wdt) {
    const n = P.rain || P.snow; if (!n) return;
    while (drops.length < n) drops.push([Math.random() * W, Math.random() * H, 0.6 + Math.random() * 0.8]);
    if (P.rain) {
      ctx.strokeStyle = 'rgba(225,232,240,.4)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of drops) { d[1] += 950 * d[2] * wdt; d[0] += f * 120 * d[2] * wdt; if (d[1] > H) { d[1] -= H + 20; d[0] = Math.random() * W; } ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0] + f * 2.5 * d[2], d[1] + 16 * d[2]); }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (const d of drops) { d[1] += 45 * d[2] * wdt; d[0] -= f * (20 + Math.abs(cam.v) * 1.5) * d[2] * wdt; if (d[1] > H) d[1] -= H + 10; if (d[0] < -5) d[0] += W + 10; if (d[0] > W + 5) d[0] -= W + 10; ctx.beginPath(); ctx.arc(d[0], d[1], 1.4 * d[2], 0, T2); ctx.fill(); }
    }
  }

  function frame(t, dt, o = {}) {
    if (!pat) makePattern();
    if (typeof fxPartsWarmNow === 'function') fxPartsWarmNow();   // 先に焼く仕事が残っていれば、描く前に片づける（parts.js）
    const st = mo.at(t), ord = st.slice().sort((a, b) => b.m - a.m), rk = new Map(ord.map((s, i) => [s, i]));   // rk: いまの順位（0 が先頭）
    aim(st, ord, t, dt, o);
    if (o.cut || dt < 0) parts.length = 0;
    sN = W / cam.span; zRef = g.z(cam.m);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky(o.wdt || 0); far(dt, o);
    // 内馬場（内ラチの向こう）。馬が外ラチ寄りにいて内ラチが遠すぎるとき（直線コース・外を回る馬を追うとき）は、内ラチを空に上げない:
    // 内ラチが yLim に来る奥行き dE を求め、枠の奥から内ラチまでを縮める（馬・ハロン棒・ゴール板も同じ縮めで描くので、コースの中の物は内ラチより手前に出る）
    const dFar = Wt + 0.4, yLim = fxLerp(yHz, yF, 0.5), kz = 1 / Zc - 1 / (Zc + cam.d1 - cam.d0);
    dK = 1;
    const dE = 1 / (1 / Zc - kz * (yN - yLim) / (yN - yF)) - Zc + cam.d0;
    if (dFar > dE && dE > cam.d1) dK = (dE - cam.d1) / (dFar - cam.d1);
    const yR = Math.max(yOf(dFar), yLim), yI = yR, yAt = d => Math.max(yOf(d), yR);
    yRail = yR;
    const gi = ctx.createLinearGradient(0, yHz, 0, yI); gi.addColorStop(0, P.grass); gi.addColorStop(1, P.grass2);
    ctx.fillStyle = gi; ctx.fillRect(0, yHz, W, H - yHz);
    const oS = -f * cam.m * sN * 0.45, bw = 26;
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let k = Math.floor(oS / bw / 2) - 1; k * bw * 2 - oS < W + bw * 2; k++) { const x = k * bw * 2 - oS; ctx.beginPath(); ctx.moveTo(x, yHz); ctx.lineTo(x + bw, yHz); ctx.lineTo(x + bw * 1.6, yI); ctx.lineTo(x + bw * 0.6, yI); ctx.fill(); }
    // 場の絵の壁（コースの外の木の並び・スタンドの正面。scenery.js）: 内馬場の向こうに見える所。絵があれば、コードの木とスタンドの飾りは描かない
    let wallsOn = false;
    if (scene) { const cp = g.pos(cam.m, g.straight ? -30 : Wt + 30); wallsOn = scene.drawWallsB(ctx, { W, yHz, yI, sN, Zc, f, x: cp[0], y: cp[1], nx: cp[2], ny: cp[3], hx: cp[4], hy: cp[5] }); }
    const skip = it => wallsOn && ((it.k === 'stand' && scene.hasStand) || ((it.k === 'trees' || it.k === 'tree') && scene.hasBelt));
    for (const it of items) if (!skip(it)) item(it, yI);
    if (turf && !g.straight && g.loops.some(l => l.s === 'ダ')) {
      // 芝の内側のダートコース
      const a = fxLerp(yHz, yI, 0.6), b = fxLerp(yHz, yI, 0.76);
      ctx.fillStyle = P.dirt; ctx.fillRect(0, a, W, b - a); ctx.fillStyle = '#F2F2EE'; ctx.fillRect(0, a - 1, W, 1.5);
    }
    // 馬場（奥の内ラチの線から下。坂に沿って上下する）
    const sNear = surfAt(cam.m), ground = new Path2D();
    ground.moveTo(-10, H + 2); for (let x = -10; x <= W + 10; x += 12) ground.lineTo(x, yR - lift(mAtX(x, dFar), dFar)); ground.lineTo(W + 10, H + 2); ground.closePath();
    ctx.fillStyle = sNear === '芝' ? P.turf : P.dirt; ctx.fill(ground);
    ctx.save(); ctx.clip(ground);
    if (sNear === '芝') {
      // 刈り目（奥行きつきの帯。3m ごとに明るい帯。はっきりした帯が速く流れるほど速さが伝わる。前は 6m・薄さ 0.55 で、ほとんど一色に見えた）
      ctx.fillStyle = P.turf2; ctx.globalAlpha = 1;
      const dB = cam.d0 - 6, sw = 3, mL = cam.m - W / sc(dB), mR = cam.m + W / sc(dB);
      for (let m = Math.floor(mL / sw / 2) * sw * 2; m < mR; m += sw * 2) { ctx.beginPath(); ctx.moveTo(xOf(m, dFar), yR - lift(m, dFar)); ctx.lineTo(xOf(m + sw, dFar), yR - lift(m + sw, dFar)); ctx.lineTo(xOf(m + sw, dB), yG(m + sw, dB)); ctx.lineTo(xOf(m, dB), yG(m, dB)); ctx.fill(); }
      ctx.globalAlpha = 1;
      const gr = ctx.createLinearGradient(0, yI, 0, yN); gr.addColorStop(0, 'rgba(20,40,20,.18)'); gr.addColorStop(1, 'rgba(20,40,20,0)'); ctx.fillStyle = gr; ctx.fillRect(0, yHz, W, yN - yHz);
    } else if (pat) {
      ctx.save(); const ox = (((-f * cam.m * sc(cam.d0 + 3)) % 48) + 48) % 48; ctx.translate(ox, 0); ctx.fillStyle = pat; ctx.fillRect(-48, yHz, W + 96, H - yHz); ctx.restore();
      ctx.strokeStyle = 'rgba(70,50,30,.10)'; ctx.lineWidth = 1;
      for (let d = 2; d < Wt; d += 3) { if (yOf(d) <= yI || yOf(d) >= H) continue; ctx.beginPath(); for (let x = -10; x <= W + 10; x += 16) { const Y = yG(mAtX(x, d), d); x > -10 ? ctx.lineTo(x, Y) : ctx.moveTo(x, Y); } ctx.stroke(); }
      if (P.wet > 0.5) { ctx.fillStyle = 'rgba(190,205,215,.16)'; for (let k = 0; k < 14; k++) { const m = Math.floor(cam.m / 40) * 40 - 120 + k * 22 + hashU('pd', k) * 15, d = 1 + hashU('pdd', k) * (Wt - 2), s = sc(d); if (yOf(d) > yI) { ctx.beginPath(); ctx.ellipse(xOf(m, d), yG(m, d), s * 2.4, s * 0.18, 0, 0, T2); ctx.fill(); } } }
    }
    ctx.restore();
    // ハロン棒とゴール板（内ラチ側）、ゴールの線
    const sF = sc(dFar), labels = [];
    for (let rem = 200; rem < D; rem += 200) {
      const X = xOf(D - rem, dFar + 0.8); if (X < -30 || X > W + 30) continue;
      const y = yAt(dFar + 0.8) - lift(D - rem, dFar + 0.8), s = sc(dFar + 0.8);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? '#FFFFFF' : '#C62C2F'; ctx.fillRect(X - s * 0.08, y - s * 2.2 + k * s * 0.44, s * 0.16, s * 0.44); }
      labels.push([X, y - s * 2.5, String(rem)]);
    }
    const XF = xOf(D, dFar);
    // ゴール板の絵（goalpost.js）: 自分のコースの柱は内ラチの向こう、芝のレースではダートの柱を内馬場のダートの帯の奥の端にも立てる
    const goalPic = !!(goal && goal.drawB(ctx, { W, xOf, yAt, lift, sc, dFar, yOther: turf && !g.straight && g.loops.some(l => l.s === 'ダ') ? fxLerp(yHz, yI, 0.6) : null }));
    if (XF > -60 && XF < W + 60) {
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(2, sc(cam.d0) * 0.18);
      const dB = cam.d0 - 6; ctx.beginPath(); ctx.moveTo(XF, yR - lift(D, dFar)); ctx.lineTo(xOf(D, dB), yG(D, dB)); ctx.stroke();
    }
    if (XF > -60 && XF < W + 60 && !goalPic) {
      const Xp = xOf(D, dFar + 1.2), yp = yAt(dFar + 1.2) - lift(D, dFar + 1.2), sp = sc(dFar + 1.2);
      ctx.fillStyle = '#E9E9E4'; ctx.fillRect(Xp - sp * 0.06, yp - sp * 2.6, sp * 0.12, sp * 2.6);
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(Xp, yp - sp * 2.9, sp * 0.55, 0, T2); ctx.fill(); ctx.strokeStyle = '#C62C2F'; ctx.lineWidth = sp * 0.16; ctx.stroke();
    }
    rail(dFar, 1.0, false, yR);
    // ゲート（奥の柱と梁）
    const gate = t < 9 && Math.abs(cam.m) < cam.span * 1.5, gl = k => 1 + (k - 0.5) * FX_STALL;
    const gateBeam = m => { ctx.beginPath(); for (let k = 0; k <= N; k++) { const d = dOf(gl(k)), X = xOf(m, d), Y = yG(m, d) - 2.6 * sc(d); k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); };
    if (gate) {
      ctx.strokeStyle = '#2F6E57'; ctx.lineWidth = 3; gateBeam(-3.2);
      for (let k = 0; k <= N; k++) { const d = dOf(gl(k)), s = sc(d), y = yG(-3.2, d); ctx.fillStyle = '#2F6E57'; ctx.fillRect(xOf(-3.2, d) - s * 0.06, y - s * 2.6, s * 0.12, s * 2.6); }
    }
    // 蹴り上げ → 馬（奥から）→ 砂ぼこり
    for (const s of st) emit(s, dt);
    stepParts(dt);
    const P2 = (p, fill) => { const X = xOf(p.m, p.d), Y = yG(p.m, p.d) - p.h * sc(p.d), r = p.r * sc(p.d); if (X < -r || X > W + r) return; ctx.globalAlpha = (p.k ? 0.3 : 0.9) * clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.col; if (fill) { ctx.beginPath(); ctx.arc(X, Y, r, 0, T2); ctx.fill(); } else ctx.fillRect(X - r, Y - r, r * 2, r * 2); };
    const vis = st.map(s => ({ s, d: dOf(s.lane) })).sort((a, b) => b.d - a.d);
    const homeM = g.straight ? D - 480 : g.mHome + 40;
    for (const p of parts) if (p.k === 0) P2(p, false);
    ctx.globalAlpha = 1;
    const boxes = [];   // 馬の四角（小さな地図を薄くするかどうかに使う）
    // バテ: 直線（homeM＝直線の入り口の 40m 先から、さらに 100m。入り口から 140m）で、いちばん速い馬より 4.5% 遅くなったら首の高い組で描く（3% まで戻ったらやめる。行ったり来たりしないように）
    let vTop = 0; for (const s of st) if (!s.done && s.v > vTop) vTop = s.v;
    for (const s of st) {
      if (s.done || s.m < homeM + 100 || vTop < 8) s.tired = false;
      else { const rel = (vTop - s.v) / vTop; if (rel > 0.045) s.tired = true; else if (rel < 0.03) s.tired = false; }
      // 手前: 完歩が変わるとき（浮いている間から次の後脚が着くとき）だけ決め直す。コーナーと向こう正面は内の脚（逆手前）、
      // 直線の入り口から 55〜125m（homeM から 15〜85m。馬ごと）で外の脚に替える。バテた馬の半分は残り 250m から内の脚に戻す。直線だけのコースはずっと外の脚
      const k = Math.floor(s.ph + 0.05);   // コマは完歩のいちばん近い時点なので、9コマ目と0コマ目のあいだで替える
      if (s.leadK !== k) {
        // 映像を切り替えた・飛ばした・巻き戻した（2完歩より多くとんだ）ときは、抑える度合いを移るとちゅうから始めない
        const jump = o.cut || dt < 0 || s.leadK == null || s.hold == null || Math.abs(k - s.leadK) > 1;
        s.leadK = k;
        const nm = s.h.nm0 || s.h.nm || String(s.h.i);
        s.lead = g.straight ? 1 : s.m >= homeM + 15 + 70 * hashU('lead', nm) ? (s.tired && s.m > D - 250 && hashU('lead2', nm) < 0.5 ? -1 : 1) : -1;
        // 抑える（騎手が上体を起こして折り合う）: 道中、スタートの先行争い（前の3頭は 300m・ほかは 200m まで）が終わってから、仕掛けるまで。
        // 仕掛けは直線の入り口の 150〜450m 手前（馬ごと。3〜4コーナー）。直線だけのコースは道中がないので抑えない。
        // 抑える度合い s.hold は完歩ごとに 0.25 ずつ動かす（上体を 3.5度ずつ起こす・伏せる。7度ずつでは替わるコマで頭が 8cm 落ちて、うなずいたように見えた）。
        // holdNext は次の完歩の度合い（8m 先の目標で決める。次に使う組を、この完歩のうちに手のすいた時に焼いておく）
        const run = !s.done && s.v > 8, holdAt = mm => run && !g.straight && mm > (rk.get(s) < 3 ? 300 : 200) + 20 && mm < g.mHome - 150 - 300 * hashU('hold', nm) ? 1 : 0;
        const holdT = holdAt(s.m);
        s.hold = jump ? holdT : s.hold + clamp(holdT - s.hold, -0.25, 0.25);
        s.holdNext = s.hold + clamp(holdAt(s.m + 8) - s.hold, -0.25, 0.25);
      }
    }
    for (const { s, d } of vis) {
      const sp = sc(d), X = xOf(s.m - 1.9, d), Y = yG(s.m - 1.9, d);
      if (X < -sp * 3 || X > W + sp * 3) continue;
      boxes.push([X - sp * 1.6, Y - sp * 3, X + sp * 1.6, Y]);
      ctx.fillStyle = `rgba(0,0,0,${0.12 + 0.16 * P.sun})`; ctx.beginPath(); ctx.ellipse(X + f * sp * 0.25 * P.sun, Y + sp * 0.04, sp * 1.25, sp * 0.17, 0, 0, T2); ctx.fill();
      // 追う: 直線の追い比べと、スタートの先行争い（いま前の3頭は 200〜300m、ほかは 100〜200m で手綱を緩める。ムチは入れない 0.6）
      const early = s.done || s.v < 3 ? 0 : 0.6 * (1 - clamp((s.m - (rk.get(s) < 3 ? 200 : 100)) / 100, 0, 1));
      const push = Math.max(s.m > homeM && !s.done ? clamp((s.m - homeM) / 150, 0, 1) : 0, early);
      // ゴールの前後 2m は鼻先を馬の位置に合わせる（ハナ差の着順が絵でも合うように。そこから 8m までで、胴を止める置き方へ戻す）
      const pin = clamp(1 - (Math.abs(s.m - D) - 2) / 6, 0, 1);
      fxHorseSide(ctx, X, Y, sp, f, s.ph, s.h, { run: clamp(s.v / 12, 0, 1), v: s.v, push, fight: s.fight, done: s.done, pin, lead: s.lead, tired: s.tired, hold: s.hold || 0, holdNext: s.holdNext || 0, pushSoon: !s.done && s.m > homeM - 60, tilt: Math.atan(g.grade(s.m - 1.9) * EX) });
    }
    for (const p of parts) if (p.k === 1) P2(p, true);
    ctx.globalAlpha = 1;
    if (gate) {
      ctx.strokeStyle = '#3B8A6C'; ctx.lineWidth = 4; gateBeam(0.6);
      for (let k = 0; k <= N; k++) { const d = dOf(gl(k)), s = sc(d), y = yG(0.6, d); ctx.fillStyle = '#3B8A6C'; ctx.fillRect(xOf(0.6, d) - s * 0.07, y - s * 2.6, s * 0.14, s * 2.6); }
    }
    // 外ラチ（手前）。カメラの枠が外ラチまで届かないときは、画面の下に近景として置く
    const dN = -1.2, yNr = yOf(dN);
    if (yNr < H + sc(dN) * 1.0) rail(dN, 1.0, true);
    else {
      const s = sN * 1.25, top = H - s * 0.55, step = 2.5, blur = clamp(Math.abs(cam.v) * s * 0.012, 0, 30);
      ctx.fillStyle = `rgba(245,245,240,${blur > 4 ? 0.5 : 0.9})`;
      const lf = m => (g.z(m) - zRef) * EX * s;
      for (let m = Math.floor((cam.m - W / s) / step) * step; m < cam.m + W / s; m += step) { const X = W / 2 + f * (m - cam.m) * s, l = lf(m); ctx.fillRect(X - s * 0.05 - blur / 2, top - l, s * 0.1 + blur, H - top + Math.max(0, l)); }
      ctx.strokeStyle = '#FAFAF6'; ctx.lineWidth = Math.max(3, s * 0.13); ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 14) { const Y = top + s * 0.025 - lf(cam.m + (x - W / 2) / (f * s)); x > -10 ? ctx.lineTo(x, Y) : ctx.moveTo(x, Y); }
      ctx.stroke();
    }
    // 文字: ハロン棒の残り距離、馬番の札（遠くてゼッケンが小さいときと、手前の馬に隠れているとき）、自分の馬
    ctx.font = `600 11px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [lx, ly, tx] of labels) { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.strokeText(tx, lx, ly); ctx.fillStyle = '#FFFFFF'; ctx.fillText(tx, lx, ly); }
    for (const { s, d } of vis) {
      const sp = sc(d), X = xOf(s.m - 1.9, d), Y = yG(s.m - 1.9, d);
      if (X < -40 || X > W + 40) continue;
      const hid = vis.some(q => q.d < d && d - q.d < 2.6 && Math.abs(q.s.m - s.m) < 2.2);
      if (sp < 24 || hid) fxBadge(ctx, X + f * sp * 0.6, Y - sp * 2.75 - 6, s.h, clamp(Math.round(sp * 0.5), 8, 11));
      if (s.h.mine) {
        ctx.font = `700 12px ${FONT_BODY}`; const w = ctx.measureText(s.h.nm).width + 12, yy = Y - sp * 2.75 - (sp < 24 ? 26 : 14);
        fxRRect(ctx, X - w / 2, yy - 9, w, 18, 5); ctx.fillStyle = 'rgba(20,24,20,.82)'; ctx.fill(); ctx.fillStyle = '#FFD45A'; ctx.fillText(s.h.nm, X, yy);
      }
    }
    weather(o.wdt || 0);
    mini(ctx, dpr, W, ord, dt, o, { cam: g.pos(cam.m, g.straight ? -10 : Wt + 10), boxes });
  }

  // probe(lane): 前のコマのカメラで、内外 lane の馬の足もとの y と、内ラチの線の y（テストで、馬が内ラチより手前に描かれるかを見る）
  return { kind: 'B', frame, resize, cam, probe: lane => ({ y: yOf(dOf(lane)), rail: yRail }) };
}

// 遠景に街を描く競馬場
const FX_CITY = new Set(['東京', '中山', '阪神', '中京', '大井', '川崎', '船橋', '浦和', '名古屋', 'シャティン', 'メイダン', 'キングアブドゥルアジーズ']);
