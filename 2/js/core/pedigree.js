// 馬の名簿の組み立て、系統、近交係数、インブリード、ニックス
'use strict';

const REAL = {};

// js/data/stock.js（2026年の種牡馬と名牝。tools/stud で作る）・js/data/realdams.js（実際の母系とセールの種牡馬）・js/data/sirefill.js（血統表の端の馬の父）・
// js/data/pedfill.js（5代血統表の空いた枡の父母。tools/sirefill/pedfill.pl で作る）があれば、その血統も足す
[PED_SRC, typeof PED_ADD === 'string' ? PED_ADD : '', typeof PED_ADD2 === 'string' ? PED_ADD2 : '', typeof PED_ADD3 === 'string' ? PED_ADD3 : '', typeof PED_WORLD === 'string' ? PED_WORLD : '', typeof PED_OVS === 'string' ? PED_OVS : '', typeof PED_STUD === 'string' ? PED_STUD : '', typeof PED_ADD4 === 'string' ? PED_ADD4 : ''].join('\n').trim().split('\n').forEach(line => {
  if (!line.includes('|')) return;
  const [id, nm, sx, by, si, da, x] = line.trim().split('|');
  REAL[id] = { id, nm, sx, by: +by, si: si || null, da: da || null, x: x || null, real: true, f: [], coat: '鹿毛' };
});
// stock.js（記事の表から作る。手で直さない）の取り違えを直す。Le Haar（1954年）は Vieux Manoir × Mince Pie。表では The Tetrarch の父母（Roi Herode × Vahren）になっていた
if (REAL.w12b73ec7 && REAL.w12b73ec7.si === 'w590d94db') {
  REAL.mincepie = { id: 'mincepie', nm: 'Mince Pie', sx: 'F', by: 1948, si: null, da: null, x: null, real: true, f: [], coat: '鹿毛' };
  Object.assign(REAL.w12b73ec7, { by: 1954, si: 'j338897', da: 'mincepie' });
}
// 同じ馬の2つ目の id と、js/data/stock.js を作り直して変わった前の id（js/data/pedfill.js の ID_ALIAS）→ 残す id。下の SI_FILL・DAM5 も残す id で引く
const ALIAS = typeof ID_ALIAS === 'object' ? ID_ALIAS : {};
const canonId = id => id && ALIAS[id] && REAL[ALIAS[id]] ? ALIAS[id] : id;
// 血統表の端で父の欄が空だった馬に父を入れる（js/data/sirefill.js の SI_FILL。上の Mince Pie にも）。前のセーブの自家ニックスを引くときは、入れた父はないものとする（lineOfAt）
const SI_NEW = new Set();
if (typeof SI_FILL === 'object') for (const [id0, si0] of Object.entries(SI_FILL)) { const id = canonId(id0), si = canonId(si0); if (REAL[id] && !REAL[id].si && REAL[si]) { REAL[id].si = si; SI_NEW.add(id); } }
// 5代血統表に出る馬で父か母の欄が空だったものに、netkeiba の5代血統表の父母を入れる（js/data/pedfill.js の PED_FILL。[父, 母, 生年]）。生年は、推した生年（子の生年 − 6）を表の年に直すとき。
// 入れた父は近交係数とクロスにも数える（実際の血縁）。前のセーブの自家ニックスを引くときは、入れた父はないものとする（lineOfAt。SI_FILL と同じ）
const PF_SI = new Set(), PF_ROWS = new Set(typeof PED_ADD4 === 'string' ? PED_ADD4.trim().split('\n').map(l => l.split('|')[0]) : []);
// 記事の表か netkeiba の表の親が誤っていた馬は、手で調べた親に替える（js/data/pedfill.js の PED_FIX。tools/sirefill/manual.tsv に出典）
if (typeof PED_FIX === 'object') for (const [id, [si, da]] of Object.entries(PED_FIX)) { const h = REAL[id]; if (!h) continue; if (si && REAL[si]) h.si = si; if (da && REAL[da]) h.da = da; }
if (typeof PED_FILL === 'object') for (const [id, [si, da, by]] of Object.entries(PED_FILL)) {
  const h = REAL[id]; if (!h) continue;
  if (si && !h.si && REAL[si]) { h.si = si; PF_SI.add(id); }
  if (da && !h.da && REAL[da]) h.da = da;
  if (by) h.by = by;
}
// 同じ馬の2つ目の id（js/data/pedfill.js の ID_ALIAS。種牡馬 Justify の v5b413959 と、City of Troy の父の n000a013f2d など）。どの行の父母も残す id に付け替え、
// REAL の2つ目の id は残す馬を指す（数えない別名。Object.values では出ない）。データの表（ライバルの型の父と母系・海外の父の候補・実際の母系・セールの上場馬）の id も付け替える。
// 前のセーブの馬の父母は migrate の aliasSave で付け替える（それまでも H・pedGens・kin は残す id で引く）。前の id の行がもうない（stock.js で変わった id）ときも別名を置く
for (const h of Object.values(REAL)) { h.si = canonId(h.si); h.da = canonId(h.da); }
for (const [d, k] of Object.entries(ALIAS)) if (REAL[k] && d !== k) { delete REAL[d]; Object.defineProperty(REAL, d, { value: REAL[k], enumerable: false, configurable: true }); }
{
  const line = l => { for (const L of l || []) if (Array.isArray(L)) L[1] = canonId(L[1]); };
  if (typeof REAL_DAMS === 'object') Object.values(REAL_DAMS).forEach(line);
  if (typeof REAL_SIRES === 'object') for (const k of Object.keys(REAL_SIRES)) REAL_SIRES[k] = canonId(REAL_SIRES[k]);
  if (typeof DAM5 === 'object') for (const v of Object.values(DAM5)) v[1] = canonId(v[1]);
  if (typeof REAL_SALE === 'object') for (const l of REAL_SALE.lots) for (const k of ['si', 'ds', 'cover']) if (l[k]) l[k] = canonId(l[k]);
  for (const seed of [typeof NAR_SEED === 'object' ? NAR_SEED : [], typeof OVS_SEED === 'object' ? OVS_SEED : []]) for (const t of seed) { t[4] = canonId(t[4]); line(t[t.length - 1]); }
  if (typeof OVS_SIRES === 'object') for (const r of OVS_SIRES) r[0] = canonId(r[0]);
}
// id → 残す馬の id（REAL にない馬はそのまま）。前のセーブの馬が2つ目の id を指していても、血統表・クロス・近交係数は同じ馬になる
const realId = id => { id = canonId(id); return id && REAL[id] ? REAL[id].id : id; };
// 前のセーブ: 自分の馬・ライバル・控え・セールの馬の父母を残す id に付け替える（js/core/save.js の migrate）
function aliasSave() {
  if (!S || !Object.keys(ALIAS).length) return;
  const fix = h => { if (h) { h.si = canonId(h.si); h.da = canonId(h.da); } };
  [mine(), rvAll(), Object.values(S.ext || {}), S.market || [], (S.mareSale && S.mareSale.lots) || []].forEach(l => l.forEach(fix));
  if (S.rv && S.rv.pend) for (const p of S.rv.pend) { p[1] = canonId(p[1]); p[2] = canonId(p[2]); }
  // 種牡馬リーディング（父の id ごと）: 今年の集計 S.lead.t は2つ目の id の行を残す id の行に足し、前年の表 S.leadLast と過去の表 S.ldH の s は id を付け替えて、ぶつかった行の数を足す（順位はよいほう）
  if (S.lead && S.lead.t) for (const [id, a] of Object.entries(S.lead.t)) { const k = canonId(id); if (k === id) continue; const b = S.lead.t[k] ||= a.map(() => 0); a.forEach((v, i) => { b[i] = (b[i] || 0) + (v || 0); }); delete S.lead.t[id]; }
  const mergeRows = (rows, from, to = Infinity) => { const out = [], at = new Map(); for (const r of rows || []) { const k = canonId(r[0]); const o = at.get(k);
    if (!o) { const n = r.slice(); n[0] = k; at.set(k, n); out.push(n); continue; } for (let i = from; i < Math.min(to, r.length); i++) if (typeof r[i] === 'number' && typeof o[i] === 'number') o[i] += r[i]; } return out; };
  if (S.leadLast) {
    S.leadLast.top = mergeRows(S.leadLast.top, 2, 7);   // [id, 名前, 頭数, 勝利, 本賞金, 重賞, G1, 前の種付け料, 見直した種付け料]: 種付け料は足さない
    if (S.leadLast.rank) { const rk = {}; for (const [id, v] of Object.entries(S.leadLast.rank)) { const k = canonId(id); if (!rk[k] || v[0] < rk[k][0]) rk[k] = v; } S.leadLast.rank = rk; }
  }
  for (const r of S.ldH || []) if (r.s) r.s = mergeRows(r.s, 3);
}
// 常駐ライバルの5代母（名前だけ）の生年と父（js/data/sirefill.js の DAM5）を、実際の母系（js/data/realdams.js の REAL_DAMS）の5代目に入れる（新しいゲーム。前のセーブは js/core/dams.js の anonReg）
if (typeof DAM5 === 'object' && typeof REAL_DAMS === 'object') for (const l of Object.values(REAL_DAMS)) { const L = l[4], d = L && DAM5[L[2]]; if (d && !L[1] && REAL[d[1]]) { L[0] ??= d[0]; L[1] = d[1]; } }
// 生年を推した馬（子の生年 − 6 など）で、親が子より3歳以上年上でないものは、親の生年を子の4年前に直す（親から先に何度か）。
// js/data/pedfill.js（tools/sirefill/pedfill.pl）がこれと同じことを先にしてあるので、ここで動く馬はふつういない。動いた馬は YEAR_MOVED（[id, 前, 後]。tools/test.js で確かめる）
const YEAR_MOVED = [];
{ const was = new Map(); for (let k = 0, ch = true; ch && k < 6; k++) { ch = false; for (const h of Object.values(REAL)) for (const p of [REAL[h.si], REAL[h.da]]) if (p && h.by && p.by > h.by - 3) { if (!was.has(p.id)) was.set(p.id, p.by); p.by = h.by - 4; ch = true; } }
  for (const [id, b] of was) YEAR_MOVED.push([id, b, REAL[id].by]); }

