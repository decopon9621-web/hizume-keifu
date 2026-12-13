// js/ui/racefx/parts.js
// 横から見た馬と騎手。ふつうは Gemini が下絵を清書したコマ（js/data/horse-frames.js の FX_HFRAMES。全力・追うとその逆手前・駈歩・掛かり各10コマと立ち姿）を描く。
// コマが読めないときは「胴の絵（js/data/horse-parts.js の FX_PARTS）＋コードで描く脚」で描く（下絵もこれで作る。tools/guide-export.html）。
// 騎手は、全力・追うのコマの馬には清書した騎手のコマ（js/data/jockey-frames.js の FX_JFRAMES。馬のコマと同じ番号）、ほか（駈歩・掛かり・立ち姿・コードの脚）には騎手の絵（js/data/jockey-parts.js の FX_JOCKEY）を乗せる。
// figures.js の fxHorseSide の先頭から fxHorseSideParts を呼ぶ。描けないとき（絵が読めない・1m が 7px より小さい）は false を返し、fxHorseSide のベクターで描く。
// 脚は本物の襲歩の順（向こうの後ろ TH → 手前の後ろ LH → 向こうの前 TF → 手前の前 LF → 4本とも浮く。手前脚はこちら側）で動かす。
// 着いている蹄は地面に止めたまま（馬が進むぶん後ろへ）、底はちょうど地面、鼻先は (x, y) からいつも 1.9m 前。
// 馬の中は m 単位で、(x, y) が原点、x は前、y は下がプラス（figures.js と同じ）。角度の「向き」は真下が 0、前がプラス。
// 呼ぶ側は o.v（m/s。motion.js が完歩を進めるのと同じ速さ）を渡す。ないときは o.run から見積もる
'use strict';

let FX_USE_PARTS = true;
const FX_PT = { imgs: {}, ready: false, cache: new Map(), geo: null, n: 0, keys: new Map() };
const fxRad = d => d * Math.PI / 180;
const FX_LEGS = ['TH', 'LH', 'TF', 'LF'];
// 体重（h.r.bw か h.bw、kg）で絵の大きさを ±6% まで変える（480kg で 1）
function fxWeightScale(h) { const bw = (h.r && h.r.bw) || h.bw || 480; return clamp(1 + (bw - 480) / 1400, 0.94, 1.06); }
// 流星のある馬（白毛のほかの 35%。figures.js のベクターの馬と同じ決め方）
const fxBlaze = h => h.coat !== '白毛' && typeof hashU === 'function' && hashU('face', h.nm0 || h.nm) < 0.35;
// 絵を読む。keep: 画素に戻したもの（ImageBitmap）を持っておく。ブラウザは canvas に描くたびに絵を戻し、しばらく使わないと戻した画素を捨てるので、
// 大きな絵（清書コマの帯）だと色を焼くたびに1枚 20ms ほど止まる。持っておくと、そのぶん（幅×高さ×4バイト）メモリを使う。戻せなければ絵のまま使う
// Image のない所（釣り合いのテストの Web Worker も js/ のスクリプトを全部読む）では、読めなかったことにする（ベクターの馬になる）
function fxLoadImg(src, ok, bad, keep = false) {
  if (typeof Image !== 'function') { bad(); return; }
  const im = new Image();
  im.onload = () => { if (keep && typeof createImageBitmap === 'function') createImageBitmap(im).then(ok, () => ok(im)); else ok(im); };
  im.onerror = bad; im.src = src;
}

// ---- 走り方の数 ----
// 出典: Witte ら 2006（17m/s で着いている時間 前 77ms・後 94ms、1完歩 0.42 秒）、Leach ら 1987（4本とも浮く時間 28%）、
// Pfau ら 2006（重心の上下 8.9cm）、Wilson ら（胴の傾きの幅 19.8 度）、Ratzlaff ら 1993（蹄と関節の角度）、McGuigan と Wilson 2003（球節の沈み）、
// Muybridge 1878（浮いているときは脚を体の下に集める）。体高 1.62m の馬の値で、絵の大きさ（sc）で伸び縮みさせる
const FX_GAIT = {
  // 着く時点（完歩の割合。TH を 0）。6.5m/s（駈歩。LH と TF がほぼ同時）から 9m/s（襲歩）へつなぐ
  td: { canter: { TH: 0, LH: 0.18, TF: 0.235, LF: 0.53 }, gallop: { TH: 0, LH: 0.178, TF: 0.369, LF: 0.536 } },
  // つま先が着く・離れる位置（付け根＝肩の関節・股関節から前後 m）。6.5m/s → 17m/s でつなぐ。着いている割合は (着く−離れる)／完歩の長さ
  reach: { canter: { f: [0.48, -0.62], h: [0.52, -0.72] }, gallop: { f: [0.54, -0.72], h: [0.59, -0.82] } },
  // 着いている間（0 着く → 1 離れる）: 球節の角度（前の面で測る。180 がまっすぐ、小さいほど沈む）、蹄の底の角度（度。プラスはかかとが上がり、つま先を軸に回る）、後脚の管の傾き（垂直から度、前がプラス）
  stance: {
    q: [0, 0.15, 0.5, 0.85, 1],
    f: { fet: { canter: [162, 145, 124, 145, 168], gallop: [158, 135, 100, 130, 165] }, sole: [-6, 0, 0, 30, 60] },
    h: { fet: { canter: [165, 150, 133, 150, 172], gallop: [162, 142, 115, 140, 175] }, sole: [-5, 0, 0, 30, 65], tilt: { canter: [10, 5, -3, -20, -42], gallop: [12, 6, -5, -25, -50] } },
  },
  // 着いている間の関節の範囲（度）: 前の肘はここまで伸ばす（それ以上は肩の付け根を下げる）、後ろの飛節はこの間
  limit: { elbow: 158, hock: [125, 170] },
  // 浮いている間の関節（度）。前: j1 肘・j2 腕節（膝）、後: j1 膝関節・j2 飛節。fet 球節（180 がまっすぐ、大きいほど蹄が後ろへ折れる）、sole 蹄の底
  // 最初と最後は、着いている間の形から決めるので、ここの値は使わない
  swing: {
    s: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1],
    f: { j1: [152, 130, 108, 100, 112, 135, 148, 148], j2: [173, 120, 82, 85, 130, 175, 180, 180], fet: [165, 215, 245, 235, 205, 180, 172, 160], sole: [60, 120, 150, 130, 80, 20, -10, -6] },
    h: { j1: [155, 130, 100, 100, 115, 130, 140, 142], j2: [165, 140, 105, 110, 130, 145, 150, 152], fet: [175, 215, 230, 215, 195, 180, 170, 162], sole: [65, 120, 140, 110, 60, 15, -5, -5] },
  },
  // 浮いている間のつま先の通り道（体に対して。[時点, 付け根の立ち姿の位置からの前後 m, 立ち姿の地面からの高さ m]）
  // 前後は、着く・離れる位置（reach）に合うよう伸び縮みさせる。lift: 着く前に地面すれすれを進まないよう、後半を持ち上げる高さ（m）
  path: {
    f: { gallop: [[0, -0.75, 0.06], [0.1, -0.74, 0.18], [0.2, -0.64, 0.36], [0.3, -0.47, 0.53], [0.4, -0.26, 0.58], [0.5, -0.02, 0.53], [0.6, 0.22, 0.42], [0.7, 0.42, 0.3], [0.8, 0.56, 0.2], [0.9, 0.6, 0.14], [1, 0.5, 0.11]],
      canter: [[0, -0.65, 0.05], [0.1, -0.65, 0.13], [0.2, -0.57, 0.25], [0.3, -0.42, 0.36], [0.4, -0.22, 0.4], [0.5, -0.02, 0.37], [0.6, 0.17, 0.3], [0.7, 0.33, 0.22], [0.8, 0.45, 0.15], [0.9, 0.5, 0.1], [1, 0.45, 0.08]], lift: 0.07 },
    h: { gallop: [[0, -0.85, 0.14], [0.1, -0.86, 0.24], [0.2, -0.78, 0.36], [0.3, -0.6, 0.45], [0.4, -0.38, 0.48], [0.5, -0.12, 0.45], [0.6, 0.14, 0.37], [0.7, 0.36, 0.27], [0.8, 0.53, 0.17], [0.9, 0.61, 0.1], [1, 0.55, 0.06]],
      canter: [[0, -0.75, 0.08], [0.1, -0.76, 0.16], [0.2, -0.67, 0.26], [0.3, -0.5, 0.33], [0.4, -0.28, 0.36], [0.5, -0.06, 0.34], [0.6, 0.14, 0.28], [0.7, 0.31, 0.2], [0.8, 0.44, 0.13], [0.9, 0.52, 0.08], [1, 0.48, 0.05]], lift: 0.06 },
  },
  // 胴: 上下（m。high の時点で最も高い）、傾き（度。noseUp の時点で最も頭が上がる）、走っているときの平均の沈み（m）
  trunk: { heave: { canter: 0.06, gallop: 0.045 }, high: { canter: 0.93, gallop: 0.87 }, pitch: { canter: 5.5, gallop: 7 }, noseUp: { canter: 0.15, gallop: 0.13 }, drop: 0.04 },
  // 首: 胴の傾きと逆に少し回り（counter）、少し遅れる（lag）。掛かりは首を上げ（fight 度）、頭を不規則に振る（toss 度）
  neck: { counter: 0.75, lag: 0.06, fight: 14, toss: [4, 2] },
  scap: { k: 0.4, max: 14 },   // 肩甲骨が脚の向きに合わせて回る割合と上限（度）
  // 競走の構え（o.race。首と頭を分けた絵 FX_PARTS2 があるときだけ。下絵を作る道具が使う）。gallop＝ふつうの全力、drive＝追う・先行争い（o.drive 0〜1）
  //  neck: 絵の首から下げる角度（度、マイナスが下）。head: 頭を首に対して起こす角度（度、プラスで鼻が前・上へ）
  //  nod: 首の上下の幅（度）。nodLow: 首がいちばん下がる完歩の時点（前脚が着いている間）。headK: 首の上下を頭がどれだけ打ち消すか
  //  swing: 浮いている脚の振り（x 前後の張り出し・y 高さ・f 関節の曲げ）。pitch: 胴の傾きの倍率
  race: {
    neck: { gallop: -18, drive: -26 }, head: { gallop: 20, drive: 28 }, nod: { gallop: 7, drive: 10 }, nodLow: 0.5, headK: 0.4,
    swing: { gallop: { x: 1.25, y: 1.1, f: 1.06 }, drive: { x: 1.5, y: 1.2, f: 1.12 } }, pitch: { gallop: 1.1, drive: 1.3 },
  },
  // 体を使う走り（o.flex。胴を前後に分けた7つの部品 FX_PARTS2 がそろっているときだけ。下絵を作る道具が使う）
  //  ls: 腰（腰仙関節）で後ろの胴を曲げる幅（度、プラスが曲げる＝尻が下がって丸まる）と、いちばん曲がる完歩の時点
  //      （JRA 競走馬総合研究所の高速度映像で、背中がいちばん丸まるのは完歩の 0.6〜0.85、いちばん伸びるのは 0.44。正弦で合わせると 0.79）
  //  thigh: 手前の太ももの絵が、大腿骨の振れについて回る割合。sh: 手前の肩の絵が、肩甲骨の回りについて回る割合
  //  neck: 首と頭（race の nod・nodLow・headK と、neck.counter の代わり）。ジャパンカップの直線の映像で、鼻先の上下は1完歩に 25〜30cm
  //        （2回目までの下絵は 49cm・追う 64cm）。首は胴の傾きをほとんど打ち消し（counter）、首を下げる幅（nod）は小さく、そのぶん頭を首に対して起こす（headK。鼻先が前へ出る）
  //  tail: 尾。lift: 走っているときに上げる角度（度。マイナスが上）。root・tip: 付け根・先の振れの幅（度）。lag: 先が付け根より遅れる完歩の割合
  //        （映像では、尾は尻がいちばん下がったときにいちばん上がり、遅れはほとんどない）。straight: 絵の尾の先の巻き上がりを、付け根の向きへまっすぐにする割合
  //        尾は尻の上下についていく（尻が上がると尾は下へ残り、尻が下がると上へ残る）
  flex: {
    ls: { gallop: 5, drive: 6, at: 0.8 }, thigh: 0.6, sh: 1,
    neck: { nod: { gallop: 3, drive: 4.2 }, low: 0.5, headK: 1.2, counter: 1.1 },
    tail: { lift: { gallop: -10, drive: -13 }, root: 4, tip: 16, lag: 0.1, straight: 0.8 },
  },
};
// 蹄（つま先が原点、x は前、y は下。体高 1.62m の馬の m）。Q は蹄関節（繋がつく所）
const FX_HOOF = { pts: [[0, 0], [-0.13, 0], [-0.122, -0.035], [-0.105, -0.055], [-0.05, -0.088], [-0.012, -0.022]], Q: [-0.07, -0.045], band: [[-0.105, -0.055], [-0.05, -0.088], [-0.043, -0.074], [-0.098, -0.045]] };

// ---- 絵と形 ----
function fxPartsInit() {
  if (typeof FX_PARTS !== 'object' || !FX_PARTS) return;
  const keys = Object.keys(FX_PARTS.imgs || {});
  FX_PT.n = keys.length;
  for (const k of keys) {
    fxLoadImg(FX_PARTS.imgs[k], im => { FX_PT.imgs[k] = im; if (--FX_PT.n === 0) FX_PT.ready = true; }, () => { FX_PT.n = -1; });
  }
  FX_PT.geo = fxPartsGeo();
}
// 絵を戻し終えたか（読めなかった絵・データのない絵は終えたことにする）。絵を戻し始める前（fxPartsStart の前）は false
const fxPartsDone = () => !!FX_PT.started && (FX_PT.ready || FX_PT.n <= 0) && (FX_JK.ready || FX_JK.n <= 0) && (FX_HF.ready || FX_HF.n <= 0) && (FX_JF.ready || FX_JF.n <= 0) && (FX_PT2.ready || FX_PT2.n <= 0);
// 戻し終えるのを待つ（1つの約束を使い回す。呼ぶたびに待つ仕組みを足さない）
FX_PT.whenReady = () => FX_PT.readyP ||= new Promise(res => { const w = () => fxPartsDone() ? res(FX_PT.ready) : setTimeout(w, 30); w(); });
// 首と頭を分けた絵（js/data/horse-parts2.js の FX_PARTS2。同じ格子・同じ点）。競走の構えの下絵で、首を下げて頭を前へ起こすのに使う。ゲームは読まない
const FX_PT2 = { imgs: {}, ready: false, n: 0 };
function fxParts2Init() {
  if (typeof FX_PARTS2 !== 'object' || !FX_PARTS2 || !FX_PARTS2.parts) return;
  // 首と頭の絵と、その毛色・たてがみのマスク（neck・neck_coat・neck_mane・head・…。マスクはコマ作り tools/frames-build.html が使う）
  // 体を使う走り（o.flex）は、ほかの5つ（尾・後ろの胴・前の胴・手前の太もも・手前の肩）も使う
  const P = FX_PARTS2.parts, list = [], all = ['neck', 'head', 'tail', 'trunkB', 'trunkF', 'thighN', 'shoulderN'];
  for (const k of all) if (P[k]) for (const [suf, src] of [['', P[k].img], ['_coat', P[k].coat], ['_mane', P[k].mane]]) if (src) list.push([k + suf, src]);
  FX_PT2.full = all.every(k => P[k] && P[k].img) && !!FX_PARTS2.pt.lumbo;
  FX_PT2.n = list.length;
  for (const [k, src] of list) fxLoadImg(src, im => { FX_PT2.imgs[k] = im; if (--FX_PT2.n === 0) FX_PT2.ready = true; }, () => { FX_PT2.n = -1; });
}
// o の競走の構え: r は使うか（0 か 1）、d は追う度合い（0〜1）、f は体を使う走り（o.flex。0 か 1）
const fxRaceOf = o => ({ r: o.race && FX_PT2.ready ? 1 : 0, d: Math.round(clamp(o.drive || 0, 0, 1) * 10) / 10, f: o.race && o.flex && FX_PT2.ready && FX_PT2.full ? 1 : 0, lead: o.lead < 0 ? -1 : 1 });   // 追う度合いは 0.1 きざみ（振りの形を作り置くので）
// 競走の構えの、浮いている脚の振りの大きさ（ふつうは undefined ＝ 1倍）。速さによる弱め（駈歩では小さく）は fxSwingKeysAt が掛ける
const fxSwingOf = rc => { if (!rc || !rc.r) return undefined; const a = FX_GAIT.race.swing.gallop, b = FX_GAIT.race.swing.drive; return { x: fxLerp(a.x, b.x, rc.d), y: fxLerp(a.y, b.y, rc.d), f: fxLerp(a.f, b.f, rc.d) }; };

