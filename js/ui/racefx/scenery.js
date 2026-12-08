// 競馬場の景色の絵。Gemini に清書してもらった絵（tools/parts-src/scenery-request.md）を、その場のレースのときだけ読んで描く。
// 遠景の帯は2枚:
//   near: 近い丘・町・木・高速道路の壁。内馬場のまん中から R m の円筒の上にあるとして、カメラの所から見た方位と高さに置く（コースを回ると少しずれて見える）
//   far: 遠い山（富士山・丹沢など）。無限に遠い所にあるとして、方位だけで置く。雨と雪では消す
// 壁の絵: コースの外の木の並び（くり返す）と、スタンドの正面（棟ごと）。コースの外に沿った縦の面に貼って、遠近で描く
// データ（js/data/scenery/<場>.js。tools/scenery-build.html で作る）: globalThis.FX_SCENE_DATA[場] = { face, R, k, near: { a0, a1, top, bot, src }, far: {...} | null,
//   walls: { belt: { src, pxm, w, h }, stand: [{ key, src, pxm, len, w, h }] } | null }
//   face: スタンドが向く方角（ゲームのコースの絵の上＝ −y の向き。度）。ゲームの向き (dx, dy) の方位（北から右回りの度）は face + atan2(dx, −dy)
//   帯の絵の x は方位 a0〜a1（度）を k px/度で、y は上の端 top 度〜下の端 bot 度（地平線からの高さ）を k px/度で
// 使い方: const sc = fxSceneFor(mo)（絵のない場は null）。E は sc.drawE・sc.drawWallsE、B は sc.drawB・sc.drawWallsB。読み終えて天気の色を焼くまでは false を返すので、今までのコードで描く
'use strict';

// 絵のある場と、そのファイル（index.html からの場所）
const FX_SCENE_SRC = { 東京: 'js/data/scenery/tokyo.js' };
// このファイルの場所から、データのファイルの場所を決める（ゲームは index.html、ラボは tools/ から読むので）
// （釣り合いの Web Worker でも読むので、document がなくても止まらないように）
const FX_SCENE_BASE = (() => { const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src; return s ? s.replace(/js\/ui\/racefx\/scenery\.js(\?.*)?$/, '') : ''; })();
// 天気のもや: [近い物, 遠い山] に空の地平線の色を重ねる割合（1 は消す）。壁の絵は近い物の 0.6倍
const FX_SCENE_HAZE = { 晴: [0.03, 0.1], 曇: [0.2, 0.55], 小雨: [0.3, 0.82], 雨: [0.4, 1], 大雨: [0.5, 1], 雪: [0.42, 1] };
const FX_SC = { st: {} };

// 場の絵を読む（1回だけ。読み終えたら st.ok）。データのファイルがまだなら <script> で読む。
// 画像は読み終えたら裏で画像に戻しておく（decode。終わるのは待たない。jcam.js と同じく、待つと欄が隠れているときに返らないことがある）。
// データのファイルが読めなかったときは、この場の状態を捨てて、次のレースで読み直す（いまのレースは今までのコードで描く）
function fxSceneLoad(venue) {
  let s = FX_SC.st[venue]; if (s) return s;
  s = FX_SC.st[venue] = { ok: false, fail: false, bk: null, want: null, job: false };
  const img = src => new Promise((ok, ng) => { const im = new Image(); im.onload = () => { if (im.decode) im.decode().catch(() => {}); ok(im); }; im.onerror = () => ng(new Error('img')); im.src = src; });
  const go = () => {
    const d = (globalThis.FX_SCENE_DATA || {})[venue]; if (!d) { s.fail = true; return; }
    const wl = d.walls || {}, st = wl.stand || [];
    Promise.all([img(d.near.src), d.far ? img(d.far.src) : null, wl.belt ? img(wl.belt.src) : null, ...st.map(w => img(w.src))])
      .then(([n, f, b, ...sti]) => { Object.assign(s, { d, near: n, far: f, belt: b, stand: sti, ok: true }); if (s.want) fxSceneBakeLater(s, s.want); })
      .catch(() => { s.fail = true; });
  };
  if ((globalThis.FX_SCENE_DATA || {})[venue]) go();
  else if (FX_SCENE_SRC[venue]) { const e = document.createElement('script'); e.src = FX_SCENE_BASE + FX_SCENE_SRC[venue]; e.onload = go; e.onerror = () => { s.fail = true; e.remove(); if (FX_SC.st[venue] === s) delete FX_SC.st[venue]; }; document.head.appendChild(e); }
  else s.fail = true;
  return s;
}

