// A: 上空からの中継映像。fxGeom の実際のコースの形に、芝の刈り目・ダートの砂・ラチ・スタンド・ハロン棒・ゴール板を描き、
// 先頭集団を追うカメラ（コーナーでは寄り、直線では引く）で、上から見た馬（枠色の帽子と勝負服）と馬番の札を描く
// 使い方: const r = fxOverhead(canvas, fxMotion(res)); r.resize(); 毎フレーム r.frame(時刻, 進んだ秒, { replay, cut, wdt })
'use strict';

function fxOverhead(cv, mo) {
  const g = mo.g, D = mo.D, N = mo.N, ctx = cv.getContext('2d'), P = fxScenePal(mo), rnd = fxRng(hash32('A|' + g.venue + mo.rc.id));
  const turf = mo.rc.sf === '芝', T2 = Math.PI * 2;
  let W = 300, H = 200, dpr = 1, pat = null, mow = null;
  const cam = { x: 0, y: 0, z: 4, ok: false }, parts = [], acc = new Float32Array(N), drops = [];
  // 線の点を前もって作る（点は等間隔。sp はその間隔で、芝の縞の位置合わせに使う）
  const loopPts = (lp, off, st = 4) => { const a = g.poly(lp, off, st); a.sp = lp.L.lap / (a.length / 2 - 1); return a; };
  const stripPts = (m0, m1, lane) => { const a = g.path(m0, m1, lane, 3); a.sp = (m1 - m0) / (a.length / 2 - 1); return a; };
  const L = g.loops.map(lp => ({ lp, mid: loopPts(lp, lp.W / 2), inn: loopPts(lp, -0.15), out: loopPts(lp, lp.W + 0.15) }));
  const RL = L.find(l => l.lp.race), lanes = []; for (let v = 3; v < g.W - 1; v += 3) lanes.push(v);   // ダートの筋（3m ごと。広いコースは外まで）
  // レースでない周回は、狭い周回から帯とラチを描き、そのあとにレースのコースの帯を重ねる。周回ごとに幅が違うので、ほかの周回のラチが
  // レースのコース（や、より広い周回）の中を通る所がある。それを上の帯で隠す（新潟の芝直線で仮柵 B の日は、芝外の外ラチが直線の馬群の中に引かれた）
  const others = L.filter(l => !l.lp.race).sort((a, b) => a.lp.W - b.lp.W);
  const harrow = !turf && RL ? lanes.map(v => loopPts(RL.lp, v)) : [];
  // 直線コースはゴールの先 g.runOut m まで描く（ゴールのあとに流す馬がコースの外に出ないように。前は 30m で、馬が芝生の上を走った）
  const sp = g.straight ? [-25, D + g.runOut] : g.chute ? [0, g.chute + 2] : null;
  // 上から見た馬の絵（fxHorseTop）は胴の真ん中に置く。動きの m は鼻先の所（横からの映像・写真判定・騎手目線と同じ）なので、鼻先から NOSE m 後ろへずらす
  // （前は胴の真ん中を m に置いたので、ゲートの前の扉から鼻が 1m ほど出て、ゴールも 1.8m 早く鼻先が線を越えた）
  const NOSE = 1.75, X0 = s => s.x - s.hx * NOSE, Y0 = s => s.y - s.hy * NOSE;
  const strip = sp && { s: g.straight || g.turfStart ? '芝' : mo.rc.sf, mid: stripPts(sp[0], sp[1], g.W / 2), inn: stripPts(sp[0], sp[1], -0.15), out: stripPts(sp[0], sp[1], g.W + 0.15) };
  const outer = g.loops.length ? g.loops.reduce((a, b) => b.L.lap > a.L.lap ? b : a) : null;
  const grounds = outer && g.poly(outer, outer.W + 16, 6), inner = g.infield && g.poly(g.infield.lp, -1.5, 6);
  const wearPts = turf && RL && (mo.rc.wear || 0) > 0.5 ? loopPts(RL.lp, 2.4) : null;
  // 木（外周と内馬場）・観客・水たまり
  const trees = [];
  if (outer) for (let k = 0; k < 150; k++) { const p = outer.at(rnd() * outer.L.lap, outer.W + 20 + rnd() * 26); if (p[1] > g.stand.y0 - 8 && p[0] > g.stand.x0 - 10 && p[0] < g.stand.x1 + 10) continue; trees.push([p[0], p[1], 2.4 + rnd() * 2.8]); }
  if (g.infield) for (let k = 0; k < 70; k++) { const p = g.infield.lp.at(rnd() * g.infield.lp.L.lap, -(8 + rnd() * 16)); if (p[1] > -40 && Math.abs(p[0] - g.infield.x) < g.infield.hw * 0.6) continue; trees.push([p[0], p[1], 2 + rnd() * 2.4]); }
  const crowd = []; for (let k = 0; k < 900; k++) crowd.push([fxLerp(g.stand.x0, g.stand.x1, rnd()), g.stand.y0 - 9 + rnd() * 8, ['#D9D3C4', '#3C4A66', '#B23A3A', '#E7C95A', '#F2F2F2', '#556B4A', '#1E1E1E'][Math.floor(rnd() * 7)]]);
  // 坂（高さが1m以上変わる所）: 上りは暖かい色、下りは青い陰をコースに重ね、高さ25cmごとの等高線をコースを横切って引き（線が詰んでいるほど急）、外ラチの外に札を出す
  const slopeBands = g.slopes.map(sl => {
    const cl = []; for (let m = sl.m0 + 1; m <= sl.m1; m++) if (Math.floor(g.z(m) / 0.25) !== Math.floor(g.z(m - 1) / 0.25)) cl.push([g.pos(m, -0.15), g.pos(m, g.W + 0.15)]);
    return { ...sl, a: stripPts(sl.m0, sl.m1, g.W / 2), cl, tag: `${sl.rise > 0 ? '上り坂' : '下り坂'} ${Math.abs(sl.rise).toFixed(1)}m` };
  });
  const puddles = !turf && P.wet > 0.5 ?Array.from({ length: Math.round(D / 18) }, () => [rnd() * D, 1 + rnd() * (g.W - 2), 0.8 + rnd() * 2.2]) : [];

  const path = (a, close) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) ctx.lineTo(a[i], a[i + 1]); if (close) ctx.closePath(); };
  // 線は画面に入っている部分だけ引く（寄っているときに、コース全体の線を毎フレーム引かずに済む）
  let vb = [-1e9, 1e9, -1e9, 1e9];
  const runs = a => {
    const out = [], n = a.length / 2; let s = -1;
    for (let i = 0; i < n; i++) { const x = a[i * 2], y = a[i * 2 + 1], v = x > vb[0] && x < vb[1] && y > vb[2] && y < vb[3]; if (v && s < 0) s = Math.max(0, i - 1); else if (!v && s >= 0) { out.push([s, i]); s = -1; } }
    if (s >= 0) out.push([s, n - 1]);
    return out;
  };
  const vpath = (a, rs) => { ctx.beginPath(); for (const [i0, i1] of rs) { ctx.moveTo(a[i0 * 2], a[i0 * 2 + 1]); for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(a[i * 2], a[i * 2 + 1]); } };
  function band(a, w, s, race) {
    const rs = runs(a); if (!rs.length) return;
    vpath(a, rs); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.strokeStyle = s === '芝' ? P.turf : P.dirt; ctx.stroke();
    if (s === '芝') {
      // 刈り目の縞は、区切った線ごとに位相を合わせて地面に貼りつける
      ctx.setLineDash([6, 6]); ctx.strokeStyle = P.turf2; ctx.globalAlpha = race ? 0.6 : 0.35;
      for (const r of rs) { vpath(a, [r]); ctx.lineDashOffset = (r[0] * a.sp) % 12; ctx.stroke(); }
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
    } else if (pat) { ctx.strokeStyle = pat; ctx.globalAlpha = 0.8; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function rail(a, z) {
    const rs = runs(a); if (!rs.length) return;
    const w = Math.max(0.22, 1.3 / z);
    ctx.save(); ctx.translate(0.35 * P.sun + 0.1, 0.3 * P.sun + 0.1); vpath(a, rs); ctx.lineWidth = w * 1.4; ctx.strokeStyle = `rgba(0,0,0,${0.12 + 0.18 * P.sun})`; ctx.stroke(); ctx.restore();
    vpath(a, rs); ctx.lineWidth = w; ctx.strokeStyle = '#F7F7F3'; ctx.stroke();
  }
  function makePatterns() {
    const t1 = document.createElement('canvas'); t1.width = t1.height = 64;
    const c1 = t1.getContext('2d'); for (let i = 0; i < 300; i++) { c1.fillStyle = rnd() < 0.5 ? 'rgba(255,248,230,.28)' : 'rgba(60,40,20,.26)'; c1.fillRect(rnd() * 64, rnd() * 64, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
    const t2 = document.createElement('canvas'); t2.width = 2; t2.height = 1;
    const c2 = t2.getContext('2d'); c2.fillStyle = P.grass2; c2.fillRect(0, 0, 1, 1); c2.fillStyle = P.grass; c2.fillRect(1, 0, 1, 1);
    try {
      pat = ctx.createPattern(t1, 'repeat'); pat.setTransform(new DOMMatrix([0.06, 0, 0, 0.06, 0, 0]));
      mow = ctx.createPattern(t2, 'repeat'); mow.setTransform(new DOMMatrix().rotate(28).scale(12, 12));
    } catch (e) { pat = null; mow = null; }
  }

  function resize() {
    // 狭い画面（スマホ）は画素を減らして軽くする
    W = Math.max(200, cv.clientWidth); dpr = Math.min(W < 520 ? 1.5 : 2, window.devicePixelRatio || 1); H = Math.max(120, cv.clientHeight);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cam.ok = false;
  }

  // カメラ: 先頭集団（再生中は1〜3着）を囲む四角に、先頭の少し先を足して合わせる。コーナーは寄り、直線は引く
  function aim(st, ord, t, dt, o) {
    const ld = ord[0], turn = g.curv(ld.m) > 0, home = ld.m > (g.straight ? D - 500 : g.mHome);
    // コーナーでは前の数頭だけを入れて寄り、直線では後ろまで入れて引く
    const grp = o.replay ? st.filter(s => s.h.i < 3) : ord.slice(0, turn ? clamp(Math.ceil(N * 0.3), 3, 6) : clamp(Math.ceil(N * 0.55), 3, 10));
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (const s of grp) add(s.x, s.y);
    const la = o.replay ? 6 : turn ? 2 : 10 + ld.v * 0.5; add(ld.x + ld.hx * la, ld.y + ld.hy * la);
    if (t < 1.5) for (const ln of [0, 1.5 + N * FX_STALL]) { const p = g.pos(0, ln); add(p[0], p[1]); }
    const zMin = Math.min(W, H) / 170, zMax = Math.min(W, H) / 34;
    let z = Math.min(W / (x1 - x0 + 22), H / (y1 - y0 + 22)) * (home ? 0.88 : 1);
    z = clamp(z, zMin, zMax * (o.replay ? 1.3 : 1));
    // 追いかける遅れ（速さ÷1.8）を先回りしておく（カメラを飛ばすときは要らない）
    const lead = ld.v / 1.8 * 0.7, tx = (x0 + x1) / 2 + ld.hx * lead, ty = (y0 + y1) / 2 + ld.hy * lead;
    if (!cam.ok || o.cut) { cam.x = tx - ld.hx * lead; cam.y = ty - ld.hy * lead; cam.z = z; cam.ok = true; return; }
    const k = 1 - Math.exp(-Math.max(0, dt) * 1.8), kz = 1 - Math.exp(-Math.max(0, dt) * 0.9);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z = Math.exp(fxLerp(Math.log(cam.z), Math.log(z), kz));
  }

  // 蹴り上げる芝・土・砂ぼこり（世界のm、時刻はレースの秒）
  function emit(s, dt) {
    if (dt <= 0 || s.v < 6) return;
    const i = s.h.i, sand = !turf && !(g.turfStart && s.m < g.chute);
    acc[i] += (sand ? (P.wet > 0.4 ? 9 : 6) : 4 + P.wet * 6) * dt;
    while (acc[i] >= 1) {
      acc[i] -= 1; if (parts.length > 700) continue;
      const sd = (rnd() - 0.5) * 0.7, bx = s.x - s.hx * (NOSE + 1.15) - s.hy * sd, by = s.y - s.hy * (NOSE + 1.15) + s.hx * sd, sp = 2 + rnd() * 3;
      const vx = -s.hx * sp + (rnd() - 0.5) * 1.6, vy = -s.hy * sp + (rnd() - 0.5) * 1.6;
      if (!sand) parts.push({ x: bx, y: by, vx, vy, r: 0.08 + rnd() * 0.12, gr: 0, life: 0.6, max: 0.6, col: rnd() < 0.55 ? '#5A4630' : P.turf2, k: 0 });
      else if (P.wet > 0.4) parts.push({ x: bx, y: by, vx: vx * 1.3, vy: vy * 1.3, r: 0.1 + rnd() * 0.12, gr: 0, life: 0.5, max: 0.5, col: P.dirt2, k: 0 });
      else parts.push({ x: bx, y: by, vx: vx * 0.4, vy: vy * 0.4, r: 0.35 + rnd() * 0.3, gr: 1.5, life: 1.4, max: 1.4, col: P.dirtHi, k: 1 });
    }
  }
  function stepParts(dt) {
    if (dt <= 0) return;
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; const d = Math.exp(-3 * dt); p.vx *= d; p.vy *= d; p.r += p.gr * dt; p.life -= dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  }

  function weather(wdt) {
    const n = P.rain || P.snow; if (!n) return;
    while (drops.length < n) drops.push([Math.random() * W, Math.random() * H, 0.6 + Math.random() * 0.8]);
    ctx.save();
    if (P.rain) {
      ctx.strokeStyle = 'rgba(220,230,240,.35)'; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of drops) { d[1] += 900 * d[2] * wdt; d[0] -= 160 * d[2] * wdt; if (d[1] > H) { d[1] -= H + 20; d[0] = Math.random() * W * 1.2; } ctx.moveTo(d[0], d[1]); ctx.lineTo(d[0] - 3 * d[2], d[1] + 14 * d[2]); }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (const d of drops) { d[1] += 40 * d[2] * wdt; d[0] += Math.sin(d[1] * 0.02) * 12 * wdt; if (d[1] > H) d[1] -= H + 10; ctx.beginPath(); ctx.arc(d[0], d[1], 1.2 * d[2], 0, T2); ctx.fill(); }
    }
    ctx.restore();
  }

  function frame(t, dt, o = {}) {
    if (!pat && !mow) makePatterns();
    const st = mo.at(t), ord = st.slice().sort((a, b) => b.m - a.m);
    aim(st, ord, t, dt, o);
    if (o.cut || dt < 0) parts.length = 0;
    const z = cam.z, vx0 = cam.x - W / 2 / z, vx1 = cam.x + W / 2 / z, vy0 = cam.y - H / 2 / z, vy1 = cam.y + H / 2 / z;
    const vis = (x, y, r) => x > vx0 - r && x < vx1 + r && y > vy0 - r && y < vy1 + r;
    vb = [vx0 - 22, vx1 + 22, vy0 - 22, vy1 + 22];
    const SX = x => W / 2 + (x - cam.x) * z, SY = y => H / 2 + (y - cam.y) * z;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = P.field; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z));
    // 場内の芝生・スタンド・内馬場（池と木）
    if (grounds) { path(grounds, true); ctx.fillStyle = P.grass; ctx.fill(); }
    const sd = g.stand;
    ctx.fillStyle = '#B9B4A8'; ctx.fillRect(sd.x0, sd.y0 - 10, sd.x1 - sd.x0, 10);
    if (z > 2.5 && vis((sd.x0 + sd.x1) / 2, sd.y0, (sd.x1 - sd.x0) / 2 + 10)) for (const [cx, cy, col] of crowd) if (vis(cx, cy, 1)) { ctx.fillStyle = col; ctx.fillRect(cx, cy, 0.32, 0.32); }
    const gr = ctx.createLinearGradient(0, sd.y0, 0, sd.y1); gr.addColorStop(0, '#C9CDD2'); gr.addColorStop(0.15, '#8D949C'); gr.addColorStop(1, '#5F656C');
    ctx.fillStyle = gr; ctx.fillRect(sd.x0, sd.y0, sd.x1 - sd.x0, sd.y1 - sd.y0);
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.4; ctx.beginPath();
    for (let xx = Math.ceil(Math.max(sd.x0, vx0) / 9) * 9; xx < Math.min(sd.x1, vx1); xx += 9) { ctx.moveTo(xx, sd.y0 + 2); ctx.lineTo(xx, sd.y1); }
    ctx.stroke();
    if (inner) { path(inner, true); ctx.fillStyle = mow || P.grass2; ctx.fill(); }
    const inf = g.infield;
    if (inf && inf.r > 60) {
      ctx.fillStyle = P.water; ctx.beginPath(); ctx.ellipse(inf.x, inf.y, inf.hw * 0.42 + inf.r * 0.15, inf.r * 0.38, 0, 0, T2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = P.grass; ctx.beginPath(); ctx.ellipse(inf.x - inf.hw * 0.12, inf.y + inf.r * 0.05, inf.r * 0.16, inf.r * 0.08, 0.3, 0, T2); ctx.fill();
      // 大型ビジョン（スタンドの向かい）
      ctx.fillStyle = '#23272C'; ctx.fillRect(inf.x - 28, inf.y + inf.r * 0.55, 56, 3.5);
    }
    for (const [tx, ty, tr] of trees) if (vis(tx, ty, tr)) {
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.arc(tx + tr * 0.35 * P.sun, ty + tr * 0.3 * P.sun, tr, 0, T2); ctx.fill();
      ctx.fillStyle = '#2D5A2C'; ctx.beginPath(); ctx.arc(tx, ty, tr, 0, T2); ctx.fill();
      ctx.fillStyle = 'rgba(140,190,110,.35)'; ctx.beginPath(); ctx.arc(tx - tr * 0.3, ty - tr * 0.3, tr * 0.55, 0, T2); ctx.fill();
    }
    // コース（レースのコースを最後に）
    for (const l of others) { band(l.mid, l.lp.W, l.lp.s, false); rail(l.inn, z); rail(l.out, z); }
    if (RL) band(RL.mid, g.W, RL.lp.s, true);
    if (strip) band(strip.mid, g.W, strip.s, true);
    if (harrow.length) { ctx.strokeStyle = 'rgba(70,50,30,.13)'; ctx.lineWidth = 0.14; for (const h of harrow) { const rs = runs(h); if (rs.length) { vpath(h, rs); ctx.stroke(); } } }
    // 芝の傷み（内ラチ沿いに、まだらに土が見える）
    if (wearPts) {
      vpath(wearPts, runs(wearPts)); ctx.lineCap = 'round'; ctx.strokeStyle = `rgba(125,100,60,${clamp(0.025 * mo.rc.wear, 0.03, 0.12)})`;
      ctx.setLineDash([3, 9, 6, 13, 2, 7, 8, 17]); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.lineDashOffset = 11; ctx.setLineDash([2, 14, 5, 8, 3, 19]); ctx.lineWidth = 2.6; ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.lineCap = 'butt';
    }
    for (const [pm, pl, pr] of puddles) { const p = g.pos(pm, pl); if (!vis(p[0], p[1], 4)) continue; ctx.fillStyle = 'rgba(120,150,170,.28)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], pr, pr * 0.45, Math.atan2(p[5], p[4]), 0, T2); ctx.fill(); }
    const tags = [];
    for (const sb of slopeBands) {
      const rs = runs(sb.a); if (!rs.length) continue;
      vpath(sb.a, rs); ctx.lineWidth = g.W + 0.3; ctx.lineCap = 'butt'; ctx.strokeStyle = sb.rise > 0 ? 'rgba(255,170,60,.12)' : 'rgba(60,110,210,.12)'; ctx.stroke();
      ctx.strokeStyle = sb.rise > 0 ? 'rgba(255,225,170,.5)' : 'rgba(205,225,255,.5)'; ctx.lineWidth = Math.max(0.12, 0.8 / z); ctx.beginPath();
      for (const [a, b] of sb.cl) if (vis(a[0], a[1], 30)) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
      // 札は内ラチの内。坂の始め・中ほど・終わりのうち、画面の真ん中に近い所に出す
      let best = null, bd = 1e9;
      for (const mm of [sb.m0 + 15, (sb.m0 + sb.m1) / 2, sb.m1 - 15]) { const p = g.pos(clamp(mm, sb.m0, sb.m1), -5), d = Math.hypot(p[0] - cam.x, p[1] - cam.y); if (vis(p[0], p[1], -4) && d < bd) { best = p; bd = d; } }
      if (best) tags.push([SX(best[0]), SY(best[1]), sb.tag, sb.rise > 0]);
    }
    if (RL) { rail(RL.inn, z); rail(RL.out, z); }
    if (strip) { rail(strip.inn, z); rail(strip.out, z); }
    // ハロン棒・ゴール・ゲート
    const labels = [];
    for (let rem = 200; rem < D; rem += 200) {
      const p = g.pos(D - rem, -1.4); if (!vis(p[0], p[1], 6)) continue;
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p[0], p[1], 0.6, 0, T2); ctx.fill();
      ctx.fillStyle = '#C62C2F'; ctx.beginPath(); ctx.arc(p[0], p[1], 0.6, 0, Math.PI); ctx.fill();
      labels.push([SX(p[0]), SY(p[1]), String(rem)]);
    }
    const f1 = g.pos(D, -1.5), f2 = g.pos(D, g.W + 1.5);
    ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(f1[0], f1[1]); ctx.lineTo(f2[0], f2[1]); ctx.stroke();
    const gp = g.pos(D, -3.2); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(gp[0], gp[1], 1.1, 0, T2); ctx.fill(); ctx.strokeStyle = '#C62C2F'; ctx.lineWidth = 0.35; ctx.stroke();
    labels.push([SX(gp[0]), SY(gp[1]), 'ゴール', 1]);
    const gw = 1.5 + (N - 1) * FX_STALL + 0.6, ga = t < 2.5 ? 1 : clamp(1 - (t - 2.5) / 4.5, 0, 1);
    const quad = (a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); };
    if (ga > 0) { ctx.globalAlpha = ga * 0.55; ctx.fillStyle = '#2E6B55'; quad(g.pos(0.8, 0.2), g.pos(0.8, gw), g.pos(-3.2, gw), g.pos(-3.2, 0.2)); ctx.fill(); ctx.globalAlpha = 1; }
    // 蹴り上げた芝と土 → 影 → 馬 → 砂ぼこり
    for (const s of st) emit(s, dt);
    stepParts(dt);
    for (const p of parts) if (p.k === 0 && vis(p.x, p.y, 1)) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.col; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(0,0,0,${0.14 + 0.18 * P.sun})`;
    for (const s of st) if (vis(X0(s), Y0(s), 4)) { ctx.save(); ctx.translate(X0(s) + 0.5 * P.sun + 0.1, Y0(s) + 0.4 * P.sun + 0.1); ctx.rotate(Math.atan2(s.hy, s.hx)); ctx.beginPath(); ctx.ellipse(0.1, 0, 1.3, 0.42, 0, 0, T2); ctx.fill(); ctx.restore(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vs = st.filter(s => vis(X0(s), Y0(s), 4)).sort((a, b) => (a.h.mine - b.h.mine) || (a.y - b.y));
    for (const s of vs) fxHorseTop(ctx, SX(X0(s)), SY(Y0(s)), s.hx, s.hy, z, s.ph, s.h, { run: clamp(s.v / 12, 0, 1) });
    if (ga > 0) { ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z)); ctx.globalAlpha = ga; ctx.strokeStyle = '#E8EFEA'; ctx.lineWidth = 0.25; for (const m of [0.8, -3.2]) { const a = g.pos(m, 0.2), b = g.pos(m, gw); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.globalAlpha = 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    for (const p of parts) if (p.k === 1 && vis(p.x, p.y, 3)) { ctx.globalAlpha = 0.26 * clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(SX(p.x), SY(p.y), p.r * z, 0, T2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // 文字: ハロン棒の残り距離、馬番の札（空いている側に）、自分の馬
    ctx.font = `600 ${clamp(z * 0.9, 9, 12)}px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [lx, ly, tx, fin] of labels) { ctx.fillStyle = fin ? '#FFFFFF' : 'rgba(255,255,255,.85)'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 3; ctx.strokeText(tx, lx, ly - 12); ctx.fillText(tx, lx, ly - 12); }
    ctx.font = `700 11px ${FONT_BODY}`;
    for (const [lx, ly, tx, up] of tags) { const w = ctx.measureText(tx).width + 12; fxRRect(ctx, lx - w / 2, ly - 9, w, 18, 9); ctx.fillStyle = up ? 'rgba(150,80,15,.85)' : 'rgba(30,70,150,.85)'; ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillText(tx, lx, ly); }
    const fs = clamp(Math.round(z * 0.72), 8, 12);
    for (const s of vs) {
      const near = side => vs.some(q => q !== s && Math.abs(q.m - s.m) < 2.6 && (q.lane - s.lane) * side > 0 && Math.abs(q.lane - s.lane) < 1.9);
      const sideN = !near(1) ? 1 : !near(-1) ? -1 : 0, off = 0.75 * z + fs * 0.75;
      const bx = sideN ? SX(X0(s)) + s.nx * sideN * off : SX(X0(s)) - s.hx * (1.7 * z + fs * 0.5), by = sideN ? SY(Y0(s)) + s.ny * sideN * off : SY(Y0(s)) - s.hy * (1.7 * z + fs * 0.5);
      fxBadge(ctx, bx, by, s.h, fs);
    }
    for (const s of vs) if (s.h.mine) {
      const X = SX(X0(s)), Y = SY(Y0(s));
      ctx.strokeStyle = '#FFD45A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y, 1.7 * z + 3, 0, T2); ctx.stroke();
      ctx.font = `700 12px ${FONT_BODY}`; const w = ctx.measureText(s.h.nm).width + 12;
      fxRRect(ctx, X - w / 2, Y - 1.7 * z - 30, w, 18, 5); ctx.fillStyle = 'rgba(20,24,20,.82)'; ctx.fill();
      ctx.fillStyle = '#FFD45A'; ctx.fillText(s.h.nm, X, Y - 1.7 * z - 21);
    }
    weather(o.wdt || 0);
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  return { kind: 'A', frame, resize, cam };
}