const fxDir = a => [Math.sin(a), Math.cos(a)];
const fxAng = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const fxRot = (p, o, th) => { const c = Math.cos(th), s = Math.sin(th), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
const fxAdd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const fxDist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const fxStep = (a, b, u) => fxSmooth((u - a) / (b - a));   // a〜b で 0→1 になめらかに
const fxLerpArr = (a, b, w) => a.map((v, i) => fxLerp(v, b[i], w));
const fxWrap = (v, lo) => { const T = 2 * Math.PI; while (v < lo) v += T; while (v >= lo + T) v -= T; return v; };
// 区切り xs と値 ys を、なめらかにつなぐ（端は平ら）
function fxCurve(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  const t = (x - xs[i]) / (xs[i + 1] - xs[i]), h = xs[i + 1] - xs[i];
  const m = j => j <= 0 || j >= xs.length - 1 ? 0 : (ys[j + 1] - ys[j - 1]) / (xs[j + 1] - xs[j - 1]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m(i + 1);
}

// 絵の点を、立ち姿の馬の m に直し、脚の骨の長さと立ち姿の関節の位置を決める
function fxPartsGeo() {
  const P = FX_PARTS, k = 1 / P.ppm, pt = P.pt;
  const M = q => q && [1.9 + (q[0] - pt.nose[0]) * k, (q[1] - pt.groundY) * k];
  const g = { k, M, nose: M(pt.nose), bit: M(pt.bit), saddle: M(pt.saddle), cloth: M(pt.cloth), withers: M(pt.withers), neck: M(pt.neckBase), tail: M(pt.tailRoot) };
  // 頭を回す点（項）。下絵の道具は首と頭を分けた絵から、ゲームは競走の構えのコマ（horse-frames.js の hp）から
  const hpPx = typeof FX_PARTS2 === 'object' && FX_PARTS2 && FX_PARTS2.parts && FX_PARTS2.parts.head ? FX_PARTS2.parts.head.pivot : typeof FX_HFRAMES === 'object' && FX_HFRAMES ? FX_HFRAMES.hp : null;
  if (hpPx) g.hp = M(hpPx);
  // 腰（後ろの胴を回す点）と尻（尾の付け根。尾が尻の上下についていくのに使う）。7つの部品の絵があるとき
  const P2 = typeof FX_PARTS2 === 'object' && FX_PARTS2 && FX_PARTS2.pt;
  if (P2 && P2.lumbo) g.lumbo = M(P2.lumbo);
  const sc = clamp(-g.withers[1] / 1.62, 0.8, 1.25); g.sc = sc;
  g.Lp = 0.135 * sc;
  const hoofQ = -FX_HOOF.Q[1] * sc;
  // 前脚: 肘は絵の切り口。肩の関節はその前上、肩甲骨の回る中心はさらに上
  {
    const E0 = M(pt.elbowRoot), pas = fxRad(55), fet = hoofQ + g.Lp * Math.sin(pas), col = -E0[1] - fet;
    const P0 = [E0[0] + 0.17 * sc, E0[1] - 0.245 * sc], F0 = [E0[0], -fet], Q0 = fxAdd(F0, [Math.cos(pas), Math.sin(pas)], g.Lp);
    g.f = { P0, E0, Sc: fxAdd(P0, [-0.14 * sc, -0.24 * sc]), l1: fxDist(P0, E0), l2: col * 0.557, l3: col * 0.443, toe0: [Q0[0] - FX_HOOF.Q[0] * sc, 0], hl: 1 };
  }
  // 後脚: 膝関節の x は絵の切り口、高さは立ち姿で地面に届くように。股関節はその後ろ上
  {
    const S0x = M(pt.stifleRoot)[0], pas = fxRad(57), fet = hoofQ + g.Lp * Math.sin(pas), tib = 0.375 * sc, cn = 0.37 * sc, ta = fxRad(-32);
    const S0 = [S0x, -(fet + cn + tib * Math.cos(ta))], P0 = fxAdd(S0, [-0.17 * sc, -0.38 * sc]), K0 = fxAdd(S0, fxDir(ta), tib), F0 = [K0[0], -fet], Q0 = fxAdd(F0, [Math.cos(pas), Math.sin(pas)], g.Lp);
    g.h = { P0, E0: S0, l1: fxDist(S0, P0), l2: tib, l3: cn, toe0: [Q0[0] - FX_HOOF.Q[0] * 0.92 * sc, 0], hl: 0.92, K0 };
  }
  g.com = [g.h.P0[0] + 0.56 * (g.f.P0[0] - g.h.P0[0]), -1.03 * sc];   // 重心（胴の傾きの中心）
  return g;
}

// 蹄の形の点（つま先 toe、蹄の向き hw（canvas の回転。プラスでかかとが上がる））
function fxHoofPts(g, fh, toe, hw, list) {
  const sx = g[fh].hl * g.sc, sy = g.sc, c = Math.cos(hw), s = Math.sin(hw);
  return list.map(([x, y]) => [toe[0] + x * sx * c - y * sy * s, toe[1] + x * sx * s + y * sy * c]);
}

// 2つの節の IK。A から B へ、長さ l1・l2。side = +1 で関節が前、−1 で後ろ。届かないときは伸ばし切って short を返す
function fxIK2(A, B, l1, l2, side) {
  const dx = B[0] - A[0], dy = B[1] - A[1], d0 = Math.hypot(dx, dy) || 1e-9, ux = dx / d0, uy = dy / d0;
  if (d0 >= l1 + l2) return { J: [A[0] + ux * l1, A[1] + uy * l1], short: d0 - l1 - l2 };
  const d = Math.max(d0, Math.abs(l1 - l2) + 1e-6), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return { J: [A[0] + ux * a + side * hh * uy, A[1] + uy * a - side * hh * ux], short: 0 };
}
// 2つの節が、間の角が ang（度）になるときの A–B の長さ（関節を伸ばし切らないための上限）
const fxReach = (l1, l2, ang) => Math.sqrt(l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(fxRad(ang)));

// ---- 胴の動き ----
// 戻すのは 胴の傾き p（ラジアン、頭が上がるとプラス）、上下 dy（下がプラス）、首の回り nod（上がプラス）、頭の回り head（首に対して、鼻が上がるとプラス）、
// 前後のずれ dx（鼻先を 1.9m に合わせる）。rc: 競走の構え（fxRaceOf）
function fxPartsBody(g, c, A, wr, fight, ph, rc) {
  const T2 = Math.PI * 2, tr = FX_GAIT.trunk, nk = FX_GAIT.neck, L = o => fxLerp(o.canter, o.gallop, wr);
  const R = FX_GAIT.race, rw = rc && rc.r ? A * wr * (1 - fight) : 0, RL = o => fxLerp(o.gallop, o.drive, rc ? rc.d : 0);
  // 胴の傾きは、体を使う走りでも同じ（調べた形 — 浮いている間は止まり、着いている間に回る — にすると、着いている脚の終わりに肩や尻が上がりすぎて、
  // 脚が地面に届かず付け根を 4〜13cm 下げることになった。docs/design/replay.md）
  const F = FX_GAIT.flex, fl = rc && rc.f;
  const pa = fxRad(L(tr.pitch)) * (1 + rw * (RL(R.pitch) - 1)), up = L(tr.noseUp);
  const pitchAt = cc => A * pa * Math.cos(T2 * (cc - up));
  // 首と頭の回り（時点 cc。掛かりの頭の振りは ph から）
  // 競走の構え: 首を下げ、前脚が着いている間にいちばん下がるよう上下させる。頭はその上下を少し打ち消して前を向く
  // 体を使う走りは、首と頭の動かし方を flex.neck に替える（映像に合わせて、鼻先の上下を小さく、首を下げるときに鼻先が前へ出る）
  const NK = fl ? F.neck : { nod: R.nod, low: R.nodLow, headK: R.headK, counter: nk.counter };
  const neckAt = cc => {
    const pp = ph + (cc - c), toss = fight ? fxRad(nk.toss[0] * Math.sin(T2 * pp * 0.37) + nk.toss[1] * Math.sin(T2 * pp * 0.61 + 1)) : 0;
    const swingN = rw * fxRad(RL(NK.nod)) * Math.cos(T2 * (cc - NK.low));
    return { nod: -NK.counter * pitchAt(cc - nk.lag) * (1 - 0.5 * fight) + fight * (fxRad(nk.fight) + toss) + rw * fxRad(RL(R.neck)) - swingN, head: g.hp ? rw * fxRad(RL(R.head)) + NK.headK * swingN : 0 };
  };
  const { nod, head } = neckAt(c);
  const heave = cc => A * g.sc * (tr.drop - L(tr.heave) * Math.cos(T2 * (cc - L(tr.high))));
  const b = { p: pitchAt(c), dy: heave(c), nod, head, dx: 0, ls: 0, tail: null };
  let fix = null;   // 体を使う走り: 胴を止める前後のずれ（1完歩の平均。鼻先が平均して 1.9m 前に来る）
  // 体を使う走り: 腰で後ろの胴を曲げ（後脚が体の下へ来るころにいちばん丸まる）、尾は尻の上下に遅れてついていく（付け根から先へ、だんだん遅れて大きく）
  if (fl) {
    const rf = A * wr * (1 - fight), lsA = fxRad(RL(F.ls)) * rf, lsAt = cc => lsA * Math.cos(T2 * (cc - F.ls.at));
    b.ls = lsAt(c);
    // 尻（尾の付け根）の高さ（下がプラス、m）。胴の傾きと上下と、腰の曲げで決まる。その幅で割って −1〜1 にする
    const cr = cc => { let q = fxRot(g.tail, g.lumbo, -lsAt(cc)); q = fxRot(q, g.com, -pitchAt(cc)); return q[1] + heave(cc); };
    const crs = g.crYs || (g.crYs = new Map()), key = `${A.toFixed(3)}|${wr.toFixed(3)}|${rc.d}|${fight.toFixed(2)}`;
    // 掛かり（fight > 0）は首を振る分が完歩の回数（ph）で変わるので、覚えずに毎回求める（いまは掛かりの組を体を使う走りで描かないので使わない）
    let n0 = fight > 0 ? null : crs.get(key);
    if (!n0) {
      const ys = [], dxs = [];
      for (let i = 0; i < 40; i++) { const ci = i / 40; ys.push(cr(ci)); dxs.push(1.9 - fxPartsPt(g, { p: pitchAt(ci), ...neckAt(ci), dx: 0, dy: 0 }, g.nose, 'head')[0]); }
      const lo = Math.min(...ys), hi = Math.max(...ys);
      n0 = { m: (lo + hi) / 2, a: Math.max(1e-6, (hi - lo) / 2), dx: dxs.reduce((s2, v) => s2 + v, 0) / dxs.length };
      if (!(fight > 0)) { if (crs.size > 200) crs.clear(); crs.set(key, n0); }
    }
    fix = n0.dx;
    const TL = F.tail, lift = fxRad(RL(TL.lift)) * rf;
    // 付け根から先へ（s = 0〜1）の角度: 尻が上がっている（下がプラスの高さがマイナス）と尾は下へ残る（角度プラス＝下）
    b.tail = s => lift - fxRad(fxLerp(TL.root, TL.tip, s)) * rf * (cr(c - TL.lag * s) - n0.m) / n0.a;
  }
  const n = fxPartsPt(g, b, g.nose, 'head');
  // ふつうは鼻先を 1.9m 前に合わせる（胴が前後に動く）。体を使う走りは胴を止め（重心が同じ速さで進み、着いた蹄が地面に止まる）、鼻先が前後に動く（nx: 1.9m からのずれ）
  if (fix === null) b.dx = 1.9 - n[0];
  else { b.dx = fix; b.nx = n[0] + fix - 1.9; }
  return b;
}
// 脚の付け根（立ち姿の点）。後脚の股関節は後ろの胴に乗るので、腰の曲げ（b.ls）で腰を中心に回る
const fxRootIn = (g, b, fh) => fh === 'h' && b.ls && g.lumbo ? fxRot(g.h.P0, g.lumbo, -b.ls) : g[fh].P0;
// 立ち姿の点 q を、胴（と首）の動きのあとの点にする。onNeck: 首の上の点（true）か、頭の上の点（'head'。鼻先・はみ）
function fxPartsPt(g, b, q, onNeck) {
  let r = q;
  if (onNeck === 'head' && b.head && g.hp) r = fxRot(r, g.hp, -b.head);
  if (onNeck && g.neck && FX_PT.imgs.neck) r = fxRot(r, g.neck, -b.nod);
  r = fxRot(r, g.com, -b.p);
  return [r[0] + b.dx, r[1] + b.dy];
}

// ---- 走り方（速さ v m/s）----
// 完歩の長さ L は motion.js と同じ fxStride で決める（L × fxStride(v) = v なので、着いた蹄は地面に対して止まる）
function fxPartsGait(v) {
  const G = FX_GAIT, w = clamp((v - 6.5) / 2.5, 0, 1), wr = clamp((v - 6.5) / 10.5, 0, 1);
  const vv = Math.max(v, 0.6), fr = typeof fxStride === 'function' ? fxStride(vv) : clamp(0.55 + 0.108 * vv, 0.6, 2.45), L = vv / fr;
  const td = {}; for (const k of FX_LEGS) td[k] = fxLerp(G.td.canter[k], G.td.gallop[k], w);
  const kr = clamp(0.5 + 0.5 * v / 6.5, 0.5, 1);   // 駈歩より遅いときは歩幅を詰める
  const reach = { f: fxLerpArr(G.reach.canter.f, G.reach.gallop.f, wr).map(r => r * kr), h: fxLerpArr(G.reach.canter.h, G.reach.gallop.h, wr).map(r => r * kr) };
  const d = { f: clamp((reach.f[0] - reach.f[1]) / L, 0.14, 0.62), h: clamp((reach.h[0] - reach.h[1]) / L, 0.14, 0.62) };
  // 次の脚は、前の脚が離れる前に着く（完歩の途中で4本とも浮かない。浮くのは LF が離れたあとの1回だけ）。全力ではもともと重なっているので変わらない
  td.LH = Math.min(td.LH, td.TH + d.h - 0.005); td.TF = Math.min(td.TF, td.LH + d.h - 0.005); td.LF = Math.min(td.LF, td.TF + d.f - 0.005);
  return { v, L, w, wr, kr, td, reach, d };
}

// ---- 着いているときの脚 ----
// X: つま先（かかとが下がるときはかかと＋蹄の長さ）の地面の位置。q: 着いている間の進み（0〜1）。stand: 立ち姿
// 球節の角度で繋の向きを決める（管の向き＋(180−球節)）。前脚は膝を伸ばし切った柱、後脚は管の傾きで飛節を置き、股関節から IK
function fxLegStance(g, b, fh, X, q, wr, stand) {
  const m = g[fh], S = FX_GAIT.stance, LIM = FX_GAIT.limit, sc = g.sc, PI = Math.PI;
  const sole = stand ? 0 : fxRad(fxCurve(S.q, S[fh].sole, q));
  const fet = fxRad(stand ? (fh === 'f' ? 145 : 150) : fxCurve(S.q, fxLerpArr(S[fh].fet.canter, S[fh].fet.gallop, wr), q));
  // 蹄: かかとが上がるときはつま先を軸に、つま先が上がるときはかかとを軸に回す
  const toe0 = [X, 0], pv = sole >= 0 ? toe0 : [X - 0.13 * m.hl * sc, 0];
  const toe = fxRot(toe0, pv, sole), Q = fxHoofPts(g, fh, toe, sole, [FX_HOOF.Q])[0];
  const fetOf = cd => fxAdd(Q, fxDir(cd + PI - fet), -g.Lp);   // 管の向き cd のときの球節
  let P = fxPartsPt(g, b, fxRootIn(g, b, fh)), E, K, F, short = 0, sl = 0;
  if (fh === 'f') {
    const lc = m.l2 + m.l3, lim = fxReach(m.l1, lc, LIM.elbow);
    sl = clamp(FX_GAIT.scap.k * fxAng(P, toe), -fxRad(FX_GAIT.scap.max), fxRad(FX_GAIT.scap.max));
    P = fxRot(P, fxPartsPt(g, b, m.Sc), -sl);
    let cd = 0.85 * fxAng(P, toe);
    for (let it = 0; it < 5; it++) {
      F = fetOf(cd);
      const d = fxDist(P, F), Pt = d > lim ? fxAdd(P, [F[0] - P[0], F[1] - P[1]], (d - lim) / d) : P;
      E = fxIK2(Pt, F, m.l1, lc, -1).J; cd = fxAng(E, F);
    }
    const d = fxDist(P, F);
    if (d > lim) { short = d - lim; P = fxAdd(P, [F[0] - P[0], F[1] - P[1]], short / d); }
    E = fxIK2(P, F, m.l1, lc, -1).J; K = fxAdd(E, [F[0] - E[0], F[1] - E[1]], m.l2 / lc);
  } else {
    // 管の傾きを表から少し動かして、股関節から届き、飛節が範囲（LIM.hock）に入るところを探す（なめらかに動くよう、表の値に近い順に）
    const t0 = stand ? 0 : fxRad(fxCurve(S.q, fxLerpArr(S.h.tilt.canter, S.h.tilt.gallop, wr), q)), lim = fxReach(m.l1, m.l2, 165);
    // 飛節を反らせるより、届かない分だけ付け根を下げる（胴の絵に隠れる）ほうを選ぶ。両方守れないときは、ずれの小さい所を細かく探す
    const ev = t => {
      const Fc = fetOf(t), Kc = fxAdd(Fc, fxDir(t), -m.l3), d = fxDist(P, Kc), Pd = d > lim ? fxAdd(P, [Kc[0] - P[0], Kc[1] - P[1]], (d - lim) / d) : P;
      const Ec = fxIK2(Pd, Kc, m.l1, m.l2, 1).J, hk = fxWrap(fxAng(Ec, Kc) + PI - t, 0);
      return { t, F: Fc, K: Kc, d, hk, bad: Math.max(0, d - lim) + 4 * (Math.max(0, hk - fxRad(LIM.hock[1])) + Math.max(0, fxRad(LIM.hock[0]) - hk)) };
    };
    // 表の値 t0 にいちばん近く、ok を満たす傾きを探す（2度ずつ広げて見つけたら、そのあいだを二分。時間につれてなめらかに動く）
    const okHock = r => r.hk <= fxRad(LIM.hock[1]) && r.hk >= fxRad(LIM.hock[0]), okAll = r => okHock(r) && r.d <= lim;
    const nearest = ok => {
      for (let a = 2; a <= 40; a += 2) for (const sg of [-1, 1]) {
        if (!ok(ev(t0 + sg * fxRad(a)))) continue;
        let lo = a - 2, hi = a;
        for (let it = 0; it < 10; it++) { const mid = (lo + hi) / 2; if (ok(ev(t0 + sg * fxRad(mid)))) hi = mid; else lo = mid; }
        return ev(t0 + sg * fxRad(hi));
      }
      return null;
    };
    let best = ev(t0);
    // 1) 届いて飛節も範囲内 → 2) 飛節だけ範囲内（届かない分は付け根を下げる） → 3) 表の値のまま
    if (!okAll(best)) best = nearest(okAll) || (okHock(best) ? best : nearest(okHock)) || best;
    F = best.F; K = best.K;
    if (best.d > lim) { short = best.d - lim; P = fxAdd(P, [K[0] - P[0], K[1] - P[1]], short / best.d); }
    E = fxIK2(P, K, m.l1, m.l2, 1).J;
  }
  return { P, E, K, F, Q, toe, hw: sole, short, sl, stance: true };
}

// 脚の形を、体に対する角度にする（胴の傾き p を引く）
function fxLegAngles(fh, st, b, g) {
  const a1 = fxAng(st.P, st.E), a2 = fxAng(st.E, st.K), a3 = fxAng(st.K, st.F), a4 = fxAng(st.F, st.Q), PI = Math.PI;
  let nom = fxPartsPt(g, b, fxRootIn(g, b, fh));
  if (fh === 'f') nom = fxRot(nom, fxPartsPt(g, b, g.f.Sc), -(st.sl || 0));
  return {
    th: fxWrap(a1 - b.p, -PI), j1: fxWrap(fh === 'f' ? a1 + PI - a2 : a2 - a1 + PI, 0), j2: fxWrap(fh === 'f' ? PI - a2 + a3 : a2 + PI - a3, 0),
    fet: fxWrap(PI - (a4 - a3), 0), sole: st.hw + b.p, sl: st.sl || 0, ox: st.P[0] - nom[0], oy: st.P[1] - nom[1],
  };
}

// 角度から脚の形を作る（P は付け根の位置、th は体に対する最初の骨の向き）
function fxLegFK(g, fh, P, k, p) {
  const m = g[fh], PI = Math.PI, a1 = k.th + p;
  let E, K, F, a2, a3;
  E = fxAdd(P, fxDir(a1), m.l1);
  if (fh === 'f') { a2 = a1 + PI - k.j1; K = fxAdd(E, fxDir(a2), m.l2); a3 = a2 - (PI - k.j2); }
  else { a2 = a1 + k.j1 - PI; K = fxAdd(E, fxDir(a2), m.l2); a3 = a2 + PI - k.j2; }
  F = fxAdd(K, fxDir(a3), m.l3);
  const Q = fxAdd(F, fxDir(a3 + PI - k.fet), g.Lp), hw = k.sole - p;
  const q0 = fxHoofPts(g, fh, [0, 0], hw, [FX_HOOF.Q])[0], toe = [Q[0] - q0[0], Q[1] - q0[1]];
  return { P, E, K, F, Q, toe, hw };
}

// 浮いている間の決めた形（体に対する角度）。速さ 0.5m/s ごとに作って、間は混ぜる（呼んだ順で形が変わらないように）
// つま先が通り道の向きに来るように、最初の骨の向き th を合わせる。通り道の前後は、その速さの着く・離れる位置に合わせて伸び縮みさせる
// sw: 振りの大きさ（競走の構え。{ x 前後の張り出し, y 高さ, f 関節の曲げ }。ふつうは 1）
function fxSwingKeysAt(g, fh, vq, sw = { x: 1, y: 1, f: 1 }) {
  const key = `${fh}|${vq}|${sw.x.toFixed(3)}|${sw.y.toFixed(3)}|${sw.f.toFixed(3)}`;
  let hit = FX_PT.keys.get(key);
  if (hit) return hit;
  const gt = fxPartsGait(vq), wr = gt.wr, SW = FX_GAIT.swing, m = g[fh], sc = g.sc, path = FX_GAIT.path[fh];
  const xs = path.gallop.map(r => r[0]), px = fxLerpArr(path.canter.map(r => r[1]), path.gallop.map(r => r[1]), wr), py = fxLerpArr(path.canter.map(r => r[2]), path.gallop.map(r => r[2]), wr);
  const p0 = px[0], p1 = px[px.length - 1], [td, lo] = gt.reach[fh];
  const swx = 1 + (sw.x - 1) * wr, swy = 1 + (sw.y - 1) * wr, swf = 1 + (sw.f - 1) * wr;   // 競走の構えは速いほど強く（駈歩ではほぼ元のまま）
  hit = [];
  for (let i = 1; i < SW.s.length - 1; i++) {
    const s = SW.s[i], bump = Math.sin(Math.PI * clamp((s - 0.55) / 0.45, 0, 1));
    // 通り道の、離れる所から着く所へのまっすぐな線からの張り出しを sw.x 倍（前脚は着く前に前へ、後脚は離れたあと後ろへ伸びる）
    const ln = p0 + (p1 - p0) * s, pxs = ln + (fxCurve(xs, px, s) - ln) * swx;
    const dx = lo + (pxs - p0) * (td - lo) / (p1 - p0), dy = fxCurve(xs, py, s) * (0.6 + 0.4 * gt.kr) * swy + path.lift * bump;
    const T = [m.P0[0] + dx * sc, -dy * sc];
    const flex = fxLerp(0.88, 1, wr) * swf, fl = v => 180 - (180 - v) * flex;   // 駈歩は少し曲げが浅い
    const k = { j1: fxRad(fl(SW[fh].j1[i])), j2: fxRad(fl(SW[fh].j2[i])), fet: fxRad(SW[fh].fet[i]), sole: fxRad(SW[fh].sole[i]), th: fxAng(m.P0, T), sl: 0, ox: 0, oy: 0 };
    let P = m.P0;
    if (fh === 'f') { k.sl = clamp(FX_GAIT.scap.k * fxAng(m.P0, T), -fxRad(FX_GAIT.scap.max), fxRad(FX_GAIT.scap.max)); P = fxRot(m.P0, m.Sc, -k.sl); }
    for (let it = 0; it < 4; it++) { const st = fxLegFK(g, fh, P, k, 0); k.th += fxAng(P, T) - fxAng(P, st.toe); }
    hit.push({ s, k });
  }
  FX_PT.keys.set(key, hit);
  return hit;
}
function fxSwingKeys(g, fh, v, sw) {
  const x = clamp(v, 0.5, 20) * 2, a = Math.floor(x), t = x - a, A = fxSwingKeysAt(g, fh, a / 2, sw);
  if (t < 1e-6) return A;
  const B = fxSwingKeysAt(g, fh, (a + 1) / 2, sw);
  return A.map((q, i) => { const k = {}; for (const ch in q.k) k[ch] = fxLerp(q.k[ch], B[i].k[ch], t); return { s: q.s, k }; });
}

// 逆手前（o.lead = -1。向こうの前脚が先に出る＝最後に着く）: 着く時点を手前と向こうで入れ替える（手前 TH→LH→TF→LF が、LH→TH→LF→TF になる）
const FX_LEAD_SWAP = { TH: 'LH', LH: 'TH', TF: 'LF', LF: 'TF' };
// 1本の脚の、時点 c の形
function fxLegPose(g, leg, c, A, Lh, gt, fight, ph, rc) {
  const fh = leg[1] === 'F' ? 'f' : 'h', d = gt.d[fh], td = gt.td[rc && rc.lead < 0 ? FX_LEAD_SWAP[leg] : leg], u = ((c - td) % 1 + 1) % 1, wr = gt.wr, m = g[fh], sc = g.sc;
  const body = cc => fxPartsBody(g, ((cc % 1) + 1) % 1, A, wr, fight, ph + (cc - c), rc);
  // 着いている間のつま先の位置（その完歩の着く時点の体で決め、あとは地面に止める）
  const stanceAt = (uu, cc) => {
    const bt = body(cc - uu), Pt = fxPartsPt(g, bt, fxRootIn(g, bt, fh));
    return fxLegStance(g, body(cc), fh, Pt[0] + gt.reach[fh][0] * sc - Lh * uu, uu / d, wr, false);
  };
  if (u < d) return stanceAt(u, c);
  // 浮いている間: 離れた形 → 決めた形 → 次に着く形 を、なめらかにつなぐ（角度ごとに）
  const b = body(c), s = (u - d) / (1 - d), dt = 0.015;
  const cLo = c - (u - d), cTd = c + (1 - u);
  const kLoP = fxLegAngles(fh, stanceAt(d - dt, cLo - dt), body(cLo - dt), g), kLo = fxLegAngles(fh, stanceAt(d, cLo), body(cLo), g);
  const kTd = fxLegAngles(fh, stanceAt(0, cTd), body(cTd), g), kTdN = fxLegAngles(fh, stanceAt(dt, cTd + dt), body(cTd + dt), g);
  const mid = fxSwingKeys(g, fh, gt.v, fxSwingOf(rc)), sw = dt / (1 - d);
  const ts = [-sw, 0, ...mid.map(q => q.s), 1, 1 + sw];
  const val = ch => [kLoP[ch], kLo[ch], ...mid.map(q => q.k[ch]), kTd[ch], kTdN[ch]];
  const herm = vs => {
    let i = 1; while (i < ts.length - 3 && s > ts[i + 1]) i++;
    const t0 = ts[i], t1 = ts[i + 1], h = t1 - t0, x = clamp((s - t0) / h, 0, 1);
    const m0 = (vs[i + 1] - vs[i - 1]) / (ts[i + 1] - ts[i - 1]) * h, m1 = (vs[i + 2] - vs[i]) / (ts[i + 2] - ts[i]) * h;
    const x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * vs[i] + (x3 - 2 * x2 + x) * m0 + (-2 * x3 + 3 * x2) * vs[i + 1] + (x3 - x2) * m1;
  };
  const k = {}; for (const ch of ['th', 'j1', 'j2', 'fet', 'sole', 'sl', 'ox', 'oy']) k[ch] = herm(val(ch));
  let P = fxPartsPt(g, b, fxRootIn(g, b, fh));
  if (fh === 'f') P = fxRot(P, fxPartsPt(g, b, m.Sc), -k.sl);
  P = [P[0] + k.ox, P[1] + k.oy];
  const st = fxLegFK(g, fh, P, k, b.p);
  st.short = 0; st.stance = false; st.sl = k.sl;
  // 浮いている蹄が地面に入るときは、球節から下を持ち上げ、膝（飛節）を IK で置き直す。
  // 曲がる向きは脚の決まった向き（前の腕節は前へ、後ろの飛節は後ろへ出る）。着いている間も同じ向きなので、離れた直後に入れ替わらない
  const clr = 0.025 * sc * fxStep(0, 0.15, s) * (1 - fxStep(0.85, 1, s)), dip = fxHoofLowest(g, fh, st) + clr;
  if (dip > 0) {
    st.F = [st.F[0], st.F[1] - dip]; st.Q = [st.Q[0], st.Q[1] - dip]; st.toe = [st.toe[0], st.toe[1] - dip];
    st.K = fxIK2(st.E, st.F, m.l2, m.l3, fh === 'f' ? 1 : -1).J;
  }
  return st;
}

// 立ち姿の脚（4本とも地面に。向こう側は少しずらす）
function fxLegStand(g, b, leg) {
  const fh = leg[1] === 'F' ? 'f' : 'h', near = leg[0] === 'L', x = g[fh].toe0[0] + (fh === 'f' ? (near ? 0.03 : -0.03) : (near ? -0.04 : 0.05)) * g.sc;
  return fxLegStance(g, b, fh, x + b.dx, 0, 1, true);
}

// ---- 描く ----
const FX_MUL = new Map();
const fxMulHex = (hex, k) => { const key = hex + k; let v = FX_MUL.get(key); if (!v) { const n = parseInt(hex.slice(1), 16), ch = s => Math.round(((n >> s) & 255) * k); v = `rgb(${ch(16)},${ch(8)},${ch(0)})`; FX_MUL.set(key, v); } return v; };

// 縮めて描く絵は、前もって半分ずつ縮めた絵（mip）を作っておき、2倍以内の縮みで描く（毎回の高品質の縮小は重い）
// scale: 画面の px ÷ 絵の px。戻すのは [使う絵, その絵の縮み]
function fxMip(cv, scale) {
  if (!(scale < 0.5)) return [cv, 1];
  const L = cv.__mip || (cv.__mip = [cv]);
  let n = 0;
  while (n < 4 && scale < 0.5 / (1 << n)) {
    n++;
    if (!L[n]) {
      const p = L[n - 1], c = document.createElement('canvas'); c.width = Math.max(1, Math.round(p.width / 2)); c.height = Math.max(1, Math.round(p.height / 2));
      const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, c.width, c.height); L[n] = c;
    }
  }
  return [L[n], L[n].width / cv.width];
}

// 節の列（点と太さ）を、太さを足した形でまとめて path にする（どの部分も同じ回り方にして、重なりが抜けないように）
function fxChainPath(ctx, pts, grow, fresh = true) {
  if (fresh) ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y, r0] = pts[i], r = r0 + grow;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2, false);
    if (i + 1 < pts.length) {
      const [x2, y2, q0] = pts[i + 1], q = q0 + grow, dx = x2 - x, dy = y2 - y, L = Math.hypot(dx, dy) || 1e-9, nx = -dy / L, ny = dx / L;
      const quad = [[x + nx * r, y + ny * r], [x2 + nx * q, y2 + ny * q], [x2 - nx * q, y2 - ny * q], [x - nx * r, y - ny * r]];
      const area = quad.reduce((s2, p, k) => { const nq = quad[(k + 1) % 4]; return s2 + p[0] * nq[1] - nq[0] * p[1]; }, 0);
      if (area < 0) quad.reverse();
      ctx.moveTo(quad[0][0], quad[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(quad[k][0], quad[k][1]); ctx.closePath();
    }
  }
}