// 天気のもやを掛けた絵。持つのはいまの天気の1組だけ（天気が変わったら前の組の画面を捨てる。1組 約 19MB。天気ごとに持つと6つで約 100MB になった）。
// 焼くのはコマの外（手のすいた時）で、焼き終えるまで描く側は今までのコードで描く（コマの中で焼くと、絵を画像に戻すのと合わせて1コマ止まった）
function fxSceneBaked(s, P) {
  if (s.bk && s.bk.key === P.wx) return s.bk;
  s.want = P; if (s.ok) fxSceneBakeLater(s, P);
  return null;
}
function fxSceneBakeLater(s, P) {
  if (s.job) return; s.job = true;
  const run = () => {
    s.job = false; const W = s.want || P; if (!s.ok || (s.bk && s.bk.key === W.wx)) return;
    if (s.bk) for (const c of [s.bk.near, s.bk.far, s.bk.belt, ...s.bk.stand]) if (c) { c.width = 0; c.height = 0; }
    const hz = FX_SCENE_HAZE[W.wx] || FX_SCENE_HAZE['曇'];
    const mk = (im, a) => {
      if (!im || a >= 1) return null;
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      if (a > 0) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = W.sky[1]; x.fillRect(0, 0, c.width, c.height); }
      return c;
    };
    s.bk = { key: W.wx, near: mk(s.near, hz[0]), far: mk(s.far, hz[1]), belt: mk(s.belt, hz[0] * 0.6), stand: (s.stand || []).map(im => mk(im, hz[0] * 0.6)) };
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 250 }); else setTimeout(run, 0);
}

