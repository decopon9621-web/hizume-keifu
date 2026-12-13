// レース映像の動き（描き方に依らない）。simulate の結果から、各馬の「走った距離」と「内外の位置」を時刻ごとに作る
// 上からの映像（A）・横からの映像（B）・あとで足す騎手目線（E）や3Dは、どれもこの fxMotion の結果を読むだけにする
// 単位: 距離は発走地点からのm、内外はラチ（周回コースは内ラチ、直線コースは外ラチ）からのm、時刻は発走からの秒
'use strict';

const FX_LEN = 2.4;                       // 1馬身（m）
const FX_W = { 芝: 26, ダ: 22, 直: 26 };  // コースの幅（m）。下の表にない場（海外）の幅
const FX_GAP = 8;                         // 芝コースとダートコースの間の芝生（m）
// 実際のコースの幅員（m）。[いちばん狭い所, いちばん広い所]。芝は仮柵の位置（A〜D）ごと（仮柵を外へ出すと、その分コースが狭くなる）
// JRA は各場の「コース紹介」のコースデータ（jra.go.jp/facilities/race/<場>/course/）、地方は地方競馬全国協会の「コース紹介」（keiba.go.jp/guide/course/）。2026年12月に読んだ値
// 新潟の芝直線は周回の A コースと同じ 25m と推し量った（直線コースだけの幅員は見つからなかった）。船橋は外回り（1周 1400m）の幅
const FX_TRACK_W = {
  東京: { 芝: { A: [31, 41], B: [28, 38], C: [25, 35], D: [22, 32] }, ダ: [25, 25] },
  中山: { 芝内: { A: [20, 32], B: [17, 29], C: [14, 26] }, 芝外: { A: [24, 32], B: [21, 29], C: [18, 26] }, ダ: [20, 25] },
  京都: { 芝内: { A: [27, 38], B: [24, 35], C: [21, 32], D: [18, 29] }, 芝外: { A: [24, 38], B: [21, 35], C: [18, 32], D: [15, 29] }, ダ: [25, 25] },
  阪神: { 芝内: { A: [24, 28], B: [20, 25] }, 芝外: { A: [24, 29], B: [20, 25] }, ダ: [22, 25] },
  中京: { 芝: { A: [28, 30], B: [25, 27] }, ダ: [25, 25] },
  新潟: { 芝内: { A: [25, 25], B: [21, 21] }, 芝外: { A: [25, 25], B: [21, 21] }, 芝直: [25, 25], ダ: [20, 20] },
  札幌: { 芝: { A: [25, 27], B: [22, 25.5], C: [19, 25] }, ダ: [20, 20] },
  函館: { 芝: { A: [29, 29], B: [25, 25], C: [21, 22] }, ダ: [20, 20] },
  福島: { 芝: { A: [25, 27], B: [22.5, 25], C: [20, 23] }, ダ: [20, 25] },
  小倉: { 芝: { A: [30, 30], B: [27, 27], C: [24, 24] }, ダ: [24, 24] },
  門別: { ダ内: [25, 25], ダ外: [25, 25] }, 盛岡: { ダ: [25, 25] }, 水沢: { ダ: [20, 20] }, 浦和: { ダ: [16, 21.5] }, 船橋: { ダ: [25, 25] },
  大井: { ダ内: [25, 25], ダ外: [25, 25] }, 川崎: { ダ: [25, 25] }, 金沢: { ダ: [20, 20] }, 笠松: { ダ: [20, 20] }, 名古屋: { ダ: [30, 30] },
  園田: { ダ: [20, 24] }, 姫路: { ダ: [20, 25] }, 高知: { ダ: [22, 27] }, 佐賀: { ダ: [19.2, 24] },
};
// 映像の幅（どこも同じ幅で描く）: 狭い所と広い所の間のどこを使うか（0 = 狭い所、1 = 広い所）。どの所が広いかは資料に書いていないので、まん中
const FX_TRACK_PICK = 0.5;
// ゲート: 1つの枠の幅（m）と、いちばん外の枠の真ん中からコースのラチまで空ける幅（m。描くゲートの端から 0.4m）。頭数に足りない幅の場は、映像だけ幅を広げて全部の枠を入れる
// ゲートの絵（overhead.js・side.js・jockey.js）も FX_STALL で枠を区切る（馬は枠の真ん中）
const FX_STALL = 1.02, FX_GATE_SPARE = 1.5;
// 直線コース（新潟の芝 1000m など）を、ゴールの先にも描く長さ（m）。ゴールのあとに流す馬が、描いたコースの外に出ないように
const FX_RUNOUT = 150;
// コースの幅（m）。k は COURSE_DATA の loops の名前（芝・芝内・芝外・芝直・ダ・ダ内・ダ外）、rail は仮柵（A〜D。芝だけ）
function fxTrackW(venue, k, rail) {
  const s = k[0] === 'ダ' ? 'ダ' : '芝', t = FX_TRACK_W[venue], e = t && (t[k] || t[s]);
  if (!e) return FX_W[k.endsWith('直') ? '直' : s];
  const r = Array.isArray(e) ? e : e[rail] || e[Object.keys(e).filter(c => c <= (rail || 'A')).pop() || 'A'];
  return Math.round(fxLerp(r[0], r[1], FX_TRACK_PICK) * 10) / 10;
}
const FX_DT = 0.1;                        // 内外の動きを計算する刻み（秒）
const FX_EDGE = 0.45;                     // 馬の中心をラチから少なくともこれだけ離す（m。馬の体の半分の幅 0.38m より少し広く）
const FX_CLOSE = ['ハナ', 'アタマ', 'クビ'];

// 種つきの乱数（mulberry32）。同じ結果からは同じ動きになる
function fxRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const fxSmooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const fxLerp = (a, b, u) => a + (b - a) * u;

