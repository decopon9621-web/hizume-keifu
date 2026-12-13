// ゲームの状態 S と、その読み書きの道具
'use strict';

let S = null;

// id から馬を引く: 自分の馬 → ライバル（引退して世界に残る種牡馬・繁殖牝馬も）→ 実在の名馬 → 世界を去ったライバルの控え（S.ext。自分の馬の血統に残る分）
// → 繁殖牝馬セールの上場馬。ライバルを名簿より先に引くのは、群れにいる現役の名牝（名簿と同じ id。herd.js の meisinRec）の受胎・地域・戦績を出すため。'~' で始まる id は名前のない母系の馬（js/core/dams.js）
// 同じ馬の2つ目の id（js/data/pedfill.js の ID_ALIAS。種牡馬 Justify と City of Troy の父の Justify など）は、先に残す id にする（前のセーブの馬が2つ目の id を指していても同じ馬）
const H_ALIAS = typeof ID_ALIAS === 'object' ? ID_ALIAS : {};
const H = id => { if (!id) return null; id = H_ALIAS[id] || id; return id[0] === '~' ? anonGet(id) : (S && S.horses[id]) || (S && S.rv && S.rv.list[id]) || REAL[id] || (S && S.ext && S.ext[id]) || msLot(id) || null; };
// 繁殖牝馬セールの上場馬を id で引く（H で見つからない id のたびに上場馬をなめないように）。上場馬の配列ごとに索引を作り、頭数が変われば作り直す
// （上場馬は作るときに足すだけで、入れ替えるときは配列ごと替える。maresale.js の openMareSale・actions.js の buySaleMare）
const MS_IX = new WeakMap();
function msLot(id) {
  const L = S && S.mareSale && S.mareSale.lots; if (!L) return null;
  let ix = MS_IX.get(L);
  if (!ix || ix.n !== L.length) { ix = new Map(); for (const h of L) if (!ix.has(h.id)) ix.set(h.id, h); ix.n = L.length; MS_IX.set(L, ix); }
  return ix.get(id) || null;
}

const mine = () => S ? Object.values(S.horses) : [];

const byStatus = st => mine().filter(h => h.st === st);

// 地方の始め方（title.js の startNew。S.mode 'nar'・地元 S.home・出発点 S.kind）。中央のゲームには欄がない
const narMode = () => !!(S && S.mode === 'nar');

const ym = () => S.year * 12 + S.month;

// 通しの週番号（年をまたいでも1週ずつ増える）
const absWeek = () => S.year * WEEKS.length + S.week;

const ageOf = h => S.year - (h.gy ?? h.by);

const ys = (y = S.year) => (S.ys[y] ||= { n: 0, w: 0, gw: 0, g1: 0, e: 0, stud: 0, cost: 0, buy: 0, sale: 0, titles: [] });

// 故障は治る週（injW）で持つ。あと何週かは injLeft
const isInj = h => !!h.injW && h.injW > absWeek();
const injLeft = h => isInj(h) ? h.injW - absWeek() : 0;

const emptyRec = () => ({ n: 0, w: 0, p2: 0, p3: 0, gw: 0, g1: 0, e: 0, ow: 0 });

const inSeason = () => S.month >= 2 && S.month <= 6;

function log(t, k = '') { S.log.unshift({ y: S.year, m: S.month, t, k }); if (S.log.length > 150) S.log.length = 150; }
