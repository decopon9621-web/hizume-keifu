// ゴール板の絵。Gemini に描いてもらった、スタンドから正面に見たゴール板の絵（tools/parts-src/goalpost/・gemini-requests.md）を、その場のレースのときだけ読んで描く。
// 絵のない場は null を返し、呼ぶ側は今までのコードの白い丸の板を描く。
// データ（js/data/goalpost/<場>.js。tools/goalpost-build.html で作る）: globalThis.FX_GP_DATA[場] = { posts: [{ id, courses: [コースの記号], side, rail, img }], imgs: { key: { src, ppm, ax, ay, w, h } } }
//   courses: その柱で終わるコースの記号（courses.js の loops の記号。芝・芝内・芝外・芝直・ダ・ダ内・ダ外）。rail: そのコースの内ラチから内へ何 m に立つか
//   ppm: 絵の 1m の画素。ax・ay: 決勝線と地面の、絵の中の位置（画素）。絵はスタンドから見た向き（左回りの場は、絵の右が先へ進む向き）
// 使い方: const gp = fxGoalFor(mo)。B は gp.drawB、E は gp.drawE。読み終えるまでは false を返す
// 本物のゴール板は、正面（絵の面）がスタンドとコースの方を向き、面はコースと平行。騎手目線では、面をコースと平行な板として遠近で描く（遠くからはほぼ横向きで細く見える）。
// 横から見た絵（立体にするための左右の絵）はまだない
'use strict';

const FX_GP_SRC = { 東京: 'js/data/goalpost/tokyo.js', 中山: 'js/data/goalpost/nakayama.js', 京都: 'js/data/goalpost/kyoto.js', 阪神: 'js/data/goalpost/hanshin.js', 中京: 'js/data/goalpost/chukyo.js', 新潟: 'js/data/goalpost/niigata.js',
  札幌: 'js/data/goalpost/sapporo.js', 函館: 'js/data/goalpost/hakodate.js', 小倉: 'js/data/goalpost/kokura.js', 福島: 'js/data/goalpost/fukushima.js',
  大井: 'js/data/goalpost/oi.js', 船橋: 'js/data/goalpost/funabashi.js', 浦和: 'js/data/goalpost/urawa.js', 川崎: 'js/data/goalpost/kawasaki.js', 門別: 'js/data/goalpost/monbetsu.js',
  盛岡: 'js/data/goalpost/morioka.js', 名古屋: 'js/data/goalpost/nagoya.js', 園田: 'js/data/goalpost/sonoda.js', 金沢: 'js/data/goalpost/kanazawa.js', 佐賀: 'js/data/goalpost/saga.js', 高知: 'js/data/goalpost/kochi.js',
  パリロンシャン: 'js/data/goalpost/longchamp.js', ソウル: 'js/data/goalpost/seoul.js', メイダン: 'js/data/goalpost/meydan.js', キングアブドゥルアジーズ: 'js/data/goalpost/riyadh.js', シャティン: 'js/data/goalpost/shatin.js',
  フレミントン: 'js/data/goalpost/flemington.js', アスコット: 'js/data/goalpost/ascot.js', ヨーク: 'js/data/goalpost/york.js', レパーズタウン: 'js/data/goalpost/leopardstown.js',
  チャーチルダウンズ: 'js/data/goalpost/churchill.js', サラトガ: 'js/data/goalpost/saratoga.js', キーンランド: 'js/data/goalpost/keeneland.js', ガルフストリームパーク: 'js/data/goalpost/gulfstream.js' };
// このファイルの場所から、データのファイルの場所を決める（ゲームは index.html、ラボは tools/ から読むので。Web Worker でも止まらないように）
const FX_GP_BASE = (() => { const s = typeof document !== 'undefined' && document.currentScript && document.currentScript.src; return s ? s.replace(/js\/ui\/racefx\/goalpost\.js(\?.*)?$/, '') : ''; })();
const FX_GP = { st: {} };