// 毛色: 結果に毛色があればそれ、自分の馬は持っている毛色、ほかは名前から決める（鹿毛が多い）
const FX_COATS = [['鹿毛', 0.42], ['黒鹿毛', 0.2], ['栗毛', 0.2], ['青鹿毛', 0.07], ['芦毛', 0.08], ['青毛', 0.02], ['白毛', 0.01]];
function fxCoatOf(r) {
  if (r.coat && FX_COAT[r.coat]) return r.coat;
  const h = r.hid && S && S.horses && S.horses[r.hid];
  if (h && h.coat) return h.coat;
  let u = hashU('coat', r.nm0 || r.nm);   // 実名で表示していてもゲームの名前で（切り替えで毛色が変わらない）
  for (const [c, p] of FX_COATS) if ((u -= p) < 0) return c;
  return '鹿毛';
}

// ---- コースの形 ----
// 周回コース1本。home=4角側からゴールまでの直線、f=ゴールから1角の入口まで、r=コーナーの半径、yoff=ホームストレッチの内ラチのy
// at(s, off) は replay.js の makeLoop と同じ式（s はゴールから進む向きのm、off は外へのm）。[x, y, 外向きx, y, 進む向きx, y] を返す
function fxLoop(home, f, r, yoff) {
  const S2 = home + f, lap = 2 * S2 + 2 * Math.PI * r, A = f, B = A + Math.PI * r, C = B + S2, E = C + Math.PI * r;
  const at = (s, off = 0) => {
    s = ((s % lap) + lap) % lap; let x, y, nx, ny;
    if (s < A) { x = s; y = yoff; nx = 0; ny = 1; }
    else if (s < B) { const th = (s - A) / r; x = A + r * Math.sin(th); y = yoff - r + r * Math.cos(th); nx = Math.sin(th); ny = Math.cos(th); }
    else if (s < C) { x = A - (s - B); y = yoff - 2 * r; nx = 0; ny = -1; }
    else if (s < E) { const th = (s - C) / r; x = -home - r * Math.sin(th); y = yoff - r - r * Math.cos(th); nx = -Math.sin(th); ny = -Math.cos(th); }
    else { x = -home + (s - E); y = yoff; nx = 0; ny = 1; }
    return [x + nx * off, y + ny * off, nx, ny, ny, -nx];
  };
  return { lap, home, f, r, yoff, at, A, B, C, E, corners: [A + Math.PI * r * .25, A + Math.PI * r * .75, C + Math.PI * r * .25, C + Math.PI * r * .75] };
}

