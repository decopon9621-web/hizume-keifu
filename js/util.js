// 小さな道具（DOM取得、エスケープ、乱数、金額表示）
'use strict';

const $ = (s, r = document) => r.querySelector(s);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 乱数。テストで Math.random を種つきのものに差し替えると、ゲーム全体が同じ結果になる
const rnd = () => Math.random();

const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

const pick = a => a[Math.floor(rnd() * a.length)];

const r100 = v => Math.round(v / 100) * 100;

const yen = v => { v = Math.round(v); const neg = v < 0; v = Math.abs(v); const oku = Math.floor(v / 10000), man = v % 10000; const s = oku ? `${oku}億${man ? man.toLocaleString('ja-JP') + '万' : ''}円` : `${man.toLocaleString('ja-JP')}万円`; return (neg ? '−' : '') + s; };

const pctStr = p => (p * 100).toFixed(2).replace(/\.?0+$/, '') + '%';

const FONT_BODY = '"Zen Kaku Gothic New","Hiragino Sans","Yu Gothic",sans-serif';