// 場の絵を読む（1回だけ。読めなかったら状態を捨てて、次のレースで読み直す）。画像は読み終えたら裏で decode（終わりは待たない）
function fxGoalLoad(venue) {
  let s = FX_GP.st[venue]; if (s) return s;
  s = FX_GP.st[venue] = { ok: false, d: null, img: {} };
  const img = src => new Promise((ok, ng) => { const im = new Image(); im.onload = () => { if (im.decode) im.decode().catch(() => {}); ok(im); }; im.onerror = () => ng(new Error('img')); im.src = src; });
  const drop = () => { if (FX_GP.st[venue] === s) delete FX_GP.st[venue]; };
  const go = () => {
    const d = (globalThis.FX_GP_DATA || {})[venue]; if (!d) { drop(); return; }
    const keys = Object.keys(d.imgs || {});
    Promise.all(keys.map(k => img(d.imgs[k].src))).then(ims => { keys.forEach((k, i) => { s.img[k] = ims[i]; }); s.d = d; s.ok = true; }).catch(drop);
  };
  if ((globalThis.FX_GP_DATA || {})[venue]) go();
  else if (FX_GP_SRC[venue] && typeof document !== 'undefined') { const e = document.createElement('script'); e.src = FX_GP_BASE + FX_GP_SRC[venue]; e.onload = go; e.onerror = () => { e.remove(); drop(); }; document.head.appendChild(e); }
  else drop();
  return s;
}