// 脚1本。付け根の上（胴の絵に隠れる所）から、上の節（毛色）、下の節（脚先の色）、蹄
function fxDrawLeg(ctx, g, st, fh, near, pal, ow, detail = true) {
  const { upper, lower } = fxLegChains(g, st, fh);
  fxDrawLegChains(ctx, g, st, fh, near, pal, ow, upper, lower, detail);
}
// 脚の節の列（点と太さ）。付け根の上は、上腕・大腿の向き（肘・膝から肩・股関節へ）にのばす（胴の絵に隠れる）
function fxLegChains(g, st, fh) {
  const sc = g.sc, u = [st.P[0] - st.E[0], st.P[1] - st.E[1]], ul = Math.hypot(u[0], u[1]) || 1;
  const top = [st.E[0] + u[0] / ul * 0.22 * sc, st.E[1] + u[1] / ul * 0.22 * sc];
  const mix = (a, b2, t) => [fxLerp(a[0], b2[0], t), fxLerp(a[1], b2[1], t)];
  let upper, lower;
  if (fh === 'f') {
    upper = [[...top, 0.1 * sc], [...st.E, 0.088 * sc], [...mix(st.E, st.K, 0.45), 0.064 * sc], [...st.K, 0.046 * sc]];
    lower = [[...st.K, 0.047 * sc], [...mix(st.K, st.F, 0.5), 0.032 * sc], [...st.F, 0.045 * sc], [...st.Q, 0.036 * sc]];
  } else {
    const a2 = fxAng(st.E, st.K), hk = fxAdd(st.K, fxDir(a2 + Math.PI + fxRad(48)), 0.11 * sc);   // 飛節の後ろの出っぱり
    upper = [[...top, 0.13 * sc], [...st.E, 0.12 * sc], [...mix(st.E, st.K, 0.42), 0.085 * sc], [...st.K, 0.05 * sc], [...hk, 0.03 * sc]];
    lower = [[...st.K, 0.048 * sc], [...mix(st.K, st.F, 0.5), 0.034 * sc], [...st.F, 0.047 * sc], [...st.Q, 0.036 * sc]];
  }
  return { upper, lower };
}
function fxDrawLegChains(ctx, g, st, fh, near, pal, ow, upper, lower, detail) {
  const kb = near ? 0.86 : 0.55, ks = near ? 0.64 : 0.42;
  // 輪郭（全体を太らせて暗く塗る）→ 上の節 → 下の節 → 後ろ側の影
  ctx.fillStyle = fxMulHex(pal[0], 0.16); fxChainPath(ctx, upper, ow); fxChainPath(ctx, lower, ow, false); ctx.fill();
  ctx.fillStyle = fxMulHex(pal[0], kb); fxChainPath(ctx, upper, 0); ctx.fill();
  ctx.fillStyle = fxMulHex(pal[2], near ? 1 : 0.75); fxChainPath(ctx, lower, 0); ctx.fill();
  const shade = list => list.map(([x, y, r], i) => {
    const nb = list[Math.min(i + 1, list.length - 1)], pb = list[Math.max(i - 1, 0)], dx = nb[0] - pb[0], dy = nb[1] - pb[1], L = Math.hypot(dx, dy) || 1;
    return [x - dy / L * r * 0.42, y + dx / L * r * 0.42, r * 0.52];   // 形の内側に収まる大きさ（切り抜かなくてよい）
  });
  if (detail) {
    ctx.fillStyle = fxMulHex(pal[0], ks); fxChainPath(ctx, shade(upper.slice(0, 4)), 0); ctx.fill();
    ctx.fillStyle = fxMulHex(pal[2], near ? 0.7 : 0.5); fxChainPath(ctx, shade(lower), 0); ctx.fill();
  }
  // 蹄（蹄冠に明るい帯）
  const hp = fxHoofPts(g, fh, st.toe, st.hw, FX_HOOF.pts), bp = fxHoofPts(g, fh, st.toe, st.hw, FX_HOOF.band);
  ctx.beginPath(); hp.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath();
  if (detail) { ctx.lineJoin = 'round'; ctx.lineWidth = ow * 2; ctx.strokeStyle = '#1d1a18'; ctx.stroke(); }
  ctx.fillStyle = near ? '#77716a' : '#55504b'; ctx.fill();
  if (!detail) return;
  ctx.beginPath(); bp.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fillStyle = near ? '#cfc9bf' : '#8e8880'; ctx.fill();
}