const applyFD = (src, kind, lift = 0) => {
  for (const [id, a] of Object.entries(src)) {
    const h = REAL[id]; if (!h) continue;
    h.g = a.slice(0, 6).map(v => Math.min(99, v + lift)); [h.d, h.t, h.gr, h.tm, h.hl] = a.slice(6, 11);
    if (kind === 'sire') h.fee = h.fee0 = a[11]; else h.price = a[11];   // fee0: 伝える力を決める最初の種付け料（見直しても変えない）
    h.f = a[12] ? a[12].split(',') : []; h.note = a[13]; h.stock = kind;
    if (a[14]) h.coat = a[14];   // stock.js の馬は毛色と年（2026）も持つ
    if (a[15]) h.era = a[15];
  }
};

applyFD(FD, 'sire', LEGEND_LIFT); applyFD(FM, 'mare', LEGEND_LIFT);   // 名馬は式の尺度にそろえて足す（horses.js）
if (typeof FD_ADD === 'object') { applyFD(FD_ADD, 'sire'); applyFD(FM_ADD, 'mare'); }
// 名牝の値段は、もとの20頭も stock.js の式の値（競走成績と産駒の成績から）
if (typeof DAM_PRICE === 'object') for (const [id, p] of Object.entries(DAM_PRICE)) if (REAL[id]) REAL[id].price = p;
// 2026年も供用されている名馬（キタサンブラック・イクイノックスなど）は、2026年の種牡馬と同じく種付け料を毎年見直す（stand）。
// 種付け料は2026年の実際の額で、最初の額（fee0。伝える力を決める）も同じ（非公表のブラックタイドは horses.js の額のまま）
if (typeof LEGEND_STAND === 'object') for (const [id, fee] of Object.entries(LEGEND_STAND)) if (REAL[id]) { REAL[id].stand = true; if (fee != null) REAL[id].fee = REAL[id].fee0 = fee; }