// レース1つ分の描き手。絵のない場は null
function fxGoalFor(mo) {
  const g = mo.g; if (!FX_GP_SRC[g.venue]) return null;
  const s = fxGoalLoad(g.venue), f = g.dir === 'R' ? -1 : 1;
  const RL = g.loops && g.loops.find(l => l.race), key = g.straight ? '芝直' : RL ? RL.k : mo.rc.sf, sf = key[0];
  // もう一方の面のコースの幅（motion.js の fxGeom が置いた、その場の実際の幅員）
  const otherW = () => { const ws = (g.loops || []).filter(l => l.s !== sf).map(l => l.W); return ws.length ? Math.max(...ws) : FX_W[sf === '芝' ? 'ダ' : '芝']; };
  // レースのコースの柱と、もう一方の面（芝ならダート）の柱。JRA の場はダートが芝の内側（motion.js と同じ決めごと）
  const posts = () => {
    if (!s.ok) return [];
    const P = s.d.posts, own = P.find(p => p.courses.includes(key)) || P.find(p => p.courses.some(c => c[0] === sf));
    const oth = P.find(p => p !== own && p.courses.some(c => c[0] !== sf));
    const out = [];
    // 直線コース（新潟の 1000m）は、ラチからの距離 lane の 0 が外ラチ（スタンドの側）で、内ラチは lane = W（motion.js の pos・side.js の dOf）
    if (own) out.push({ p: own, lane: g.straight ? g.W + own.rail : -own.rail, own: true });
    // もう一方のコースの柱: 芝のレースならダートの内ラチの内（内馬場の側）、ダートのレースなら芝の内ラチの内（2つのコースのあいだ）
    if (oth && !g.straight && g.loops.some(l => l.s !== sf)) {
      const Wo = otherW();
      out.push({ p: oth, lane: sf === '芝' ? -(FX_GAP + Wo + oth.rail) : g.W + FX_GAP - oth.rail, own: false });
    }
    return out;
  };
  return {
    get ok() { return s.ok; },
    // B（横から）: 内ラチの向こうに正面の絵を立てる。o: { xOf(m, d), yAt(d), lift(m, d), sc(d), dFar, yOther }
    // 自分のコースの柱は内ラチから rail m 奥、もう一方（芝のレースのダートの柱）は内馬場の向こうのダートの帯の奥の端（o.yOther）に立てる。
    // ダートのレースの芝の柱は手前（カメラと馬のあいだ）になるので描かない
    drawB(ctx, o) {
      const ps = posts(); if (!ps.length) return false;
      for (const q of ps.slice().reverse()) {
        if (!q.own && (sf !== '芝' || o.yOther == null)) continue;
        const m = s.d.imgs[q.p.img], im = s.img[q.p.img]; if (!m || !im) continue;
        const d = q.own ? o.dFar + q.p.rail : o.dFar + FX_GAP + otherW() + q.p.rail, X = o.xOf(mo.D, d), k = o.sc(d) / m.ppm;
        if (X + m.w * k < -20 || X - m.w * k > o.W + 20) continue;
        const y = q.own ? o.yAt(d) - o.lift(mo.D, d) : o.yOther;
        // 左回りは絵の右が進む向き＝画面の右（横の映像は f で向きを決める）。右回りは絵をそのまま（スタンドから見た絵なので裏返さない）
        ctx.drawImage(im, X - m.ax * k, y - m.ay * k, m.w * k, m.h * k);
      }
      return true;
    },
    // E（騎手目線）: 面をコースと平行な板として、遠近の縦の切れで描く。o: { toCam(X, Y), sx(f, r), sy(f, z), NEAR, W, Z(m) }
    drawE(ctx, o) {
      const ps = posts(); if (!ps.length) return false;
      const base = ctx.getTransform(), list = [];
      for (const q of ps) {
        const m = s.d.imgs[q.p.img], im = s.img[q.p.img]; if (!m || !im) continue;
        // 絵の横 u（画素）→ コースの m（スタンドから見て絵の右が、左回りでは先へ進む向き）。高さは地面から (ay - v) / ppm
        const mAt = u => mo.D + f * (u - m.ax) / m.ppm, z0 = o.Z(mo.D);
        const n = 12, pts = [];
        for (let i = 0; i <= n; i++) { const u = m.w * i / n, P = g.pos(mAt(u), q.lane), [fd, r] = o.toCam(P[0], P[1]); pts.push({ u, f: fd, r }); }
        const dist = pts.reduce((a, p) => a + p.f, 0) / pts.length;
        if (dist > 450 || pts.every(p => p.f < o.NEAR)) continue;
        list.push({ m, im, pts, z0, dist });
      }
      list.sort((a, b) => b.dist - a.dist);
      for (const L of list) {
        const { m, im, pts, z0 } = L, top = z0 + m.ay / m.ppm, bot = z0 - (m.h - m.ay) / m.ppm;
        for (let i = 0; i < pts.length - 1; i++) {
          let A = pts[i], B = pts[i + 1];
          if (A.f < o.NEAR && B.f < o.NEAR) continue;
          // カメラのすぐ前で切る
          if (A.f < o.NEAR) { const t = (o.NEAR - A.f) / (B.f - A.f); A = { u: A.u + (B.u - A.u) * t, f: o.NEAR, r: A.r + (B.r - A.r) * t }; }
          else if (B.f < o.NEAR) { const t = (o.NEAR - B.f) / (A.f - B.f); B = { u: B.u + (A.u - B.u) * t, f: o.NEAR, r: B.r + (A.r - B.r) * t }; }
          // 1切れの中も遠近で等分する（近いと切れが画面の大きな幅になるので）
          const xa = o.sx(A.f, A.r), xb = o.sx(B.f, B.r), k = Math.min(24, Math.max(1, Math.ceil(Math.abs(xb - xa) / 24)));
          for (let j = 0; j < k; j++) {
            const lerp = t => { const ia = 1 / A.f + (1 / B.f - 1 / A.f) * t, w = (1 / A.f) * (1 - t) / ia, fd = 1 / ia; return { u: A.u * w + B.u * (1 - w), f: fd, r: (A.r / A.f * (1 - t) + B.r / B.f * t) / ia }; };
            let a = lerp(j / k), b = lerp((j + 1) / k);
            let x0 = o.sx(a.f, a.r), x1 = o.sx(b.f, b.r);
            if (x1 < x0) { [a, b] = [b, a]; [x0, x1] = [x1, x0]; }   // 裏から見ている（コースの外から）ときも、絵の面のまま描く
            if (x1 < -40 || x0 > o.W + 40 || x1 - x0 < 0.05) continue;
            const ta = o.sy(a.f, top), ba = o.sy(a.f, bot), tb = o.sy(b.f, top), bb = o.sy(b.f, bot);
            const sT = (tb - ta) / (x1 - x0), sB = (bb - ba) / (x1 - x0), sM = (sT + sB) / 2, xc = (x0 + x1) / 2, tc = ta + sT * (xc - x0), h = (ba + sB * (xc - x0)) - tc;
            const u0 = Math.min(a.u, b.u), u1 = Math.max(a.u, b.u), flip = a.u > b.u;
            ctx.setTransform(base); ctx.transform(1, sM, 0, 1, 0, -sM * xc);
            if (flip) { ctx.translate(x0 + x1, 0); ctx.scale(-1, 1); }
            ctx.drawImage(im, u0, 0, Math.max(0.5, u1 - u0), m.h, flip ? x0 : x0, tc, x1 - x0 + 0.6, h);
          }
        }
      }
      ctx.setTransform(base);
      return list.length > 0;
    },
  };
}