// レースのコース。x は右がプラス、y は下（スタンドの側）がプラス。右回りは左右を裏返して、見取り図と同じ向きにする
// 芝の内側にダートを置く（片方がレースのコースのときは、もう片方の半径を決め直して重ならないようにする。飾りなので1周の長さは実際と少し違う）
// コースの幅は実際の幅員（FX_TRACK_W。芝は o.rail の仮柵の位置の幅）。o.N（頭数）のゲートが入らない幅なら、レースのコースだけ広げる
function fxGeom(venue, sf, dist, lay, o = {}) {
  const { v, d, fallback } = courseInfo(venue, sf, dist, lay);
  const straight = d.st === 'straight', sg = v.dir === 'R' ? -1 : 1;
  const surf = k => k[0] === 'ダ' ? 'ダ' : '芝';
  const keys = Object.keys(v.loops).filter(k => !k.endsWith('直') && v.loops[k][0] > 0);
  const rk = straight ? null : v.loops[d.lp] ? d.lp : keys.find(k => surf(k) === sf) || keys[0];
  const rs = straight ? '芝' : surf(rk);
  const gateW = o.N ? FX_GATE_SPARE + 1 + (o.N - 1) * FX_STALL : 0, wOf = k => fxTrackW(venue, k, surf(k) === '芝' ? o.rail : null);
  const base = k => { const L = makeLoop(v.loops[k], 0); return { k, s: surf(k), home: L.home, f: L.f, r: L.r, W: k === rk ? Math.max(wOf(k), gateW) : wOf(k) }; };
  const own = keys.filter(k => surf(k) === rs).map(base), other = keys.filter(k => surf(k) !== rs).map(base);
  const loops = own.map(b => ({ k: b.k, s: b.s, W: b.W, race: b.k === rk, L: fxLoop(b.home, b.f, b.r, 0) }));
  if (own.length && other.length) {
    // もう一方の面のコースは、レースの面のいちばん内（芝のレース）か外（ダートのレース）のコースから、芝生 FX_GAP をあけて置く
    const inner = rs === '芝', ref = own.reduce((a, b) => (inner ? b.r < a.r : b.r > a.r) ? b : a), o0 = other.reduce((a, b) => (inner ? b.r > a.r : b.r < a.r) ? b : a);
    const Wo = Math.max(...other.map(b => b.W)), r0 = inner ? ref.r - Wo - FX_GAP : ref.r + ref.W + FX_GAP, yh = -ref.r + r0;
    for (const b of other) loops.push({ k: b.k, s: b.s, W: b.W, race: false, L: fxLoop(ref.home, ref.f, Math.max(20, r0 * b.r / o0.r), yh) });
  }
  loops.forEach(lp => { lp.at = (s, off = 0) => { const p = lp.L.at(s, off); p[0] *= sg; p[2] *= sg; p[4] *= sg; return p; }; });
  const RL = loops.find(l => l.race), L = RL && RL.L, W = straight ? Math.max(fxTrackW(venue, '芝直'), gateW) : RL ? RL.W : Math.max(FX_W[rs], gateW);
  const runOut = straight || !L ? FX_RUNOUT : 0;
  const chute = straight || !L ? 0 : (d.st === 'pocket' || d.st === 'turf_start') ? clamp(d.ch || (d.c1 && d.c1 <= 260 ? d.c1 : 100), 40, Math.min(450, dist - 100)) : 0;
  const join = L ? -(dist - chute) : 0, J = L ? L.at(join) : null;
  // 発走からm進んだ、ラチからlaneの点: [x, y, 内外の向き(外へ)x, y, 進む向きx, y]
  const pos = (m, lane = 0) => {
    let p;
    if (straight || !L) p = [m - dist, W - lane, 0, -1, 1, 0];
    else if (m < chute) { const b = chute - m; p = [J[0] - J[4] * b + J[2] * lane, J[1] - J[5] * b + J[3] * lane, J[2], J[3], J[4], J[5]]; }
    else p = L.at(join + m - chute, lane);
    p[0] *= sg; p[2] *= sg; p[4] *= sg;
    return p;
  };
  const sOf = m => L ? (((join + m - chute) % L.lap) + L.lap) % L.lap : 0;
  const secAt = m => { if (straight || !L) return 'home'; if (m < chute) return 'chute'; const s = sOf(m); return s < L.A || s >= L.E ? 'home' : s < L.B ? 'turn' : s < L.C ? 'back' : 'turn'; };
  const curv = m => secAt(m) === 'turn' ? 1 / L.r : 0;
  // コーナーを通る地点（発走からのm）と、そのコーナーの番号（0=1角〜3=4角）
  const corners = [];
  if (L && !straight) for (let c = 0; c < 4; c++) for (let m = chute + (((L.corners[c] - join) % L.lap) + L.lap) % L.lap; m < dist - 5; m += L.lap) if (m > chute + 5) corners.push({ m, c });
  corners.sort((a, b) => a.m - b.m);
  const sections = [];
  for (let m = 0; m <= dist; m += 5) { const k = secAt(m), l = sections[sections.length - 1]; if (l && l.k === k) l.m1 = m; else sections.push({ k, m0: m, m1: m }); }
  // 点の列（描くときに使う）
  const poly = (lp, off, step = 4) => { const n = Math.ceil(lp.L.lap / step), a = new Float32Array(n * 2 + 2); for (let i = 0; i <= n; i++) { const p = lp.at(i * lp.L.lap / n, off); a[i * 2] = p[0]; a[i * 2 + 1] = p[1]; } return a; };
  const path = (m0, m1, lane, step = 4) => { const n = Math.max(1, Math.ceil((m1 - m0) / step)), a = new Float32Array(n * 2 + 2); for (let i = 0; i <= n; i++) { const p = pos(m0 + (m1 - m0) * i / n, lane); a[i * 2] = p[0]; a[i * 2 + 1] = p[1]; } return a; };
  // 外枠（全体が入る四角）、スタンド、内馬場
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const grow = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  for (const lp of loops) for (let s = 0; s < lp.L.lap; s += 10) { const a = lp.at(s, -2), b = lp.at(s, lp.W + 2); grow(a[0], a[1]); grow(b[0], b[1]); }
  for (let m = 0; m <= (straight || !L ? dist + runOut : chute); m += 10) { const a = pos(m, -2), b = pos(m, W + 2); grow(a[0], a[1]); grow(b[0], b[1]); }
  const yOut = Math.max(W, ...loops.map(lp => lp.L.yoff + lp.W)), hMax = Math.max(straight ? dist * 0.6 : 0, ...loops.map(lp => lp.L.home));
  const sx = [-hMax * 0.82 * sg, 45 * sg].sort((a, b) => a - b), stand = { x0: sx[0], x1: sx[1], y0: yOut + 14, y1: yOut + 50 };
  grow(stand.x0, stand.y1);
  const IL = loops.length ? loops.reduce((a, b) => b.L.r < a.L.r ? b : a) : null;
  const infield = IL ? { x: sg * (IL.L.f - IL.L.home) / 2, y: IL.L.yoff - IL.L.r, hw: (IL.L.f + IL.L.home) / 2, r: IL.L.r, lp: IL } : null;
  // 高低（js/data/slopes.js。ゴールを0mとした高さ）。資料のない場とコースは平ら。ポケットと芝スタートの引き込み線は、本線に入る所の高さのまま
  const sv = typeof COURSE_SLOPE !== 'undefined' && COURSE_SLOPE[venue], prof = sv && (straight ? sv['芝直'] : L ? sv[rk] : null);
  const hOf = (pts, r) => { if (r <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (r <= pts[i][0]) return fxLerp(pts[i - 1][1], pts[i][1], (r - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])); return pts[pts.length - 1][1]; };
  const z = !prof ? () => 0 : straight ? m => hOf(prof, dist - m) : m => hOf(prof, (((dist - Math.max(m, chute)) % L.lap) + L.lap) % L.lap);
  const grade = m => (z(m + 6) - z(m - 6)) / 12;
  // 目立つ坂（高さが1m以上変わる上りか下り）: { m0, m1, rise（上りがプラス）}。10mおきに見て、0.25m以上戻ったら向きが変わったとみなす
  const slopes = [];
  if (prof) {
    const n = Math.floor(dist / 10), zs = Array.from({ length: n + 1 }, (_, i) => z(Math.min(i * 10, dist)));
    const push = (i0, i1) => {
      while (i0 < i1 && Math.abs(zs[i0 + 1] - zs[i0]) < 0.03) i0++;   // 端の平らな所は坂に入れない
      while (i1 > i0 && Math.abs(zs[i1] - zs[i1 - 1]) < 0.03) i1--;
      const rise = zs[i1] - zs[i0];
      if (Math.abs(rise) >= 1) slopes.push({ m0: i0 * 10, m1: Math.min(i1 * 10, dist), rise: Math.round(rise * 10) / 10 });
    };
    let i0 = 0, ie = 0, dir = 0;
    for (let i = 1; i <= n; i++) {
      if (!dir) { if (Math.abs(zs[i] - zs[i0]) > 0.25) { dir = Math.sign(zs[i] - zs[i0]); ie = i; } }
      else if ((zs[i] - zs[ie]) * dir > 0) ie = i;
      else if ((zs[ie] - zs[i]) * dir > 0.25) { push(i0, ie); i0 = ie; ie = i; dir = -dir; }
    }
    if (dir) push(i0, ie);
  }
  return { venue, sf, dist, lay, dir: v.dir, sg, straight, fallback: !!fallback, W, runOut, chute, turfStart: d.st === 'turf_start', area: d.area || '', loops, race: RL, pos, secAt, curv, corners, sections,
    mHome: straight || !L ? 0 : dist - L.home, home: straight ? dist : L ? L.home : 350, poly, path, bbox: { x0, x1, y0, y1 }, stand, infield,
    z, grade, slopes, slopeSrc: sv ? sv.src : null, zLoop: prof && L ? s => hOf(prof, ((L.lap - s) % L.lap + L.lap) % L.lap) : () => 0 };
}