for (const [id, f] of Object.entries(AF)) if (REAL[id]) REAL[id].f = f.split(',');

for (const [c, ids] of Object.entries(COATS)) ids.split(',').forEach(id => { if (REAL[id]) REAL[id].coat = c; });
// 海外の種牡馬・海外の型の父の実際の毛色（js/data/coats.js。netkeiba から）
if (typeof SIRE_COATS === 'object') for (const [c, ids] of Object.entries(SIRE_COATS)) ids.split(',').forEach(id => { if (REAL[id]) REAL[id].coat = c; });

// 上の血筋（LINE_UP）で新しくできた系統と、LINE_X で系統を付けた馬（2つ前の版にはない）、系統の祖の馬（LINE_HEAD。1つ前の版にはない）。
// 前のセーブの自家ニックスを引くときはないものとする（lineOfAt）
const LINE_NEW = new Set(), X_NEW = new Set(), X_HEAD = new Set();

// 細かい系統（LINE_ADD・LINE_UP）の祖を馬名から id にする。同じ名前の牡馬が何頭かいれば、産駒（血統表の子）の多い馬。id で書いてもよい。
// 産駒は js/data/pedfill.js で足した馬と入れた父を数えない（数えると、同じ名前の別の行に系統が移る: LINE_X の Crozier）
{
  const kids = {}; for (const h of Object.values(REAL)) if (h.si && !PF_ROWS.has(h.id) && !PF_SI.has(h.id)) kids[h.si] = (kids[h.si] || 0) + 1;
  const byName = nm => LINES[nm] || REAL[nm] ? nm : Object.values(REAL).filter(h => h.nm === nm && h.sx === 'M').sort((a, b) => (kids[b.id] || 0) - (kids[a.id] || 0))[0]?.id;
  const addLines = (rows, up) => { for (const [who, nm, p] of rows) {
    const id = byName(who), pid = p ? byName(p) : null; if (!id) continue;
    if (LINES[id]) LINES[id].p = pid; else { LINES[id] = { nm, p: pid }; if (up) LINE_NEW.add(id); }
  } };
  addLines(typeof LINE_ADD === 'undefined' ? [] : LINE_ADD); addLines(typeof LINE_UP === 'undefined' ? [] : LINE_UP, true);
  // 父系の途切れる祖などの系統（LINE_X）。もとから x のある馬と、系統の祖そのものには付けない
  for (const [l, nms] of Object.entries(typeof LINE_X === 'undefined' ? {} : LINE_X)) {
    const k = byName(l); if (!k) continue;
    for (const nm of nms) { const h = REAL[byName(nm)]; if (h && !h.x && !LINES[h.id]) { h.x = k; X_NEW.add(h.id); } }
  }
  // 系統の祖の馬（LINE_HEAD）。父が血統表にいても、父系はここで止まる
  for (const [k, nm] of Object.entries(typeof LINE_HEAD === 'undefined' ? {} : LINE_HEAD)) { const h = REAL[byName(nm)]; if (h && LINES[k] && !h.x && !LINES[h.id]) { h.x = k; X_HEAD.add(h.id); } }
  // 大系統の key を祖の名前で書いたもの（ファラリス系など）を id にする
  for (const g of LINE_GROUPS) { const id = byName(g.k); if (id && LINES[id]) g.k = id; }
}