// レース1つ分の描き手。絵のない場（と内馬場のない形）は null
function fxSceneFor(mo) {
  const g = mo.g; if (!FX_SCENE_SRC[g.venue] || !g.infield) return null;
  const s = fxSceneLoad(g.venue), P = fxScenePal(mo), D2R = Math.PI / 180, R2D = 180 / Math.PI, C = [g.infield.x, g.infield.y];
  const wrap = a => ((a % 360) + 540) % 360 - 180;
  const azOf = (d, dx, dy) => d.face + Math.atan2(dx, -dy) * R2D;
  if (s.ok) fxSceneBaked(s, P); else s.want = P;   // 読み終えていれば、いまの天気の色を手のすいた時に焼いておく
  let wallsCache = null;   // 壁の形（walls() が1回だけ作る）
  let farCourse = null;    // B の向こう側のコースの点（周回ごとの内と外の端。1回だけ作る）
  // 帯を細い縦の切れに分けて置く。at(θ) → [見える方位 φ, 高さの倍率 sc]、put(φ, 中の φ, sc) → [x, 上の y, 下の y] か null
  function layer(ctx, im, L, k, at, put, x0, x1) {
    const step = 4, h = im.height; let pa = null;   // 4度ずつ（2度では1コマに 100回描いた。4度でも切れの中の曲がりのずれは 1px 未満）
    for (let a = L.a0; a < L.a1 + 1e-6; a += step) {
      const [phi, sc] = at(a);
      if (pa) {
        const pm = pa[1] + wrap(phi - pa[1]) / 2, p0 = put(pa[1], pm, (pa[2] + sc) / 2, 0), p1 = put(phi, pm, (pa[2] + sc) / 2, 1);
        if (p0 && p1 && p1[0] > p0[0] && p1[0] > x0 && p0[0] < x1) {
          const sx = (pa[0] - L.a0) * k;
          ctx.drawImage(im, sx, 0, Math.min(step * k, im.width - sx), h, p0[0], p0[1], p1[0] - p0[0] + 0.6, p0[2] - p0[1]);
        }
      }
      pa = [a, phi, sc];
    }
  }
  return {
    ok: () => s.ok,
    // E（騎手目線）: カメラ (cx, cy)・向き yaw（ゲームの角度）・F（1 ラジアンの px）・地平線の y。帯は地平線の上に置き、下は呼ぶ側が芝で塗る
    drawE(ctx, o) {
      const b = s.ok && fxSceneBaked(s, P); if (!b) return false;
      const d = s.d, hd = azOf(d, Math.cos(o.yaw), Math.sin(o.yaw)), W = o.W, F = o.F, k = d.k;
      const put = (L) => (phi, pm, sc) => {
        const rel = wrap(phi - hd), rm = wrap(pm - hd); if (Math.abs(rel) > 80 || Math.abs(rm) > 80) return null;
        const cm = Math.cos(rm * D2R), y = el => o.yH - F * Math.tan(el * sc * D2R) / cm;
        return [W / 2 + F * Math.tan(rel * D2R), y(L.top), y(L.bot)];
      };
      if (b.far) layer(ctx, b.far, d.far, k, a => [a, 1], put(d.far), -W * 0.25, W * 1.25);
      if (b.near) layer(ctx, b.near, d.near, k, nearAt(d, o.cx, o.cy), put(d.near), -W * 0.25, W * 1.25);
      return true;
    },
    // B（横から）: カメラはコースの外 (x, y)、外向き (nx, ny) の逆（内馬場の方）を見る。横は kB px/度の円筒、縦も同じ。
    // 向きは、壁の絵と同じく、いまのカメラの向き（カメラの位置はなめらかに動くので、向きも続く。前は帯だけ向きを遅らせて回し、コーナーで木やスタンドと 5度ずれた）
    drawB(ctx, o) {
      const b = s.ok && fxSceneBaked(s, P); if (!b) return false;
      const d = s.d, az = azOf(d, -o.nx, -o.ny), W = o.W, kB = o.kB, k = d.k;
      const put = (L) => (phi, pm, sc) => { const rel = wrap(phi - az); if (Math.abs(rel) > 100) return null; return [W / 2 + rel * kB, o.yHz - L.top * sc * kB, o.yHz - L.bot * sc * kB]; };
      if (b.far) layer(ctx, b.far, d.far, k, a => [a, 1], put(d.far), -20, W + 20);
      if (b.near) layer(ctx, b.near, d.near, k, nearAt(d, o.x, o.y), put(d.near), -20, W + 20);
      return true;
    },
    // 壁の絵（木の並び・スタンド）を描けるか（スタンドの絵があれば、呼ぶ側はコードのスタンドを描かない）
    get hasStand() { return !!(s.ok && s.bk && s.bk.key === P.wx && s.stand && s.stand.length); },
    get hasBelt() { return !!(s.ok && s.bk && s.bk.key === P.wx && s.belt); },
    // E: 壁を、カメラの前への距離 f と横 r に写して、縦の切れで遠い順に描く。o: { toCam(x, y) → [f, r], sx(f, r), sy(f, z), NEAR, W, EX }
    // 切れの幅は、切れの上の端と下の端の傾きの差で決める（切れを上下のまん中の傾きに傾けて、上の端と下の端のずれを 1px までに。2〜32px）。
    // 前は 32px までの平らな四角で、ホームストレッチのスタンドの屋根の線や窓の列に、切れごとに 30px ほどの段が出た
    drawWallsE(ctx, o) {
      const b = s.ok && fxSceneBaked(s, P); if (!b || !(b.belt || b.stand.some(Boolean))) return false;
      const pieces = [];
      for (const wl of walls()) {
        const tex = wl.kind === 'belt' ? b.belt : b.stand[wl.i]; if (!tex) continue;
        const pj = (f, r, z) => [o.sx(f, r), o.sy(f, z + wl.h), o.sy(f, z)];
        for (const run of wl.runs) {
          const pr = run.map(([x, y, u, z]) => { const [f, r] = o.toCam(x, y), zz = z * o.EX; return { f, r, u, z: zz, p: f >= o.NEAR ? pj(f, r, zz) : null }; });
          const off = (xa, xb) => Math.max(xa, xb) < -40 || Math.min(xa, xb) > o.W + 40;
          const wlim = (P0, P1) => { const dx = P1[0] - P0[0]; if (Math.abs(dx) < 0.5) return 32; const ds = Math.abs((P1[1] - P0[1]) - (P1[2] - P0[2])) / Math.abs(dx); return Math.max(2, Math.min(32, 4 / Math.max(ds, 1e-3))); };
          for (let i = 0; i + 1 < pr.length;) {
            let A = pr[i], B = pr[i + 1];
            if (A.f < o.NEAR && B.f < o.NEAR) { i++; continue; }
            if (A.p && B.p) {
              // 遠い所は、続く点を切れの幅の限りまでまとめて1切れに（6m ごとの点を1つずつ描くと、1コマに 300回描いた）
              const lim = wlim(A.p, B.p); let j = i + 1;
              while (j + 1 < pr.length && pr[j + 1].p && Math.abs(pr[j + 1].p[0] - A.p[0]) <= lim) j++;
              if (j > i + 1) { if (!off(A.p[0], pr[j].p[0])) pieces.push({ wl, tex, a: A, b: pr[j] }); i = j; continue; }
            }
            const cut = (P0, P1) => { const t = (o.NEAR - P0.f) / (P1.f - P0.f), f = o.NEAR, r = P0.r + (P1.r - P0.r) * t, z = P0.z + (P1.z - P0.z) * t; return { f, r, u: P0.u + (P1.u - P0.u) * t, z, p: pj(f, r, z) }; };
            if (A.f < o.NEAR) A = cut(A, B); else if (B.f < o.NEAR) B = cut(B, A);
            i++; if (off(A.p[0], B.p[0])) continue;
            // 近い所の長い切れは、遠近の向きで等分する
            const n = Math.min(160, Math.max(1, Math.ceil(Math.abs(B.p[0] - A.p[0]) / wlim(A.p, B.p))));
            for (let j = 0; j < n; j++) {
              const lerp = t => { const ia = 1 / A.f + (1 / B.f - 1 / A.f) * t, w = (1 / A.f) * (1 - t) / ia, f = 1 / ia, r = (A.r / A.f * (1 - t) + B.r / B.f * t) / ia, z = A.z * w + B.z * (1 - w); return { f, r, u: A.u * w + B.u * (1 - w), z, p: pj(f, r, z) }; };
              pieces.push({ wl, tex, a: lerp(j / n), b: lerp((j + 1) / n) });
            }
          }
        }
      }
      pieces.sort((p, q) => (q.a.f + q.b.f) - (p.a.f + p.b.f));
      const base = ctx.getTransform();
      for (const pc of pieces) piece(ctx, pc, pc.a.p, pc.b.p, base);
      ctx.setTransform(base);
      return true;
    },
    // B: 壁のうち内馬場の向こうに見える所（カメラの前 60m より先）を描く。カメラはコースの外 (x, y)、外向き (nx, ny) の逆を見る。横は走る向き (hx, hy)×f が画面の右
    // 大きさは横の映像と同じ遠近（sN × Zc ÷ 前への距離）の 0.6倍、地面の高さは、前への距離で内ラチの線（yI）から地平線（yHz）へ寄せる（横の映像の飾りと同じ決めごと）
    drawWallsB(ctx, o) {
      const b = s.ok && fxSceneBaked(s, P); if (!b || !(b.belt || b.stand.some(Boolean))) return false;
      const nx = -o.nx, ny = -o.ny, pieces = [], k0 = o.sN * o.Zc * 0.6;   // 0.6: 横の映像は望遠のように遠くが大きく写る（騎手目線の約4倍）ので、木が奥の丘を隠しすぎないように小さく（JRA の360度ムービーで、ゴール前から南は低い木の並びの上に丘が見えた）
      const yBase = D => o.yI - (o.yI - o.yHz) * Math.sqrt(Math.min(1, Math.max(0, (D - 60) / 840)));
      // 向こう側のコース（内馬場の向こうの芝とダートの帯と、内外のラチ）を、壁と同じ写し方で先に描く。横の映像は手前のコースと内馬場しか描かないので、
      // これがないと、スタンドや木が内馬場の芝の上に立って見えた（ユーザー）。手前の側（前への距離 200m まで。コーナーでは近いコーナーの帯が手前のコースのそばまで下りてきた）は描かない
      if (!farCourse) farCourse = g.loops.map(lp => { const n = Math.ceil(lp.L.lap / 8), pts = []; for (let i = 0; i <= n; i++) { const sL = i * lp.L.lap / n, a = lp.at(sL, -0.5), c = lp.at(sL, lp.W + 0.5); pts.push([a[0], a[1], c[0], c[1]]); } return { s: lp.s, pts }; });
      const pjc = (x, y) => { const dx = x - o.x, dy = y - o.y, D = dx * nx + dy * ny; return D >= 200 ? [o.W / 2 + (dx * o.hx + dy * o.hy) * o.f * k0 / D, yBase(D)] : null; };
      for (const fc of farCourse) {
        const q = fc.pts.map(([xi, yi, xo, yo]) => { const a = pjc(xi, yi), c = pjc(xo, yo); return a && c ? [a, c] : null; });
        const band = new Path2D(), rail = new Path2D();
        for (let i = 0; i + 1 < q.length; i++) {
          const A = q[i], B = q[i + 1]; if (!A || !B) continue;
          if (Math.max(A[0][0], A[1][0], B[0][0], B[1][0]) < -20 || Math.min(A[0][0], A[1][0], B[0][0], B[1][0]) > o.W + 20) continue;
          band.moveTo(A[0][0], A[0][1]); band.lineTo(B[0][0], B[0][1]); band.lineTo(B[1][0], B[1][1]); band.lineTo(A[1][0], A[1][1]); band.closePath();
          for (const e of [0, 1]) { rail.moveTo(A[e][0], A[e][1]); rail.lineTo(B[e][0], B[e][1]); }
        }
        ctx.fillStyle = fc.s === '芝' ? P.turfFar : P.dirt; ctx.fill(band);
        ctx.strokeStyle = 'rgba(246,246,240,.9)'; ctx.lineWidth = 1; ctx.stroke(rail);
      }
      for (const wl of walls()) {
        const tex = wl.kind === 'belt' ? b.belt : b.stand[wl.i]; if (!tex) continue;
        for (const run of wl.runs) {
          const pr = run.map(([x, y, u]) => { const dx = x - o.x, dy = y - o.y, D = dx * nx + dy * ny, lat = (dx * o.hx + dy * o.hy) * o.f; if (D < 60) return { u, p: null }; const sc = k0 / D, yb = yBase(D); return { u, D, p: [o.W / 2 + lat * sc, yb - wl.h * sc, yb] }; });
          // 続く点を画面の 32px までまとめて1切れに
          for (let i = 0; i + 1 < pr.length;) {
            if (!pr[i].p || !pr[i + 1].p) { i++; continue; }
            let j = i + 1; while (j + 1 < pr.length && pr[j + 1].p && Math.abs(pr[j + 1].p[0] - pr[i].p[0]) <= 32) j++;
            if (!(Math.max(pr[i].p[0], pr[j].p[0]) < -40 || Math.min(pr[i].p[0], pr[j].p[0]) > o.W + 40)) pieces.push({ wl, tex, a: pr[i], b: pr[j] });
            i = j;
          }
        }
      }
      pieces.sort((p, q) => (q.a.D + q.b.D) - (p.a.D + p.b.D));
      const base = ctx.getTransform();
      for (const pc of pieces) piece(ctx, pc, pc.a.p, pc.b.p, base);
      ctx.setTransform(base);
      return true;
    },
  };
  // 壁の1切れ: 両端の [x, 上の y, 下の y]（A・B）の間に、絵のその所（u の m）を描く。切れを傾けて（縦にずらす）上の端を A から B へぴったり合わせ、
  // 高さは切れのまん中で合わせる。木の並びは周期で回し、周期の切れ目では分ける。スタンドは絵の両端の外を描かない。base はこの描き手を呼んだときの変換
  function piece(ctx, pc, Ap, Bp, base) {
    const wl = pc.wl, tex = pc.tex, pxm = wl.pxm;
    // 絵の上の m が増える向きに両端をそろえる（木の並びは、周回の向きと逆に貼る）
    let ua = wl.u2t(pc.a.u), ub = wl.u2t(pc.b.u), A = Ap, B = Bp; if (ub < ua) { [ua, ub] = [ub, ua]; [A, B] = [B, A]; }
    if (!(B[0] > A[0])) return;   // 裏から見ている（ふつうはない）
    // 傾けるのは上の端と下の端のまん中の傾き（上下の端のずれはそれぞれ切れの幅×傾きの差÷4 まで＝1px まで、中の横の線はほぼぴったり。
    // 上の端に合わせると、下の端と窓の帯に 2px のぎざぎざが出た）
    const sT = (B[1] - A[1]) / (B[0] - A[0]), sB = (B[2] - A[2]) / (B[0] - A[0]), sM = (sT + sB) / 2;
    const seg = (t0, t1, x0, x1) => {
      const w = (t1 - t0) * pxm; if (w <= 0.01 || x1 <= x0) return;
      const sx = Math.max(0, Math.min(tex.width - 1, t0 * pxm)), xc = (x0 + x1) / 2, tc = A[1] + sT * (xc - A[0]), h = (A[2] + sB * (xc - A[0])) - tc;
      ctx.setTransform(base); ctx.transform(1, sM, 0, 1, 0, -sM * xc);
      ctx.drawImage(tex, sx, 0, Math.min(w, tex.width - sx), tex.height, x0, tc, x1 - x0 + 0.6, h);
    };
    if (wl.period) {
      const Pm = wl.period, u0 = ((ua % Pm) + Pm) % Pm, u1 = u0 + (ub - ua);
      if (u1 > Pm) { const t = (Pm - u0) / (u1 - u0), xm = A[0] + (B[0] - A[0]) * t; seg(u0, Pm, A[0], xm); seg(0, u1 - Pm, xm, B[0]); return; }
      seg(u0, u1, A[0], B[0]); return;
    }
    const c0 = Math.max(0, ua), c1 = Math.min(wl.len, ub); if (c1 <= c0) return;
    seg(c0, c1, A[0] + (B[0] - A[0]) * (c0 - ua) / (ub - ua), A[0] + (B[0] - A[0]) * (c1 - ua) / (ub - ua));
  }
  // 壁の形（ゲームの座標。1回だけ作る）: { kind, i, runs: [[x, y, u（壁にそった m）, z（地面の高さ m）]...], h（絵の高さ m）, pxm, period | len, u2t（u → 絵の上の m）}
  //   木の並び: いちばん大きい周回の外ラチの 30m 外。1コーナーの入口の 40m 先から4コーナーの出口の 40m 先まで（スタンドの前には置かない）。ポケット（引き込み線）の 35m 以内は空ける。
  //     絵は、コースから見て左から右へ、周回の向き（s）と逆に進むので、u を逆に貼る。0.75 倍で置く
  //   スタンド: ゲームのスタンドの前の面（y0）。絵の左（+x の端）から右へ。棟ごとに1枚で、合わせてゲームのスタンドの長さになるように伸び縮みさせる
  //     （東京の芝は 476m で絵の 260m＋216m とそろうが、ダートは 456m。そのままだと東の棟が 20m はみ出した）
  function walls() {
    if (wallsCache) return wallsCache;
    const d = s.d, wl = d.walls || {}, out = [];
    const zAt = sL => (typeof g.zLoop === 'function' ? g.zLoop(sL) : 0);
    if (wl.belt && g.loops.length) {
      const lp = g.loops.reduce((a, c) => c.L.r > a.L.r ? c : a, g.loops[0]), L = lp.L, chuteP = [];
      if (g.chute > 0) for (let m = 0; m <= g.chute; m += 8) chuteP.push(g.pos(m, g.W / 2));
      const runs = []; let run = [], u = 0, prev = null;
      for (let sL = L.A + 40; sL <= L.E + 40; sL += 6) {
        const p = lp.at(sL, lp.W + 30); if (prev) u += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p;
        const near = chuteP.some(c => Math.hypot(c[0] - p[0], c[1] - p[1]) < 35);
        if (near) { if (run.length > 1) runs.push(run); run = []; continue; }
        run.push([p[0], p[1], u, zAt(sL)]);
      }
      if (run.length > 1) runs.push(run);
      // 0.75 倍で置く（下絵の木は 17〜26m。JRA の360度ムービーで向こう正面から見た木は 15〜20m ほどで、ゴール前から南は低い木の並びの上に丘が見えた）
      const pm = wl.belt.pxm / 0.75, Pm = wl.belt.w / pm, U = u;
      out.push({ kind: 'belt', runs, h: wl.belt.h / pm, pxm: pm, period: Pm, u2t: x => U - x });
    }
    if (wl.stand && wl.stand.length && g.stand && g.race) {
      const sd = g.stand, RL = g.race.L, sOf = xl => xl >= 0 ? xl : RL.lap + xl;   // ホームストレッチの x（周回の向きにそろえた）→ 周回の s
      const k = (sd.x1 - sd.x0) / wl.stand.reduce((a, w) => a + w.len, 0);
      let u0 = 0;
      wl.stand.forEach((w, i) => {
        const len = w.len * k, pxm = w.pxm / k, run = [];
        for (let u = 0; ; u = Math.min(len, u + 8)) { const x = sd.x1 - u0 - u; run.push([x, sd.y0, u, zAt(sOf(x * g.sg))]); if (u >= len) break; }
        out.push({ kind: 'stand', i, runs: [run], h: w.h / pxm, pxm, len, u2t: x => x });
        u0 += len;
      });
    }
    return (wallsCache = out);
  }
  // 近い物の帯: 方位 θ（内馬場のまん中から見た）の、半径 R の円筒の点を、カメラ (px, py) から見た方位と、高さの倍率（R ÷ 距離）
  function nearAt(d, px, py) {
    const R = d.R;
    return a => {
      const al = (a - d.face) * D2R, qx = C[0] + R * Math.sin(al) - px, qy = C[1] - R * Math.cos(al) - py;
      return [azOf(d, qx, qy), R / Math.max(1, Math.hypot(qx, qy))];
    };
  }
}
