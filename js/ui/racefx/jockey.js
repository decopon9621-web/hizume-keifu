// E: 騎手目線。選んだ馬の騎手の目の高さ（約2.3m）から前を見る。fxMotion の位置・向き・脚の周期をそのまま使い、コースを遠近法で描く
// 奥から: 空と遠くの山（向きを変えると回る）→ スタンドと大型ビジョン → コース（芝の縞・ダートの筋・ラチ・ハロン棒・ゴール板・ゲート）→ ほかの馬 → 手前の自分の馬の首と耳、手綱と手
// 前を走る馬は後ろ姿（fxHorseBack）。コーナーで斜めに見える馬も、横向きの絵に切り替えず後ろ姿のまま斜めにする。馬番は頭の上の札で出す。右上の小さな地図で全体を補う
// 使い方: const r = fxJockey(canvas, mo, { who: 馬の番号（mo.R の i） }); r.resize(); 毎フレーム r.frame(時刻, 進んだ秒, { replay, cut, wdt, top })
'use strict';

// だれの目線にするか（自分の馬がいればその馬、いなければ1番人気。勝ち馬にすると結果が先に分かってしまう）。
// mo.R は着順に並んでいるので、自分の馬が2頭以上いるときもレースの前に分かること（人気・馬番）で選ぶ
const fxJockeyWho = mo => { const m = mo.R.filter(h => h.mine).sort((a, b) => a.r.pop - b.r.pop || a.no - b.no)[0] || mo.R.find(h => h.r.pop === 1); return m ? m.i : 0; };