// 大系統（LINE_GROUPS）。系統の木をたどって最初に当たった大系統（alt の三大始祖も）。父系が血統表で途切れた馬だけ「父系不明」
const GROUP_KEYS = LINE_GROUPS.map(g => g.k), TREE_KEYS = GROUP_KEYS, FOUNDER_KEYS = FOUNDERS.map(f => f.k);
const GROUP_OF = new Map(LINE_GROUPS.flatMap(g => [g.k, ...(g.alt || [])].map(k => [k, g])));
const OTHER_GROUP = { k: 'other', nm: '父系不明', c: 'other' };
function groupOf(k) { for (const x of lineChain(k)) if (GROUP_OF.has(x)) return GROUP_OF.get(x); return OTHER_GROUP; }

// 血統表の大系統の割合 [{ g, v }]（v は 0〜1、足すと1）。各世代の割合（父母が各50%、祖父母が各25%…）を世代の数で平均したもの。
// 色分けした表の面積と同じ。馬のいない枠は g が null（不明）
function pedShares(gens) {
  const m = new Map();
  gens.forEach(row => row.forEach(id => { const g = H(id) ? groupOf(lineOf(id)) : null; m.set(g, (m.get(g) || 0) + 1 / row.length / gens.length); }));
  return [...m].map(([g, v]) => ({ g, v })).sort((a, b) => b.v - a.v || !a.g - !b.g);
}

// 割合を、足すと100になる整数の%にする（端数の大きい順に1ずつ足す）
function pct100(vs) {
  const raw = vs.map(v => v * 100), out = raw.map(Math.floor); let rest = Math.round(100 - out.reduce((a, b) => a + b, 0));
  raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest-- > 0) out[i]++; });
  return out;
}

const SIRES = Object.values(REAL).filter(h => h.stock === 'sire');

const DAMS = Object.values(REAL).filter(h => h.stock === 'mare');

function lineOf(id) { let h = H(id), g = 0; while (h && g++ < 40) { if ((S && S.lines[h.id]) || LINES[h.id]) return h.id; if (h.x) return h.x; h = H(h.si); } return 'other'; }

// 自分の系統（S.lines）の親は、確立したときの父の系統。そのとき父系不明（前の版のその他）だった父に、あとで系統が付いたら（前のセーブ）、いまの系統にする
function lineInfo(k) { if (S && S.lines[k]) { const v = S.lines[k], h = v.p === 'other' && H(k); return { ...v, p: h ? lineOf(h.si) : v.p, own: true }; } return LINES[k] || { nm: '父系不明', p: null }; }

