// 映像の部品（A・B・D で使い回す）: 枠の帽子の色、毛色、場面の色、勝負服の柄、横から見た馬と騎手、上から見た馬と騎手、馬番の札
// 画像ファイルは使わず、すべて canvas の線と面で描く
'use strict';

// 枠の帽子の色と、その上に書く文字の色（JRA: 1白 2黒 3赤 4青 5黄 6緑 7橙 8桃。css/style.css の .waku と同じ色）
const FX_WAKU = [null, ['#FFFFFF', '#222222'], ['#222222', '#FFFFFF'], ['#D8343A', '#FFFFFF'], ['#2764C8', '#FFFFFF'], ['#F2CF30', '#222222'], ['#2A9A4A', '#FFFFFF'], ['#F08A24', '#222222'], ['#F2A3C0', '#222222']];
const fxCap = w => FX_WAKU[clamp(w | 0, 1, 8)];

// 毛色ごとの [胴, たてがみと尾, 脚先, 向こう側の脚]
const FX_COAT = {
  鹿毛: ['#8A5530', '#1E1712', '#231A14', '#5E3A21'], 黒鹿毛: ['#4E3322', '#15100C', '#1A130F', '#352318'], 青鹿毛: ['#30241C', '#0E0B09', '#130F0C', '#211812'],
  青毛: ['#1C1816', '#0A0807', '#0D0B0A', '#121010'], 栗毛: ['#B0612F', '#8A4520', '#94502A', '#7C4220'], 芦毛: ['#BDBBB4', '#76736E', '#8F8C86', '#8D8B85'], 白毛: ['#F3F1EA', '#DCD9D0', '#E4E1D8', '#C4C1B8'],
};
const fxPal = c => FX_COAT[coatBase(c)] || FX_COAT['鹿毛'];
const fxSilk = (sk, k) => (SILK_COLORS[(k === 2 ? sk.c2 : sk.c1) | 0] || SILK_COLORS[0])[1];

// 天気・馬場・芝ダで決まる場面の色
function fxScenePal(mo) {
  const going = mo.res.going || 0, sky = mo.res.weather || '晴', wet = going / 3, rain = /雨/.test(sky), snow = sky === '雪';
  const mix = (a, b, u) => { const p = [a, b].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); return '#' + p[0].map((v, i) => Math.round(v + (p[1][i] - v) * u).toString(16).padStart(2, '0')).join(''); };
  return {
    turf: mix('#5EA548', '#3B7434', wet), turf2: mix('#70B65A', '#45823C', wet), turfFar: mix('#4F9440', '#356A30', wet),
    dirt: ['#CDAA76', '#AE8656', '#8E6943', '#735438'][going], dirt2: ['#B8955F', '#977046', '#785637', '#5E432C'][going], dirtHi: ['#E2C79A', '#C6A273', '#A88760', '#94795D'][going],
    grass: mix('#4F8D40', '#3C7033', wet * 0.6), grass2: mix('#5A9A4A', '#457B3A', wet * 0.6), field: mix('#38693A', '#2C5530', wet * 0.6),
    sky: sky === '晴' ? ['#5E9FD8', '#BFDDF2'] : snow ? ['#B7BEC6', '#E4E7EA'] : rain ? (sky === '大雨' ? ['#4E565F', '#878E95'] : ['#6A737C', '#A3AAB0']) : ['#8D99A6', '#C9D1D8'],
    hill: sky === '晴' ? '#7F9AB0' : '#8C959D', water: sky === '晴' ? '#4C86B8' : '#5D7686', sun: sky === '晴' ? 1 : rain || snow ? 0.25 : 0.45,
    rain: sky === '小雨' ? 70 : sky === '雨' ? 140 : sky === '大雨' ? 260 : 0, snow: snow ? 90 : 0, wet, wx: sky,
  };
}