function fxJockey(cv, mo, opt = {}) {
  const g = mo.g, D = mo.D, N = mo.N, Wt = g.W, ctx = cv.getContext('2d'), P = fxScenePal(mo), T2 = Math.PI * 2;
  const rnd = fxRng(hash32('E|' + g.venue + mo.rc.id)), seed = hash32(g.venue) % 1000, NEAR = 0.35, mini = fxMiniMap(mo);
  let W = 300, H = 200, dpr = 1, F = 200, yH = 80, yH0 = 80, who = opt.who ?? fxJockeyWho(mo);
  const cam = { yaw: 0, rate: 0, pitch: 0, ok: false }, parts = [], drops = [], specks = [];
  let ghost = null;   // 近くの馬を薄く重ねるための下描き
  const scene = typeof fxSceneFor === 'function' ? fxSceneFor(mo) : null;   // 場の遠景の絵（scenery.js。絵のない場は null）
  const goal = typeof fxGoalFor === 'function' ? fxGoalFor(mo) : null;      // ゴール板の絵（goalpost.js。絵のない場は null）
  // 坂: 地面の高さ（m）。見やすさのため EX 倍にする（どの場も同じ倍率なので、場どうしの大小は変わらない）
  const EX = 2, Z = s => g.z(s) * EX;
  // カメラの位置と向き（frame のたびに決める）
  let cx = 0, cy = 0, ch = 2.3, fx = 1, fy = 0, rx = 0, ry = 1;
  const toCam = (X, Y) => { const dx = X - cx, dy = Y - cy; return [dx * fx + dy * fy, dx * rx + dy * ry]; };
  const sx = (f, r) => W / 2 + F * r / f, sy = (f, z) => yH + F * (ch - z) / f;
  const surfAt = m => g.turfStart && m < g.chute ? '芝' : g.straight ? '芝' : mo.rc.sf;
  // 地面の上の多角形（[X, Y, 高さ] の列）を、カメラのすぐ前で切ってから塗る
  function poly3(pts, style) {
    const c3 = pts.map(([X, Y, Z]) => { const [f, r] = toCam(X, Y); return [f, r, Z]; }), out = [];
    for (let i = 0; i < c3.length; i++) {
      const a = c3[i], b = c3[(i + 1) % c3.length], ia = a[0] >= NEAR, ib = b[0] >= NEAR;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (NEAR - a[0]) / (b[0] - a[0]); out.push([NEAR, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    }
    if (out.length < 3) return;
    ctx.beginPath(); out.forEach(([f, r, z], i) => { const X = sx(f, r), Y = sy(f, z); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
    ctx.fillStyle = style; ctx.fill();
  }
  function line3(a, b) {
    let [fa, ra] = toCam(a[0], a[1]), [fb, rb] = toCam(b[0], b[1]), za = a[2], zb = b[2];
    if (fa < NEAR && fb < NEAR) return false;
    if (fa < NEAR) { const t = (NEAR - fa) / (fb - fa); ra += (rb - ra) * t; za += (zb - za) * t; fa = NEAR; }
    if (fb < NEAR) { const t = (NEAR - fb) / (fa - fb); rb += (ra - rb) * t; zb += (za - zb) * t; fb = NEAR; }
    ctx.moveTo(sx(fa, ra), sy(fa, za)); ctx.lineTo(sx(fb, rb), sy(fb, zb)); return true;
  }
  // 遠くに見えるコース（レースのコースを1周、粗く）
  const RL = g.race, far = RL ? Array.from({ length: Math.ceil(RL.L.lap / 10) + 1 }, (_, i) => [RL.at(i * 10, 0), RL.at(i * 10, Wt)]) : [];
  const inf = g.infield, sd = g.stand;

  function resize() {
    W = Math.max(200, cv.clientWidth); dpr = Math.min(W < 520 ? 1.5 : 2, window.devicePixelRatio || 1); H = Math.max(120, cv.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cam.ok = false;
    // 画角は横 100度（前は 76〜88度で、横に並ぶ近い馬がほとんど画面に入らなかった。清書した近い馬の絵は、その馬へ向けたカメラで描いてあるので、広角でも端で引きのばされない）
    F = W / 2 / Math.tan(50 * Math.PI / 180); yH0 = yH = H * 0.4;
    if (typeof fxJcBudget === 'function') fxJcBudget(W * H * dpr * dpr);
  }

  // カメラ: 騎手の頭（鼻先から1.3m後ろ）。少し先のコースを見る（コーナーでは内を向く）。完歩で上下し、曲がるときは内へ傾く
  // 坂では目の高さが地面といっしょに上下し、上りでは少し上を、下りでは少し下を向く（坂の半分だけ。前の坂が見えるように）
  function aim(me, t, dt, o) {
    const run = clamp(me.v / 12, 0, 1), c = me.ph - Math.floor(me.ph);
    const p = g.pos(me.m - 1.3, me.lane), q = g.pos(me.m + 14, me.lane);
    const yaw = Math.atan2(q[1] - p[1], q[0] - p[0]), pitch = Math.atan(g.grade(me.m) * EX) * 0.5;
    if (!cam.ok || o.cut) { cam.yaw = yaw; cam.rate = 0; cam.pitch = pitch; cam.ok = true; }
    else if (dt > 0) { let d = yaw - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const k = 1 - Math.exp(-dt * 6); cam.yaw += d * k; cam.rate = fxLerp(cam.rate, d * k / dt, 1 - Math.exp(-dt * 3)); cam.pitch = fxLerp(cam.pitch, pitch, 1 - Math.exp(-dt * 2)); }
    fx = Math.cos(cam.yaw); fy = Math.sin(cam.yaw); rx = -fy; ry = fx; yH = yH0 + F * Math.tan(cam.pitch);
    const sway = 0.04 * Math.sin(T2 * c) * run;
    cx = p[0] + rx * sway; cy = p[1] + ry * sway; ch = Z(me.m - 1.3) + 2.32 + 0.055 * Math.sin(T2 * (c - 0.63)) * run;
    return { run, c, roll: clamp(-cam.rate * 0.35, -0.07, 0.07) + 0.01 * Math.sin(T2 * c) * run };
  }

  function sky(o) {
    const gr = ctx.createLinearGradient(0, 0, 0, yH + 10); gr.addColorStop(0, P.sky[0]); gr.addColorStop(1, P.sky[1]);
    ctx.fillStyle = gr; ctx.fillRect(-W, -H, W * 3, yH + H + 10);
    // 場の遠景の絵（山・丘・町。向きと、コースの上の所で見え方が変わる）。読めていなければ下のコードの山
    if (scene && scene.drawE(ctx, { W, F, yH, cx, cy, yaw: cam.yaw })) { ctx.fillStyle = P.grass; ctx.fillRect(-W, yH, W * 3, H * 2); return; }
    // 遠くの山（向きを変えると回る）
    ctx.fillStyle = P.hill; ctx.beginPath(); ctx.moveTo(-W, yH + 2);
    for (let x = -W; x <= W * 2; x += 10) { const a = cam.yaw + Math.atan((x - W / 2) / F); ctx.lineTo(x, yH - H * (0.03 + 0.022 * Math.sin(a * 3 + seed) + 0.012 * Math.sin(a * 7.3 + seed * 0.7) + 0.006 * Math.sin(a * 17 + 1.3))); }
    ctx.lineTo(W * 2, yH + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(48,84,52,.9)'; ctx.beginPath(); ctx.moveTo(-W, yH + 2);
    for (let x = -W; x <= W * 2; x += 8) { const a = cam.yaw + Math.atan((x - W / 2) / F); ctx.lineTo(x, yH - H * (0.008 + 0.01 * Math.abs(Math.sin(a * 23 + seed)) + 0.006 * Math.sin(a * 61))); }
    ctx.lineTo(W * 2, yH + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.grass; ctx.fillRect(-W, yH, W * 3, H * 2);
  }

  function scenery() {
    // 場の絵の壁（コースの外の木の並び・スタンドの正面。scenery.js）。スタンドの絵があれば、下のコードのスタンドの建物は描かない（前の地面の帯は描く）
    if (scene) scene.drawWallsE(ctx, { toCam, sx, sy, NEAR, W, EX });
    const standPic = !!(scene && scene.hasStand);
    // スタンド（ホームストレッチの外）と大型ビジョン（内馬場）
    if (sd) {
      if (!standPic) poly3([[sd.x0, sd.y0, 0], [sd.x1, sd.y0, 0], [sd.x1, sd.y0, 20], [sd.x0, sd.y0, 20]], '#9AA1A9');
      if (!standPic) poly3([[sd.x0, sd.y0, 20], [sd.x1, sd.y0, 20], [sd.x1, sd.y1, 28], [sd.x0, sd.y1, 28]], '#C5CAD0');
      if (!standPic) poly3([[sd.x0, sd.y0 - 10, 0], [sd.x1, sd.y0 - 10, 0], [sd.x1, sd.y0, 0], [sd.x0, sd.y0, 0]], '#B9B4A8');
      else {
        // スタンドの絵の下は坂に沿うので、前の地面の帯も 10m ごとに坂の高さで敷く（高さ 0 の1枚だと、坂の下で絵の下の方に重なった）
        const RL = g.race && g.race.L, zx = x => { if (!RL) return 0; const xl = x * g.sg; return g.zLoop(xl >= 0 ? xl : RL.lap + xl) * EX; };
        for (let x = sd.x0; x < sd.x1; x += 10) { const xb = Math.min(sd.x1, x + 10), za = zx(x), zb = zx(xb); poly3([[x, sd.y0 - 10, za], [xb, sd.y0 - 10, zb], [xb, sd.y0, zb], [x, sd.y0, za]], '#B9B4A8'); }
      }
    }
    if (sd && !standPic) {
      ctx.strokeStyle = 'rgba(50,58,66,.35)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const z of [5, 10, 15]) line3([sd.x0, sd.y0 - 0.2, z], [sd.x1, sd.y0 - 0.2, z]);
      ctx.stroke();
    }
    if (inf && inf.r > 60) {
      const y = inf.y + inf.r * 0.55;
      poly3([[inf.x - 28, y, 7], [inf.x + 28, y, 7], [inf.x + 28, y, 22], [inf.x - 28, y, 22]], '#23272C');
      poly3([[inf.x - 26, y + 0.1, 8], [inf.x + 26, y + 0.1, 8], [inf.x + 26, y + 0.1, 21], [inf.x - 26, y + 0.1, 21]], '#3F7B62');
      poly3([[inf.x - 2, y, 0], [inf.x + 2, y, 0], [inf.x + 2, y, 7], [inf.x - 2, y, 7]], '#3A3F45');
    }
  }

  function course(me, t) {
    const base = surfAt(me.m) === '芝' ? P.turf : P.dirt;
    // 遠くのコース（前の350mより先と、向こう側）
    // 高さのある所では、ラチの外と内の芝もコースの高さで敷く（コースだけが宙に浮かないように。スタンドにはかからない幅）
    const skirt = (A, B, za, zb) => { if (!za && !zb) return; const c0 = A(-10), c1 = A(Wt + 6), d0 = B(-10), d1 = B(Wt + 6); poly3([[c0[0], c0[1], za], [d0[0], d0[1], zb], [d1[0], d1[1], zb], [c1[0], c1[1], za]], P.grass); };
    for (let i = 0; i + 1 < far.length; i++) {
      const [a0, a1] = far[i], [b0, b1] = far[i + 1]; if (toCam(a0[0], a0[1])[0] < 300 && toCam(b0[0], b0[1])[0] < 300) continue;
      const za = g.zLoop(i * 10) * EX, zb = g.zLoop((i + 1) * 10) * EX;
      skirt(off => RL.at(i * 10, off), off => RL.at((i + 1) * 10, off), za, zb);
      poly3([[a0[0], a0[1], za], [b0[0], b0[1], zb], [b1[0], b1[1], zb], [a1[0], a1[1], za]], RL.s === '芝' ? P.turfFar : P.dirt);
    }
    // 前の350m（遠いほうから）。距離 s で縞を地面に貼る
    const ss = []; for (let s = me.m - 4; s < me.m + 350; s += 1.2 + (s - me.m + 4) * 0.035) ss.push(s);
    const E = ss.map(s => [g.pos(s, -0.15), g.pos(s, Wt + 0.15)]), ZS = ss.map(Z);
    for (let i = ss.length - 2; i >= 0; i--) {
      const [a0, a1] = E[i], [b0, b1] = E[i + 1], s = ss[i], sf = surfAt(s), za = ZS[i], zb = ZS[i + 1];
      skirt(off => g.pos(s, off), off => g.pos(ss[i + 1], off), za, zb);
      let col = sf === '芝' ? P.turf : P.dirt;
      if (sf === '芝' && Math.floor(s / 6) % 2) col = P.turf2;
      poly3([[a0[0], a0[1], za], [b0[0], b0[1], zb], [b1[0], b1[1], zb], [a1[0], a1[1], za]], col);
    }
    if (base === P.dirt) {
      ctx.strokeStyle = 'rgba(70,50,30,.16)'; ctx.lineWidth = 1;
      for (const ln of [3, 6, 9, 12, 15, 18]) { if (ln > Wt - 1) break; ctx.beginPath(); for (let i = 0; i + 1 < Math.min(ss.length, 40); i++) { const a = g.pos(ss[i], ln), b = g.pos(ss[i + 1], ln); line3([a[0], a[1], ZS[i]], [b[0], b[1], ZS[i + 1]]); } ctx.stroke(); }
    }
    // ゴールの線
    if (D > me.m - 4 && D < me.m + 350) { const a = g.pos(D - 0.2, -0.15), b = g.pos(D + 0.2, -0.15), c2 = g.pos(D + 0.2, Wt + 0.15), d = g.pos(D - 0.2, Wt + 0.15), zg = Z(D) + 0.01; poly3([[a[0], a[1], zg], [b[0], b[1], zg], [c2[0], c2[1], zg], [d[0], d[1], zg]], 'rgba(255,255,255,.9)'); }
    // ラチ: 上の横木と、近くの柱
    for (const ln of [-0.15, Wt + 0.15]) {
      ctx.strokeStyle = '#F4F4F0'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i + 1 < ss.length; i++) { const a = E[i][ln < 0 ? 0 : 1], b = E[i + 1][ln < 0 ? 0 : 1]; line3([a[0], a[1], ZS[i] + 1.0], [b[0], b[1], ZS[i + 1] + 1.0]); }
      ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let s = Math.ceil((me.m - 3) / 2.5) * 2.5; s < me.m + 70; s += 2.5) { const p = g.pos(s, ln), z = Z(s); line3([p[0], p[1], z], [p[0], p[1], z + 1.0]); }
      ctx.stroke();
    }
    // ハロン棒とゴール板（内ラチの内）
    const labels = [];
    for (let rem = 200; rem < D; rem += 200) {
      const m = D - rem; if (m < me.m - 2 || m > me.m + 250) continue;
      const p = g.pos(m, -1.3), [f, r] = toCam(p[0], p[1]); if (f < NEAR) continue;
      const X = sx(f, r), s = F / f, z = Z(m);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? '#FFFFFF' : '#C62C2F'; ctx.fillRect(X - s * 0.08, sy(f, z + 2.2 - k * 0.44), s * 0.16, s * 0.44); }
      if (s > 4) labels.push([X, sy(f, z + 2.5), String(rem), clamp(s * 0.6, 9, 14)]);
    }
    // ゴール板: 絵があれば、コースと平行な板として遠近で描く（goalpost.js）。なければ今までの白い丸の板
    if (!(goal && goal.drawE(ctx, { toCam, sx, sy, NEAR, W, Z }))) { const p = g.pos(D, -3), [f, r] = toCam(p[0], p[1]), z = Z(D); if (f > NEAR && f < 400) { const X = sx(f, r), s = F / f; ctx.fillStyle = '#E9E9E4'; ctx.fillRect(X - s * 0.06, sy(f, z + 3), s * 0.12, s * 3); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(X, sy(f, z + 3.3), s * 0.55, 0, T2); ctx.fill(); ctx.strokeStyle = '#C62C2F'; ctx.lineWidth = Math.max(1, s * 0.15); ctx.stroke(); } }
    // ゲート（発走前は扉が閉まっている）
    if (me.m < 12) {
      const gl = k => 0.49 + k * 1.02;
      ctx.strokeStyle = '#2F6E57'; ctx.lineWidth = 3; ctx.beginPath();
      for (let k = 0; k <= N; k++) for (const m of [0.6, -3.2]) { const p = g.pos(m, gl(k)), z = Z(m); line3([p[0], p[1], z], [p[0], p[1], z + 2.6]); }
      for (const m of [0.6, -3.2]) { const a = g.pos(m, gl(0)), b = g.pos(m, gl(N)), z = Z(m); line3([a[0], a[1], z + 2.6], [b[0], b[1], z + 2.6]); }
      ctx.stroke();
      const zd = Z(0.6);
      if (t < 0) for (let k = 0; k < N; k++) { const a = g.pos(0.6, gl(k) + 0.05), b = g.pos(0.6, gl(k + 1) - 0.05); poly3([[a[0], a[1], zd + 0.3], [b[0], b[1], zd + 0.3], [b[0], b[1], zd + 1.9], [a[0], a[1], zd + 1.9]], 'rgba(47,110,87,.92)'); }
    }
    return labels;
  }

  // 前の馬が蹴り上げる土や芝。近づくとカメラに当たる（ダートでは画面に土の点が残る）。
  // ほかの馬の体に当たった土はそこで消える（前は体を通り抜けて、後ろの馬の体の上に出た。2026年12月、ユーザー）。
  // 体は鼻先から 2.65m 後ろまで・幅 0.76m・地面から 0.15〜2.25m（騎手まで）の箱。蹴った馬の体とは当たらない。
  // 自分の馬とは当てない（箱がカメラのまわりにあり、カメラに当たる土の点の手前で、コマの間隔しだいで土が消えた。1.5m より近い土は描かず、自分の馬の絵がその上に重なる）
  function kick(st, me, dt) {
    if (dt <= 0) return;
    for (const s of st) {
      if (s === me || s.v < 8) continue;
      const d = s.m - me.m; if (d < 0.5 || d > 30) continue;
      if (rnd() > dt * (surfAt(s.m) === 'ダ' ? 9 : 4)) continue;
      const p = g.pos(s.m - 2.8, s.lane + (rnd() - 0.5) * 0.6), z0 = Z(s.m - 2.8);
      parts.push({ x: p[0], y: p[1], z: z0 + 0.2, z0, vx: -p[4] * (3 + rnd() * 4) + (rnd() - 0.5), vy: -p[5] * (3 + rnd() * 4) + (rnd() - 0.5), vz: 2 + rnd() * 3, life: 1.1, col: surfAt(s.m) === 'ダ' ? (P.wet > 0.4 ? P.dirt2 : P.dirtHi) : rnd() < 0.5 ? '#5A4630' : P.turf2, r: 0.05 + rnd() * 0.06, src: s });
    }
    if (!parts.length) return;
    const bodies = [];
    for (const s of st) { const d = s.m - me.m; if (s === me || d < -10 || d > 40) continue; const p = g.pos(s.m - 1.3, s.lane); bodies.push([s, p[0], p[1], p[4], p[5], Z(s.m - 1.3)]); }
    for (const q of parts) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 9.8 * dt; q.life -= dt;
      if (q.z < q.z0) { q.z = q.z0; q.vz = 0; q.vx *= 0.3; q.vy *= 0.3; }
      const [f, r] = toCam(q.x, q.y);
      if (f > 0 && f < 1.2 && Math.abs(r) < 0.8 && q.z - q.z0 > 0.9 && surfAt(me.m) === 'ダ' && specks.length < 40) { specks.push([W / 2 + r * W * 0.5, H * (0.2 + rnd() * 0.6), 2 + rnd() * 4, 2.5, q.col]); q.life = 0; continue; }
      for (const [s, bx, by, tx, ty, bz] of bodies) {
        if (s === q.src) continue;
        const dx = q.x - bx, dy = q.y - by, h = q.z - bz;
        if (h > 0.15 && h < 2.25 && Math.abs(dx * tx + dy * ty) < 1.35 && Math.abs(dx * ty - dy * tx) < 0.38) { q.life = 0; break; }
      }
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    if (parts.length > 400) parts.splice(0, parts.length - 400);
  }

  // 手前の自分の馬。両耳のあいだから前を見る構図: 首は手前ほど太く、たてがみは右へ流れ、頭の上に耳と頭絡。手綱は首の両わきを通って騎手の手へ
  // 完歩でうなずき、追うと手が前後に動く。掛かると頭が上がり、手を引く。横の大きさは u（横長の画面でも首が太りすぎないように）
  function foreground(me, run, c, push, fight) {
    const h = me.h, pal = fxPal(h.coat), c1 = fxSilk(h.silk, 1), sleeve = h.silk.p === 0 ? fxSilk(h.silk, 2) : c1, u = Math.min(W, H * 1.8);
    const nod = H * (0.024 + 0.012 * push) * Math.sin(T2 * (c - 0.35)) * run - fight * H * 0.05;
    const px = W / 2, py = H * 0.67 + nod, hw0 = u * 0.2, hw1 = u * 0.048, yN = H * 0.9 + nod * 0.4;
    // 首
    const neck = new Path2D(); neck.moveTo(px - hw0, H + 6);
    neck.bezierCurveTo(px - hw0 * 0.85, yN, px - hw1 * 1.7, py + H * 0.08, px - hw1, py + H * 0.016);
    neck.quadraticCurveTo(px, py - H * 0.018, px + hw1, py + H * 0.016);
    neck.bezierCurveTo(px + hw1 * 1.7, py + H * 0.08, px + hw0 * 0.85, yN, px + hw0, H + 6); neck.closePath();
    const gx = ctx.createLinearGradient(px - hw0, 0, px + hw0, 0);
    gx.addColorStop(0, fxShade(pal[0], -0.4)); gx.addColorStop(0.3, pal[0]); gx.addColorStop(0.45, fxShade(pal[0], 0.14)); gx.addColorStop(0.7, pal[0]); gx.addColorStop(1, fxShade(pal[0], -0.4));
    ctx.fillStyle = gx; ctx.fill(neck);
    ctx.save(); ctx.clip(neck);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = u * 0.035; ctx.stroke(neck);   // ふちの陰
    const gv = ctx.createLinearGradient(0, py, 0, H); gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = gv; ctx.fillRect(0, py, W, H - py);
    ctx.restore();
    // たてがみ（首の上の線から右へ垂れる。走りで揺れる）
    const crest = t => [fxLerp(px + u * 0.02, px + hw1 * 0.3, Math.pow(t, 0.8)), fxLerp(H + 4, py + H * 0.035, t)];
    ctx.strokeStyle = pal[1]; ctx.lineCap = 'round';
    ctx.lineWidth = u * 0.012; ctx.beginPath(); for (let k = 0; k <= 12; k++) { const [x, y] = crest(k / 12); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    ctx.globalAlpha = 0.85;
    for (let k = 0; k < 11; k++) {
      const t = k / 10, [x, y] = crest(t), len = fxLerp(u * 0.09, u * 0.025, t), fl = Math.sin(T2 * c + k * 0.9) * 0.18 * run;
      ctx.lineWidth = fxLerp(u * 0.02, u * 0.006, t); ctx.beginPath(); ctx.moveTo(x - u * 0.004, y); ctx.quadraticCurveTo(x + len * 0.55, y + len * (0.1 - fl), x + len * 0.9, y + len * (0.75 + fl)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 耳（耳の後ろが見える。ときどき片耳が後ろを向く）
    for (const e of [-1, 1]) {
      const back = Math.max(0, Math.sin(T2 * (c * 0.23 + (e > 0 ? 0.4 : 0))) - 0.85) / 0.15, ex = px + e * hw1 * 0.62, ey = py + H * 0.006;
      const tx = ex + e * u * (0.012 + 0.02 * back), ty = ey - H * (0.085 - 0.035 * back), w = u * 0.013;
      ctx.fillStyle = fxShade(pal[0], -0.08); ctx.beginPath(); ctx.moveTo(ex - w, ey); ctx.quadraticCurveTo(ex - w * 1.3, ty + H * 0.03, tx, ty); ctx.quadraticCurveTo(ex + w * 1.3, ty + H * 0.03, ex + w, ey); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = fxShade(pal[0], -0.45); ctx.lineWidth = Math.max(1, u * 0.003); ctx.stroke();
    }
    // 頭絡（耳の後ろを回る革ひもと、ほおへ下りるひも）
    ctx.strokeStyle = '#2B1F17'; ctx.lineWidth = Math.max(2, u * 0.009);
    ctx.beginPath(); ctx.moveTo(px - hw1 * 1.25, py + H * 0.04); ctx.quadraticCurveTo(px, py + H * 0.004, px + hw1 * 1.25, py + H * 0.04); ctx.stroke();
    for (const e of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px + e * hw1 * 1.2, py + H * 0.036); ctx.lineTo(px + e * hw1 * 1.45, py + H * 0.085); ctx.stroke(); }
    // 手と手綱（手は首の上で手綱を握る）
    const pa = push * Math.sin(T2 * c), hy = H * (0.845 - 0.03 * pa) + fight * H * 0.045 + nod * 0.3, hx = u * (0.05 + 0.006 * pa);
    ctx.strokeStyle = '#3A2A1E'; ctx.lineWidth = Math.max(2, u * 0.006);
    for (const e of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px + e * hw1 * 1.45, py + H * 0.085); ctx.quadraticCurveTo(px + e * u * 0.085, fxLerp(py, hy, 0.6), px + e * hx, hy); ctx.stroke(); }
    for (const e of [-1, 1]) {
      const wx = px + e * (hx + u * 0.01), wy = hy + H * 0.016, sx0 = px + e * u * 0.26, sy0 = H + u * 0.04;
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = u * 0.056; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(wx, wy + u * 0.006); ctx.stroke();
      ctx.strokeStyle = sleeve; ctx.lineWidth = u * 0.048; ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = u * 0.01; ctx.beginPath(); ctx.moveTo(sx0 - e * u * 0.01, sy0 - u * 0.02); ctx.lineTo(wx - e * u * 0.005, wy - u * 0.012); ctx.stroke();
      ctx.fillStyle = '#F2F0EA'; ctx.beginPath(); ctx.ellipse(px + e * hx, hy, u * 0.019, u * 0.014, e * 0.5, 0, T2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = Math.max(1, u * 0.0025); ctx.stroke();
    }
  }

  // 自分の馬の首と頭を清書した絵（FX_JCAM の own・ownd。追う馬は ownd）で描く。下絵のカメラの光の中心を、画面の真ん中・坂で傾ける前の地平線の高さ（yH0）に置き、
  // 下絵の 1px を F / 下絵の F px に。コマは完歩の時点にいちばん近いもの（下絵のコマ k は完歩の k/10）。
  // 駈歩・掛かり・止まっているときも同じ絵（途中でいまの絵に替わると、腕と首の大きな絵が出たり消えたりする）。
  // 絵の下の端が画面の下より上になる縦長の画面では、下の端が画面の下に届くまで大きくする（前は線と面の首 foreground に替えた。騎手目線は清書の絵だけを出す。
  // 2026年12月、ユーザー）。塗り終える前は描かない。清書の絵がないとき（FX_JCAM がない）だけ false（線と面の首）
  let ownSt = {};   // 自分の馬の絵の選び方（大きさ・前に描いた絵）。目線の馬を替えたら新しくする（ほかの馬の st と分ける）
  const ownScale = M => Math.max(F / M.F, (H + 2 - yH0) / ((M.ch - M.ay) / M.K));
  function ownFrame(me, c, push) {
    if (ownSt.me !== me) ownSt = { me };
    if (typeof fxJcReady !== 'function' || !fxJcReady()) return false;
    const set = push > 0.35 ? 'ownd' : 'own', M = FX_JCAM.sets[set]; if (!M) return false;
    const sc = ownScale(M), pk = fxJcPick(ownSt, me.h, set, sc, dpr, push);
    if (pk) fxJcPaint(ctx, W / 2, yH0, sc, pk, Math.round((c - Math.floor(c)) * 10) % 10, false);
    return true;
  }

  // ほかの馬の清書した絵の置き場所・大きさ・組を決める（frame と、先に塗る絵を決める plan で同じ決まり）。ps: 馬ごとに覚える物（組・反転・横40度の縁。frame は馬の物 s、plan は別の物）。
  // 下絵のカメラが見た鞍の平均（FX_JCAM の target）を写した所に置き、大きさはその所の 1m。鞍の平均が 1.1m より近い・1m が FX_JC.minPx より小さいときは null
  const turnOf = (s, f, r) => { const hf = s.hx * fx + s.hy * fy, hr = s.hx * rx + s.hy * ry; return (hr * f - hf * r) / Math.hypot(f, r); };
  const pushOf = (s, homeM) => s.m > homeM && !s.done ? clamp((s.m - homeM) / 150, 0, 1) : 0;
  function jcSel(s, ps, push, turn) {
    const tg = FX_JCAM.sets.back.target, ms = s.m - 1.9 + tg[0], q = g.pos(ms, s.lane), [fs, rs] = toCam(q[0], q[1]);
    const ppm = F / Math.max(0.5, fs), deg = Math.asin(Math.min(1, Math.abs(turn))) * 180 / Math.PI;
    if (!(fs > 1.1 && ppm * dpr >= FX_JC.minPx)) return null;
    if (deg > 5 || ps.jcMir == null) ps.jcMir = turn < 0;
    const JX = sx(fs, rs), JY = sy(fs, Z(ms) + tg[2]), dist = Math.hypot(fs, rs);
    let set = fxJcSet(ps, deg, push, dist);
    // 横40度の切れた縁が画面に入るか（入ったら、画面の幅の 3% 外へ出るまで斜め30度を続ける。完歩の揺れで組が行き来しないように）
    if (set.startsWith('q40')) { const M4 = FX_JCAM.sets[set], e = M4.ax * ppm / M4.ppm, m = ps.jcEdge ? -W * 0.03 : 0; ps.jcEdge = ps.jcMir ? JX + e < W - m : JX - e > m; if (ps.jcEdge) set = set.replace('q40', 'q30'); }
    else ps.jcEdge = false;
    return { set, ppm, deg, dist, JX, JY, fs };
  }
  // 先に塗る絵を決める（映像を始める前・騎手目線に替えたとき・目線の馬を替えたとき、と走っているあいだの先読み）。時刻 t0〜t1 を step 秒ごとに、
  // frame と同じ決まりで、自分の馬と画面に入るほかの馬の組・大きさを数える。カメラの向きは試したあと元に戻す（馬の状態 mo.at は次のコマで求め直す）。
  // 返す物: [{ h, set, lv, t }]（はじめて使う時刻の順）
  function plan(t0, t1, step = 0.25) {
    if (typeof fxJcReady !== 'function' || !fxJcReady() || !FX_JCAM.sets.back) return [];
    const keep = { ...cam }, kc = [cx, cy, ch, fx, fy, rx, ry, yH], ps = new Map(), own = {}, out = new Map();
    const add = (h, set, lv, t) => { const key = fxJcKey(h, set, lv); if (!out.has(key)) out.set(key, { h, set, lv, t }); };
    const homeM = g.straight ? D - 480 : g.mHome + 40;
    let first = true;
    for (let t = t0; t <= t1 + 1e-6; t += step) {
      const st = mo.at(t), me = st[who] || st[0];
      aim(me, t, first ? 0 : step, { cut: first }); first = false;
      const oset = pushOf(me, homeM) > 0.35 ? 'ownd' : 'own', OM = FX_JCAM.sets[oset];
      if (OM) add(me.h, oset, fxJcLevel(own, OM, ownScale(OM), dpr), t);
      for (const s of st) {
        if (s === me) continue;
        const p = g.pos(s.m - 1.7, s.lane), [f, r] = toCam(p[0], p[1]);
        if (f < 1 || Math.abs(r) > f * 1.7 + 1 || f > 260) continue;
        let q = ps.get(s); if (!q) ps.set(s, q = {});
        const sel = jcSel(s, q, pushOf(s, homeM), turnOf(s, f, r)); if (!sel) continue;
        add(s.h, sel.set, fxJcLevel(q, FX_JCAM.sets[sel.set], sel.ppm, dpr), t);
      }
    }
    Object.assign(cam, keep); [cx, cy, ch, fx, fy, rx, ry, yH] = kc;
    return [...out.values()].sort((a, b) => a.t - b.t);
  }
  // 先に塗る: 時刻 t から span 秒ぶんの絵を、ms ミリ秒まで塗る（jcam.js の fxJcPrepare）。返す物: Promise（全部塗れたら true）
  const prewarm = (t, span = 20, ms = 4000) => typeof fxJcPrepare === 'function' ? fxJcPrepare(plan(t, t + span), ms) : Promise.resolve(true);
  let planAt = -1e9;   // 走っているあいだの先読みを最後にした時刻

  function weather(wdt) {
    const n = (P.rain || P.snow) * 0.6; if (!n) return;
    while (drops.length < n) drops.push([rnd() * T2, rnd(), 0.5 + rnd()]);
    ctx.strokeStyle = P.rain ? 'rgba(225,232,240,.45)' : 'rgba(255,255,255,.9)'; ctx.lineWidth = P.rain ? 1 : 2.5; ctx.lineCap = 'round'; ctx.beginPath();
    for (const d of drops) {
      // 消失点から外へ広がる（前へ進むと雨や雪がこちらへ来る）
      d[1] += wdt * (P.rain ? 1.6 : 0.5) * d[2] * (0.4 + d[1]); if (d[1] > 1.2) { d[1] = 0.02; d[0] = rnd() * T2; }
      const R = Math.hypot(W, H) * 0.6 * d[1], x = W / 2 + Math.cos(d[0]) * R, y = yH + Math.sin(d[0]) * R * 0.8, L = P.rain ? 6 + 20 * d[1] : 0.5;
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(d[0]) * L, y + Math.sin(d[0]) * L * 0.8);
    }
    ctx.stroke();
  }

  function frame(t, dt, o = {}) {
    const st = mo.at(t), ord = st.slice().sort((a, b) => b.m - a.m), me = st[who] || st[0];
    if (o.cut || dt < 0) { parts.length = 0; specks.length = 0; }
    const { run, c, roll } = aim(me, t, dt, o);
    const homeM = g.straight ? D - 480 : g.mHome + 40, push = me.m > homeM && !me.done ? clamp((me.m - homeM) / 150, 0, 1) : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save(); ctx.translate(W / 2, H * 0.7); ctx.rotate(roll); ctx.translate(-W / 2, -H * 0.7);
    sky(o); scenery();
    const labels = course(me, t);
    // ほかの馬（遠いほうから）。1m が FX_JC.minPx（6）画素より大きい馬は清書した絵（js/ui/racefx/jcam.js。遠い馬は小さい大きさ xs で塗る）、ほかは線と面の後ろ姿（fxHorseBack）
    kick(st, me, dt);
    const vis = [], jcOn = typeof fxJcReady === 'function' && fxJcReady() && !!FX_JCAM.sets.back;
    for (const s of st) {
      if (s === me) continue;
      const p = g.pos(s.m - 1.7, s.lane), [f, r] = toCam(p[0], p[1]);
      if (f < 1 || Math.abs(r) > f * 1.7 + 1 || f > 260) continue;   // 線と面の馬は 3m より近いと形が崩れるので出さない（3〜4mで薄く出す）。清書した絵は 1m まで（この点は鞍の平均の 8cm 後ろ。鞍の平均が 1.1m で消し終えてから外す）
      vis.push({ s, f, r, z: Z(s.m - 1.7) });
    }
    vis.sort((a, b) => b.f - a.f);
    // 土や芝は、馬と遠いほうから順に重ねる（馬より奥の土は馬の後ろに隠れる。前は全部の馬の上に描いて、奥の土が手前の馬の体を通り抜けて見えた）
    const dirt = [];
    for (const q of parts) { const [f, r] = toCam(q.x, q.y); if (f >= 1.5) dirt.push([f, r, q]); }
    dirt.sort((a, b) => b[0] - a[0]);
    let di = 0;
    const dirtTo = f0 => {
      if (di >= dirt.length || dirt[di][0] <= f0) return;
      for (; di < dirt.length && dirt[di][0] > f0; di++) { const [f, r, q] = dirt[di], d = Math.min(7, q.r * F / f); ctx.globalAlpha = clamp(q.life, 0, 1); ctx.fillStyle = q.col; ctx.fillRect(sx(f, r) - d, sy(f, q.z) - d, d * 2, d * 2); }
      ctx.globalAlpha = 1;
    };
    const boxes = [];   // 馬の四角（小さな地図を薄くするかどうかに使う）
    for (const { s, f, r, z } of vis) {
      dirtTo(f);
      // 見る線に対する馬の向き（sin）。横を向いた絵に切り替えず、後ろ姿のまま斜めにして胴の横と首を見せる
      const X = sx(f, r), Y = sy(f, z), sc = F / f, turn = turnOf(s, f, r);
      const oo = { run: clamp(s.v / 12, 0, 1), push: pushOf(s, homeM), fight: s.fight, turn, f }, a = clamp(f - 3, 0, 1);
      // 清書した絵: 下絵のカメラが見た鞍の平均（FX_JCAM の target。馬の中の点）を写した所に置き、大きさはその所の 1m（カメラの前への距離で。
      // 地面やラチと同じ遠近にする。まっすぐの距離で縮めると、画面の端の馬が小さくなり、蹄が地面から浮いた）。
      // 組は見る向き（0〜15度 真後ろ・15〜35度 斜め30度・ほか 横40度。直線で追う馬は追う組）。馬の左から見るときは左右反転（真後ろの ±5度は前の向きを続ける）。
      // 横40度の絵は馬の後ろが下絵の縁で切れているので、その縁が画面に入るときは斜め30度で描く。コマは完歩の時点にいちばん近いもの。
      // 掛かった馬も清書した絵（全力の組。首を上げた絵はまだない。線と面の馬にすると、近い馬が大きく半分透けて出た）。3m より近い馬（線と面の馬は出さない）は遅くても清書した絵。鞍の平均が 1.1m より近い馬（横に並んで体がカメラの横・後ろにある）は出さず、
      // 1.1〜1.5m で薄く出す（前は 0.6m まで出して、すぐ横の馬が画面いっぱいの半分透けた絵になった。1.8〜2.4m で薄くすると、並んで走る馬が何秒も透けたままだった）
      // 騎手目線は清書の絵だけを出す（2026年12月、ユーザー）: 遅い馬（スタートの直後・ゴールのあと）も全力の絵（自分の馬と同じ。駈歩の絵はまだない）。
      // 絵がまだない馬（塗り終える前）は描かない（前は線と面の馬 fxHorseBack）。線と面の馬は、清書の絵のデータがないとき（道具のページ）だけ
      let jp = null;
      if (jcOn) {
        const sel = jcSel(s, s, oo.push, turn);
        const pk = sel && fxJcPick(s, s.h, sel.set, sel.ppm, dpr, oo.push, sel.deg, sel.dist);
        if (pk) jp = { pk, X: sel.JX, Y: sel.JY, ppm: sel.ppm, k: Math.round((s.ph - Math.floor(s.ph)) * 10) % 10, fa: clamp((sel.fs - 1.1) / 0.4, 0, 1) };
      }
      s.jcDrawn = !!jp;
      if (!jp && (jcOn || f < 3)) continue;   // 描かない馬は、影も小さな地図の四角も出さない
      boxes.push([X - sc * (0.6 + Math.abs(turn) * 1.4), Y - sc * 2.6, X + sc * (0.6 + Math.abs(turn) * 1.4), Y]);
      const fa = jp ? jp.fa : 1;
      ctx.fillStyle = `rgba(0,0,0,${(0.1 + 0.15 * P.sun) * fa})`; ctx.beginPath(); ctx.ellipse(X + sc * turn * 0.3, Y, sc * (0.45 + 0.9 * Math.abs(turn)), sc * 0.12, 0, 0, T2); ctx.fill();
      if (jp) { fxJcPaint(ctx, jp.X, jp.Y, jp.ppm, jp.pk, jp.k, s.jcMir, fa); continue; }
      if (a >= 1) { fxHorseBack(ctx, X, Y, sc, s.ph, s.h, oo); continue; }
      // 薄く出すときは、別の画面に描いてから1枚の絵として重ねる（部品ごとに薄くすると重なりが透けて見えるため）
      if (!ghost) ghost = document.createElement('canvas');
      if (ghost.width !== cv.width || ghost.height !== cv.height) { ghost.width = cv.width; ghost.height = cv.height; }
      const gc = ghost.getContext('2d'); gc.setTransform(1, 0, 0, 1, 0, 0); gc.clearRect(0, 0, ghost.width, ghost.height); gc.setTransform(ctx.getTransform());
      fxHorseBack(gc, X, Y, sc, s.ph, s.h, oo);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(ghost, 0, 0); ctx.restore();
    }
    dirtTo(-Infinity);
    if (!ownFrame(me, c, push) && !jcOn) foreground(me, run, c, push, me.fight);
    ctx.restore();
    // 文字（傾けない）: 馬番の札、ハロン棒の残り距離、だれの目線か
    ctx.font = `600 11px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [lx, ly, tx, fs] of labels) { ctx.font = `600 ${Math.round(fs)}px ${FONT_BODY}`; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.strokeText(tx, lx, ly); ctx.fillStyle = '#FFFFFF'; ctx.fillText(tx, lx, ly); }
    // 清書した絵の騎手は伏せているので（ヘルメットの上が 2.1m ほど）、札を低めに置く
    for (const { s, f, r, z } of vis) if (f < 120 && (jcOn ? s.jcDrawn : f >= 3)) fxBadge(ctx, sx(f, r), sy(f, z + (s.jcDrawn ? 2.4 : 2.75)) - 6, s.h, clamp(Math.round(F / f * 0.42), 8, 13));
    for (let i = specks.length - 1; i >= 0; i--) { const k = specks[i]; k[3] -= o.wdt || 0; if (k[3] <= 0) { specks.splice(i, 1); continue; } ctx.globalAlpha = clamp(k[3] / 2.5, 0, 0.8); ctx.fillStyle = k[4]; ctx.beginPath(); ctx.arc(k[0], k[1], k[2], 0, T2); ctx.fill(); }
    ctx.globalAlpha = 1;
    weather(o.wdt || 0);
    const tag = `${me.h.no}番 ${me.h.nm}の目線`, y0 = (o.top || 10) + 4;
    ctx.font = `700 12px ${FONT_BODY}`; const w = ctx.measureText(tag).width + 14;
    fxRRect(ctx, 10, y0, w, 22, 6); ctx.fillStyle = 'rgba(10,18,14,.72)'; ctx.fill();
    const [bg] = fxCap(me.h.waku); ctx.fillStyle = bg; ctx.fillRect(10, y0, 4, 22);
    ctx.fillStyle = me.h.mine ? '#FFD45A' : '#FFFFFF'; ctx.textAlign = 'left'; ctx.fillText(tag, 18, y0 + 11.5);
    mini(ctx, dpr, W, ord, dt, o, { focus: me, boxes });
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.4, W / 2, H * 0.45, Math.hypot(W, H) * 0.65);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // 先読み: 走っているあいだ、レースの 1秒ごとに、この先 0.5〜6秒で使う絵を、いま使う絵のあとに塗るよう積む（はじめて画面に入る馬・組が替わる馬で、絵がなくて描けない時間を作らない）。
    // 馬の状態（mo.at）を先の時刻で求めるので、このコマを描き終えてから
    if (jcOn && dt > 0 && Math.abs(t - planAt) > 1) {
      planAt = t;
      for (const e of plan(t + 0.5, t + 6, 0.5)) fxJcWant(e.h, e.set, e.lv, 0.5 / (1 + e.t - t), true);   // いま要る絵の順は下げない
    }
  }

  return { kind: 'E', frame, resize, cam, plan, prewarm, setWho(i) { who = clamp(i | 0, 0, N - 1); cam.ok = false; parts.length = 0; specks.length = 0; ownSt = {}; planAt = -1e9; }, get who() { return who; } };
}