// 前の版の系統。前のセーブの自家ニックス（S.nicks の key）を引くときだけ使う。
// v=1: 系統の祖の馬（LINE_HEAD）と補った父（SI_FILL・PED_FILL）より前、v=0: さらに上の血筋（LINE_UP）と LINE_X より前
function lineOfAt(id, v) {
  let h = H(id), g = 0;
  while (h && g++ < 40) { if ((S && S.lines[h.id]) || (LINES[h.id] && (v > 0 || !LINE_NEW.has(h.id)))) return h.id; if (h.x && !X_HEAD.has(h.id) && (v > 0 || !X_NEW.has(h.id))) return h.x; h = SI_NEW.has(h.id) || PF_SI.has(h.id) ? null : H(h.si); }
  return 'other';
}
const oldLineOf = id => lineOfAt(id, 0);

function lineChain(k) { const out = []; let g = 0; while (k && g++ < 30) { out.push(k); k = lineInfo(k).p; } return out; }

const lineName = k => lineInfo(k).nm;

function maleKeys(id) { const out = new Set(); let h = H(id), g = 0; while (h && g++ < 40) { out.add(h.id); if (h.x) lineChain(h.x).forEach(k => out.add(k)); h = H(h.si); } lineChain(lineOf(id)).forEach(k => out.add(k)); return out; }

// 血縁係数（共祖係数。2頭から1つずつ取った遺伝子が同じ祖先の同じ遺伝子である確率）: kin(a, b) = ½ Σ_k w_a(k)·w_b(k)·D_k（Colleau・Meuwissen と Luo の方法）。
//   w_x(k): x から祖先 k への道ごとの 1/2^長さ の和（x の遺伝子のうち k から来た割合）。D_k = 1 − ¼ Σ_親p (1 + F_p)（親のいない祖先は 1。F は近交係数 = kin(父, 母)）。
//   名簿の馬（REAL）どうしの組はこれで計る。前は組ごとの再帰（kin(a, b) = ½(kin(若いほうの父, もう一方) + kin(若いほうの母, もう一方))）で、名簿の祖先どうしの途中の組をみな覚えていた。
//   5代血統表を埋めて祖先が増えてから、ゲームを始めるだけで途中の組が450万（約170MB）、1頭の繁殖牝馬 × 種牡馬400頭で百万を超えて重かった。
//   ライバル・自分の馬・名前のない母系のいる組は前と同じ再帰で（分ける側は kin の中）、名簿の馬に届いたところからこの方法。値は前の再帰と同じ（tools/sirefill/kincheck.js の KINSAME で確かめる）
// 覚え: m・size は引いた組だけ（小さいほうの id → 大きいほうの id → 値）。f は馬ごとの近交係数、w は馬ごとの w（合わせて W_MAX 個まで、古いものから消す）。
// clearWorld: 名簿の馬（REAL）でない馬の覚えだけを消す（ライバルの母系を付け替えたとき。herd.js。名簿の馬の血統は変わらないので、名簿の馬どうしの値は残す）
// p は馬ごとの父母（kinPar）。
// w と D は、名簿の馬に付けた番号の数の配列で持つ（名簿の馬の祖先はみな名簿の馬）。前は id の Map で、3月の群れの種付け（19万回）とゲームの始まりが重かった。
//   ix: id → 番号、id: 番号 → id、P: 番号ごとの父母の番号（2つずつ。−1 いない、−2 まだ調べていない）、D: 番号ごとの D（NaN まだ）、
//   sn・sv・val・stamp: w を作るときの印と割合、dm・dq: w どうしを掛け合わせるときの印と積（入れ子の深さ dep ごと。D を計ると kin が入れ子で呼ばれる）。
//   w は { i: 祖先の番号, v: 割合, size }。並びは前の Map と同じ（x、それから初めて割合を渡した順）で、足す順も同じなので、値はビットまで前と同じ。
//   1個12バイトで前の Map の3分の1ほどなので、覚える数 W_MAX を前の80万個から240万個にした（記憶は前と同じくらい。名簿の馬みなの w は約430万個）
const KIN = { m: new Map(), size: 0, f: new Map(), p: new Map(), w: new Map(), wn: 0, W_MAX: 2400000,
  ix: new Map(), id: [], P: new Int32Array(0), D: new Float64Array(0), sn: new Int32Array(0), sv: new Int32Array(0), val: new Float64Array(0), stamp: 0, dm: [], dq: [], dep: 0,
  clear() { this.m.clear(); this.size = 0; this.f.clear(); this.p.clear(); this.w.clear(); this.wn = 0; this.clearIx(); },
  clearIx() { this.ix.clear(); this.id = []; this.P = new Int32Array(0); this.D = new Float64Array(0); this.sn = new Int32Array(0); this.sv = new Int32Array(0); this.val = new Float64Array(0);
    this.stamp = 0; this.dm = []; this.dq = []; this.dep = 0; this.w.clear(); this.wn = 0; },
  clearWorld() { for (const [lo, row] of this.m) { if (!REAL[lo]) { this.size -= row.size; this.m.delete(lo); continue; } for (const hi of row.keys()) if (!REAL[hi]) { row.delete(hi); this.size--; } }
    for (const c of [this.f, this.p]) for (const id of c.keys()) if (!REAL[id]) c.delete(id);
    if (this.id.some(id => !REAL[id])) this.clearIx(); } };   // 番号は名簿の馬だけのはず（ほかの馬がいたら番号からやり直す）