// ---- 単調な3次補間（PCHIP）。距離が時刻とともに必ず増えるようにする ----
function fxPchip(T, Y, m0) {
  const n = T.length, h = [], s = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = T[i + 1] - T[i]; s[i] = (Y[i + 1] - Y[i]) / h[i]; }
  m[0] = m0 ?? s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (s[i - 1] * s[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]); }
  }
  return { T, Y, m };
}
function fxPchipAt(P, t) {
  const T = P.T; let a = 0, b = T.length - 1;
  while (b - a > 1) { const c = (a + b) >> 1; if (T[c] <= t) a = c; else b = c; }
  const h = T[b] - T[a], u = (t - T[a]) / h, u2 = u * u, u3 = u2 * u;
  const y = (2 * u3 - 3 * u2 + 1) * P.Y[a] + (u3 - 2 * u2 + u) * h * P.m[a] + (-2 * u3 + 3 * u2) * P.Y[b] + (u3 - u2) * h * P.m[b];
  const dy = ((6 * u2 - 6 * u) * P.Y[a] + (-6 * u2 + 6 * u) * P.Y[b]) / h + (3 * u2 - 4 * u + 1) * P.m[a] + (3 * u2 - 2 * u) * P.m[b];
  return [y, dy];
}

// 空いている内外の位置: 行きたい位置 p が他の馬にふさがれていれば、そのかたまりの内か外のふちへ（外を回る方を少し好む）
function fxFreeLane(p, blk, lo, hi, cur) {
  if (!blk.length) return p;
  const iv = [];
  for (let k = 0; k < blk.length; k += 2) iv.push([blk[k], blk[k + 1]]);
  iv.sort((a, b) => a[0] - b[0]);
  const mg = [iv[0].slice()];
  for (let k = 1; k < iv.length; k++) { const l = mg[mg.length - 1]; if (iv[k][0] <= l[1] + 0.1) l[1] = Math.max(l[1], iv[k][1]); else mg.push(iv[k].slice()); }
  const hit = mg.find(v => p > v[0] && p < v[1]);
  if (!hit) return p;
  let best = null, bs = 1e9;
  for (const c of [hit[0] - 0.05, hit[1] + 0.05]) { if (c < lo || c > hi) continue; const sc = Math.abs(c - p) + (c < p ? 0.6 : 0) + 0.3 * Math.abs(c - cur); if (sc < bs) { bs = sc; best = c; } }
  return best ?? cur;
}

// 1秒あたりの完歩（全力で約2.3）。秒速16m までは速さとともに増え、それより速いと増え方がゆるくなる（速い馬は歩幅で伸びる）
// 菊花賞のゴール前（Takahashi ら 2007）: 平均 16.1m/s で 2.28・ディープインパクト 17.8m/s で 2.36。2026年ジャパンカップの直線（JRA 公式の映像、61.3km/h）: 17.0m/s で 2.28
const fxStride = v => v < 0.5 ? 0 : clamp(v <= 16 ? 0.55 + 0.108 * v : 2.278 + 0.045 * (v - 16), 0.6, 2.45);