// マスクの濃さで「色を掛けた絵」と「いまの絵」を混ぜる（マスクの縁が柔らかくても、色を掛けない灰色が透けて見えないように）
// base（灰色の下絵）× drawFill の色 を mask の濃さぶん、cv のその所と入れ替える
function fxTintLerp(cv, base, mask, drawFill, lift = 0) {
  if (!mask) return;
  const w = cv.width, h = cv.height, mk = (k) => { const c = FX_PT[k] || (FX_PT[k] = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); return [c, x]; };
  const [pc, px] = mk('pat'); drawFill(px, w, h);
  const [tc, tx] = mk('tmp');
  tx.drawImage(base, 0, 0); tx.globalCompositeOperation = 'multiply'; tx.drawImage(pc, 0, 0);
  if (lift > 0) { tx.globalCompositeOperation = 'screen'; tx.fillStyle = `rgba(255,255,255,${lift})`; tx.fillRect(0, 0, w, h); }
  tx.globalCompositeOperation = 'destination-in'; tx.drawImage(base, 0, 0); tx.drawImage(mask, 0, 0);
  const cx = cv.getContext('2d'); cx.globalCompositeOperation = 'destination-out'; cx.drawImage(mask, 0, 0);
  cx.globalCompositeOperation = 'lighter'; cx.drawImage(tc, 0, 0); cx.globalCompositeOperation = 'source-over';
}

// 重ならない部品のマスク（清書した騎手の勝負服・帽子・肌など）に、まとめて色を掛ける: マスクを足し合わせた分の元の絵を一度に抜き、部品ごとに色を掛けた絵を足す。
// fxTintLerp を部品の順に使うと、2つの部品の境（縮めた絵で両方のマスクが半分ずつの所）に元の灰色が 1/4 ほど残り、黒い勝負服に白い点線が出た
// parts: [[マスク, 色を塗る関数, lift], …]
function fxTintParts(cv, base, parts) {
  if (!parts.length) return;
  const w = cv.width, h = cv.height, mk = (k) => { const c = FX_PT[k] || (FX_PT[k] = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); return [c, x]; };
  const [uc, ux] = mk('uni'); ux.globalCompositeOperation = 'lighter'; for (const [m] of parts) ux.drawImage(m, 0, 0);
  const cx = cv.getContext('2d'); cx.globalCompositeOperation = 'destination-out'; cx.drawImage(uc, 0, 0); cx.globalCompositeOperation = 'source-over';
  for (const [m, drawFill, lift] of parts) {
    const [pc, px] = mk('pat'); drawFill(px, w, h);
    const [tc, tx] = mk('tmp');
    tx.drawImage(base, 0, 0); tx.globalCompositeOperation = 'multiply'; tx.drawImage(pc, 0, 0);
    if (lift > 0) { tx.globalCompositeOperation = 'screen'; tx.fillStyle = `rgba(255,255,255,${lift})`; tx.fillRect(0, 0, w, h); }
    tx.globalCompositeOperation = 'destination-in'; tx.drawImage(base, 0, 0); tx.drawImage(m, 0, 0);
    cx.globalCompositeOperation = 'lighter'; cx.drawImage(tc, 0, 0); cx.globalCompositeOperation = 'source-over';
  }
}

// 毛色ごと（と流星のあるなし）に、胴・首・尾の絵に色を焼く。流星は首の毛色マスクの中だけ（鼻革の上には塗らない）
function fxPartsBaked(coat, blaze) {
  const key = (coat || '鹿毛') + (blaze ? '|b' : '');
  let hit = FX_PT.cache.get(key);
  if (hit) return hit;
  const cz = coat || '鹿毛', pal = fxPal(cz), dark = cz === '青毛' || cz === '青鹿毛';
  const bodyHex = cz === '白毛' ? '#F8F6F0' : pal[0], maneHex = cz === '白毛' ? '#E6E3DA' : pal[1], lift = dark ? 0.08 : 0.03;
  const solid = hex => (c, w, h2) => { c.fillStyle = hex; c.fillRect(0, 0, w, h2); };
  hit = {};
  for (const part of ['body', 'neck', 'tail']) {
    const img = FX_PT.imgs[part]; if (!img) continue;
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
    if (cz === 'guide') { hit[part] = cv; continue; }   // 下絵用: 色を掛けない灰色のまま
    if (FX_PT.imgs[part + '_coat']) fxTintLerp(cv, img, FX_PT.imgs[part + '_coat'], solid(bodyHex), lift);
    if (FX_PT.imgs[part + '_mane']) fxTintLerp(cv, img, FX_PT.imgs[part + '_mane'], solid(maneHex), dark ? 0.06 : 0.02);
    if (part === 'neck' && blaze && FX_PARTS.pt.blaze && FX_PT.imgs.neck_coat) {
      const o = FX_PARTS.pt.neckOrigin || [0, 0], mk = document.createElement('canvas'); mk.width = cv.width; mk.height = cv.height;
      const mc = mk.getContext('2d'); mc.fillStyle = '#fff'; mc.beginPath(); FX_PARTS.pt.blaze.forEach(([px, py], i) => i ? mc.lineTo(px - o[0], py - o[1]) : mc.moveTo(px - o[0], py - o[1])); mc.closePath(); mc.fill();
      mc.globalCompositeOperation = 'destination-in'; mc.drawImage(FX_PT.imgs.neck_coat, 0, 0);
      fxTintLerp(cv, img, mk, solid('#F5F2EB'), 0.05);
    }
    hit[part] = cv;
  }
  if (FX_PT.cache.size >= 16) FX_PT.cache.delete(FX_PT.cache.keys().next().value);
  FX_PT.cache.set(key, hit);
  return hit;
}

// ---- 騎手（js/data/jockey-parts.js の FX_JOCKEY）----
const FX_JK = { imgs: {}, ready: false, n: 0, cache: new Map() };
// 鐙（足の点）の、鞍の点からの位置（m。前へ、下へ）
const FX_JK_IRON = [0.18, 0.45];
// ムチを振る腕の付け根（姿勢 0 の絵の px。手前の肩）と、手の行き先（肩からの m: 振り上げ・打つ所）
const FX_JK_SHOULDER = [104, 72], FX_JK_WHIP_UP = [-0.15, -0.30], FX_JK_WHIP_DOWN = [-0.38, 0.10];
function fxJockeyInit() {
  if (typeof FX_JOCKEY !== 'object' || !FX_JOCKEY) return;
  const keys = Object.keys(FX_JOCKEY.imgs || {});
  FX_JK.n = keys.length;
  for (const k of keys) {
    fxLoadImg(FX_JOCKEY.imgs[k], im => { FX_JK.imgs[k] = im; if (--FX_JK.n === 0) FX_JK.ready = true; }, () => { FX_JK.n = -1; });
  }
}
// 勝負服・枠ごとに色を焼く。柄は各コマの胴の四隅（torso）に沿わせる: x が背骨の向き（腰→肩）、y が胴を横切る向き
function fxJockeyBaked(h) {
  const sk = h.silk || { c1: 0, c2: 1, p: 0 }, key = `${h.waku | 0}|${sk.c1}_${sk.c2}_${sk.p}`;
  let hit = FX_JK.cache.get(key);
  if (hit) { FX_JK.cache.delete(key); FX_JK.cache.set(key, hit); return hit; }
  const J = FX_JOCKEY, img = FX_JK.imgs.sheet, w = img.naturalWidth, hh = img.naturalHeight;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  const solid = hex => (c, w2, h2) => { c.fillStyle = hex; c.fillRect(0, 0, w2, h2); };
  const silk = (c) => {
    J.pt.forEach((p, i) => {
      const [a, b, , d] = p.torso, ox = i * J.fw;
      c.save(); c.beginPath(); c.rect(ox, 0, J.fw, J.fh); c.clip();
      c.fillStyle = fxSilk(sk, 1); c.fillRect(ox, 0, J.fw, J.fh);
      // 単位の四角 (0,0)-(1,1) を、腰 a → 肩 b（x）、腰 a → 胸の腰 d（y）へ
      c.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], ox + a[0], a[1]);
      fxSilkPat(c, sk, -0.25, -0.2, 1.3, 1.2);
      c.restore();
    });
  };
  fxTintLerp(cv, img, FX_JK.imgs.silk_torso, silk, 0.02);
  fxTintLerp(cv, img, FX_JK.imgs.silk_sleeve, solid(sk.p === 0 ? fxSilk(sk, 2) : fxSilk(sk, 1)), 0.02);
  if ((h.waku | 0) !== 1 && FX_JK.imgs.cap) fxTintLerp(cv, img, FX_JK.imgs.cap, solid(fxCap(h.waku)[0]), 0.02);
  if (FX_JK.imgs.skin) fxTintLerp(cv, img, FX_JK.imgs.skin, solid('#E2B990'), 0);
  if (FX_JK.imgs.gloves) fxTintLerp(cv, img, FX_JK.imgs.gloves, solid('#F2F0EA'), 0);
  if (FX_JK.imgs.boots) fxTintLerp(cv, img, FX_JK.imgs.boots, solid('#151515'), 0.04);
  if (FX_JK.cache.size >= 40) FX_JK.cache.delete(FX_JK.cache.keys().next().value);
  FX_JK.cache.set(key, cv);
  return cv;
}
// 姿勢: 0 ふつう、1 追う（手を戻す）、2 追う（手を伸ばす）、3 掛かり。追うときは 1 と 2 を混ぜ、首が下がって前へ出る時（前脚が着いている後半）に 2 へ寄せる
// 戻すのは [姿勢A, 姿勢B, B の割合]
// 追うときは、首が上がる間（完歩の 0.75〜0.25）は手を戻した絵、首が下がる間（0.25〜0.75。首がいちばん下がるのは 0.5）は手を伸ばした絵を止めて見せ、
// 入れ替わる所の前後 0.02 完歩だけ混ぜる（ずっと混ぜると、2つの絵が透けて重なり、帽子や腕が二重に見える）。strike: ムチを振る完歩（ムチを持たない姿勢 0）
function fxJockeyPose(c, push, fight, strike = false) {
  if (fight > 0.35) return [3, 3, 0];
  if (strike) return [0, 0, 0];
  if (push > 0.35) return [1, 2, fxStep(0.23, 0.27, c) * (1 - fxStep(0.73, 0.77, c))];
  return [0, 0, 0];
}
// ムチを振る完歩か: 強く追う（0.6 より上）ときに 2完歩に1回（馬ごとにずらす）、完歩の 0〜0.75 のあいだ（そのあとは手を戻した絵につながる）。ph はつながった完歩（0, 1, 2, …）
const fxWhipStrike = (ph, push, fight, h) => push > 0.6 && fight <= 0.35 && ((Math.floor(ph) + (hashU('whip', h.nm0 || h.nm) < 0.5 ? 0 : 1)) % 2 === 0) && (((ph % 1) + 1) % 1) < 0.75;
// ムチの向き（後ろ向きを 0 とし、上へ回すとプラス。度）: 持った向き（下向き −57。追う絵に描いたムチと同じ）から振り上げ（0〜0.3 で +60）、
// 腰の横から尻へ打ち下ろし（0.3〜0.4 で −35）、持った向きへ戻す（〜0.75）
function fxWhipAngle(c) {
  if (c < 0.3) return fxLerp(-57, 60, fxSmooth(c / 0.3));
  if (c < 0.4) { const u = (c - 0.3) / 0.1; return fxLerp(60, -35, u * u); }   // 打ち下ろしは加速する
  return fxLerp(-35, -57, fxSmooth((c - 0.4) / 0.35));
}
// ムチの手の通り道（0 手綱の手 → 1 振り上げ: 肩の上・後ろ → 2 打つ所: 腰の横 → 0）と、ムチの長さの伸び（持っているときは追う絵のムチと同じ 0.49m、振るあいだ 0.62m）
const fxWhipHand = c => c < 0.3 ? [0, 1, fxSmooth(c / 0.3)] : c < 0.4 ? [1, 2, ((c - 0.3) / 0.1) ** 2] : [2, 0, fxSmooth((c - 0.4) / 0.35)];
const fxWhipLen = c => 0.49 + 0.13 * fxStep(0, 0.1, c) * (1 - fxStep(0.55, 0.75, c));
// 騎手の1コマ。2つの姿勢を混ぜるときは、別の紙に、割合の大きいほうを透けずに描き、もう一方を薄く（いちばん濃くて半分）上に乗せる
// （両方を薄くして足すと、重ならない所が透けて後ろの馬が見え、帽子や腕が二重に浮く）
function fxJockeyCell(sheet, scale, a, b, w) {
  const J = FX_JOCKEY, [src, f] = fxMip(sheet, scale), fw = J.fw * f, fh = J.fh * src.height / sheet.height;
  if (a === b || w < 0.02 || w > 0.98) { const i = w > 0.98 ? b : a; return [src, i * fw, 0, fw, fh]; }
  const c = FX_JK.blend || (FX_JK.blend = document.createElement('canvas')), W = Math.ceil(fw), H = Math.ceil(fh);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d'), [base, top] = w < 0.5 ? [a, b] : [b, a];
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
  x.drawImage(src, base * fw, 0, fw, fh, 0, 0, fw, fh);
  x.globalAlpha = Math.min(w, 1 - w); x.drawImage(src, top * fw, 0, fw, fh, 0, 0, fw, fh);
  x.globalAlpha = 1;
  return [c, 0, 0, fw, fh];
}