// 名簿の馬 id の番号（なければ付ける）。配列が足りなければ倍にする
function kix(id) {
  let i = KIN.ix.get(id); if (i !== undefined) return i;
  i = KIN.id.length; KIN.ix.set(id, i); KIN.id.push(id);
  if (i >= KIN.D.length) {
    const n = Math.max(4096, KIN.D.length * 2), grow = (A, C, k = 1) => { const b = new C(n * k); b.set(A); return b; };
    KIN.P = grow(KIN.P, Int32Array, 2); KIN.sn = grow(KIN.sn, Int32Array); KIN.sv = grow(KIN.sv, Int32Array); KIN.val = grow(KIN.val, Float64Array);
    const D = new Float64Array(n).fill(NaN); D.set(KIN.D); KIN.D = D;
  }
  KIN.P[2 * i] = -2; KIN.D[i] = NaN; return i;
}
// 番号 i の父母の番号を KIN.P に（まだなら kinPar から）
function kixPar(i) {
  if (KIN.P[2 * i] !== -2) return;
  const [s, d] = kinPar(KIN.id[i]), si = s ? kix(s) : -1, di = d ? kix(d) : -1;
  KIN.P[2 * i] = si; KIN.P[2 * i + 1] = di;
}

// 近交係数は、補った父（SI_FILL）から上はたどらない（前と同じ範囲。補った父は系統を決めるためのもので、たどると父系が18世紀まで延びて計算が重くなる）
const kinSi = h => SI_NEW.has(h.id) ? null : h.si;
const NO_PAR = [null, null];
function kinPar(id) {
  let p = KIN.p.get(id); if (p) return p;
  const h = H(id); if (!h) return NO_PAR;
  const s = kinSi(h), d = h.da; p = [s ? realId(s) : null, d ? realId(d) : null]; KIN.p.set(id, p); return p;
}
// x の w。祖先を、子が親より先に来る順（深さ優先の帰りがけ順の逆）に並べて、子の割合の半分ずつを父と母に渡す。
// keep: 覚えに入れる（種付けの画面の種牡馬・繁殖牝馬など、何度も引く馬）。近交係数を計るための祖先の父母の w は1回しか使わないので入れない
function kinW(x, keep) {
  const c = KIN.w.get(x);
  if (c) { KIN.w.delete(x); KIN.w.set(x, c); return c; }   // 新しく使ったものを後ろに（古いものから消す）
  if (KIN.stamp > 2e9) { KIN.stamp = 0; KIN.sn.fill(0); KIN.sv.fill(0); }
  const xi = kix(x), st = ++KIN.stamp, order = [], stack = [xi], at = [0];
  KIN.sn[xi] = st;
  while (stack.length) {
    const t = stack.length - 1, n = stack[t];
    if (at[t] < 2) { if (at[t] === 0) kixPar(n); const p = KIN.P[2 * n + at[t]++]; if (p >= 0 && KIN.sn[p] !== st) { KIN.sn[p] = st; stack.push(p); at.push(0); } }
    else { order.push(n); stack.pop(); at.pop(); }
  }
  const P = KIN.P, sv = KIN.sv, val = KIN.val, list = [xi];
  sv[xi] = st; val[xi] = 1;
  for (let i = order.length - 1; i >= 0; i--) {
    const n = order[i], v = val[n] / 2;
    for (let k = 2 * n; k < 2 * n + 2; k++) { const p = P[k]; if (p < 0) continue; if (sv[p] === st) val[p] += v; else { sv[p] = st; val[p] = v; list.push(p); } }
  }
  const m = list.length, w = { i: new Int32Array(list), v: new Float64Array(m), size: m };
  for (let j = 0; j < m; j++) w.v[j] = val[list[j]];
  if (!keep) return w;
  KIN.w.set(x, w); KIN.wn += w.size;
  for (const [id, old] of KIN.w) { if (KIN.wn <= KIN.W_MAX || id === x) break; KIN.wn -= old.size; KIN.w.delete(id); }
  return w;
}
function kinF(id) {
  let f = KIN.f.get(id); if (f !== undefined) return f;
  const [s, d] = kinPar(id);
  f = s && d ? kin(s, d, false) : 0; KIN.f.set(id, f); return f;
}
// 番号 i の祖先の D
function kinDi(i) {
  const k = KIN.id[i]; let D = 1;
  if (H(k)) for (const p of kinPar(k)) if (p) D -= 0.25 * (1 + kinF(p));
  KIN.D[i] = D; return D;
}
// ½ を掛ける前の Σ_k w_a(k)·w_b(k)·D_k（wa が小さいほう）。wa の並びで足す（前の Map と同じ順）。
// 共通の祖先の積を先に集めてから D を引く（D を計ると kin が入れ子で呼ばれるので、印と積は深さごとの配列）
function kinDot(wa, wb) {
  const dep = KIN.dep++;
  try {
    let M = KIN.dm[dep], Q = KIN.dq[dep];
    if (!M || M.length < KIN.id.length) M = KIN.dm[dep] = new Int32Array(KIN.D.length);
    if (!Q || Q.length < wa.size) Q = KIN.dq[dep] = new Float64Array(Math.max(1024, wa.size * 2));
    const ai = wa.i, av = wa.v, n = wa.size, bi = wb.i, bv = wb.v, nb = wb.size;
    for (let j = 0; j < n; j++) M[ai[j]] = j + 1;
    for (let t = 0; t < nb; t++) { const p = M[bi[t]]; if (p) Q[p - 1] = av[p - 1] * bv[t]; }
    for (let j = 0; j < n; j++) M[ai[j]] = 0;
    let s = 0;
    for (let j = 0; j < n; j++) { const q = Q[j]; if (!q) continue; Q[j] = 0; let D = KIN.D[ai[j]]; if (D !== D) D = kinDi(ai[j]); s += q * D; }
    return s;
  } catch (e) { KIN.dm[dep] = KIN.dq[dep] = null; throw e; }
  finally { KIN.dep--; }
}
function kin(a, b, keep = true) {
  if (!a || !b) return 0;
  a = realId(a); b = realId(b);
  if (a === b) return 0.5 * (1 + kinF(a));
  const lo = a < b ? a : b, hi = a < b ? b : a, row0 = KIN.m.get(lo), v0 = row0 && row0.get(hi);
  if (v0 !== undefined) return v0;
  let v;
  if (REAL[a] && REAL[b]) {   // 名簿の馬どうし: w から
    let wa = kinW(a, keep), wb = kinW(b, keep); if (wa.size > wb.size) [wa, wb] = [wb, wa];
    v = 0.5 * kinDot(wa, wb);
  } else {   // ライバル・自分の馬・名前のない母系のいる組: 片方の父と母に分ける（群れの牝馬の母系は名簿の馬の母の父をくり返し通るので、名簿の馬どうしの組の覚えが効く）
    // 名簿の馬と名簿にない馬の組は、名簿にない馬のほうを分ける（名簿にない馬は名簿の馬の祖先にならないので、いつでも分けてよい）。ほかは若いほうを分ける。
    // 前はいつも若いほうで、群れの牝馬の母が種牡馬より古いと種牡馬の祖先の側に広がり、3月の群れの種付けで組が10倍あった。値は数学的に同じ（足す順の丸めだけ。1×10⁻¹⁶ほど）
    const ha = H(a), hb = H(b), ra = !!REAL[a], rb = !!REAL[b]; let x = ha, y = b;
    if (ra !== rb && (ra ? hb : ha)) { if (ra) { x = hb; y = a; } }
    else if (!ha || (hb && hb.by > ha.by)) { x = hb; y = a; }
    v = x ? 0.5 * (kin(kinSi(x), y, keep) + kin(x.da, y, keep)) : 0;
  }
  let row = KIN.m.get(lo);
  if (!row) { row = new Map(); KIN.m.set(lo, row); }
  if (!row.has(hi)) KIN.size++;
  row.set(hi, v); return v;
}

