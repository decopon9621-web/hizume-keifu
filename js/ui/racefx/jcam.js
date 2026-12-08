// 騎手目線（E）のほかの馬と自分の馬: 清書した絵（js/data/jockeycam-frames.js の FX_JCAM）を、毛色・勝負服（柄も）・帽子の色で塗って描く
// - 組の絵（灰色の絵と、色を塗る所の番号）は、その組をはじめて使うときに読む（読み終えるまでは、いまの線と面の馬 fxHorseBack）。30秒使わなければ手放す
// - 色は馬（毛色・勝負服・枠）・組・大きさごとに、手のすいた時に塗っておく（コマの中では塗らない）。塗り終えるまでは、塗ってある近い組
//   （もう一方の大きさ・追わない組・前に描いた組）で描き、どれもなければ線と面の馬
// - 塗った絵の画素の合計に上限（FX_JC.budget。画面の大きさで fxJcBudget。遠い馬の xs は別の置き場 FX_JC.xbudget）。超えたら、いちばん長く使っていない絵から捨てる
'use strict';

// minPx: 1m がこの画素（画面の画素）より大きく写る馬を清書した絵で描く（jockey.js。それより小さい馬は描かない。2.5m の馬が 2〜3画素）。
// 前は 35（ふつうの画面で 15m ほどより前の馬は線と面の馬になり、近づくと絵が替わった。2026年12月、ユーザー）→ 6 → 1（騎手目線は清書の絵だけを出す）
const FX_JC = { imgs: {}, loading: {}, bad: {}, used: {}, cache: new Map(), px: 0, xpx: 0, queue: [], job: null, idle: false, budget: 14e6, xbudget: 3e6, swept: 0, minPx: 1 };
// 塗った絵の上限（画素）。画面の画素の 12倍を、600万〜1400万画素（約 24〜56MB）に。近い馬（hi）1組 10コマで 140〜200万画素、lo はその 1/4、xs は 1/16（9〜13万画素）。
// 大きな画面で近い馬が5頭ほど並ぶと 1000万画素（800万では、近い馬が線と面の馬に戻った）。小さな画面は lo ばかりなので少なくてよい。
// 遠い馬の xs は別の置き場（xpx・xbudget。300万画素＝12MB。十数頭が2〜3組ずつ入る）。近い馬の絵と場所を取り合わない
// （前は同じ置き場で、近い馬の大きい絵のために描いている遠い馬の xs を捨て、清書の絵だけを出すようにしたあとは前の馬が消えた。2026年12月、ユーザー）
const FX_JC_BUDGET = 14e6;
// 下は 600万画素（24MB）。400万では、スマホで横に並ぶ近い馬2頭の大きい絵で埋まり、追い越してきた馬の絵が入らなかった（清書の絵だけを出すので、その馬が消えた）
function fxJcBudget(screenPx) { FX_JC.budget = Math.max(6e6, Math.min(FX_JC_BUDGET, screenPx * 12)); }
const fxJcPool = lv => lv === 'xs' ? 'xpx' : 'px';
const fxJcCap = pool => pool === 'xpx' ? FX_JC.xbudget : FX_JC.budget;
// 塗る大きさ（元の絵の何倍か）。hi・lo は近い馬、xs は遠い馬（1m が元の絵の 0.27倍より小さく写る馬）
const FX_JC_LV = { hi: 1, lo: 0.5, xs: 0.25 };
// ほしい大きさがまだないときに代わりに使う大きさの順（大きいほうを先に。小さい絵を引きのばすとぼける）。
// xs は 1.6倍より大きく引きのばさない（FX_JC_XSMAX。上限がいっぱいのとき、すぐ横の馬を xs の絵の 4〜11倍で描くところだった）
const FX_JC_ALT = { hi: ['lo'], lo: ['hi', 'xs'], xs: ['lo', 'hi'] }, FX_JC_XSMAX = 1.6;
const fxJcReady = () => typeof FX_JCAM === 'object' && !!FX_JCAM && !!FX_JCAM.sets;
const fxJcHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// 組の絵を読む（はじめて使うときに1回。読めなければ、その組の仕事を捨て、10秒たったら読み直す）
function fxJcLoad(set) {
  FX_JC.used[set] = performance.now();
  if (FX_JC.imgs[set] || FX_JC.loading[set] || !fxJcReady() || !FX_JCAM.imgs || !FX_JCAM.imgs[set]) return;
  if (FX_JC.bad[set] && performance.now() - FX_JC.bad[set] < 10000) return;
  const src = FX_JCAM.imgs[set], o = {}, tok = {}; let n = 2;
  FX_JC.loading[set] = tok;
  for (const k of ['base', 'lab']) {
    const im = new Image();
    // 読み終えたらすぐ使えるようにし、画像に戻す（decode）のは裏で（はじめて塗るときに戻すと止まるので、先に始めておく）。
    // decode の終わりを待つと、返ってこないことがあり（ブラウザの欄が隠れているときなど）、待つためのタイマーも隠れていると遅れて、組の絵がいつまでも使えなかった
    im.onload = () => {
      if (FX_JC.loading[set] !== tok) return;
      // 画像に戻した絵（ImageBitmap）を裏で作り、できたら替える（img のままだと、塗るときに描くたびに戻し直して止まることがある）
      if (typeof createImageBitmap === 'function') createImageBitmap(im).then(bm => { if (o[k] === im && (FX_JC.imgs[set] === o || FX_JC.loading[set] === tok)) { o[k] = bm; im.src = ''; } else bm.close(); }, () => {});
      else if (im.decode) im.decode().catch(() => {});
      o[k] = im; if (--n === 0) { FX_JC.imgs[set] = o; delete FX_JC.loading[set]; delete FX_JC.bad[set]; fxJcIdle(); }
    };
    im.onerror = () => {
      if (FX_JC.loading[set] !== tok) return;
      delete FX_JC.loading[set]; FX_JC.bad[set] = performance.now();
      FX_JC.queue = FX_JC.queue.filter(q => q.set !== set);
    };
    im.src = src[k];
  }
}
// 30秒使っていない組の絵を手放す（画像に戻した組の絵は 1組 8〜16MB。全部で約 90MB）。仕事が残っている組・塗っている組は残す
function fxJcSweep(now) {
  if (now - FX_JC.swept < 5000) return;
  FX_JC.swept = now;
  for (const set of Object.keys(FX_JC.imgs)) {
    if (now - (FX_JC.used[set] || 0) < 30000 || FX_JC.queue.some(e => e.set === set) || (FX_JC.job && FX_JC.job.set === set)) continue;
    for (const im of Object.values(FX_JC.imgs[set])) { if (im.close) im.close(); else im.src = ''; }
    delete FX_JC.imgs[set];
  }
  // 縮めて読んだ組の絵（fxJcSrc）も、10秒使わなければ手放す
  for (const [k0, s0] of FX_JC.src) if (now - s0.t > 10000) { FX_JC.src.delete(k0); FX_JC.srcBytes -= s0.bytes; }
}
// 映像を閉じたとき（replay.js の stop）: 縮めて読んだ組の絵を手放す（騎手目線のコマでしか片づけないので、閉じたあとも残っていた）
function fxJcFreeSrc() { FX_JC.src.clear(); FX_JC.srcBytes = 0; }
// 組・大きさごとの、縮めた灰色の絵と色を塗る所の番号の画素（RGBA）。同じ組・大きさを何頭塗っても、組の絵を縮めて読むのは1回だけ
// （前は馬ごとに組の絵を丸ごと縮めて読み直し、高い品質で縮めるので 1回 50〜100ms 止まった。スタートで十数頭が一度に清書の絵になると重なった）。
// 合わせて FX_JC_SRCMAX バイトまで（近い馬 hi の斜め30度で 1600万バイト）。超えたら古いものから手放す
FX_JC.src = new Map(); FX_JC.srcBytes = 0;
const FX_JC_SRCMAX = 64e6;
function fxJcSrc(set, lv) {
  const key = set + '|' + lv; let s = FX_JC.src.get(key);
  if (s) { FX_JC.src.delete(key); FX_JC.src.set(key, s); s.t = performance.now(); return s; }
  const M = FX_JCAM.sets[set], I = FX_JC.imgs[set]; if (!M || !I) return null;
  const k = FX_JC_LV[lv], cw = Math.round(M.cw * k), n = M.n || 10, W = cw * n, H = Math.round(M.ch * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(I.base, 0, 0, W, H);
  const base = x.getImageData(0, 0, W, H).data;
  x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = false; x.drawImage(I.lab, 0, 0, W, H);
  const lab = x.getImageData(0, 0, W, H).data;
  c.width = 0;
  s = { key, W, H, base, lab, t: performance.now(), bytes: W * H * 8 };
  FX_JC.src.set(key, s); FX_JC.srcBytes += s.bytes;
  for (const [k0, s0] of FX_JC.src) { if (FX_JC.srcBytes <= FX_JC_SRCMAX) break; if (s0 === s) continue; FX_JC.src.delete(k0); FX_JC.srcBytes -= s0.bytes; }
  return s;
}

// 馬ごとの名前の頭（毛色・枠・勝負服）。毎コマ正規表現で毛色を読まないように、馬の物ごとに覚える
const FX_JC_KP = new WeakMap();
const fxJcKey = (h, set, lv) => {
  let p = FX_JC_KP.get(h);
  if (!p) { const sk = h.silk || { c1: 0, c2: 1, p: 0 }; p = `${coatBase(h.coat)}|${h.waku | 0}|${sk.c1}_${sk.c2}_${sk.p}|`; FX_JC_KP.set(h, p); }
  return p + set + '|' + lv;
};
// 塗る所の番号ごとの色 [r, g, b, lift]（null は塗らない）。横の馬・騎手の絵と同じ色（parts.js の fxFramesBaked・fxJFramesBaked）
function fxJcTints(h) {
  const cz = coatBase(h.coat), pal = fxPal(cz), white = cz === '白毛', dark = cz === '青毛' || cz === '青鹿毛', sk = h.silk || { c1: 0, c2: 1, p: 0 };
  const t = (hex, lift) => [...fxJcHex(hex), lift], silk = fxSilk(sk, 1);
  return [null,
    t(white ? '#F8F6F0' : pal[0], dark ? 0.08 : 0.03), t(white ? '#E6E3DA' : pal[1], dark ? 0.06 : 0.02), t(white ? '#EAE7DE' : pal[2], dark ? 0.06 : 0.02),
    t(silk, 0.02), t(sk.p === 0 ? fxSilk(sk, 2) : silk, 0.02), (h.waku | 0) === 1 ? null : t(fxCap(h.waku)[0], 0.02),
    t('#E2B990', 0), t('#F2F0EA', 0), t('#151515', 0.04)];
}
// あと need 画素入るようにする。捨てるのは keep ミリ秒のあいだ描いても先に塗ってもいない絵を古い順に。足りなければ、同じ馬（名前の頭 pre）の
// 代わりに描いている・先に塗った絵（__f）を、塗り終えたときに捨てる（それまでは描いておく。前は塗り始めに捨て、塗るあいだ線と面の馬に戻った）。
// それでも入らなければ何も捨てずに null（前は捨ててから入らないと分かり、描いている代わりの絵まで消えた）。返す物: 塗り終えたら捨てる名前の配列。
// lv: 塗る大きさ。xs は xs の置き場の中だけで、ほかは近い馬の置き場の中だけで捨てる（描いている絵は、どちらの置き場でも捨てない）
function fxJcRoom(need, keep, pre = '', lv = 'lo') {
  const pool = fxJcPool(lv), over = FX_JC[pool] + need - fxJcCap(pool); if (over <= 0) return [];
  const now = performance.now(), a = [], b = []; let fa = 0, fb = 0;
  for (const [k0, c0] of FX_JC.cache) {
    if ((c0.__k === FX_JC_LV.xs) !== (pool === 'xpx') || now - c0.__t < keep) continue;
    if (now - (c0.__f || 0) >= keep) { a.push(k0); fa += c0.__px; }
    else if (pre && k0.startsWith(pre)) { b.push(k0); fb += c0.__px; }
  }
  if (fa + fb < over) return null;
  let got = 0;
  for (const k0 of a) { if (got >= over) break; const c0 = FX_JC.cache.get(k0); FX_JC.cache.delete(k0); FX_JC[pool] -= c0.__px; got += c0.__px; c0.width = 0; }
  const later = []; for (const k0 of b) { if (got >= over) break; later.push(k0); got += FX_JC.cache.get(k0).__px; }
  return later;
}
// 1つの馬・組・大きさを塗る仕事を作る（手のすいた時に、4万画素ずつ塗る。近い馬の1組は 200万画素ほどあり、まとめて塗ると 0.1秒止まった。
// 前は 32行ずつで、幅の広い組では 1回 12万画素・4ms ほどかかった）。
// 灰色の絵の明るさ × 色（multiply）に lift（screen）を足す。勝負服の背中（番号 4）は、柄を描いた絵の色（コマごとの背中の四角 FX_JCAM.sets[組].silk に、
// 腰 → 肩を上向き・背中の幅を横にして fxSilkPat で描く。横の騎手の絵と同じ柄）。step() は塗り終えたら true。入らなければ null。
// 組の絵を縮めて読むのは組・大きさごとに1回（fxJcSrc。はじめの step で。仕事を作るときは紙を1枚作るだけ）
const FX_JC_STEP = 40000;
function fxJcJob(h, set, lv, key) {
  const M = FX_JCAM.sets[set], I = FX_JC.imgs[set]; if (!M || !I) return null;
  const k = FX_JC_LV[lv], cw = Math.round(M.cw * k), n = M.n || 10, W = cw * n, H = Math.round(M.ch * k), band = Math.max(4, Math.floor(FX_JC_STEP / W));
  const pool = fxJcPool(lv), later = fxJcRoom(W * H, 2000, key.slice(0, key.length - set.length - lv.length - 1), lv); if (!later) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  // 塗った絵は CPU の紙のまま（willReadFrequently）。GPU の紙にすると、近い馬が何頭も並ぶ所で 43〜54fps に落ちた（CPU は 60fps。ラボで入れ替えて2回ずつ）
  const x = c.getContext('2d', { willReadFrequently: true });
  const T = fxJcTints(h), sk = h.silk || { c1: 0, c2: 1, p: 0 }, mix = !!M.mix, pw = !!M.pw, T1 = T[1], T3 = T[3];
  let S = null, sd = null, buf = null, y = 0;
  // 勝負服の柄の色（柄のある馬だけ。はじめの step で1回描いて読む）
  const silkData = () => {
    const sc = document.createElement('canvas'); sc.width = W; sc.height = H; const sx = sc.getContext('2d', { willReadFrequently: true });
    sx.fillStyle = fxSilk(sk, 1); sx.fillRect(0, 0, W, H);
    for (let j = 0; j < n; j++) {
      const b = M.silk[j]; if (!b) continue;
      const x0 = j * cw + b[0] * k, y0 = b[1] * k, bw = (b[2] - b[0]) * k, bh = (b[3] - b[1]) * k;
      sx.save(); sx.beginPath(); sx.rect(j * cw, 0, cw, H); sx.clip();
      sx.transform(0, -bh, bw, 0, x0, y0 + bh);   // 単位の四角の x（腰 → 肩）を上へ、y を背中の幅（左 → 右）へ
      fxSilkPat(sx, sk, 0, 0, 1, 1);
      sx.restore();
    }
    const d = sx.getImageData(0, 0, W, H).data; sc.width = 0; return d;
  };
  FX_JC[pool] += W * H;   // 塗っているあいだも場所を取っておく（xs は xs の置き場）
  return { key, set, lv,
    // 次の step が組の絵を縮めて読む（10〜20ms かかる）か。手のすいた時の空きが短いときは、これだけ待つ（fxJcIdle）
    get heavy() { return !S && !FX_JC.src.has(set + '|' + lv); },
    step() {
    if (!S) {
      // はじめの step: 組の絵の縮めた画素を借りる（なければ作る）。柄を描く。ここで1回分とする
      S = fxJcSrc(set, lv); if (!S) { this.drop(); return true; }
      if (sk.p && M.silk) sd = silkData();
      return false;
    }
    const bh = Math.min(band, H - y), img = buf || (buf = x.createImageData(W, Math.min(band, H))), o = img.data, B = S.base, ld = S.lab, q0 = y * W * 4;
    o.fill(0, 0, W * bh * 4);   // 帯の紙は使い回す（透けた所は前の帯の色を消す）
    for (let i = 0; i < W * bh; i++) {
      const j = i * 4, q = q0 + j;
      if (!B[q + 3]) continue;
      o[j] = B[q]; o[j + 1] = B[q + 1]; o[j + 2] = B[q + 2]; o[j + 3] = B[q + 3];
      let r, g, b, l;
      if (mix) {
        // 色を塗る所の絵の R・B の2つの番号の色を、G の重みで混ぜる（部品の境をなめらかに。塗らない番号は白を掛けるのと同じ）
        const c1 = Math.round(ld[q] / 25), c2 = Math.round(ld[q + 2] / 25), u = ld[q + 1] / 255, ta = T[c1], tb = T[c2];
        if (!ta && !tb) continue;
        let ar = 255, ag = 255, ab = 255, al = 0, br = 255, bg = 255, bb = 255, bl = 0;
        if (ta) { if (c1 === 4 && sd) { ar = sd[q]; ag = sd[q + 1]; ab = sd[q + 2]; } else { ar = ta[0]; ag = ta[1]; ab = ta[2]; } al = ta[3]; }
        if (tb) { if (c2 === 4 && sd) { br = sd[q]; bg = sd[q + 1]; bb = sd[q + 2]; } else { br = tb[0]; bg = tb[1]; bb = tb[2]; } bl = tb[3]; }
        r = ar + (br - ar) * u; g = ag + (bg - ag) * u; b = ab + (bb - ab) * u; l = 1 - (al + (bl - al) * u);
      } else {
        const cd = Math.round(ld[q] / 25), t = T[cd]; if (!t) continue;
        r = t[0]; g = t[1]; b = t[2]; l = 1 - t[3];
        if (cd === 4 && sd) { r = sd[q]; g = sd[q + 1]; b = sd[q + 2]; }
        else if (pw && (cd === 1 || cd === 3) && T1 && T3) {   // 前の形の絵（pw）: 毛と脚先の境は G の重みで2つの色を混ぜる
          const u = ld[q + 1] / 255;
          r = T1[0] + (T3[0] - T1[0]) * u; g = T1[1] + (T3[1] - T1[1]) * u; b = T1[2] + (T3[2] - T1[2]) * u; l = 1 - (T1[3] + (T3[3] - T1[3]) * u);
        }
      }
      o[j] = 255 - (255 - o[j] * r / 255) * l; o[j + 1] = 255 - (255 - o[j + 1] * g / 255) * l; o[j + 2] = 255 - (255 - o[j + 2] * b / 255) * l;
    }
    x.putImageData(img, 0, y, 0, 0, W, bh); y += bh;
    if (y < H) return false;
    sd = null; S = null; buf = null;
    // 代わりに描いていた絵を、いま捨てる（そのあいだにまた描く絵になったものは残す）
    for (const k0 of later) { const c0 = FX_JC.cache.get(k0); if (c0 && performance.now() - c0.__t >= 2000) { FX_JC.cache.delete(k0); FX_JC[fxJcPool(c0.__k === FX_JC_LV.xs ? 'xs' : 'lo')] -= c0.__px; c0.width = 0; } }
    if (FX_JC.cache.has(key)) { FX_JC[pool] -= W * H; c.width = 0; return true; }   // 同じ絵がもうある（fxJcBake が先に塗った）
    c.__px = W * H; c.__k = k; c.__cw = cw; c.__t = performance.now();
    FX_JC.cache.set(key, c);
    return true;
  }, drop() { if (c.width) { FX_JC[pool] -= W * H; c.width = 0; } sd = null; S = null; buf = null; } };
}
// まとめて塗る（テストと道具用。ゲームは fxJcIdle で少しずつ）。もうあればそれを、塗っているとちゅうなら塗り終えて返す
function fxJcBake(h, set, lv, key) {
  if (FX_JC.cache.has(key)) return FX_JC.cache.get(key);
  if (FX_JC.job && FX_JC.job.key === key) { const j = FX_JC.job; FX_JC.job = null; while (!j.step()); return FX_JC.cache.get(key); }
  const j = fxJcJob(h, set, lv, key); if (!j) return null; while (!j.step()); return FX_JC.cache.get(key);
}
// 塗る仕事を積む（pri が大きいほど先。画面で大きい＝近い馬。いちばん新しく頼まれた値にする）。5秒のあいだ頼まれなかった仕事は捨てる。
// もう塗ってある絵は、先に塗った絵として印を付ける（__f。描いている絵の次に捨てない）
// soft: 先読み（jockey.js）。もう積んである仕事の順は下げない（いま要る絵の順を、先読みの低い順で上書きしないように）
function fxJcWant(h, set, lv, pri, soft = false) {
  if (!FX_JCAM.sets[set]) return;
  fxJcLoad(set);
  const key = fxJcKey(h, set, lv), cv = FX_JC.cache.get(key), now = performance.now();
  if (cv) { if (!soft) cv.__f = now; return; }
  const q = FX_JC.queue.find(e => e.key === key);
  if (q) { q.pri = soft ? Math.max(q.pri, pri) : pri; q.t = now; }
  else FX_JC.queue.push({ h, set, lv, key, pri, t: now });
  fxJcIdle();
}
// 手のすいた時に、積んだ仕事を近い馬から少しずつ塗る（組の絵をまだ読んでいなければ待つ。読み終えたら fxJcLoad がまた呼ぶ）。
// 大きい絵（hi）が入らなければ、小さい絵（lo）を積み直す（lo から xs へは下げない。近い馬を xs で引きのばして描くことになる）
// 1回の空きで、空きの時間（少なくとも 3ms）だけ塗る（1回 4万画素、1〜2ms）。組の絵を縮めて読む step（heavy。10〜20ms）だけは、空きが 10ms より短ければ待つ
// （待ち始めてから 400ms たてば進める）。前は 300ms 待つと空きがなくても仕事を始め、仕事を作るたびに組の絵を丸ごと縮め、スタートで 0.1秒ほど止まった。
// 空きが 8ms より短ければ何もしない形にすると、120Hz の画面などでは塗る量が減りすぎた（見直し）。
// FX_JC.pjob: fxJcPrepare が塗っている仕事（同じ絵を二重に塗らない）。step が例外を出したら、その仕事を捨てる
function fxJcIdle() {
  if (FX_JC.idle || (!FX_JC.job && !FX_JC.queue.some(q => FX_JC.imgs[q.set]))) return;
  FX_JC.idle = true; FX_JC.idleAt ??= performance.now();
  const go = dl => {
    FX_JC.idle = false;
    const t0 = performance.now(), left = () => dl && dl.timeRemaining && !dl.didTimeout ? dl.timeRemaining() : 6, room = Math.max(3, left() - 1);
    const starved = t0 - (FX_JC.idleAt ?? t0) > 400;
    let worked = false;
    try {
      while (performance.now() - t0 < room) {
        if (!FX_JC.job) {
          const now = performance.now(), pk = FX_JC.pjob && FX_JC.pjob.key;
          FX_JC.queue = FX_JC.queue.filter(e => now - e.t < 5000 && !FX_JC.cache.has(e.key));
          let bi = -1; FX_JC.queue.forEach((e, i) => { if (FX_JC.imgs[e.set] && e.key !== pk && (bi < 0 || e.pri > FX_JC.queue[bi].pri)) bi = i; });
          if (bi < 0) break;
          const e = FX_JC.queue.splice(bi, 1)[0];
          FX_JC.job = fxJcJob(e.h, e.set, e.lv, e.key);
          if (!FX_JC.job) { if (e.lv === 'hi') fxJcWant(e.h, e.set, 'lo', e.pri); continue; }
        }
        if (FX_JC.job.heavy && !starved && left() < 10) break;   // 縮めて読むのは、空きの長いときに
        worked = true;
        if (FX_JC.job.step()) FX_JC.job = null;
      }
    } catch (err) { if (FX_JC.job) { try { FX_JC.job.drop(); } catch (e2) { /* 捨てるだけ */ } FX_JC.job = null; } }
    if (worked) FX_JC.idleAt = null;
    fxJcIdle();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 400 }); else setTimeout(go, 30);
}
// 大きさを選ぶ（st.jcLv に前の大きさ。fxJcPick と、先に塗る絵を決める fxJockey の plan で同じ決まり）
function fxJcLevel(st, M, ppm, dpr) {
  const r = ppm * dpr / fxJcUnit(M), p = st.jcLv;
  return st.jcLv = r > (p === 'hi' ? 0.55 : 0.65) ? 'hi' : r > (p === 'xs' ? 0.33 : 0.27) ? 'lo' : 'xs';
}
// 先に塗る（映像を始める前・騎手目線に替えたとき・目線の馬を替えたとき）。list: [{ h, set, lv }]（使う順）。ms ミリ秒まで、
// 1回 20ms までずつ塗って画面を止めない。塗った絵は使ったことにして、あとの絵のために捨てない（入らない絵は飛ばす）。
// 新しく始めると、前の fxJcPrepare は止める（見せ方・目線の馬を続けて替えたとき、二重に塗らない）。fxJcPrepareStop() でも止まる（映像を閉じた・ほかの見せ方にした）。
// 返す物: Promise（全部塗れたら true。止めた・時間切れ・例外は false。かならず終わる）
let fxJcPrepTok = null;
function fxJcPrepareStop() { if (fxJcPrepTok) fxJcPrepTok.stop = true; fxJcPrepTok = null; }
function fxJcPrepare(list, ms = 4000) {
  fxJcPrepareStop();
  if (!fxJcReady() || !list.length) return Promise.resolve(true);
  const tok = fxJcPrepTok = { stop: false };
  const sets = [...new Set(list.map(e => e.set))]; for (const s of sets) fxJcLoad(s);
  const t0 = performance.now(), keep = []; let i = 0, job = null;
  return new Promise(done => {
    const end = ok => { if (job) { try { job.drop(); } catch (e) { /* 捨てるだけ */ } job = null; } FX_JC.pjob = null; if (fxJcPrepTok === tok) fxJcPrepTok = null; done(ok); };
    const tick = () => {
      try {
        const t1 = performance.now();
        if (tok.stop) { end(false); return; }
        for (const k0 of keep) { const c0 = FX_JC.cache.get(k0); if (c0) c0.__t = t1; }
        if (t1 - t0 > ms) { end(false); return; }
        if (sets.some(s => !FX_JC.imgs[s] && FX_JC.loading[s])) { setTimeout(tick, 30); return; }
        while (performance.now() - t1 < 20) {
          if (!job) {
            if (i >= list.length) { end(true); return; }
            const e = list[i++], key = fxJcKey(e.h, e.set, e.lv);
            if (FX_JC.cache.has(key)) { keep.push(key); continue; }
            if (!FX_JC.imgs[e.set]) continue;
            if (FX_JC.job && FX_JC.job.key === key) { job = FX_JC.job; FX_JC.job = null; }
            else { FX_JC.queue = FX_JC.queue.filter(q => q.key !== key); job = fxJcJob(e.h, e.set, e.lv, key); }
            FX_JC.pjob = job;
            if (!job) continue;   // 入らない
          }
          if (job.step()) { if (FX_JC.cache.has(job.key)) keep.push(job.key); job = null; FX_JC.pjob = null; }
        }
        setTimeout(tick, 0);
      } catch (err) { end(false); }
    };
    tick();
  });
}