// ---- 全部の脚と胴の動き（描くのと、確かめるのとで同じものを使う）----
// 速さ 0.3〜0.9m/s で立ち姿と走りを混ぜる（この間は完歩がほとんど進まず、馬もほぼ止まっている）
function fxPartsPose(ph, h, o, wSc) {
  const g = FX_PT.geo, run = o.run ?? 1, fight = o.fight || 0, c = ((ph % 1) + 1) % 1;
  const v = o.v ?? (run >= 1 ? 16.5 : 12 * run), A = fxStep(0.3, 0.9, v), gt = fxPartsGait(v), Lh = gt.L / wSc;
  const rc = fxRaceOf(o), b = fxPartsBody(g, c, A, gt.wr, fight, ph, rc), legs = {};
  for (const leg of FX_LEGS) {
    const st = A > 0 ? fxLegPose(g, leg, c, A, Lh, gt, fight, ph, rc) : null;
    const sd = A < 1 ? fxLegStand(g, b, leg) : null;
    legs[leg] = !sd ? st : !st ? sd : fxLegMix(sd, st, A);
  }
  // 体を使う走り: 手前の太ももの絵は大腿骨（股関節→膝）の振れに、手前の肩の絵は肩甲骨の回りについて回る（絵の継ぎ目が出ない範囲まで）
  if (rc.f) {
    const F = FX_GAIT.flex, P2 = FX_PARTS2.parts, LH = legs.LH, th0 = fxAng(g.h.P0, g.h.E0);
    const rTh = P2.thighN.range, rSh = P2.shoulderN.range;
    b.thigh = clamp(F.thigh * fxWrap(fxAng(LH.P, LH.E) - b.p - b.ls - th0, -Math.PI), fxRad(rTh[0]), fxRad(rTh[1]));
    b.sh = clamp(F.sh * (legs.LF.sl || 0), fxRad(rSh[0]), fxRad(rSh[1]));
  }
  return { g, b, legs, c, A, gt, Lh, rc };
}
// 立ち姿と走りの形を混ぜる（点ごと）
function fxLegMix(a, b, w) {
  const L = (p, q) => [fxLerp(p[0], q[0], w), fxLerp(p[1], q[1], w)], r = { short: Math.max(a.short, b.short), stance: b.stance, hw: fxLerp(a.hw, b.hw, w) };
  for (const k of ['P', 'E', 'K', 'F', 'Q', 'toe']) r[k] = L(a[k], b[k]);
  return r;
}

// 下絵用の灰色（Gemini の線画と同じ明るい灰色）
const FX_GUIDE_PAL = ['#E6E6E6', '#9A9A9A', '#D2D2D2', '#A8A8A8'];
const fxPartsPal = coat => coat === 'guide' ? FX_GUIDE_PAL : fxPal(coat);

// 胴の絵の置き方（描くのと、鼻先の確かめとで同じものを使う）
function fxPartsPlace(ctx, g, b) {
  const k = g.k, pt = FX_PARTS.pt;
  ctx.translate(b.dx, b.dy); ctx.translate(g.com[0], g.com[1]); ctx.rotate(-b.p); ctx.translate(-g.com[0], -g.com[1]);
  ctx.translate(1.9 - pt.nose[0] * k, -pt.groundY * k); ctx.scale(k, k);
}
function fxPartsNeckPlace(ctx, b) {
  const pt = FX_PARTS.pt;
  ctx.translate(pt.neckBase[0], pt.neckBase[1]); ctx.rotate(-b.nod); ctx.translate(-pt.neckBase[0], -pt.neckBase[1]);
}

// ---- 体を使う走りの7つの部品（FX_PARTS2。下絵とマスク作りの道具が使う。ゲームは読まない）----
// 尾の芯の線: 尾の絵の列ごとの濃さの重心（格子の px）。付け根（pivot）から先へ 6px ごとに区切る
function fxTailLine() {
  if (FX_PT2.tailLine !== undefined) return FX_PT2.tailLine;
  FX_PT2.tailLine = null;
  try {
    const P = FX_PARTS2.parts.tail, im = FX_PT2.imgs.tail, [w, h] = P.size, R = P.pivot, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data;
    const col = []; for (let i = 0; i < w; i++) { let sa = 0, sy = 0; for (let j = 0; j < h; j++) { const a = d[(j * w + i) * 4 + 3]; sa += a; sy += a * j; } col.push(sa > 255 * 2 ? sy / sa + P.origin[1] : null); }
    const i0 = col.findIndex(v => v !== null), xmin = P.origin[0] + Math.max(0, i0);
    const yAt = gx => { let s = 0, n = 0; for (let i = Math.round(gx - P.origin[0]) - 2; i <= Math.round(gx - P.origin[0]) + 2; i++) if (col[i] != null) { s += col[i]; n++; } return n ? s / n : R[1]; };
    const xs = []; for (let gx = R[0]; gx > xmin + 3; gx -= 6) xs.push(gx); xs.push(xmin);
    const C = xs.map((gx, i) => i === 0 ? [R[0], R[1]] : [gx, yAt(gx)]), len = R[0] - xmin;
    // 区切りごとの向き（画面の角度）と、付け根から 4割までの向きの平均（尾の先の巻き上がりをまっすぐにするときの向き）
    const dir = C.slice(0, -1).map((p, i) => Math.atan2(C[i + 1][1] - p[1], C[i + 1][0] - p[0]));
    const near = dir.filter((d, i) => (R[0] - xs[i]) / len <= 0.4), aim = Math.atan2(near.reduce((s2, d) => s2 + Math.sin(d), 0), near.reduce((s2, d) => s2 + Math.cos(d), 0));
    FX_PT2.tailLine = { xs, C, len, dir, aim };
  } catch (e) { FX_PT2.tailLine = null; }
  return FX_PT2.tailLine;
}
// 尾を、芯の線にそって区切りごとに回して描く（付け根から先へ、角度 tail(s) は後ろの胴に対して。s = 0 付け根〜1 先）。
// put(x, y): 尾の絵（またはマスク）を、その時の変換の (x, y) に描く
function fxTailDraw(ctx, put, tail) {
  const P = FX_PARTS2.parts.tail, o = P.origin, L = fxTailLine();
  if (!L || !tail) { put(o[0], o[1]); return; }
  // 走っているときは、絵の尾の先の巻き上がりを付け根の向きへまっすぐにする（ジャパンカップの直線の映像で、尾は後ろへまっすぐ長くなびく）
  const k = FX_GAIT.flex.tail.straight || 0, wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
  let J = L.C[0];
  for (let i = 0; i < L.xs.length - 1; i++) {
    const x0 = L.xs[i], x1 = L.xs[i + 1], th = tail((L.xs[0] - (x0 + x1) / 2) / L.len) + k * wrapPi(L.dir[i] - L.aim), C0 = L.C[i], C1 = L.C[i + 1];
    ctx.save(); ctx.translate(J[0], J[1]); ctx.rotate(-th); ctx.translate(-C0[0], -C0[1]);
    const right = i === 0 ? o[0] + P.size[0] + 2 : x0 + 0.7, left = i === L.xs.length - 2 ? o[0] - 2 : x1 - 0.7;
    ctx.beginPath(); ctx.rect(left, o[1] - 4, right - left, P.size[1] + 8); ctx.clip();
    put(o[0], o[1]);
    ctx.restore();
    J = fxAdd(J, fxRot([C1[0] - C0[0], C1[1] - C0[1]], [0, 0], -th));
  }
}
// 7つの部品を、胴の絵の格子（fxPartsPlace のあと）に描く。img(k) は部品 k の絵（下絵は灰色の絵、マスク作りはマスク）。
// under(k): マスクを描くとき、その部品の絵（形）。先にその形で下のマスクを消してから描く（手前の部品が隠す所に、奥の部品のマスクが残らないように。
// 前の胴の白いゼッケンの下に、後ろの胴の毛色マスクが残って、ゼッケンが毛色になる）。戻すのは、手前の太ももと肩の絵を置いた変換（脚の付け根の帯に使う）
function fxParts2Draw(ctx, b, img, under = null) {
  const P2 = FX_PARTS2.parts, at = (pv, a) => { if (!a) return; ctx.translate(pv[0], pv[1]); ctx.rotate(-a); ctx.translate(-pv[0], -pv[1]); };
  const paint = k => (x, y) => {
    const im = img(k), cut = under && under(k);
    if (cut) { const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(cut, x, y); ctx.globalCompositeOperation = op; }
    if (im) ctx.drawImage(im, x, y);
  };
  const put = k => paint(k)(P2[k].origin[0], P2[k].origin[1]), out = {};
  ctx.save(); at(P2.trunkB.pivot, b.ls); fxTailDraw(ctx, paint('tail'), b.tail); ctx.restore();
  ctx.save(); at(P2.trunkB.pivot, b.ls); put('trunkB'); ctx.restore();
  ctx.save(); at(P2.neck.pivot, b.nod); put('neck'); at(P2.head.pivot, b.head); put('head'); ctx.restore();
  put('trunkF');
  ctx.save(); at(P2.trunkB.pivot, b.ls); at(P2.thighN.pivot, b.thigh || 0); put('thighN'); out.thighN = ctx.getTransform(); ctx.restore();
  ctx.save(); at(P2.shoulderN.pivot, b.sh || 0); put('shoulderN'); out.shoulderN = ctx.getTransform(); ctx.restore();
  return out;
}