function pedGens(sid, did, n = 5) {
  const gens = [[realId(sid) || null, realId(did) || null]];
  for (let k = 1; k < n; k++) { const next = []; for (const id of gens[k - 1]) { const h = H(id); next.push(h ? realId(h.si) : null, h ? realId(h.da) : null); } gens.push(next); }
  return gens;
}

const factorAmt = p => Math.abs(p - 0.1875) < 1e-6 ? 6 : p > 0.3 ? 2 : p >= 0.2 ? 4 : p >= 0.15 ? 5 : p >= 0.11 ? 3 : p >= 0.06 ? 2 : 1;

// アウトブリード（雑種強勢）: 5代以内に父方と母方の両方に出る祖先がいない配合。現実の雑種強勢は走る力より丈夫さに出るので、体質に大きく、能力に小さく効かせる。
// 4代までの28頭のうち known 頭以上が分かっている血統だけ（分からない祖先が多いと、クロスがないとは言えない）
const OUTBREED = { known: 21, all: 1, hl: 6 };
// 血の多様さ: 仔の4代の16頭の父系の大系統（父系不明は数えない）が多いほど、全能力に足す。[系統の数, 足す点]（多い順）
const DIVERSE = [[11, 2], [10, 1]];
// 4代までの祖先のうち分かっている頭数と、4代の16頭の大系統の数
const pedKnown = gens => gens.slice(1, 4).reduce((a, row) => a + row.filter(id => H(id)).length, 0);
const pedGroups = gens => new Set(gens[3].filter(id => H(id)).map(id => groupOf(lineOf(id)).k).filter(k => k !== OTHER_GROUP.k)).size;

