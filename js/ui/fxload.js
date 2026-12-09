// レースの映像を読むところ
// 映像（js/ui/racefx と絵のデータ。合わせて約 3.7MB、ゲーム全体の6割近く）は index.html では読まず、タイトルが出たあと手のすいた時に裏で読む（fxVideoPreload）。
// 絵を画像に戻すのは、はじめて映像を開くとき（fxVideoReady → parts.js の fxPartsStart。走る馬のコマだけで約 120MB のメモリを使うので、映像を見るまで使わない）か、自分の現役馬の詳細で「絵を見る」を押したとき（js/ui/horse.js の hpicPaint。開いただけでは戻さない）。
// 映像のコードを呼ぶのは js/ui/replay.js の startReplay と、馬の詳細の絵（js/ui/horse.js の hpicDraw。横から見た馬を1コマ描くだけ）。ゲームの決まり（js/core）は映像のコードを使わない（レースの結果は映像を見なくても同じ）。
// 道具とテストのページ（tools/*.html）は、これらのファイルを <script> で読む（読んだときに絵も戻す）ので、fxVideoLoad は何もしない
'use strict';

// 読む順（書いた順に動かす）。tools/test.html の並びと同じ（テストで確かめる）。tools/artifact.pl もこの表を読んで、一緒に公開するファイルに入れる
const FX_FILES = [
  'js/ui/racefx/motion.js',
  'js/ui/racefx/figures.js',
  'js/data/horse-parts.js',
  'js/data/jockey-parts.js',
  'js/data/horse-frames.js',
  'js/data/jockey-frames.js',
  'js/ui/racefx/parts.js',
  'js/ui/racefx/overhead.js',
  'js/ui/racefx/scenery.js',
  'js/ui/racefx/goalpost.js',
  'js/ui/racefx/side.js',
  'js/data/jockeycam-frames.js',
  'js/ui/racefx/jcam.js',
  'js/ui/racefx/jockey.js',
  'js/ui/racefx/broadcast.js',
];
// p: 読んでいる途中・読み終えた約束、done: 読み終えたファイル（読めなかったファイルだけを、次に呼んだときに読み直す）
const FX_LOAD = { p: null, done: new Set() };

// 映像のファイルを読む。全部を一度に取りに行き、書いた順に動かす（async = false）。読み終えたら解決、どれかが読めなければ失敗
// （読めなかったファイルのあとのファイルも動くので、次に呼んだときは読めなかったファイルだけを読み直す。読んでいる途中に呼んだら、同じ約束を返す）
function fxVideoLoad() {
  if (FX_LOAD.p) return FX_LOAD.p;
  if (!window.FX_LAZY && typeof fxPartsStart === 'function') return Promise.resolve();   // 道具・テストのページ（<script> で読んである）
  if (FX_FILES.every(src => FX_LOAD.done.has(src))) return Promise.resolve();
  window.FX_LAZY = true;   // parts.js が、読んだときに絵を画像に戻さないように（fxVideoReady で戻す）
  const want = FX_FILES.filter(src => !FX_LOAD.done.has(src));
  FX_LOAD.p = new Promise((ok, ng) => {
    let left = want.length, bad = null;
    for (const src of want) {
      const s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = () => { FX_LOAD.done.add(src); if (--left === 0) bad ? ng(bad) : ok(); };
      s.onerror = () => { bad = bad || new Error(`読めない: ${src}`); s.remove(); if (--left === 0) ng(bad); };
      document.body.appendChild(s);
    }
  });
  FX_LOAD.p.catch(() => { FX_LOAD.p = null; });
  return FX_LOAD.p;
}

// 映像を描ける状態にする: ファイルを読み、絵を画像に戻して、戻し終えるのを待つ（長くても wait ミリ秒。過ぎたら戻ったものから使う。戻らない絵はコードの絵で描く）
function fxVideoReady(wait = 4000) {
  return fxVideoLoad().then(() => {
    fxPartsStart();
    return Promise.race([FX_PT.whenReady(), new Promise(r => setTimeout(r, wait))]);
  });
}

// 映像をすぐ描けるか（ファイルを読み、絵を戻し終えている）
const fxVideoReadyNow = () => typeof fxMotion === 'function' && typeof fxPartsDone === 'function' && fxPartsDone();

// タイトルが出たあと、手のすいた時に映像のファイルを裏で読んでおく（はじめて映像を開いたときに待たないように。絵は戻さない）
function fxVideoPreload() {
  const go = () => { fxVideoLoad().catch(() => {}); };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 5000 }); else setTimeout(go, 200);
}