// ---- 動き ----
// 各馬の通る点（時刻, 距離）: 発走 → 序盤（序盤の並び qi）→ 各コーナー（通過順 pass）→ 残り600m（勝ち時計−上がり3F＋最後のコーナーの位置。simulate の式と同じ）→ ゴール（走破時計）
// これを単調な3次補間でつなぐので、走破時計・通過順・上がり3Fはそのまま映像に出る。内外は 0.1秒ごとに、前の馬をよけながら決める
function fxMotion(res) {
  const rc = res.rc, D = rc.dist, src = res.runners, N = src.length;
  const g = fxGeom(res.venue, rc.sf, D, rc.lay, { rail: rc.rail, N: Math.max(N, ...src.map(r => r.no || 0)) }), Wt = g.W;
  const rand = fxRng(hash32(`${rc.id}|${D}|${src.map(r => `${r.no}:${r.time.toFixed(3)}`).join(',')}`));
  const tw = src[0].time, x = res.x || 0, [f3b, l3b] = f3l3Base(rc.sf, D);
  const f3 = res.f3 || f3b, l3 = res.l3 || l3b, spread = res.spread ?? 1.4 - 0.4 * x, a600 = D - 600;   // spread: simulate と同じ（芝とダートで違う。前の結果は芝の値）
  const R = src.map((r, i) => {
    const pass = r.pass || [];
    return { i, r, no: r.no, waku: r.waku || Math.min(8, r.no), nm: r.nm, nm0: r.nm0, mine: !!r.mine, silk: r.silk, coat: fxCoatOf(r), qi: r.qi ?? i, grp: r.grp ?? 2, kk: !!r.kk, dk: !!r.dk,
      time: r.time, up: r.up || l3 + r.time - tw, pass, rel: r.rel ?? (r.no - 1) / Math.max(1, N - 1), u4: pass.length ? pass[pass.length - 1] - 1 : i };
  });
  // 通過順を、ゴール側から数えたコーナーに当てる（simulate は最後の cn 個のコーナーを記録している）
  const C = g.corners.map(c => ({ ...c })), P = R[0].pass.length;
  C.forEach((c, k) => { const p = k - (C.length - P); if (p >= 0 && p < P) c.p = p; });

  // 先頭の時計（距離→時刻）。前半3Fと残り600mが食い違う短い距離では、前半3Fの点を捨てる
  let fk = [[0, 0, 9], [a600, tw - l3, 9], [D, tw, 9], [200, f3 * 0.356, 1], [400, f3 * 0.672, 1], [600, f3, 2]].filter(p => p[0] >= 0 && p[0] <= D).sort((a, b) => a[0] - b[0]);
  for (let it = 0; it < 8; it++) {
    let bad = -1;
    for (let i = 1; i < fk.length; i++) {
      const dd = fk[i][0] - fk[i - 1][0], v = dd / Math.max(1e-6, fk[i][1] - fk[i - 1][1]), lo = i === 1 ? 9 : 12, hi = i === 1 ? 19 : 20.5;
      if (dd < 40 || v < lo || v > hi) { bad = fk[i][2] < 9 ? i : fk[i - 1][2] < 9 ? i - 1 : -1; break; }
    }
    if (bad < 0) break;
    fk.splice(bad, 1);
  }
  const F = d => { for (let i = 1; i < fk.length; i++) if (d <= fk[i][0]) return fxLerp(fk[i - 1][1], fk[i][1], (d - fk[i - 1][0]) / (fk[i][0] - fk[i - 1][0])); return tw; };

  // 序盤の点（最初のコーナーの手前。距離が短ければ残り600mより前）
  let de = clamp(Math.min(600, (C[0] ? C[0].m : 600) - 60), 220, 600);
  if (de > a600 - 80) de = Math.max(150, Math.min(de, a600 - 120));
  const c0 = C.find(c => c.p != null), useE = !(c0 && Math.abs(c0.m - de) < 70) && de < a600 - 60 && de > 100;

  // 前の馬との差（秒）: 序盤の並びで脚質のかたまりごとに間があく。点ごとの全体の差は、序盤の Te から残り600mの spread（simulate と同じ）へ
  const byQ = [...R].sort((a, b) => a.qi - b.qi), cum = [0];
  for (let j = 1; j < N; j++) {
    let s = 0.45 + rand() * 1.1;
    if (byQ[j].grp !== byQ[j - 1].grp) s *= 1.4 + rand() * 0.9;
    if (j === 1 && x < -0.3) s *= 1.6;   // ハイペースは逃げ馬が離す
    cum[j] = cum[j - 1] + s;
  }
  // 序盤の差は、残り600mまでに詰められる分まで（速さの差が6%ほどで届く範囲）
  const tot = cum[N - 1] || 1, Te = Math.min((0.9 + 0.1 * N) * (1 - 0.3 * x) * (D >= 2000 ? 1.1 : 1), spread + 0.0035 * (a600 - de));
  const Tat = d => d <= de ? Te : fxLerp(Te, spread, Math.pow(clamp((d - de) / Math.max(1, a600 - de), 0, 1), 1.3));
  const gapAt = (j, d) => Tat(d) * fxLerp(cum[j] / tot, j / Math.max(1, N - 1), fxSmooth(1 - (a600 - d) / 300));

  // 最後の600mの200mごとの配分。スローほど中ほどが速く、ハイほど終いが鈍る。順位を落とす馬は終いが鈍る
  const b3 = x >= 0 ? [fxLerp(0.335, 0.345, x), fxLerp(0.325, 0.322, x)] : [fxLerp(0.335, 0.322, -x), fxLerp(0.325, 0.33, -x)];
  const prof = h => { const k = clamp((h.i - h.u4) / N, -0.5, 0.5), a1 = b3[0] - 0.03 * k; return [a1, a1 + b3[1]]; };
  const phi = (pr, dd) => dd <= 200 ? pr[0] * dd / 200 : dd <= 400 ? fxLerp(pr[0], pr[1], (dd - 200) / 200) : fxLerp(pr[1], 1, (dd - 400) / 200);
  // 残り600mのすぐ後ろ（90m以内）のコーナーも、最後のコーナーでなければ使わない（函館・福島・小倉のダートの3角。残り600m→3角→4角で並びが行き来する）
  const late = C.filter(c => c.p != null && c.m > a600 + 25 && c.m < D - 25 && (c.p === P - 1 || c.m > a600 + 90));
  const syn = [D - 400, D - 200].filter(d => d > a600 + 30 && !late.some(c => Math.abs(c.m - d) < 50));

  // 通る点。固定の点（残り600m・ゴール）はそのまま。順番のある点（序盤・コーナー）は、前の点から無理のない速さで届き、
  // 次の固定の点にも間に合う範囲で、決まった順番に時刻を配る（前の馬から順に、1つ前の馬より少しだけ遅く）
  const cps = [];
  if (useE) cps.push({ d: de, rank: h => byQ.indexOf(h), nat: h => F(de) + gapAt(byQ.indexOf(h), de) });
  // 残り600mのすぐ手前（90m以内）のコーナーは、最後のコーナーでなければ使わない（残り600mの並びは最後のコーナーの通過順なので、両方は守れない）
  for (const c of C) if (c.p != null && c.m > (useE ? de : 0) + 60 && c.m < a600 - 25 && (c.p === P - 1 || c.m < a600 - 90)) cps.push({ d: c.m, rank: h => h.pass[c.p] - 1, nat: h => F(c.m) + gapAt(h.pass[c.p] - 1, c.m) });
  cps.push({ d: a600, fixed: true, nat: h => h.time - h.up }, { d: D, fixed: true, nat: h => h.time });
  for (const d of syn) cps.push({ d, nat: h => h.time - h.up + h.up * phi(prof(h), d - a600) });
  // 直線の中のコーナー（中山の4角など）: 自然な時刻を並べ替えて、通過順のとおりに配る
  for (const c of late) { const nat = R.map(h => h.time - h.up + h.up * phi(prof(h), c.m - a600)).sort((a, b) => a - b); cps.push({ d: c.m, rank: h => h.pass[c.p] - 1, nat: h => nat[h.pass[c.p] - 1] }); }
  cps.sort((a, b) => a.d - b.d);
  const TT = R.map(h => [h.dk ? 0.5 + rand() * 0.45 : rand() * 0.12]);
  cps.forEach((cp, k) => {
    const dd = cp.d - (k ? cps[k - 1].d : 0), nf = cps.slice(k + 1).find(c => c.fixed);
    if (cp.fixed) { R.forEach((h, i) => { TT[i][k + 1] = cp.nat(h); }); return; }
    // [行きたい時刻, 遅くともここまで（ふつうの速さ）, 順番を守るためならここまで（少し速い）]
    const box = R.map((h, i) => {
      const tp = TT[i][k], lo = tp + dd / (k ? 20.5 : 18), hi = Math.min(tp + dd / (k ? 10 : 8), nf ? nf.nat(h) - (nf.d - cp.d) / 20.5 : 1e9);
      return [clamp(cp.nat(h), lo, Math.max(lo, hi)), Math.max(lo, hi), nf ? nf.nat(h) - (nf.d - cp.d) / 21 : 1e9];
    });
    if (!cp.rank) { R.forEach((h, i) => { TT[i][k + 1] = box[i][0]; }); return; }
    let last = -1e9;
    for (const h of R.slice().sort((a, b) => cp.rank(a) - cp.rank(b))) { const t = Math.min(Math.max(box[h.i][0], last + 0.02), Math.max(box[h.i][1], box[h.i][2])); TT[h.i][k + 1] = t; last = t; }
  });
  R.forEach((h, i) => {
    const K = [[TT[i][0], 0, 2], ...cps.map((cp, k) => [TT[i][k + 1], cp.d, cp.fixed ? 1 : 0])];
    // 発走: 止まった状態から加速する（τ秒で速さの63%）
    const ts = K[0][0], t1 = K[1][0], d1 = K[1][1], tau = 1.3, v1 = d1 / Math.max(1, t1 - ts - tau), acc = [];
    for (const s of [0.5, 1.1, 1.8, 2.6, 3.5]) { const dd = v1 * (s - tau * (1 - Math.exp(-s / tau))); if (dd < d1 - 40) acc.push([ts + s, dd, 0]); }
    K.splice(1, 0, ...acc);
    h.P = fxPchip(K.map(k => k[0]), K.map(k => k[1]), 0);
    h.knots = K;
    // 掛かり: 序盤に前へ行きたがって、騎手が抑える（区間の両端では0なので、通過順は変わらない）
    if (h.kk) h.hump = { t0: K[acc.length][0], t1: K[acc.length + 1][0], A: 2.5 + rand() * 2.5 };
  });

  // ゴールのあとは速さを落として流す
  const VEND = 7, TD = 4.5;
  function mAt(h, t) {
    const T = h.P.T, n = T.length - 1;
    if (t <= T[0]) return [0, 0];
    let m, v;
    if (t >= T[n]) { const u = t - T[n], v0 = h.P.m[n], e = Math.exp(-u / TD); m = D + VEND * u + (v0 - VEND) * TD * (1 - e); v = VEND + (v0 - VEND) * e; }
    else [m, v] = fxPchipAt(h.P, t);
    const hp = h.hump;
    if (hp && t > hp.t0 && t < hp.t1) { const L = hp.t1 - hp.t0, u = (t - hp.t0) / L; m += hp.A * Math.sin(Math.PI * u); v += hp.A * Math.PI / L * Math.cos(Math.PI * u); }
    return [m, v];
  }

  // ---- 内外 ----
  const tEnd = Math.max(...R.map(h => h.time)) + 5, steps = Math.ceil(tEnd / FX_DT) + 2;
  // 内ラチ沿いの砂が深い地方の場（js/data/raceday.js の DIRT_RAIL）は、その日の深さに合わせて内を空けて走る
  const LN = new Float32Array(steps * N), PH = new Float32Array(steps * N), lo = Math.min(Wt * 0.4, 0.7 + railOff({ ...rc, venue: res.venue }, res.y)), hi = Wt - 0.9;
  const dSet = g.straight ? 480 : clamp((C[0] ? C[0].m : 400) * 0.85, 120, 480);
  const nMax = Math.max(N, ...R.map(h => h.no || 0));
  R.forEach(h => {
    h.gl = 1.0 + (g.straight ? nMax - h.no : h.no - 1) * FX_STALL;   // ゲートの位置（直線コースは外ラチの側が大きい馬番。いちばん大きい馬番が外ラチ寄り）
    const out = 0.5 * h.rel + 0.5 * rand();
    h.cr = g.straight ? 0.9 + 2.0 * out + 3.2 * h.qi / Math.max(1, N - 1) : 0.9 + 2.2 * out + (h.grp >= 2 ? 0.8 : 0);   // 道中に行きたい位置
    h.fan = (g.straight ? 0.35 : 1) * (Wt * 0.5 * Math.pow(h.u4 / Math.max(1, N - 1), 1.15) * (0.55 + 0.7 * rand()) + (h.grp >= 2 ? 1.5 : 0));   // 直線で外へ持ち出す分
    h.ph0 = rand();
  });
  // いちばん内の位置: ゲートの枠が lo より内の馬は、ゲートの位置から出て、道中に行きたい位置へ移るのと同じ速さで lo まで外へ出る
  // （前は発走前から lo で止めたので、内を空けて走る場では内の数頭がゲートの中で同じ所に重なった）
  const loOf = (h, m) => h.gl >= lo ? lo : fxLerp(h.gl, lo, fxSmooth((m - 15) / dSet));
  const prefOf = (h, m, t) => {
    let p = fxLerp(h.gl, h.cr * (g.curv(m) > 0 ? 0.7 : 1), fxSmooth((m - 15) / dSet));
    if (g.straight) p += h.fan * fxSmooth((m - (D - 420)) / 220);
    else if (m > g.mHome) p += h.fan * fxSmooth((m - g.mHome) / 170);
    const hp = h.hump;
    if (hp && t > hp.t0 && t < hp.t1) p += Math.sin(t * 1.4 + h.ph0 * 6);   // 掛かると左右にぶれる
    return clamp(p, loOf(h, m), hi);
  };
  // 念のための止めが働いた量（テストで 0 を確かめる）: edge 内外を止めた頭×コマ、runOut 直線コースのゴールの先を延ばした m
  const guard = { edge: 0, runOut: 0 };
  {
    const ms = new Float64Array(N), vs = new Float64Array(N), ln = new Float64Array(N), ul = new Float64Array(N), ph = new Float64Array(N), lb = new Float64Array(N), ord = R.map((h, i) => i);
    R.forEach((h, i) => { ln[i] = h.gl; ph[i] = h.ph0; });
    for (let s = 0; s < steps; s++) {
      const t = s * FX_DT;
      for (let i = 0; i < N; i++) { const mv = mAt(R[i], t); ms[i] = mv[0]; vs[i] = mv[1]; lb[i] = loOf(R[i], ms[i]); }
      ord.sort((a, b) => ms[b] - ms[a]);
      for (let k = 0; k < N; k++) {
        const i = ord[k], blk = [], hard = [];
        // 前の馬: 追いつきそうなら早めによける。横の馬: その内外には入れない（距離の順に並んでいるので、近いところだけ見る）
        for (let k2 = k - 1; k2 >= 0; k2--) {
          const j = ord[k2], dm = ms[j] - ms[i]; if (dm > 10) break;
          if (dm < 2.9 + clamp((vs[i] - vs[j]) * 1.8, 0, 7)) blk.push(ln[j] - 1.1, ln[j] + 1.1);
          if (dm < 2.7) hard.push(ln[j] - 0.95, ln[j] + 0.95);
        }
        for (let k2 = k + 1; k2 < N; k2++) { const j = ord[k2]; if (ms[i] - ms[j] >= 2.7) break; hard.push(ln[j] - 0.95, ln[j] + 0.95); }
        let tg = ms[i] <= 0 ? ln[i] : fxFreeLane(prefOf(R[i], ms[i], t), blk, lb[i], hi, ln[i]);
        for (let q = 0; q < hard.length; q += 2) { const a = hard[q], b = hard[q + 1]; if (ln[i] <= a && tg > a) tg = a - 0.02; else if (ln[i] >= b && tg < b) tg = b + 0.02; }
        const want = clamp((tg - ln[i]) * 1.1, -1.6, 1.6);
        ul[i] += (want - ul[i]) * Math.min(1, 5 * FX_DT);
        ln[i] = clamp(ln[i] + ul[i] * FX_DT, lb[i], hi);
      }
      // それでも横に重なった2頭は、両方を左右に少しずつ離す（ラチに当たる側はもう一方が引き受ける）
      for (let it = 0; it < 3; it++) for (let ka = 0; ka < N; ka++) for (let kb = ka + 1; kb < N; kb++) {
        const a = ord[ka], b = ord[kb];
        if (ms[a] - ms[b] >= 2.6) break;
        if (ms[a] <= 0 && ms[b] <= 0) continue;
        const dl = ln[b] - ln[a]; if (Math.abs(dl) >= 0.95) continue;
        const sg = dl >= 0 ? 1 : -1, need = (0.95 - Math.abs(dl)) / 2;
        let ta = ln[a] - sg * need, tb = ln[b] + sg * need;
        if (ta < lb[a] || ta > hi) { const c = clamp(ta, lb[a], hi); tb += sg * Math.abs(ta - c); ta = c; }
        if (tb < lb[b] || tb > hi) { const c = clamp(tb, lb[b], hi); ta -= sg * Math.abs(tb - c); tb = c; }
        ln[a] = clamp(ta, lb[a], hi); ln[b] = clamp(tb, lb[b], hi);
      }
      // 念のため: 馬の体（幅 0.76m）がラチからはみ出さない所に収める（上の決め方なら、いつも lo〜hi の中にいる。止めた回数を guard.edge に数える）
      for (let i = 0; i < N; i++) { const c = clamp(ln[i], FX_EDGE, Wt - FX_EDGE); if (c !== ln[i]) guard.edge++; LN[s * N + i] = c; ph[i] += fxStride(vs[i]) * FX_DT; PH[s * N + i] = ph[i]; }
    }
  }
  // 直線コース: ゴールのあとに流す馬が描いたコース（ゴールの先 g.runOut m まで）を越えるなら、その分コースを延ばす
  if (g.straight) {
    const mEnd = Math.max(...R.map(h => mAt(h, tEnd)[0]));
    if (mEnd + 10 > D + g.runOut) { guard.runOut = Math.ceil(mEnd + 10 - D) - g.runOut; g.runOut += guard.runOut; const p = g.pos(D + g.runOut, 0); g.bbox.x0 = Math.min(g.bbox.x0, p[0] - 2); g.bbox.x1 = Math.max(g.bbox.x1, p[0] + 2); }
  }

  // ---- 読み出し ----
  // at(t): 各馬の今の状態（同じ配列を使い回す）。m 距離・v 速さ・lane 内外・x,y 位置・hx,hy 向き・nx,ny 外への向き・ph 脚の周期・fight 掛かり・done ゴール済み
  const st = R.map(h => ({ h, m: 0, v: 0, lane: h.gl, ul: 0, x: 0, y: 0, hx: 1, hy: 0, nx: 0, ny: 1, ph: h.ph0, fight: 0, done: false }));
  function at(t) {
    const fs = clamp(t / FX_DT, 0, steps - 1.0001), s0 = Math.floor(fs), u = fs - s0;
    for (const o of st) {
      const h = o.h, i = h.i, mv = mAt(h, t), a = LN[s0 * N + i], b = LN[(s0 + 1) * N + i];
      o.m = mv[0]; o.v = mv[1]; o.lane = a + (b - a) * u; o.ul = (b - a) / FX_DT;
      o.ph = PH[s0 * N + i] + (PH[(s0 + 1) * N + i] - PH[s0 * N + i]) * u;
      const p = g.pos(o.m, o.lane), hx = p[4] * o.v + p[2] * o.ul, hy = p[5] * o.v + p[3] * o.ul, l = Math.hypot(hx, hy);
      o.x = p[0]; o.y = p[1]; o.nx = p[2]; o.ny = p[3];
      if (l > 0.5) { o.hx = hx / l; o.hy = hy / l; } else { o.hx = p[4]; o.hy = p[5]; }
      const hp = h.hump; o.fight = hp && t > hp.t0 && t < hp.t1 ? Math.pow(Math.sin(Math.PI * (t - hp.t0) / (hp.t1 - hp.t0)), 0.6) : 0;
      o.done = t >= h.time;
    }
    return st;
  }
  const laneAt = (h, t) => { const fs = clamp(t / FX_DT, 0, steps - 1.0001), s0 = Math.floor(fs); return fxLerp(LN[s0 * N + h.i], LN[(s0 + 1) * N + h.i], fs - s0); };
  // 並び（ゴールした馬は着順、まだの馬は前から）
  const orderAt = t => R.map(h => [h, t >= h.time ? 1e6 - h.time : mAt(h, t)[0]]).sort((a, b) => b[1] - a[1]).map(a => a[0]);
  const tAt = (h, d) => { const T = h.P.T; if (d <= 0) return T[0]; if (d >= D) return T[T.length - 1]; let a = T[0], b = T[T.length - 1]; for (let k = 0; k < 40; k++) { const c = (a + b) / 2; if (mAt(h, c)[0] < d) a = c; else b = c; } return (a + b) / 2; };
  const tFront = d => Math.min(...R.map(h => tAt(h, d)));
  // ハロンタイム（先頭の200mごと）。距離が200で割り切れないときは、最初の区切りを端数にする（JRA の成績のラップと同じ。100m未満の端数は次の200mに含める）。
  // 0.1秒に丸めた通過時刻の差にするので、足すと表示の走破タイムに一致する
  const laps = []; { let d0 = D % 200; if (d0 && d0 < 100) d0 += 200; let prev = 0; for (let d = d0 || 200; d <= D; d += 200) { const t = Math.round((d >= D ? tw : tFront(d)) * 10) / 10; laps.push(Math.round((t - prev) * 10) / 10); prev = t; } }
  // 見せる前半3F・上がり3F も、同じ通過時刻から（JRA の成績と同じく、ラップと食い違わない）
  const rd1 = v => Math.round(v * 10) / 10, f3s = D >= 600 ? rd1(tFront(600)) : null, l3s = D >= 600 ? rd1(rd1(tw) - rd1(tFront(D - 600))) : null;

  // ---- 出来事（実況や演出のきっかけ）----
  const ev = [], mOf = (h, t) => mAt(h, t)[0];
  const leadL = (o, t) => o[1] ? (mOf(o[0], t) - mOf(o[1], t)) / FX_LEN : 99, spanL = (o, t) => (mOf(o[0], t) - mOf(o[o.length - 1], t)) / FX_LEN;
  const snap = (t, kind, o = {}) => { const od = orderAt(t); ev.push({ t, kind, o: od, lead: leadL(od, t), span: spanL(od, t), ...o }); };
  ev.push({ t: 0, kind: 'start', dk: R.filter(h => h.dk), o: R.slice().sort((a, b) => a.no - b.no) });
  R.filter(h => h.hump).forEach(h => ev.push({ t: fxLerp(h.hump.t0, h.hump.t1, 0.4), kind: 'kk', h }));
  snap(tFront(Math.min(260, D * 0.22)), 'early');
  if (D >= 1000) ev.push({ t: tFront(600), kind: 'f3', v: tFront(600) });
  if (D >= 1400) ev.push({ t: tFront(1000), kind: 'p1000', v: tFront(1000) });
  C.forEach((c, k) => snap(tFront(c.m), 'corner', { c: c.c, m: c.m, again: C.slice(k + 1).some(y => y.c === c.c) }));
  if (!g.straight && g.mHome > 150) snap(tFront(g.mHome), 'straight');
  // 残り400は、直線の入口と重なるときは言わない
  for (const left of [400, 200]) if (D - left > 150 && (left < 400 || g.straight || Math.abs(D - left - g.mHome) > 80)) snap(tFront(D - left), 'rem', { left });
  // 坂（高さが1m以上変わるもの）: 先頭がかかる時刻
  for (const sl of g.slopes) if (sl.m0 > 30 && sl.m0 < D - 30) snap(tFront(sl.m0), 'slope', { up: sl.rise > 0, rise: Math.abs(sl.rise), left: D - sl.m0, m0: sl.m0, m1: sl.m1 });
  // 先頭の交代（1.2秒以上続いたもの）・抜け出し・追い込み（3.5秒で3つ以上順位を上げて3番手以内）
  const hist = [];
  let cur = null, cand = null, since = 0, broke = false; const seen = new Set();
  for (let t = 3; t < tw; t += 0.25) {
    const o = orderAt(t), ld = o[0], left = D - mOf(ld, t);
    if (ld !== cand) { cand = ld; since = t; }
    if (cand !== cur && t - since >= 1.2) { if (cur) ev.push({ t: since, kind: 'lead', h: cand, prev: cur, left: D - mOf(cand, since) }); cur = cand; }
    if (!broke && left < 450 && leadL(o, t) >= 1.3) { broke = true; ev.push({ t, kind: 'break', h: ld, lead: leadL(o, t) }); }
    const rk = new Map(o.map((h, k) => [h, k])); hist.push(rk);
    const old = hist[hist.length - 15];
    if (old && left < 520) for (const h of o.slice(0, 3)) if (!seen.has(h) && old.get(h) - rk.get(h) >= 3) { seen.add(h); ev.push({ t, kind: 'chase', h, wide: laneAt(h, t) > Wt * 0.42, inside: laneAt(h, t) < 3 }); }
  }
  const margin = src[1] ? src[1].margin : '';
  // sashi: 勝ち馬が残り200mで先頭でなかった（差し切った）。caught: ゴールの1秒前は2着の馬が勝ち馬より前にいた（写真判定で「捕らえた」）
  const o1 = orderAt(tw - 1);
  ev.push({ t: tw, kind: 'finish', o: R, margin, photo: FX_CLOSE.includes(margin), sashi: D > 400 && orderAt(tFront(D - 200))[0] !== R[0], caught: !!R[1] && o1.indexOf(R[1]) < o1.indexOf(R[0]) });
  ev.sort((a, b) => a.t - b.t);

  return { res, rc, g, R, N, D, W: Wt, tw, tEnd, at, orderAt, laneAt, tFront, events: ev, f3: f3s ?? res.f3, l3: l3s ?? res.l3, pace: res.pace, laps, photo: FX_CLOSE.includes(margin), margin, fk, guard };
}