function findNicks(sid, dsid) {
  const sk = maleKeys(sid), dk = dsid ? maleKeys(dsid) : new Set();
  const out = NICKS.filter(n => sk.has(n.s) && dk.has(n.ds)).slice(0, 2);
  if (S && dsid) {
    // 前の版のセーブで数えた分も足す（系統の付いた馬は、前は key がその他や上の系統だった）
    const a = lineOf(sid), b = lineOf(dsid), ks = new Set([a + '>' + b, ...[1, 0].map(v => lineOfAt(sid, v) + '>' + lineOfAt(dsid, v))]), c = [...ks].reduce((t, k) => t + (S.nicks[k] || 0), 0);
    if (c >= 2) out.push({ nm: `自家ニックス（${lineName(a)}×母父${lineName(b)}）`, b: { spd: 1, sta: 1, pow: 1, qui: 1, gut: 1, int: 1 }, own: true });
  }
  return out;
}

function preview(sid, did) {
  const m = H(did);
  const gens = pedGens(sid, did, 5);
  const occ = new Map();
  gens.forEach((row, k) => { const half = row.length / 2; row.forEach((id, i) => { if (!id) return; let o = occ.get(id); if (!o) { o = { id, s: [], d: [] }; occ.set(id, o); } o[i < half ? 's' : 'd'].push(k + 1); }); });
  const crosses = [];
  for (const o of occ.values()) {
    if (o.s.length + o.d.length < 2) continue;
    crosses.push({ ...o, pct: [...o.s, ...o.d].reduce((a, g) => a + Math.pow(0.5, g), 0), both: o.s.length > 0 && o.d.length > 0 });
  }
  crosses.sort((a, b) => b.pct - a.pct || a.id.localeCompare(b.id));
  const F = kin(sid, did);
  const bonus = {}; let miracle = false, maxPct = 0;
  for (const c of crosses) {
    if (!c.both) continue;
    maxPct = Math.max(maxPct, c.pct);
    if (Math.abs(c.pct - 0.1875) < 1e-6) miracle = true;
    const h = H(c.id), amt = factorAmt(c.pct);
    for (const f of (h && h.f) || []) bonus[f] = (bonus[f] || 0) + amt;
  }
  for (const k in bonus) bonus[k] = Math.min(8, bonus[k]);
  const nicks = findNicks(sid, m ? m.si : null);
  for (const n of nicks) for (const k in n.b) bonus[k] = (bonus[k] || 0) + n.b[k];
  // xb: 全能力に足す分（アウトブリードと血の多様さ。奇跡の血量の2は miracle で別に足す）
  const out = !crosses.some(c => c.both) && pedKnown(gens) >= OUTBREED.known, div = pedGroups(gens), divB = (DIVERSE.find(([n]) => div >= n) || [0, 0])[1];
  return { gens, crosses, F, bonus, miracle, nicks, maxPct, out, div, divB, xb: (out ? OUTBREED.all : 0) + divB };
}

const crossMap = pv => new Map(pv.crosses.filter(c => c.both).slice(0, 6).map((c, i) => [c.id, i + 1]));

function familyOf(h) { let x = H(h.da), g = 0; while (x && x.home && H(x.da) && g++ < 30) x = H(x.da); return x; }