// 角の丸い四角
function fxRRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// 勝負服の柄。いまのクリップの中の箱 (x0, y0)-(x1, y1) に描く（x は胴の長さの向き）
function fxSilkPat(ctx, sk, x0, y0, x1, y1) {
  const w = x1 - x0, h = y1 - y0;
  ctx.fillStyle = fxSilk(sk, 2);
  switch (sk.p) {
    case 1: ctx.fillRect(x0 + w * 0.42, y0, w * 0.2, h); break;   // 一本輪
    case 2: for (const k of [0.22, 0.5, 0.78]) ctx.fillRect(x0, y0 + h * (k - 0.08), w, h * 0.16); break;   // 縦縞
    case 3: ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + w * 0.3, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 - w * 0.3, y1); ctx.fill(); break;   // 襷
    case 4: ctx.beginPath(); ctx.moveTo(x0 + w * 0.25, y0); ctx.lineTo(x0 + w * 0.62, y0 + h * 0.5); ctx.lineTo(x0 + w * 0.25, y1); ctx.lineTo(x0 + w * 0.45, y1); ctx.lineTo(x0 + w * 0.82, y0 + h * 0.5); ctx.lineTo(x0 + w * 0.45, y0); ctx.fill(); break;   // 山形
    case 5: for (const [a, b] of [[0.2, 0.3], [0.5, 0.25], [0.8, 0.32], [0.35, 0.72], [0.68, 0.7]]) { ctx.beginPath(); ctx.arc(x0 + w * a, y0 + h * b, Math.min(w, h) * 0.13, 0, Math.PI * 2); ctx.fill(); } break;   // 星散
  }
}

// 脚1本（2つの節）。a は上の節の角度（真下が0、進む向きがプラス）、r は下の節の曲がり
function fxLeg(ctx, px, py, a, r, L1, L2, w1, w2, c1, c2) {
  const kx = px + L1 * Math.sin(a), ky = py + L1 * Math.cos(a), a2 = a + r, hx = kx + L2 * Math.sin(a2), hy = ky + L2 * Math.cos(a2);
  ctx.strokeStyle = c1; ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(kx, ky); ctx.stroke();
  ctx.strokeStyle = c2; ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#1A1410'; ctx.beginPath(); ctx.ellipse(hx + 0.03 * Math.sin(a2), hy, 0.075, 0.05, a2, 0, Math.PI * 2); ctx.fill();
}

// 襲歩の脚の角度。u は脚ごとの周期（0〜0.34 が着地して後ろへ、残りは畳んで前へ）
function fxGait(u, fore, run) {
  let a, r;
  if (u < 0.34) { const k = u / 0.34; a = fore ? fxLerp(0.5, -0.5, k) : fxLerp(0.3, -0.75, k); r = fore ? -0.03 : 0.38; }
  else {
    const k = (u - 0.34) / 0.66, e = 0.5 - 0.5 * Math.cos(Math.PI * k), b = Math.sin(Math.PI * Math.min(1, k * 1.3));
    a = fore ? fxLerp(-0.5, 0.5, e) + 0.3 * Math.sin(Math.PI * k) : fxLerp(-0.75, 0.3, e) + 0.1 * Math.sin(Math.PI * k);
    r = fore ? -1.9 * b : 0.38 + 1.3 * b;
  }
  return fore ? [a * run, r * run] : [fxLerp(-0.3, a, run), fxLerp(0.4, r, run)];
}