// ---- 清書コマ（js/data/horse-frames.js の FX_HFRAMES。Gemini が下絵を清書したもの）----
// 全力（race。なければ1回目の gallop）・追う（drive）・その逆手前（raceb・driveb）・駈歩（canter）・掛かり（fight）の各10コマ（完歩の 0, 0.1, …, 0.9）と立ち姿（stand）。
// コマは下絵と同じ決まりで、着いた蹄は地面。鼻先は (x, y) の 1.9m 前（胴を止めて描いた race・drive・raceb・driveb は 1.9m + b.nx 前）
let FX_USE_FRAMES = true;
const FX_HF = { imgs: {}, ready: false, n: 0, cache: new Map(), byName: {}, sets: {} };
const FX_HF_LV = { hi: 1, lo: 0.5 };   // 色を焼く大きさ（保存した px/m に対して）。近い馬は hi、遠い馬は lo
// これより遅いときは駈歩のコマ（コマの歩幅と、本当の歩幅の差が小さいほう）。ゴールのあと（ゆっくりに戻る）は 10.5m/s、
// スタート（先行争いで首を下げて出ていく）は 8m/s まで。8〜10.5m/s では全力のコマの歩幅が本当より2割ほど長いが、首の高い駈歩よりよい
const FX_HF_CANTER_V = { after: 10.5, start: 8 };
function fxFramesInit() {
  if (typeof FX_HFRAMES !== 'object' || !FX_HFRAMES) return;
  // コマを組（race・drive・gallop・stand・fight・canter）に分ける。シートの中では組ごとに続いて並んでいる
  FX_HFRAMES.frames.forEach((fr, i) => { FX_HF.byName[fr.name] = i; const set = fr.name.replace(/-\d+$/, ''); (FX_HF.sets[set] || (FX_HF.sets[set] = [])).push(i); });
  // 鼻先を 1.9m 前に合わせて描いたコマ（掛かり・駈歩・立ち姿、2回目までの全力・追う）は、首の上下・前後のぶん胴が前後に動いている（2回目の全力で 13cm）。
  // ゲームでは胴を止めて置く（コマを描いたときの胴のずれ b.dx を戻す）。dx0: 全力の組の平均（全力で鼻先が平均して 1.9m 前に来る）。
  // 胴を止めて描いたコマ（3回目の全力・追うとその逆手前）は、組の中で b.dx が同じ（全力の組なら dx0 と同じで、動かさない）
  const run = FX_HF.sets.race || FX_HF.sets.gallop || [];
  FX_HF.dx0 = run.length ? run.reduce((a, i) => a + FX_HFRAMES.frames[i].b.dx, 0) / run.length : 0;
  // 使うのは、元の絵と3つのマスク（毛色・たてがみ・脚先）がそろい、全力の10コマ（race か gallop）と立ち姿があるときだけ。足りなければコードの脚で描く
  const need = ['base', 'coat', 'mane', 'points'], keys = Object.keys(FX_HFRAMES.imgs || {});
  if (need.some(k => !keys.includes(k)) || Math.max((FX_HF.sets.race || []).length, (FX_HF.sets.gallop || []).length) < 10 || !FX_HF.sets.stand) return;
  FX_HF.n = keys.length;
  for (const k of keys) {
    fxLoadImg(FX_HFRAMES.imgs[k], im => { FX_HF.imgs[k] = im; if (--FX_HF.n === 0) FX_HF.ready = true; }, () => { FX_HF.n = -1; }, true);
  }
}
// 色を焼いた絵の画素の合計の上限（縮めた絵も入れて。約 88MB）。全力の10コマは hi で 117万・lo で 29万画素。超えたら古いものから捨てる
const FX_HF_BUDGET = 22e6;
FX_HF.px = 0; FX_HF.queue = []; FX_HF.idle = false; FX_HF.idleAt = null;
const fxSheetPx = (W, H) => Math.round(W * H * 4 / 3);
// 古いものから捨てて、あと need 画素入るようにする。keep ミリ秒のあいだに使った絵は捨てない（入らなければ false）
function fxFramesRoom(need, keep) {
  const now = performance.now();
  for (const [k0, c0] of FX_HF.cache) {
    if (FX_HF.px + need <= FX_HF_BUDGET) break;
    if (now - c0.__t < keep) return false;   // ここから先は、もっと新しく使った絵
    FX_HF.cache.delete(k0); FX_HF.px -= c0.__px;
  }
  return FX_HF.px + need <= FX_HF_BUDGET;
}
// 毛色・流星・組・大きさごとに色を焼く（使う組と大きさの分だけ）。pre: 先に焼いておくだけ（2秒のあいだに使った絵を捨てないと入らないときは焼かない）
function fxFramesBaked(coat, blaze, set, lv, pre = false) {
  const cz = coatBase(coat), key = `${cz}|${blaze ? 1 : 0}|${set}|${lv}`;   // 「栗毛（尾花栗毛）」も「栗毛」と同じ絵
  let hit = FX_HF.cache.get(key);
  if (hit) {
    // 先に焼くときに見つかった絵も、使った絵として新しくする（映像を作るときに、次の毛色を焼くために、いま用意した絵を捨てないように）
    FX_HF.cache.delete(key); FX_HF.cache.set(key, hit); hit.__t = performance.now();
    if (pre) return hit;
    if (!hit.__pf) { hit.__pf = true; fxFramesPrefetch(cz, blaze, set, lv); }   // 先に焼いた絵をはじめて使った: ほかの組も焼いておく
    return hit;
  }
  const M = FX_HFRAMES, I = FX_HF.imgs, ids = FX_HF.sets[set], k = FX_HF_LV[lv], fw = M.fw, fh = M.fh;
  // 1コマの幅・高さは整数に丸め、本当の縮み（kx・ky）を絵に覚えさせる（丸めで鼻先や蹄がずれないように）
  // シートは1行に cols コマ（組は行の頭から続いて並ぶ。at: 組の最初のコマのセル）。cols のない古いシートは1行
  const cw = Math.round(fw * k), W = cw * ids.length, H = Math.round(fh * k), at = M.frames[ids[0]].at ?? ids[0], cols = M.cols || Infinity;
  const sx = (at % cols) * fw, sy = Math.floor(at / cols) * fh, px = fxSheetPx(W, H);
  if (!fxFramesRoom(px, pre ? 2000 : 0)) return null;
  const crop = im => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, fw * ids.length, fh, 0, 0, W, H); return c; };
  const base = crop(I.base), cv = crop(I.base), tmp = [];
  if (cz !== 'guide') {
    const pal = fxPal(cz), dark = cz === '青毛' || cz === '青鹿毛', solid = hex => (c, w, h2) => { c.fillStyle = hex; c.fillRect(0, 0, w, h2); };
    const tint = (im, hex, lift) => { if (!im) return; const m = crop(im); tmp.push(m); fxTintLerp(cv, base, m, solid(hex), lift); };
    tint(I.coat, cz === '白毛' ? '#F8F6F0' : pal[0], dark ? 0.08 : 0.03);
    tint(I.mane, cz === '白毛' ? '#E6E3DA' : pal[1], dark ? 0.06 : 0.02);
    tint(I.points, cz === '白毛' ? '#EAE7DE' : pal[2], dark ? 0.06 : 0.02);
    if (blaze) tint(I.blaze, '#F5F2EB', 0.05);
  }
  for (const c of [base, ...tmp]) c.width = 0;   // 作業用の紙はすぐ手放す
  cv.__kx = cw / fw; cv.__ky = H / fh; cv.__px = px; cv.__t = performance.now(); cv.__pf = !pre;
  FX_HF.px += px;
  FX_HF.cache.set(key, cv);
  if (!pre) fxFramesPrefetch(cz, blaze, set, lv);
  return cv;
}
// ブラウザは canvas に頼んだ描きを、その canvas をはじめて使うときにまとめて塗る。先に焼いた絵は、1画素の紙に写して1回だけ読み、ここで塗らせておく
// （1枚ずつ読むと、そのたびに塗り終わるのを待つ）
const fxFlush = list => { try { const c = FX_HF.sink || (FX_HF.sink = document.createElement('canvas')); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true }); for (const cv of list) x.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); } catch (e) { /* 読めなくても描ける */ } };
// 先に焼いた絵の、遠い馬に使う縮めた絵（scale の大きさまで。fxMip）も作っておく（はじめて描くコマで縮めると、1枚 4ms ほど止まる）。いちばん小さい絵を返す
const fxReady = (cv, scale) => fxMip(cv, scale)[0];
const fxMipFor = lv => lv === 'lo' ? 0.1 : 1;   // lo は 1m が 5〜55px の馬に使うので 1/8 まで縮める。hi は縮めずに使う
// ---- 先に焼く仕事（手のすいた時に1つずつ）----
// FX_PT.warm: 映像を作るときの仕事（出る馬の騎手の色、毛色ごとの立ち姿）。FX_HF.queue: 1つの組を焼いたあと、同じ毛色のほかの走りの組
// まとめて焼くと、そのコマが止まる（18頭の騎手と立ち姿で 0.2 秒ほど）。映像は「上空から」で始まることが多いので、そのあいだに片づく
const fxIdle = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 40);
FX_PT.warm = [];
// idleAt: 仕事が待ち始めた時刻。空きの短い呼び出しで待ち直しても、ここから 400ms たてば進める（120Hz の画面などでは、コマの間の空きがいつも 8ms より短い）
const fxPartsIdle = () => { if (!FX_PT.hold && !FX_HF.idle && (FX_PT.warm.length || FX_HF.queue.length || FX_JF.queue.length)) { FX_HF.idle = true; FX_HF.idleAt ??= performance.now(); fxIdle(fxPartsPump); } };
// 騎手目線を見ているあいだは、横の映像の絵を焼く仕事を止める（on: 止める）。止めるのをやめたら続きを焼く
function fxPartsHold(on) { FX_PT.hold = !!on; if (!on) fxPartsIdle(); }
function fxPartsPump(dl) {
  // 騎手目線を見ているあいだは焼かない（FX_PT.hold。replay.js が見せ方に合わせて付ける。横の絵を焼く1回 20ms ほどの仕事が、騎手目線のコマのあいだに入って重くした）
  if (FX_PT.hold) { FX_HF.idle = false; return; }
  // 次のコマまでの空きが 8ms より短ければ、次の空きを待つ（待ち始めてから 400ms たてば、空きが短くても進める）
  if (dl && !dl.didTimeout && dl.timeRemaining() < 8 && performance.now() - FX_HF.idleAt < 400) { FX_HF.idle = false; fxPartsIdle(); return; }
  FX_HF.idleAt = null;
  try {
    const w = FX_PT.warm.shift();
    if (w) { const cv = w(); if (cv) fxFlush([cv]); }
    else {
      // 馬の走りの組と、清書した騎手の組を、1つずつ代わりばんこに（ゲートを出た駈歩の馬が 8m/s を超えると追う・ふつうの騎手を使う）
      const jfFirst = FX_HF.alt = !FX_HF.alt, q = jfFirst && FX_JF.queue.length ? null : FX_HF.queue.shift();
      if (q) { const cv = fxFramesBaked(q[0], q[1], q[2], q[3], true); if (cv) fxFlush([fxReady(cv, fxMipFor(q[3]))]); else FX_HF.queue.length = 0; }   // 焼けなければ空きがない
      else { const j = FX_JF.queue.shift(); if (j) { const cv = fxJFramesBaked(j[0], j[1], j[2], true); if (cv) fxFlush([fxReady(cv, fxMipFor(j[2]))]); else FX_JF.queue.length = 0; } }   // 騎手の組
    }
  } finally { FX_HF.idle = false; fxPartsIdle(); }   // 1つの仕事で失敗しても、残りの仕事は続ける
}
// 1つの組を焼いたら、同じ毛色・流星・大きさの、ほかの走りの組も焼いておく（ゲートが開いた・速さが変わったときに止まらないように）。掛かりの組は使うときだけ
// 焼くのはレースで使う順（ゲートを出て駈歩 → 先行争いの追う → 道中の全力。直線に入るまでは逆手前 → 直線の全力・追う）。
// 映像を作ってからゲートが開くまでに片づかないとき（遅い機械など）も、先に使う組からそろう
function fxFramesPrefetch(cz, blaze, set, lv) {
  for (const s of ['canter', 'driveb', 'raceb', fxRunSet(), 'drive', 'stand']) {
    if (s === set || !(s === 'stand' || fxFrameSetFull(s))) continue;
    const key = `${cz}|${blaze ? 1 : 0}|${s}|${lv}`;
    if (!FX_HF.cache.has(key) && !FX_HF.queue.some(q => q[4] === key)) FX_HF.queue.push([cz, blaze, s, lv, key]);
  }
  fxPartsIdle();
}
// 映像を作るとき（fxSide）に、出る馬の騎手の色と、毛色ごとの立ち姿（近い馬・遠い馬の2つの大きさ）を、遠い馬用に縮めた絵まで焼く仕事を積む
// （騎手の絵は 1m が 150px なので、遠い馬では 1/16 まで縮める）。前の映像の残りの仕事は捨てる。立ち姿をはじめて使うと、走りの組も焼く
function fxPartsWarm(mo) {
  FX_PT.warm.length = 0;
  if (!FX_USE_PARTS || !FX_JK.ready || !mo || !mo.R) return;
  // 前の騎手の絵は、清書した騎手が読めないときだけ（立ち姿・駈歩・掛かりの馬も清書した騎手になったので）
  const jfOn = FX_USE_FRAMES && FX_HF.ready && FX_USE_JFRAMES && FX_JF.ready;
  if (!jfOn) for (const h of mo.R) if (h && h.silk) FX_PT.warm.push(() => fxReady(fxJockeyBaked(h), 0.04));
  // ゲートの立ち姿の馬の騎手（抑える）は、横の映像の最初のコマの前に焼く（fxPartsWarmNow。ゲートで十数頭をコマの中で焼かないように）
  if (jfOn && (FX_JF.sets.hold || []).length >= 10) for (const h of mo.R) if (h && h.silk) FX_PT.warm.push(() => { const cv = fxJFramesBaked(h, 'hold', 'lo', true); return cv && fxReady(cv, fxMipFor('lo')); });
  // 清書した騎手は、先行争いの追う・そのあとのふつう・道中の抑えるの組を、遠い馬の大きさで、使う順に（組ごとに全部の馬を）手のすいた時に焼く
  // （ゲートは駈歩の馬で前の騎手の絵なので、横の映像の最初のコマの前には焼かない。直線だけのコースは抑えない。
  //  近い馬の大きさ・抑えるとふつうのあいだの組・直線のムチは、side.js が知らせる次の組を、使う1完歩前〜直線の 60m 手前から焼く。fxJFramesSoon）
  FX_JF.queue.length = 0;
  if (jfOn) for (const set of fxJFWarmSets(mo)) if (set !== 'hold') for (const h of mo.R) if (h && h.silk) FX_JF.queue.push([h, set, 'lo', fxJFKey(h, set, 'lo')]);
  if (FX_USE_FRAMES && FX_HF.ready) {
    const seen = new Set();
    for (const h of mo.R) {
      if (!h) continue;
      const blaze = fxBlaze(h), k = coatBase(h.coat) + blaze;
      if (seen.has(k)) continue;
      seen.add(k);
      for (const lv of ['lo', 'hi']) FX_PT.warm.push(() => { const cv = fxFramesBaked(h.coat, blaze, 'stand', lv, true); return cv && fxReady(cv, fxMipFor(lv)); });
    }
  }
  fxPartsIdle();
}
// 横の映像を描く前に、残っている映像を作るときの仕事をまとめて片づけ、1回で塗らせる（「横から」で始まったとき・すぐ切り替えたとき）
function fxPartsWarmNow() {
  if (!FX_PT.warm.length) return;
  const done = [];
  while (FX_PT.warm.length) { const cv = FX_PT.warm.shift()(); if (cv) done.push(cv); }
  fxFlush(done);
}
// 時点 c のコマ: 止まっているときは立ち姿、掛かりは掛かりの組、遅いときは駈歩の組、追っているときは追うの組、ほかは全力の組
// 掛かり・駈歩・追うの組は 10コマそろってから使う（一部だけだと、完歩の途中で首や脚の形が入れ替わってちらつく）
const fxFrameSetFull = set => (FX_HF.sets[set] || []).length >= 10;
// 全力の組: 首を下げた競走の構え（race）があればそれ、なければ1回目の gallop
const fxRunSet = () => fxFrameSetFull('race') ? 'race' : 'gallop';
// コマ k は完歩の k/10 で描いたので、いちばん近いコマを選ぶ（切り捨てだと平均 0.05 完歩遅れる）
// push: 追う度合い（0.35 より上で追うの組）。done: ゴールのあと（ゆっくりに戻るとき。駈歩にする速さが違う）
// lead: 手前（1 ＝ 手前の前脚が先に出る。見ている側＝外の脚。-1 ＝ 逆手前、内の脚が先。逆手前の組 raceb・driveb がそろっていれば）。
// tired: バテている（直線で脚が鈍った馬は、追っていても首の低い「追う」の組にせず、首の高い全力の組。ジャパンカップの直線の映像で、離されていく馬は首が 20〜25度上がっていた）
function fxFramePick(c, A, fight, v, push = 0, done = false, lead = 1, tired = false) {
  if (A < 0.5) return 'stand';
  const i = String(Math.round(c * 10) % 10).padStart(2, '0');
  let set = fight > 0.35 && fxFrameSetFull('fight') ? 'fight'
    : v < (done ? FX_HF_CANTER_V.after : FX_HF_CANTER_V.start) && fxFrameSetFull('canter') ? 'canter'
    : push > 0.35 && !tired && fxFrameSetFull('drive') ? 'drive' : fxRunSet();
  if (lead < 0 && (set === 'race' || set === 'drive') && fxFrameSetFull(set + 'b')) set += 'b';
  return set + '-' + i;
}