// 描く絵を選ぶ（st は馬ごとに覚える物）。ppm: その所の 1m の px（ctx の座標）。dpr: 画面の画素の倍率。push: 追う度合い。deg: 見る向き（度）。dist: 鞍の平均までの距離（m）。
// 大きさ（hi・lo・xs）は 1m の画素（元の絵の何倍で写るか r）で選び、境の前後は前の大きさを続ける（hi と lo は 0.55〜0.65、lo と xs は 0.27〜0.33）。
// ほしい絵がまだなければ積み、ほかの大きさ（FX_JC_ALT の順）→ 追わない組 → 前に描いた絵の順に代わりを探す。上限に余裕があれば、追い始めそうな馬は追う組を、
// 組の境の前後 4度の馬はとなりの組も先に塗っておく（横40度は 3.5m より近い馬だけ）。返す物 { cv, M }（なければ null。呼ぶ側が線と面の馬を描く）。
// 自分の馬の組（own・ownd。M.own）は、ppm のかわりに下絵の 1px が ctx の何 px か（ゲームの F / 下絵の F）を渡す。いちばん先に塗る。
// 仕事の順（pri）は画面で大きく写る馬から（遠い馬の xs は近い馬のあと）
const fxJcUnit = M => M.own ? M.K : M.ppm;
function fxJcPick(st, h, set, ppm, dpr, push = 0, deg = null, dist = 0) {
  if (!fxJcReady()) return null;
  const M = FX_JCAM.sets[set]; if (!M) return null;
  const now = performance.now(); fxJcSweep(now);
  const r = ppm * dpr / fxJcUnit(M), pri = M.own ? 1e9 : ppm * dpr, lv = fxJcLevel(st, M, ppm, dpr);
  fxJcWant(h, set, lv, pri);
  const base = set.replace(/d$/, ''), dsuf = set === base ? '' : 'd';
  // 遠い馬（xs）は先に塗らない（塗るのはすぐ済み、組の元の絵をいくつも読んだままにしないように）
  if (lv !== 'xs' && FX_JC.px < FX_JC.budget * 0.75) {
    if (base !== 'back' && !dsuf && push > 0.2 && FX_JCAM.sets[base + 'd']) fxJcWant(h, base + 'd', lv, pri * 0.5);
    if (deg != null && !M.own) {
      // となりの組: 境（2つの組の角度のまん中）の前後 4度にいれば、境の向こうの組
      const V = fxJcViews(), i = V.findIndex(v => v[0] === base);
      const nb = i > 0 && Math.abs(deg - (V[i - 1][1] + V[i][1]) / 2) < 4 ? V[i - 1][0] : i >= 0 && i < V.length - 1 && Math.abs(deg - (V[i][1] + V[i + 1][1]) / 2) < 4 ? V[i + 1][0] : null;
      const ns = nb === 'back' ? 'back' : nb && FX_JCAM.sets[nb + dsuf] ? nb + dsuf : nb;
      if (ns && !(nb === 'q40' && dist >= 3.5)) fxJcWant(h, ns, lv, pri * 0.5);
    }
  }
  // 代わりに使った絵は「描いている絵」としない（__f だけ。ほしい絵を塗る場所が足りないときは、こちらを先に捨てる。
  // 前は代わりの大きい絵が上限を埋めたまま、ほしい小さい絵を塗れなかった）
  const lvs = [lv, ...FX_JC_ALT[lv]], tries = lvs.map(l => [set, l]); if (dsuf) tries.push(...lvs.map(l => [base, l]));
  const tooBlurry = c => c.__k === FX_JC_LV.xs && r / c.__k > FX_JC_XSMAX;
  for (let i = 0; i < tries.length; i++) {
    const [s1, l1] = tries[i], key = fxJcKey(h, s1, l1), cv = FX_JC.cache.get(key);
    if (!cv || (i && tooBlurry(cv))) continue;
    st.jcLast = { key, set: s1 };
    if (i) { cv.__f = now; return { cv, M: FX_JCAM.sets[s1] }; }
    return fxJcTouch(key, cv, s1);
  }
  // 前に描いた絵。それもなければ、引きのばしすぎる xs でも描く（騎手目線は清書の絵だけを出す。2026年12月、ユーザー。線と面の馬は出さない）
  const L = st.jcLast, cv = L && FX_JC.cache.get(L.key);
  if (cv && !tooBlurry(cv)) { cv.__f = now; return { cv, M: FX_JCAM.sets[L.set] }; }
  // 引きのばしすぎる絵も含めて探す（hi の代わりの順に xs はないので、ここで足す。下で急いで塗る xs も、ここで使う）
  const last = [...tries, [set, 'xs']]; if (dsuf) last.push([base, 'xs']);
  for (const [s1, l1] of last) { const key = fxJcKey(h, s1, l1), c1 = FX_JC.cache.get(key); if (c1) { st.jcLast = { key, set: s1 }; c1.__f = now; return { cv: c1, M: FX_JCAM.sets[s1] }; } }
  if (cv) { cv.__f = now; return { cv, M: FX_JCAM.sets[L.set] }; }
  // 描ける絵が1つもない（はじめて画面に入った馬など）: いちばん早く塗れる xs を、自分の馬の次に先に塗る（大きい絵を待つあいだ、馬が消えたままにしない）
  if (!M.own) fxJcWant(h, set, 'xs', 5e8);
  return null;
}
// 描いている絵を新しくする（捨てる順）
function fxJcTouch(key, cv, set) { FX_JC.cache.delete(key); FX_JC.cache.set(key, cv); cv.__t = performance.now(); return { cv, M: FX_JCAM.sets[set] }; }
// 選んだ絵 pk のコマ k を、鞍の平均（自分の馬は下絵のカメラの光の中心）を (X, Y)、1m を ppm px（ctx の座標。自分の馬は下絵の 1px を ppm px）で描く。mirror: 左右反転
function fxJcPaint(ctx, X, Y, ppm, pk, k, mirror, alpha = 1) {
  const { cv, M } = pk, s = ppm / (fxJcUnit(M) * cv.__k);   // ctx の px / 塗った絵の px
  ctx.save();
  ctx.translate(X, Y); if (mirror) ctx.scale(-1, 1); ctx.scale(s, s);
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = s < 0.6 ? 'medium' : 'low';
  ctx.drawImage(cv, (k % (M.n || 10)) * cv.__cw, 0, cv.__cw, cv.height, -M.ax * cv.__k, -M.ay * cv.__k, cv.__cw, cv.height);
  ctx.restore();
}
// 選んで描く（テストと道具用）。描けなければ false
function fxJcDraw(ctx, X, Y, ppm, dpr, h, set, k, mirror, alpha = 1, st = {}) {
  const pk = fxJcPick(st, h, set, ppm, dpr); if (!pk) return false;
  fxJcPaint(ctx, X, Y, ppm, pk, k, mirror, alpha); return true;
}