// 横から見た馬と騎手。(x, y) は足元の地面の点（画面）、s は1mあたりのpx、f は進む向き（1=右へ、−1=左へ）
// ph は脚の周期（1増えると1完歩）。h は fxMotion の馬（coat・silk・waku・no）。o: { run 0〜1, push 0〜1（追う）, fight 0〜1（掛かり）, num 馬番を書くか }
// 馬の中では m 単位で描く（y は上がマイナス）。馬番は鏡文字にならないよう、最後に画面の向きのまま書く
function fxHorseSide(ctx, x, y, s, f, ph, h, o = {}) {
  if (typeof fxHorseSideParts === 'function' && fxHorseSideParts(ctx, x, y, s, f, ph, h, o)) return;   // 清書のコマ（parts.js）。読めないときや小さいときはこのベクターで描く
  const pal = fxPal(h.coat), run = o.run ?? 1, push = o.push || 0, fight = o.fight || 0, T = Math.PI * 2;
  const c = ph - Math.floor(ph), bob = run * 0.06 * Math.sin(T * (c - 0.63)), pit = run * 0.03 * Math.sin(T * (c - 0.15));
  const cap = fxCap(h.waku), c1 = fxSilk(h.silk, 1), sleeve = h.silk.p === 0 ? fxSilk(h.silk, 2) : c1;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * f, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (o.tilt) ctx.rotate(-o.tilt); // 坂: 上りで頭を上げる
  if (s < 7) {
    // 遠いときは簡単に
    ctx.strokeStyle = pal[0]; ctx.lineWidth = 0.16;
    for (const [px, off, fore] of [[-0.6, 0, 0], [-0.55, 0.09, 0], [0.6, 0.31, 1], [0.65, 0.42, 1]]) { const [a] = fxGait((c + off) % 1, fore, run); ctx.beginPath(); ctx.moveTo(px, -1.1 - bob); ctx.lineTo(px + 1.05 * Math.sin(a), -1.1 - bob + 1.05 * Math.cos(a)); ctx.stroke(); }
    ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.ellipse(0, -1.35 - bob, 1.0, 0.33, 0, 0, T); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.6, -1.6 - bob); ctx.lineTo(1.4, -1.95 - bob); ctx.lineTo(1.85, -1.55 - bob); ctx.lineTo(0.9, -1.2 - bob); ctx.fill();
    ctx.fillStyle = c1; ctx.fillRect(0.0, -2.2 - bob, 0.5, 0.32);
    ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(0.62, -2.28 - bob, 0.16, 0, T); ctx.fill();
    ctx.restore(); return;
  }
  ctx.translate(0, -bob); ctx.rotate(-pit);
  const legs = [[-0.58, -1.18, 0.0, false], [-0.5, -1.16, 0.09, false], [0.62, -1.06, 0.31, true], [0.68, -1.06, 0.42, true]];
  const drawLeg = (L, near) => { const [px, py, off, fore] = L, [a, r] = fxGait((c + off) % 1, fore, run); fxLeg(ctx, px, py, a, r, fore ? 0.5 : 0.55, fore ? 0.56 : 0.62, fore ? 0.17 : 0.22, 0.09, near ? pal[0] : pal[3], near ? pal[2] : pal[3]); };
  // 向こう側の脚 → 尾 → 胴 → 首と頭 → こちら側の脚 → 鞍とゼッケン → 騎手
  drawLeg(legs[0], false); drawLeg(legs[2], false);
  const tw = Math.sin(T * c) * 0.06 * run, te = [-1.62 + (1 - run) * 0.45, -1.35 + (1 - run) * 0.55 + tw * 2];
  ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.moveTo(-0.92, -1.64); ctx.quadraticCurveTo(-1.35, -1.62 + tw, te[0], te[1]); ctx.quadraticCurveTo(-1.28, -1.4, -0.97, -1.45); ctx.fill();
  ctx.fillStyle = pal[0];
  ctx.beginPath(); ctx.moveTo(0.82, -1.12); ctx.quadraticCurveTo(0.15, -0.9, -0.5, -1.02); ctx.quadraticCurveTo(-0.92, -1.06, -1.0, -1.4); ctx.quadraticCurveTo(-1.02, -1.7, -0.62, -1.69);
  ctx.quadraticCurveTo(-0.1, -1.54, 0.3, -1.6); ctx.quadraticCurveTo(0.55, -1.73, 0.7, -1.62); ctx.quadraticCurveTo(0.98, -1.4, 0.82, -1.12); ctx.closePath(); ctx.fill();
  // 胴のつや
  ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.ellipse(-0.2, -1.5, 0.6, 0.08, -0.05, 0, T); ctx.fill();
  ctx.save();
  const nod = run * 0.07 * Math.sin(T * (c - 0.35)) + fight * 0.28;
  ctx.translate(0.68, -1.45); ctx.rotate(-nod); ctx.translate(-0.68, 1.45);
  ctx.fillStyle = pal[0];
  ctx.beginPath(); ctx.moveTo(0.5, -1.68); ctx.quadraticCurveTo(0.95, -1.98, 1.3, -2.03); ctx.lineTo(1.42, -1.76); ctx.quadraticCurveTo(1.08, -1.46, 0.9, -1.12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1.24, -2.05); ctx.quadraticCurveTo(1.5, -2.08, 1.86, -1.67); ctx.quadraticCurveTo(1.93, -1.57, 1.85, -1.51); ctx.quadraticCurveTo(1.66, -1.5, 1.4, -1.68); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1.29, -2.02); ctx.lineTo(1.22, -2.21); ctx.lineTo(1.4, -2.06); ctx.fill();
  ctx.strokeStyle = pal[1]; ctx.lineWidth = 0.08; ctx.beginPath(); ctx.moveTo(0.5, -1.72); ctx.quadraticCurveTo(0.95, -2.03, 1.27, -2.07); ctx.stroke();
  ctx.lineWidth = 0.035; for (let k = 0; k < 4; k++) { const mx = 0.62 + k * 0.17, my = -1.82 - k * 0.06; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - 0.16 - run * 0.08, my + 0.02 - tw); ctx.stroke(); }
  ctx.fillStyle = '#0B0806'; ctx.beginPath(); ctx.arc(1.5, -1.9, 0.032, 0, T); ctx.fill();
  if (h.coat !== '白毛' && hashU('face', h.nm0 || h.nm) < 0.35) { ctx.fillStyle = 'rgba(245,242,235,.85)'; ctx.beginPath(); ctx.moveTo(1.5, -2.0); ctx.lineTo(1.84, -1.64); ctx.lineTo(1.8, -1.6); ctx.lineTo(1.47, -1.95); ctx.fill(); }   // 流星
  ctx.restore();
  drawLeg(legs[1], true); drawLeg(legs[3], true);
  ctx.fillStyle = '#F3F2EE'; ctx.fillRect(-0.36, -1.63, 0.72, 0.5); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.02; ctx.strokeRect(-0.36, -1.63, 0.72, 0.5);
  ctx.fillStyle = '#3A2A1E'; ctx.beginPath(); ctx.ellipse(0.04, -1.63, 0.32, 0.06, 0, 0, T); ctx.fill();
  // 騎手（前かがみ）。追うときは手綱を押し、掛かったときは起き上がって抑える
  const pa = push * Math.sin(T * c), up = fight * 0.16;
  const hip = [0.0 + 0.04 * pa - up * 0.3, -1.98 - up * 0.2], sh = [0.5 + 0.07 * pa - up * 0.5, -2.2 - up], hd = [sh[0] + 0.18, sh[1] - 0.1];
  const knee = [0.42, -1.84], ank = [0.24, -1.46], elb = [sh[0] + 0.16 + 0.1 * pa - up * 0.2, sh[1] + 0.24], hand = [0.92 + 0.15 * pa - up * 0.25, -1.9 + up * 0.2];
  ctx.strokeStyle = '#F2F0EA'; ctx.lineWidth = 0.17; ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(knee[0], knee[1]); ctx.stroke();
  ctx.strokeStyle = '#151515'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(knee[0], knee[1]); ctx.lineTo(ank[0], ank[1]); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,120,120,.9)'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(0.05, -1.62); ctx.lineTo(ank[0], ank[1] + 0.05); ctx.stroke();
  ctx.save();
  const ang = Math.atan2(sh[1] - hip[1], sh[0] - hip[0]), len = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) + 0.08;
  ctx.translate(hip[0], hip[1]); ctx.rotate(ang);
  fxRRect(ctx, -0.06, -0.15, len, 0.3, 0.12); ctx.fillStyle = c1; ctx.fill(); ctx.save(); ctx.clip(); fxSilkPat(ctx, h.silk, -0.06, -0.15, len - 0.06, 0.15); ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.02; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = sleeve; ctx.lineWidth = 0.11; ctx.beginPath(); ctx.moveTo(sh[0], sh[1] + 0.04); ctx.lineTo(elb[0], elb[1]); ctx.lineTo(hand[0], hand[1]); ctx.stroke();
  ctx.fillStyle = '#F2F0EA'; ctx.beginPath(); ctx.arc(hand[0], hand[1], 0.055, 0, T); ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,.8)'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(1.72, -1.56 + nod * 0.4); ctx.stroke();
  if (push > 0.6 && Math.sin(T * c * 0.5) > 0.3) { ctx.strokeStyle = '#2A2A2A'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(hand[0] - 0.02, hand[1]); ctx.lineTo(hand[0] - 0.55, hand[1] - 0.42); ctx.stroke(); }   // ムチ
  ctx.fillStyle = '#E2B990'; ctx.beginPath(); ctx.arc(hd[0], hd[1], 0.115, 0, T); ctx.fill();
  ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(hd[0], hd[1] - 0.01, 0.13, Math.PI * 1.02, Math.PI * 2.05); ctx.closePath(); ctx.fill();
  ctx.fillRect(hd[0] + 0.04, hd[1] - 0.04, 0.16, 0.035);
  ctx.strokeStyle = h.waku === 1 ? 'rgba(0,0,0,.45)' : 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.arc(hd[0], hd[1] - 0.01, 0.13, Math.PI * 1.02, Math.PI * 2.05); ctx.stroke();
  ctx.fillStyle = '#20262C'; ctx.fillRect(hd[0] + 0.03, hd[1] - 0.005, 0.1, 0.045);
  ctx.restore();
  if (o.num !== false && s >= 13) {
    ctx.font = `700 ${Math.round(0.34 * s)}px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111';
    ctx.fillText(h.no, x + f * s * -0.05, y - s * (1.38 + bob));
  }
}

// 色を明るく（k>0）・暗く（k<0）する。hex は '#RRGGBB'
const fxShade = (hex, k) => { const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.min(1, Math.abs(k)), ch = b => Math.round(((n >> b) & 255) * (1 - a) + t * a); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };

// 後ろから見た馬と騎手（騎手目線で前を走る馬）。(x, y) は胴の真ん中の下の地面の点、s は1mあたりのpx。ゼッケンの馬番は横にあって見えないので、札は呼ぶ側で出す
// o.turn: 見る向きに対する馬の向き（−1〜1、見る線と進む向きの角度の sin。プラスは頭が画面の右へ）。斜めになるほど胴の横と首・頭が見えてくる
// o.f: 見ている所からの距離（m）。近い馬は、尻が大きく奥の首が小さく見える（目の高さ2.3m からの遠近）
// 馬の中では m 単位。d は胴の真ん中から前へ、lx は馬の右へ、z は地面からの高さ
function fxHorseBack(ctx, x, y, s, ph, h, o = {}) {
  const pal = fxPal(h.coat), run = o.run ?? 1, push = o.push || 0, fight = o.fight || 0, T = Math.PI * 2, c = ph - Math.floor(ph);
  const tn = clamp(o.turn || 0, -0.92, 0.92), ct = Math.sqrt(1 - tn * tn), f0 = Math.max(1.6, o.f || 40), EYE = 2.3;
  const bob = run * 0.06 * Math.sin(T * (c - 0.63)), cap = fxCap(h.waku), c1 = fxSilk(h.silk, 1), sleeve = h.silk.p === 0 ? fxSilk(h.silk, 2) : c1;
  // 馬の中の点 → 画面（(x, y) からの m）。[X, Y, 縮み]
  const P = (lx, z, d) => { const k = f0 / Math.max(0.6, f0 + d * ct - lx * tn); return [(d * tn + lx * ct) * k, k * (EYE - z - bob) - EYE, k]; };
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (s < 6) {
    // 遠いときは簡単に（胴・騎手・帽子）
    const [bx, by] = P(0, 1.3, 0), [jx, jy] = P(0, 2.05, 0.3);
    ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.ellipse(bx, by, 0.36 + Math.abs(tn) * 0.9, 0.32, 0, 0, T); ctx.fill();
    ctx.fillStyle = c1; ctx.fillRect(jx - 0.18, jy - 0.15, 0.36, 0.3); ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(jx, jy - 0.25, 0.14, 0, T); ctx.fill();
    ctx.restore(); return;
  }
  const ball = (lx, z, d, r) => { const [X, Y, k] = P(lx, z, d); ctx.moveTo(X + r * k, Y); ctx.arc(X, Y, r * k, 0, T); };
  // 先が細くなる棒（脚・首・腕）
  const seg = (a, b, w1, w2, col) => {
    const [ax, ay, ka] = P(...a), [bx, by, kb] = P(...b), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-6, nx = -dy / L, ny = dx / L, r1 = w1 * ka / 2, r2 = w2 * kb / 2;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax + nx * r1, ay + ny * r1); ctx.lineTo(bx + nx * r2, by + ny * r2); ctx.lineTo(bx - nx * r2, by - ny * r2); ctx.lineTo(ax - nx * r1, ay - ny * r1); ctx.closePath();
    ctx.moveTo(ax + r1, ay); ctx.arc(ax, ay, r1, 0, T); ctx.moveTo(bx + r2, by); ctx.arc(bx, by, r2, 0, T); ctx.fill();
  };
  // 脚: 付け根 (lx, z, d) から、襲歩の角度（前へがプラス）で2つの節を伸ばす
  const leg = (lx, z, d, off, fore, L1, L2, w1, w2, col) => {
    const [a, r] = fxGait((c + off) % 1, fore, run), kz = z - L1 * Math.cos(a), kd = d + L1 * Math.sin(a), hz = kz - L2 * Math.cos(a + r), hd = kd + L2 * Math.sin(a + r);
    seg([lx, z, d], [lx * 0.95, kz, kd], w1, w2 * 1.3, col); seg([lx * 0.95, kz, kd], [lx * 0.9, Math.max(0.03, hz), hd], w2, w2 * 0.8, col);
    const [X, Y, k] = P(lx * 0.9, Math.max(0.03, hz), hd); ctx.fillStyle = '#1A1410'; ctx.beginPath(); ctx.ellipse(X, Y, 0.055 * k, 0.035 * k, 0, 0, T); ctx.fill();
  };
  const side = tn >= 0 ? 1 : -1, at = Math.abs(tn), dark = fxShade(pal[0], -0.3), hi = fxShade(pal[0], 0.16);
  // 奥から: 首と頭 → 奥の前脚 → 胴 → 後脚 → 尻と尾 → 騎手
  const pollZ = 1.72 + fight * 0.22, headD = 1.75 - fight * 0.15;
  if (at > 0.12 || fight > 0.3) {
    seg([0, 1.5, 0.75], [0, pollZ, 1.35], 0.34, 0.2, dark); seg([0, pollZ, 1.35], [0, 1.32 + fight * 0.2, headD], 0.2, 0.13, dark);
    for (const e of [-1, 1]) seg([e * 0.05, pollZ, 1.33], [e * 0.07, pollZ + 0.15, 1.38], 0.05, 0.02, dark);
    ctx.strokeStyle = pal[1]; ctx.lineWidth = 0.06; ctx.beginPath(); const [mx, my] = P(0, 1.68, 0.8), [nx, ny] = P(0, pollZ + 0.04, 1.3); ctx.moveTo(mx, my); ctx.lineTo(nx, ny); ctx.stroke();
  }
  leg(-0.13 * side, 1.12, 0.75, 0.31, true, 0.55, 0.58, 0.15, 0.07, pal[3]); leg(0.13 * side, 1.12, 0.75, 0.42, true, 0.55, 0.58, 0.15, 0.07, pal[3]);
  // 騎手の脚（白いズボンと黒い長靴）。胴より先に描き、膝から下は胴に隠れる
  for (const e of [-1, 1]) { seg([e * 0.15, 1.9, 0.08], [e * 0.27, 1.79, 0.38], 0.12, 0.1, '#EDEBE4'); seg([e * 0.27, 1.79, 0.38], [e * 0.31, 1.56, 0.26], 0.09, 0.075, '#151515'); }
  // 胴（球を前後に並べる。斜めから見ると横に伸びて見える）。上に光、下に影
  ctx.fillStyle = dark; ctx.beginPath(); for (let d = -0.55; d <= 0.8; d += 0.27) ball(0, 1.27, d, 0.34); ctx.fill();
  ctx.fillStyle = pal[0]; ctx.beginPath(); for (let d = -0.55; d <= 0.8; d += 0.27) ball(0, 1.31, d, 0.3); ctx.fill();
  ctx.fillStyle = hi; ctx.globalAlpha = 0.5; ctx.beginPath(); for (let d = -0.5; d <= 0.7; d += 0.3) ball(0.06 * side, 1.46, d, 0.13); ctx.fill(); ctx.globalAlpha = 1;
  // 鞍の下のゼッケン（白い布の端）が胴の横に見える
  ctx.fillStyle = '#E9E7E0';
  for (const e of at > 0.25 ? [-side] : [-1, 1]) { const q = [P(e * 0.32, 1.5, 0.12), P(e * 0.32, 1.5, 0.48), P(e * 0.32, 1.28, 0.48), P(e * 0.32, 1.28, 0.12)]; ctx.beginPath(); q.forEach(([X, Y], i) => i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y)); ctx.closePath(); ctx.fill(); }
  // 後脚（太もも → 飛節 → 管）
  leg(-0.17, 1.25, -0.6, 0, false, 0.62, 0.56, 0.24, 0.1, pal[0]); leg(0.17, 1.25, -0.6, 0.09, false, 0.62, 0.56, 0.24, 0.1, pal[0]);
  // 尻（左右のふくらみ）と、まん中の溝、光
  ctx.fillStyle = pal[0];
  for (const e of [-1, 1]) { const [X, Y, k] = P(e * 0.13, 1.38, -0.78); ctx.beginPath(); ctx.ellipse(X, Y, 0.2 * k * (ct * 0.7 + 0.3), 0.27 * k, 0, 0, T); ctx.fill(); }
  { const [X, Y, k] = P(0, 1.38, -0.82); ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 0.025 * k; ctx.beginPath(); ctx.moveTo(X, Y - 0.22 * k); ctx.lineTo(X, Y + 0.2 * k); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.ellipse(X - 0.12 * k, Y - 0.12 * k, 0.09 * k, 0.07 * k, 0, 0, T); ctx.fill(); }
  // 尾（走りに合わせて左右に振れ、後ろへなびく）
  { const sw = 0.13 * Math.sin(T * c) * run, [ax, ay, k] = P(0, 1.62, -0.84), [bx, by] = P(sw * 0.6, 1.32, -0.95 - run * 0.06), [ex, ey] = P(sw, 1.02 + run * 0.1, -0.98 - run * 0.12);
    ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.moveTo(ax - 0.05 * k, ay); ctx.quadraticCurveTo(bx - 0.09 * k, by, ex - 0.1 * k, ey); ctx.lineTo(ex + 0.1 * k, ey); ctx.quadraticCurveTo(bx + 0.09 * k, by, ax + 0.05 * k, ay); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 0.015 * k; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(bx, by, ex, ey); ctx.stroke(); }
  // 騎手（前かがみ。尻 → 背中 → 腕 → 帽子）。追うと背中が前後に動き、掛かると起き上がる
  const pump = push * 0.07 * Math.sin(T * c), up = fight * 0.16;
  const hip = [0, 1.95 + up * 0.3, 0.02], sho = [0, 2.06 + up, 0.62 + pump - up * 0.5], head = [0, 2.2 + up, 0.86 + pump - up * 0.5];
  { const [X, Y, k] = P(...hip); ctx.fillStyle = '#EDEBE4'; ctx.beginPath(); ctx.ellipse(X, Y, 0.19 * k, 0.12 * k, 0, 0, T); ctx.fill(); }
  { // 背中: 腰と肩のあいだの台形を勝負服で塗り、柄を重ねる
    const a = P(-0.17, hip[1] + 0.04, hip[2] + 0.06), b = P(0.17, hip[1] + 0.04, hip[2] + 0.06), cc = P(0.23, sho[1], sho[2]), d = P(-0.23, sho[1], sho[2]);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(cc[0], cc[1]); ctx.lineTo(d[0], d[1]); ctx.closePath();
    ctx.fillStyle = c1; ctx.fill(); ctx.save(); ctx.clip();
    fxSilkPat(ctx, h.silk, Math.min(a[0], d[0]), Math.min(cc[1], d[1]), Math.max(b[0], cc[0]), Math.max(a[1], b[1])); ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 0.02 * a[2]; ctx.stroke();
  }
  for (const e of [-1, 1]) seg([e * 0.21, sho[1] - 0.02, sho[2]], [e * 0.17, 1.82, 1.0 + pump * 1.5], 0.1, 0.08, sleeve);
  { const [X, Y, k] = P(...head); ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(X, Y, 0.13 * k, 0, T); ctx.fill();
    ctx.strokeStyle = h.waku === 1 ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.02 * k; ctx.stroke();
    ctx.fillStyle = cap[1]; ctx.beginPath(); ctx.arc(X, Y - 0.1 * k, 0.025 * k, 0, T); ctx.fill(); }
  ctx.restore();
}

// 上から見た馬と騎手。(x, y) は画面の点、(hx, hy) は進む向き、s は1mあたりのpx
function fxHorseTop(ctx, x, y, hx, hy, s, ph, h, o = {}) {
  const pal = fxPal(h.coat), c = ph - Math.floor(ph), T = Math.PI * 2, run = o.run ?? 1, cap = fxCap(h.waku), c1 = fxSilk(h.silk, 1), sleeve = h.silk.p === 0 ? fxSilk(h.silk, 2) : c1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(hy, hx)); ctx.scale(s, s); ctx.lineCap = 'round';
  if (s < 3.2) {
    ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.ellipse(0.2, 0, 1.25, 0.36, 0, 0, T); ctx.fill();
    ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(0.3, 0, 0.3, 0, T); ctx.fill();
    ctx.restore(); return;
  }
  // 脚（胴からはみ出す分だけ）と尾
  ctx.strokeStyle = pal[2]; ctx.lineWidth = 0.1;
  for (const [x0, yy, off] of [[0.62, -0.16, 0.31], [0.62, 0.16, 0.42], [-0.6, -0.18, 0], [-0.6, 0.18, 0.09]]) {
    const u = (c + off) % 1, e = run * (u < 0.34 ? fxLerp(0.45, -0.55, u / 0.34) : fxLerp(-0.55, 0.45, 0.5 - 0.5 * Math.cos(Math.PI * (u - 0.34) / 0.66)));
    ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + e * 0.95, yy * 1.2); ctx.stroke();
  }
  const tw = Math.sin(T * c) * 0.08;
  ctx.strokeStyle = pal[1]; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.moveTo(-0.95, 0); ctx.quadraticCurveTo(-1.3, tw, -1.6, tw * 2); ctx.stroke();
  // 胴・首・頭
  const nk = 0.04 * run * Math.sin(T * (c - 0.35));
  ctx.fillStyle = pal[0];
  ctx.beginPath(); ctx.ellipse(-0.05, 0, 0.98, 0.3, 0, 0, T); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.55, 0, 0.42, 0.33, 0, 0, T); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.66, -0.18); ctx.lineTo(1.32 + nk, -0.09); ctx.lineTo(1.32 + nk, 0.09); ctx.lineTo(0.66, 0.18); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1.5 + nk, 0, 0.27, 0.105, 0, 0, T); ctx.fill();
  ctx.strokeStyle = pal[1]; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(0.62, 0); ctx.lineTo(1.28 + nk, 0); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.ellipse(-0.2, -0.1, 0.7, 0.08, 0, 0, T); ctx.fill();
  // 鞍下（ゼッケン）と騎手
  ctx.fillStyle = '#F3F2EE'; ctx.fillRect(-0.34, -0.38, 0.64, 0.76);
  ctx.strokeStyle = sleeve; ctx.lineWidth = 0.11;
  ctx.beginPath(); ctx.moveTo(0.26, -0.17); ctx.lineTo(0.66, -0.09); ctx.moveTo(0.26, 0.17); ctx.lineTo(0.66, 0.09); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0.12, 0, 0.3, 0.21, 0, 0, T); ctx.fillStyle = c1; ctx.fill();
  ctx.save(); ctx.clip(); fxSilkPat(ctx, h.silk, -0.18, -0.21, 0.42, 0.21); ctx.restore();
  ctx.fillStyle = cap[0]; ctx.beginPath(); ctx.arc(0.36, 0, 0.135, 0, T); ctx.fill();
  ctx.strokeStyle = h.waku === 1 ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.3)'; ctx.lineWidth = 0.03; ctx.stroke();
  ctx.restore();
}

// 馬番の札（画面のpx）。枠の色の地に馬番
function fxBadge(ctx, x, y, h, fs) {
  const [bg, fg] = fxCap(h.waku), t = String(h.no);
  ctx.font = `700 ${fs}px ${FONT_BODY}`;
  const w = Math.max(fs * 1.3, ctx.measureText(t).width + fs * 0.6), hh = fs * 1.32;
  fxRRect(ctx, x - w / 2, y - hh / 2, w, hh, fs * 0.28); ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = h.waku === 1 ? 'rgba(0,0,0,.6)' : 'rgba(255,255,255,.55)'; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y + fs * 0.05);
}