// ---- 清書した騎手のコマ（js/data/jockey-frames.js の FX_JFRAMES。Gemini が騎手の下絵 tools/jockey-guide-export.html を清書したもの）----
// 組: ride（ふつう）・push（追う）・whip（ムチを打つ完歩）・hold（道中で抑える。上体を起こした前の絵）・hold3・hold2・hold1（抑えるとふつうのあいだ。
// 抑える度合い 3/4・2/4・1/4 で上体を 3.5・7・10.5度伏せる。1完歩ずつ使う）の各10コマ。
// 馬のコマと同じ時点（完歩の 0, 0.1, …）で描き、騎手が馬の上で動く分（膝で揺れを吸う腰・追うときの押し出し・ムチ）は絵に描いてある。
// 全力・追うのコマ（race・drive とその逆手前）の馬に、同じ番号のコマを、その組の馬の1完歩の鞍の平均に置く。
// 駈歩・掛かり・立ち姿の馬と、コードの脚の馬（コマが読めないとき）は、いまの騎手の絵（FX_JOCKEY）
let FX_USE_JFRAMES = true;
const FX_JF = { imgs: {}, ready: false, n: 0, cache: new Map(), byName: {}, sets: {}, q: {}, px: 0, queue: [] };
const FX_JF_LV = { hi: 1, lo: 0.5 };   // 色を焼く大きさ（保存した 150px/m に対して）。1m が lo の 75px より大きい馬は hi（それまでは lo を縮めて使う。hi を半分に縮めても lo と同じ細かさ）
// 色を焼いた絵の画素の合計の上限（縮めた絵も入れて。約 48MB）。1組10コマは hi で 64万・lo で 16万画素（18頭の push・ride・hold の lo で 870万）。
// 先に焼くのは、映像を作るときの3つの組と、side.js が知らせる次の組だけ（全部の組を先に焼くと 18頭で上限を超え、使う前の組を捨てて、コマの中で焼き直していた）。
// 入らなければ、いちばん長く使っていない組から捨てる（スタートのあと、使い終わった追う・まだ使っていない抑えるなど。要るときにまた焼く）
const FX_JF_BUDGET = 12e6;
// 映像を作るときに焼く組（使う順。直線だけのコースは抑えない）
// ゲートの立ち姿の馬は抑えるの騎手（2026年12月から）なので、抑えるを先に。直線だけのコースも、ゲートでは抑えるを使う
const fxJFWarmSets = mo => ['hold', 'push', 'ride'].filter(s => (FX_JF.sets[s] || []).length >= 10);
function fxJFramesInit() {
  if (typeof FX_JFRAMES !== 'object' || !FX_JFRAMES) return;
  FX_JFRAMES.frames.forEach((fr, i) => { FX_JF.byName[fr.name] = i; const set = fr.name.replace(/-\d+$/, ''); (FX_JF.sets[set] || (FX_JF.sets[set] = [])).push(i); });
  // 使うのは、元の絵と6つのマスクがそろい、ふつうと追うの10コマがあるときだけ（ムチの組がなければ、打つ完歩も追うのコマ）
  const need = ['base', 'silk_torso', 'silk_sleeve', 'cap', 'skin', 'gloves', 'boots'], keys = Object.keys(FX_JFRAMES.imgs || {});
  if (need.some(k => !keys.includes(k)) || (FX_JF.sets.ride || []).length < 10 || (FX_JF.sets.push || []).length < 10) return;
  FX_JF.n = keys.length;
  for (const k of keys) fxLoadImg(FX_JFRAMES.imgs[k], im => { FX_JF.imgs[k] = im; if (--FX_JF.n === 0) FX_JF.ready = true; }, () => { FX_JF.n = -1; });
}
const fxJFKey = (h, set, lv) => { const sk = h.silk || { c1: 0, c2: 1, p: 0 }; return `${h.waku | 0}|${sk.c1}_${sk.c2}_${sk.p}|${set}|${lv}`; };
// 古いものから捨てて、あと need 画素入るようにする（fxFramesRoom と同じ。keep ミリ秒のあいだに使った絵は捨てない）
function fxJFramesRoom(need, keep) {
  const now = performance.now();
  for (const [k0, c0] of FX_JF.cache) {
    if (FX_JF.px + need <= FX_JF_BUDGET) break;
    if (now - c0.__t < keep) return false;
    FX_JF.cache.delete(k0); FX_JF.px -= c0.__px;
  }
  return FX_JF.px + need <= FX_JF_BUDGET;
}
// 勝負服・枠・組・大きさごとに色を焼く（いまの騎手の絵の fxJockeyBaked と同じ色の掛け方。柄は各コマの胴の四隅 torso に沿わせる）
function fxJFramesBaked(h, set, lv, pre = false) {
  const key = fxJFKey(h, set, lv);
  let hit = FX_JF.cache.get(key);
  if (hit) { FX_JF.cache.delete(key); FX_JF.cache.set(key, hit); hit.__t = performance.now(); return hit; }
  const M = FX_JFRAMES, I = FX_JF.imgs, ids = FX_JF.sets[set], k = FX_JF_LV[lv], fw = M.fw, fh = M.fh, sk = h.silk || { c1: 0, c2: 1, p: 0 };
  const cw = Math.round(fw * k), W = cw * ids.length, H = Math.round(fh * k), at = M.frames[ids[0]].at, cols = M.cols || Infinity;
  const sx = (at % cols) * fw, sy = Math.floor(at / cols) * fh, px = fxSheetPx(W, H), kx = cw / fw, ky = H / fh;
  if (!fxJFramesRoom(px, pre ? 2000 : 0)) return null;
  const crop = im => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, fw * ids.length, fh, 0, 0, W, H); return c; };
  const base = crop(I.base), cv = crop(I.base), tmp = [], parts = [];
  const solid = hex => (c, w, h2) => { c.fillStyle = hex; c.fillRect(0, 0, w, h2); };
  const tint = (im, fill, lift) => { if (im) parts.push([crop(im), fill, lift]); };
  const silk = c => ids.forEach((id, j) => {
    const t = M.frames[id].torso, P = p => [j * cw + p[0] * kx, p[1] * ky], a = P(t[0]), b = P(t[1]), d = P(t[3]);
    c.save(); c.beginPath(); c.rect(j * cw, 0, cw, H); c.clip();
    c.fillStyle = fxSilk(sk, 1); c.fillRect(j * cw, 0, cw, H);
    c.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);   // 単位の四角を、腰の背 a → 肩の背 b（x）、腰の背 a → 腰の胸 d（y）へ
    fxSilkPat(c, sk, -0.25, -0.2, 1.3, 1.2);
    c.restore();
  });
  tint(I.silk_torso, silk, 0.02);
  tint(I.silk_sleeve, solid(sk.p === 0 ? fxSilk(sk, 2) : fxSilk(sk, 1)), 0.02);
  if ((h.waku | 0) !== 1) tint(I.cap, solid(fxCap(h.waku)[0]), 0.02);
  tint(I.skin, solid('#E2B990'), 0);
  tint(I.gloves, solid('#F2F0EA'), 0);
  tint(I.boots, solid('#151515'), 0.04);
  fxTintParts(cv, base, parts);
  for (const c of [base, ...tmp, ...parts.map(p => p[0])]) c.width = 0;
  cv.__kx = kx; cv.__ky = ky; cv.__px = px; cv.__t = performance.now();
  FX_JF.px += px; FX_JF.cache.set(key, cv);
  return cv;
}
// 抑える度合い（0〜1。0.25 ずつ）の組
const fxJFHoldSet = q => q >= 1 ? 'hold' : q > 0 ? 'hold' + Math.max(1, Math.min(3, Math.round(q * 4))) : 'ride';
// 次に使う組を、同じ騎手・大きさで手のすいた時に焼く（抑えるとふつうのあいだを移る完歩・追い始め・ムチを打つ完歩で、コマの中で焼かないように）。
// o は fxHorseSide の o: holdNext（次の完歩の抑える度合い）、pushSoon（直線の 60m 手前から。追う・ムチ）、push（スタートの先行争いで追っていれば、次はふつう）。
// side.js のほかから描くときはなく、使うときに焼く
function fxJFramesSoon(h, lv, o) {
  const want = [];
  if (o.holdNext != null && fxJFHoldSet(o.holdNext) !== fxJFHoldSet(o.hold || 0)) want.push(fxJFHoldSet(o.holdNext));
  if (o.pushSoon) want.push('push', 'whip');
  else if (o.push > 0.35 && o.holdNext != null) want.push('ride');
  let add = 0;
  for (const s of want) {
    if ((FX_JF.sets[s] || []).length < 10) continue;
    const key = fxJFKey(h, s, lv);
    if (!FX_JF.cache.has(key) && !FX_JF.queue.some(q => q[3] === key)) { FX_JF.queue.push([h, s, lv, key]); add++; }
  }
  if (add) fxPartsIdle();
}
// ムチを打つ完歩か（強く追う 0.6 より上のとき。6完歩のうち3完歩続けて打ち、3完歩あける。馬ごとにずらす。JRA は連続 5回まで・そのあと 2完歩あける）
const FX_JF_WHIP = { cycle: 6, n: 3 };
const fxJockeyStrike = (ph, h) => { const W = FX_JF_WHIP, off = Math.floor(hashU('rwhip', h.nm0 || h.nm || 'x') * W.cycle); return ((Math.floor(ph) + off) % W.cycle + W.cycle) % W.cycle < W.n; };
// 馬のコマ frName に乗せる騎手のコマ（なければ null。いまの騎手の絵にする）。全力の組でも追っていれば（バテた馬）追うのコマ。
// hold: 道中で抑える度合い（0〜1。side.js が完歩ごとに 0.25 ずつ動かす）。追っていなければ 1 は抑える、あいだは hold3・hold2・hold1（上体を1完歩に 3.5度ずつ替える）
// 立ち姿・駈歩・掛かりの馬にも清書した騎手を乗せる（横からは清書の絵だけを出す。2026年12月、ユーザー。前はいまの騎手の絵 FX_JOCKEY）。
// その組の騎手の絵はまだないので、近い組を借りる: 掛かり・立ち姿は抑える（上体を起こして手綱を引く）、駈歩はスタートの先行争いなら追う・ゴールのあとは抑える。
// 置くのは、その馬の組の1完歩の鞍の平均（組ごとに求める）
const FX_JF_ON = { race: 1, raceb: 1, drive: 1, driveb: 1, canter: 1, stand: 1, fight: 1 };
function fxJFramePick(frName, ph, push, fight, h, hold = 0) {
  const hs = frName.replace(/-\d+$/, '');
  if (!FX_JF_ON[hs] || !(FX_HF.sets[hs] || []).length) return null;
  const k = /-\d+$/.test(frName) ? +frName.slice(-2) % 10 : 0, has = s => (FX_JF.sets[s] || []).length >= 10, calm = hs === 'fight' || hs === 'stand' || fight > 0.35;   // 立ち姿は 'stand'（番号なし）
  const pushing = !calm && (hs.startsWith('drive') || push > 0.35);
  const set = calm ? (has('hold') ? 'hold' : 'ride') : pushing && push > 0.6 && has('whip') && fxJockeyStrike(ph, h) ? 'whip' : pushing ? 'push' : hs === 'canter' ? (has('hold') ? 'hold' : 'ride') : has(fxJFHoldSet(hold)) ? fxJFHoldSet(hold) : 'ride';
  const ids = FX_JF.sets[set], id = ids && ids[k];
  if (id == null) return null;
  // 鞍の平均（この ctx の m。胴を止めて置いたコマなので、組の中で横のずれは同じ）
  let Q = FX_JF.q[hs];
  // 鼻先を止めて描いた組（駈歩・掛かり・立ち姿）も、組の平均の鞍に置けばよい（鞍の点はコマの胴のずれ b.dx を含み、ゲームが胴を止めるために戻すぶんと打ち消し合う。
  // 鞍と騎手の前後のずれの幅は 駈歩 5.2cm・掛かり 1.5cm。見直しの案どおり b.dx の差を足すと 10.5cm・13.4cm に増えたので、足さない）
  if (!Q) { const g = FX_PT.geo, hids = FX_HF.sets[hs]; let x = 0, y = 0; for (const j of hids) { const p = fxPartsPt(g, FX_HFRAMES.frames[j].b, g.saddle); x += p[0]; y += p[1]; } Q = FX_JF.q[hs] = [x / hids.length, y / hids.length]; }
  return { set, id, col: k, Q };
}
// 清書した騎手を描く（ctx は馬のコマと同じ m）: 鐙の革 → 向こうの手綱 → 騎手 → 鐙 → 手前の手綱（ムチを打つ 3〜9 は手前の手が手綱を離れる）。焼けなければ false
function fxJFrameDraw(ctx, g, b, jf, dev, h, fight, o = {}) {
  const M = FX_JFRAMES, fr = M.frames[jf.id], lv = dev > M.ppm * FX_JF_LV.lo ? 'hi' : 'lo', sheet = fxJFramesBaked(h, jf.set, lv);
  if (!sheet) return false;
  fxJFramesSoon(h, lv, o);
  const Q = jf.Q, at = p => [Q[0] + (p[0] - M.ax) / M.ppm, Q[1] + (p[1] - M.ay) / M.ppm];
  const bt = fxPartsPt(g, b, g.bit, 'head'), ir = fxPartsPt(g, b, fxAdd(g.saddle, FX_JK_IRON, g.sc)), fl = fxPartsPt(g, b, fxAdd(g.saddle, [0.06, 0.06], g.sc));
  const rein = p => { ctx.strokeStyle = 'rgba(40,30,20,.85)'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo((p[0] + bt[0]) / 2, (p[1] + bt[1]) / 2 + 0.05 * (1 - fight), bt[0], bt[1]); ctx.stroke(); };
  ctx.strokeStyle = '#2b2018'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(fl[0], fl[1]); ctx.lineTo(ir[0] - 0.01, ir[1] - 0.03); ctx.stroke();
  rein(at(fr.far));
  const [im] = fxMip(sheet, dev / (M.ppm * FX_JF_LV[lv])), kx = sheet.__kx * im.width / sheet.width, ky = sheet.__ky * im.height / sheet.height;
  ctx.drawImage(im, jf.col * M.fw * kx, 0, M.fw * kx, M.fh * ky, Q[0] - M.ax / M.ppm, Q[1] - M.ay / M.ppm, M.fw / M.ppm, M.fh / M.ppm);
  ctx.strokeStyle = '#8d8a84'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(ir[0] - 0.05, ir[1] - 0.05); ctx.lineTo(ir[0] - 0.055, ir[1] + 0.01); ctx.lineTo(ir[0] + 0.045, ir[1] + 0.01); ctx.lineTo(ir[0] + 0.04, ir[1] - 0.05); ctx.stroke();
  if (!fr.strike) rein(at(fr.hand));
  return true;
}