// 見る向きの組（組の名前と、下絵のカメラが馬の真後ろから回した角度）。斜め20度の組（q20）がデータにあれば入れる。
// 3つ（0・30・40度）だけでは 10〜20度の馬が最大 15度ずれ、斜め30度の絵で横腹が見えすぎた
const FX_JC_V3 = [['back', 0], ['q30', 30], ['q40', 40]], FX_JC_V4 = [['back', 0], ['q20', 20], ['q30', 30], ['q40', 40]];
const fxJcViews = (has20 = fxJcReady() && !!FX_JCAM.sets.q20) => has20 ? FX_JC_V4 : FX_JC_V3;
// 見る向き（度。0 は真後ろ）・追っているか・鞍の平均までの距離（m）から組を選ぶ。いちばん近い角度の組（境は2つの組のまん中）。
// st は馬ごとに覚える物（境の前後 3度・0.5m は前の組を続ける。ちらつかないように）。
// 横40度の組は下絵のカメラが 2.4m の近い馬なので、3.5m より遠い馬は斜め30度で描く。追う馬（0.35 より上）は追う組（真後ろは追う組なし）
function fxJcSet(st, deg, push, dist = 0, V = fxJcViews()) {
  const band = j => [j ? (V[j - 1][1] + V[j][1]) / 2 : -Infinity, j < V.length - 1 ? (V[j][1] + V[j + 1][1]) / 2 : Infinity];
  let j = V.findIndex((v, i) => { const [lo, hi] = band(i); return deg >= lo && deg < hi; }); if (j < 0) j = 0;   // 角度がない（NaN）ときは真後ろ
  const pj = V.findIndex(v => v[0] === st.jcBase);
  if (pj >= 0) { const [lo, hi] = band(pj); if (deg >= lo - 3 && deg < hi + 3) j = pj; }
  let base = V[j][0];
  if (base === 'q40' && dist >= (st.jcBase === 'q40' ? 4 : 3.5)) base = 'q30';
  st.jcBase = base;
  return base !== 'back' && push > 0.35 && (!fxJcReady() || FX_JCAM.sets[base + 'd']) ? base + 'd' : base;
}