// ---- 横から見た馬と騎手（figures.js の fxHorseSide の先頭から呼ぶ）----
// 清書コマがあればそれを、なければ「胴の絵＋コードの脚」を描き、どちらも同じやり方で騎手・手綱・馬番を重ねる
function fxHorseSideParts(ctx, x, y, s, f, ph, h, o = {}) {
  if (!FX_USE_PARTS || !FX_PT.ready || !FX_PT.geo || !FX_JK.ready || s < 7) return false;
  const useFr = FX_USE_FRAMES && FX_HF.ready, wSc = fxWeightScale(h), g = FX_PT.geo, pal = fxPartsPal(h.coat);
  const push = o.push || 0, fight = o.fight || 0, T = Math.PI * 2, ow = 0.012 * g.sc, px = s * wSc;   // px: 1m の画面の px
  let P, b, c, A, frName;
  if (useFr) {
    const run = o.run ?? 1, v = o.v ?? (run >= 1 ? 16.5 : 12 * run);
    c = ((ph % 1) + 1) % 1; frName = fxFramePick(c, fxStep(0.3, 0.9, v), fight, v, push, !!o.done, o.lead, !!o.tired);
    const fr = FX_HFRAMES.frames[FX_HF.byName[frName]];
    b = fr.b; A = fr.A;   // 騎手の上下の補正も、そのコマを描いたときの値で
  } else { P = fxPartsPose(ph, h, o, wSc); b = P.b; c = P.c; A = P.A; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s * f, s);
  if (o.tilt) ctx.rotate(-o.tilt);
  ctx.translate(1.9, 0); ctx.scale(wSc, wSc); ctx.translate(-1.9, 0);   // 体重の倍率は鼻先の真下の地面を中心に
  // 清書コマは胴を止めて置く（首が前後・上下に動き、胴と騎手は揺れない。組が入れ替わっても胴が跳ばない）。
  // o.pin: 鼻先を 1.9m 前に合わせる割合（写真判定は true、横の映像はゴールの前後で 1。0〜1 の間は混ぜる）。コマの鼻先が 1.9m からずれていれば（胴を止めて描いた下絵）、そのぶんも戻す
  if (useFr) { const pin = o.pin === true ? 1 : clamp(+o.pin || 0, 0, 1), dn = b.nx || 0; ctx.translate((1 - pin) * (FX_HF.dx0 - b.dx) - pin * dn, 0); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const mt = ctx.getTransform(), dev = Math.hypot(mt.a, mt.b);   // 1m の、画面の本当の画素（高解像度の画面の倍率も入る）。絵の大きさ選びに使う
  const detail = px >= 24;   // 小さいときは影・蹄の縁を省く
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  if (useFr) {
    // 清書コマ: 組の焼いたシートのそのコマを、(ax, ay) が原点に来るよう m 単位で置く
    const M = FX_HFRAMES, idx = FX_HF.byName[frName], set = frName.replace(/-\d+$/, ''), col = FX_HF.sets[set].indexOf(idx), lv = dev > 55 ? 'hi' : 'lo';
    const blaze = fxBlaze(h);
    const sheet = fxFramesBaked(h.coat, blaze, set, lv), [im] = fxMip(sheet, dev / (M.ppm * FX_HF_LV[lv]));
    const kx = sheet.__kx * im.width / sheet.width, ky = sheet.__ky * im.height / sheet.height;   // 元の 1px が、使う絵で何 px か（縦横べつに）
    ctx.drawImage(im, col * M.fw * kx, 0, M.fw * kx, M.fh * ky, -M.ax / M.ppm, -M.ay / M.ppm, M.fw / M.ppm, M.fh / M.ppm);
  } else {
    const legs = P.legs, blaze = fxBlaze(h), bk = fxPartsBaked(h.coat, blaze);
    // 向こう側の脚 → 手前の脚 →（付け根は胴に隠れる）尾・首・胴
    fxDrawLeg(ctx, g, legs.TH, 'h', false, pal, ow, detail); fxDrawLeg(ctx, g, legs.TF, 'f', false, pal, ow, detail);
    fxDrawLeg(ctx, g, legs.LH, 'h', true, pal, ow, detail); fxDrawLeg(ctx, g, legs.LF, 'f', true, pal, ow, detail);
    const k = g.k, pt = FX_PARTS.pt, bodyScale = dev * k;
    ctx.save(); fxPartsPlace(ctx, g, b);
    const img = (cv, ox, oy) => { const [im] = fxMip(cv, bodyScale); ctx.drawImage(im, ox, oy, cv.width, cv.height); };
    if (P.rc.f) {
      // 体を使う走り: 7つの部品（奥から 尾・後ろの胴・首・頭・前の胴・手前の太もも・手前の肩）。色は掛けない（下絵用）。手前の脚の付け根の帯は、太もも・肩と一緒に動く
      const mt = fxParts2Draw(ctx, b, k => FX_PT2.imgs[k]);
      ctx.restore();
      if (detail) for (const [st, fh, rt, m] of [[legs.LH, 'h', pt.stifleRoot, mt.thighN], [legs.LF, 'f', pt.elbowRoot, mt.shoulderN]]) {
        const pth = new Path2D(); pth.rect(rt[0] - 40, rt[1] - 3.5, 80, 6);
        ctx.save(); const m0 = ctx.getTransform(); ctx.setTransform(m); ctx.clip(pth); ctx.setTransform(m0);
        ctx.fillStyle = fxMulHex(pal[0], 0.86); fxChainPath(ctx, fxLegChains(g, st, fh).upper.slice(0, 3), -0.006); ctx.fill();
        ctx.restore();
      }
    } else {
    if (bk.tail) { const o2 = pt.tailOrigin || [0, 0], tw = Math.sin(T * (c - 0.2)) * fxRad(6) * A; ctx.save(); ctx.translate(pt.tailRoot[0], pt.tailRoot[1]); ctx.rotate(tw); ctx.translate(-pt.tailRoot[0], -pt.tailRoot[1]); img(bk.tail, o2[0], o2[1]); ctx.restore(); }
    if (P.rc.r) {
      // 競走の構え: 首と頭を分けた絵（色は掛けない。下絵用）。頭は項（head の pivot）を中心に、首に乗って回る
      const P2 = FX_PARTS2.parts, nk = P2.neck, hd = P2.head;
      ctx.save(); fxPartsNeckPlace(ctx, b); ctx.drawImage(FX_PT2.imgs.neck, nk.origin[0], nk.origin[1]);
      ctx.translate(hd.pivot[0], hd.pivot[1]); ctx.rotate(-b.head); ctx.translate(-hd.pivot[0], -hd.pivot[1]); ctx.drawImage(FX_PT2.imgs.head, hd.origin[0], hd.origin[1]);
      ctx.restore();
    } else if (bk.neck) { const o2 = pt.neckOrigin || [0, 0]; ctx.save(); fxPartsNeckPlace(ctx, b); img(bk.neck, o2[0], o2[1]); ctx.restore(); }
    img(bk.body, 0, 0);
    // 手前の脚の付け根: 胴の切り口の線（細い帯）だけを、脚の色で上から隠す。帯は胴と一緒に動く
    const band = [[legs.LH, 'h', pt.stifleRoot], [legs.LF, 'f', pt.elbowRoot]].map(([st, fh, rt]) => { const pth = new Path2D(); pth.rect(rt[0] - 40, rt[1] - 3.5, 80, 6); return [st, fh, pth]; });
    const mtx = ctx.getTransform();
    ctx.restore();
    if (detail) for (const [st, fh, pth] of band) {
      ctx.save(); const m0 = ctx.getTransform(); ctx.setTransform(mtx); ctx.clip(pth); ctx.setTransform(m0);
      ctx.fillStyle = fxMulHex(pal[0], 0.86); fxChainPath(ctx, fxLegChains(g, st, fh).upper.slice(0, 3), -0.006); ctx.fill();
      ctx.restore();
    }
    }
  }
  // 馬番（ゼッケンのまん中。騎手の長靴の下になるよう先に、鏡文字にならないよう画面の向きで書く。胴と一緒に少し傾ける）
  if (o.num !== false && s >= 13) {
    const cl = fxPartsPt(g, b, g.cloth);
    ctx.save(); ctx.translate(cl[0], cl[1]); ctx.scale(f / px, 1 / px); ctx.rotate(-b.p * f);
    ctx.font = `700 ${Math.round(0.3 * px)}px ${FONT_BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111';
    ctx.fillText(h.no, 0, 0); ctx.restore();
  }
  if (o.rider === false) { ctx.restore(); return true; }   // 下絵用: 騎手なし
  // 清書した騎手（全力・追うのコマの馬）。焼けないとき（色を焼いた絵の上限）は、いまの騎手の絵
  const jf = useFr && FX_USE_JFRAMES && FX_JF.ready ? fxJFramePick(frName, ph, push, fight, h, o.hold || 0) : null;
  if (jf && fxJFrameDraw(ctx, g, b, jf, dev, h, fight, o)) { ctx.restore(); return true; }
  // いまの騎手の絵: 足を鐙に置く。馬の上下は半分ほどしか伝わらず（騎手は膝で吸う）、傾きも少しだけ
  const strike = fxWhipStrike(ph, push, fight, h);
  const J = FX_JOCKEY, [pa, pb, wb] = fxJockeyPose(c, push, fight, strike), jsc = 1 / J.ppm * g.sc, sheet = fxJockeyBaked(h), bt = fxPartsPt(g, b, g.bit, 'head');
  const foot = J.pt[pa].foot, hand = [fxLerp(J.pt[pa].hand[0], J.pt[pb].hand[0], wb), fxLerp(J.pt[pa].hand[1], J.pt[pb].hand[1], wb)];
  // 追うときは、手を伸ばすのに合わせて体ごと少し前へ（3cm）、前へ傾ける（2度）。2つの絵の切り替わりのあいだも動きが途切れないように
  const sway = push > 0.35 && fight <= 0.35 && !strike ? Math.cos(T * (c - 0.5)) * Math.min(1, (push - 0.35) / 0.25) : 0;
  const ir = fxPartsPt(g, b, fxAdd(g.saddle, FX_JK_IRON, g.sc)), fx = ir[0] + 0.03 * g.sc * sway, fy = ir[1] - (b.dy - A * FX_GAIT.trunk.drop * g.sc) * 0.5, rot = -b.p * 0.35 + fxRad(2) * sway;
  const fl = fxPartsPt(g, b, fxAdd(g.saddle, [0.06, 0.06], g.sc));
  ctx.strokeStyle = '#2b2018'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(fl[0], fl[1]); ctx.lineTo(fx - 0.01, fy - 0.03); ctx.stroke();
  ctx.save(); ctx.translate(fx, fy); ctx.rotate(rot); ctx.scale(jsc, jsc);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'low';
  const [src, sx, sy, sw, sh] = fxJockeyCell(sheet, dev * jsc, pa, pb, wb);
  ctx.drawImage(src, sx, sy, sw, sh, -foot[0], -foot[1], J.fw, J.fh);
  ctx.restore();
  ctx.strokeStyle = '#8d8a84'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(fx - 0.05, fy - 0.05); ctx.lineTo(fx - 0.055, fy + 0.01); ctx.lineTo(fx + 0.045, fy + 0.01); ctx.lineTo(fx + 0.04, fy - 0.05); ctx.stroke();
  // 手綱: はみから騎手の手へ（掛かりのときは張る）
  const hr = fxRot(fxAdd([fx, fy], [hand[0] - foot[0], hand[1] - foot[1]], jsc), [fx, fy], rot);
  ctx.strokeStyle = 'rgba(40,30,20,.85)'; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(hr[0], hr[1]);
  ctx.quadraticCurveTo((hr[0] + bt[0]) / 2, (hr[1] + bt[1]) / 2 + 0.05 * (1 - fight), bt[0], bt[1]); ctx.stroke();
  // ムチ: 追う絵（姿勢 1・2）は下向きに持ったムチが描いてある。振る完歩は、ムチのない姿勢 0 にして、手前の手が手綱を離れ、
  // 肩の上へ振り上げてから、腰の横で尻へ打ち下ろし（ムチの先が尻の上に届く）、手綱へ戻す。手が離れているあいだは、肩から手まで腕（勝負服の袖の色）を描く。
  // 打ち下ろすあいだは、少し前の向きの薄い線を2本残す（速く振った筋）
  if (strike) {
    const sp = q => fxRot(fxAdd([fx, fy], [q[0] - foot[0], q[1] - foot[1]], jsc), [fx, fy], rot);   // 騎手の絵の px → 馬の m
    const sh = sp(FX_JK_SHOULDER), at = [hr, fxAdd(sh, FX_JK_WHIP_UP, g.sc), fxAdd(sh, FX_JK_WHIP_DOWN, g.sc)];
    const handAt = cc => { const [i, j, u] = fxWhipHand(cc); return [fxLerp(at[i][0], at[j][0], u), fxLerp(at[i][1], at[j][1], u)]; };
    const line = (cc, alpha) => { const p = handAt(cc), a = fxRad(fxWhipAngle(cc)), L = fxWhipLen(cc) * g.sc; ctx.globalAlpha = alpha; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - L * Math.cos(a), p[1] - L * Math.sin(a)); ctx.stroke(); };
    ctx.strokeStyle = '#2A2A2A'; ctx.lineWidth = 0.022; ctx.lineCap = 'round';
    if (c >= 0.3 && c < 0.42) { line(Math.max(0.3, c - 0.03), 0.18); line(Math.max(0.3, c - 0.015), 0.35); }
    line(c, 1); ctx.globalAlpha = 1;
    const p = handAt(c);
    if (fxDist(p, hr) > 0.05 * g.sc) {
      const sk = h.silk || { c1: 0, c2: 1, p: 0 };
      ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 0.075 * g.sc; ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      ctx.strokeStyle = sk.p === 0 ? fxSilk(sk, 2) : fxSilk(sk, 1); ctx.lineWidth = 0.05 * g.sc; ctx.stroke();
      ctx.fillStyle = '#F2F0EA'; ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 0.01 * g.sc; ctx.beginPath(); ctx.arc(p[0], p[1], 0.032 * g.sc, 0, T); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
  return true;
}

// ---- 確かめる用 ----
// 蹄の形のいちばん低い点（y。プラスは地面の下）
function fxHoofLowest(g, fh, st) { return Math.max(...fxHoofPts(g, fh, st.toe, st.hw, FX_HOOF.pts).map(p => p[1])); }
// 時点 ph の、各脚のつま先・いちばん低い点・着いているか・付け根をずらした長さ（m）と鼻先
function fxPartsProbe(ph, o = {}, wSc = 1) {
  const P = fxPartsPose(ph, { coat: '鹿毛' }, o, wSc), out = { nose: fxPartsPt(P.g, P.b, P.g.nose, 'head'), feet: {} };
  for (const leg of FX_LEGS) {
    const st = P.legs[leg], fh = leg[1] === 'F' ? 'f' : 'h';
    out.feet[leg] = { x: st.toe[0], heel: fxHoofPts(P.g, fh, st.toe, st.hw, [FX_HOOF.pts[1]])[0][0], sole: fxHoofLowest(P.g, fh, st), stance: st.stance, short: st.short, hw: st.hw };
  }
  return out;
}
// 確かめ（速さ・掛かり・体重を変え、2完歩を細かく見る）。単位は m と度
//  order・air: 17m/s 近くで最初に着く順と、4本とも浮いている割合
//  drift: 着いている間に、地面に着いている端（かかとが上がればつま先、つま先が上がればかかと）が地面に対して動いた長さの最大
//  ground: 着いている間のいちばん低い点の、地面からのずれの最大。dip: 浮いている蹄が地面に入った深さの最大
//  jump: 関節（肘・膝・球節・つま先）の動きの急な変化（2回差分）の最大。跳びがあると大きくなる
//  vstep: 速さを 0.02m/s 変えたときの関節の動きの最大（12・9・6.5m/s のまわり）
//  nose: 鼻先の 1.9m からのずれ（首と胴の絵を置く canvas の変換で測る）
//  root: 届かず付け根をずらした長さの最大。elbow: 着いている前脚の肘の最大。hock: 着いている後脚の飛節の範囲
function fxPartsCheck() {
  const r = { order: null, air: 0, drift: 0, driftAt: '', ground: 0, dip: 0, jump: 0, jumpAt: '', vstep: 0, nose: 0, root: 0, rootAt: '', elbow: 0, hock: [999, 0] };
  const N = 400, PI = Math.PI, deg = a => a * 180 / PI;
  const tc = document.createElement('canvas').getContext('2d');
  for (const v of [0.6, 1.2, 2, 4, 6.5, 9, 12, 14, 16.5, 18.5]) for (const fight of [0, 1]) for (const w of [0.94, 1.06]) {
    const o = { run: clamp(v / 12, 0, 1), v, fight }, track = {}, hist = [];
    let air = 0, first = {};
    for (let i = 0; i <= 2 * N; i++) {
      const ph = i / N, P = fxPartsPose(ph, { coat: '鹿毛' }, o, w), X = P.Lh * ph * (P.A >= 1 ? 1 : 0);
      tc.setTransform(1, 0, 0, 1, 0, 0); fxPartsPlace(tc, P.g, P.b); if (FX_PT.imgs.neck) fxPartsNeckPlace(tc, P.b);
      r.nose = Math.max(r.nose, Math.abs(tc.getTransform().transformPoint(new DOMPoint(FX_PARTS.pt.nose[0], FX_PARTS.pt.nose[1])).x - 1.9));
      let anyOn = false;
      const pts = {};
      for (const leg of FX_LEGS) {
        const st = P.legs[leg], fh = leg[1] === 'F' ? 'f' : 'h', low = fxHoofLowest(P.g, fh, st);
        for (const j of ['E', 'K', 'F', 'toe']) pts[leg + j] = [st[j][0] + X, st[j][1]];
        if (st.stance) {
          anyOn = true; if (first[leg] == null) first[leg] = ph;
          r.ground = Math.max(r.ground, Math.abs(low));
          if (st.short > r.root) { r.root = st.short; r.rootAt = `${v} ${leg} ph${ph.toFixed(3)}`; }
          const heel = fxHoofPts(P.g, fh, st.toe, st.hw, [FX_HOOF.pts[1]])[0][0], kind = st.hw >= 0 ? 't' : 'h', at = (kind === 't' ? st.toe[0] : heel) + X;
          const tr = track[leg];
          if (!tr || !tr.on || tr.kind !== kind) track[leg] = { on: true, kind, ref: at };
          else { const dd = Math.abs(at - tr.ref); if (P.A >= 1 && dd > r.drift) { r.drift = dd; r.driftAt = `${v}m/s ${leg} ph${ph.toFixed(3)}`; } }
          if (fh === 'f') r.elbow = Math.max(r.elbow, deg(fxWrap(fxAng(st.E, st.P) - fxAng(st.E, st.K), 0)) > 180 ? 360 - deg(fxWrap(fxAng(st.E, st.P) - fxAng(st.E, st.K), 0)) : deg(fxWrap(fxAng(st.E, st.P) - fxAng(st.E, st.K), 0)));
          else { const hk = deg(fxWrap(fxAng(st.E, st.K) + PI - fxAng(st.K, st.F), 0)); r.hock[0] = Math.min(r.hock[0], hk); r.hock[1] = Math.max(r.hock[1], hk); }
        } else { if (track[leg]) track[leg].on = false; r.dip = Math.max(r.dip, low); }
      }
      if (!anyOn && i < N) air++;
      hist.push(pts);
      if (hist.length >= 3) {
        const [a, b2, c2] = hist.slice(-3);
        for (const key in c2) { const dd = Math.hypot(c2[key][0] - 2 * b2[key][0] + a[key][0], c2[key][1] - 2 * b2[key][1] + a[key][1]); if (dd > r.jump) { r.jump = dd; r.jumpAt = `${v}m/s ${key} ph${ph.toFixed(3)}`; } }
        hist.shift();
      }
    }
    if (v === 16.5 && !fight && w === 0.94) { r.order = FX_LEGS.slice().sort((a, b2) => first[a] - first[b2]).join('>'); r.air = +(air / N).toFixed(3); }
  }
  // 速さの境目で跳ばないか
  for (const v0 of [6.5, 9, 12]) for (let i = 0; i < 20; i++) {
    const ph = i / 20, A = fxPartsPose(ph, { coat: '鹿毛' }, { v: v0 - 0.01 }, 1), B = fxPartsPose(ph, { coat: '鹿毛' }, { v: v0 + 0.01 }, 1);
    for (const leg of FX_LEGS) for (const j of ['E', 'K', 'F', 'toe']) r.vstep = Math.max(r.vstep, fxDist(A.legs[leg][j], B.legs[leg][j]));
  }
  for (const k of ['drift', 'ground', 'dip', 'jump', 'vstep', 'nose', 'root']) r[k] = +r[k].toFixed(4);
  r.elbow = +r.elbow.toFixed(1); r.hock = r.hock.map(x => +x.toFixed(1));
  return r;
}

// 絵を画像に戻す（一度だけ）。ゲームは、はじめて映像を開くとき（js/ui/fxload.js の fxVideoReady。走る馬のコマだけで約 120MB を使うので、映像を見るまで戻さない）か、自分の現役馬の詳細で「絵を見る」を押したとき（js/ui/horse.js の hpicPaint。開いただけでは戻さない）。
// 道具とテストのページは、このファイルを読んだときに
function fxPartsStart() {
  if (FX_PT.started) return;
  FX_PT.started = true;
  fxPartsInit(); fxJockeyInit(); fxFramesInit(); fxJFramesInit(); fxParts2Init();
}
if (!(typeof window === 'object' && window.FX_LAZY)) fxPartsStart();
