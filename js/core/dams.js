// 名前のない母系: 母が名簿にいない馬（ライバル・繁殖牝馬セールの上場馬・若駒セールの馬）に、母から5代母までを持たせる。
// 母の記録は仔の dam に入れ子で持ち（{ nm, by, si, dam }）、id は仔の id から決まる（母 '~' ＋ 仔の id、2代母 '~~' ＋ 仔の id …）。
// H からは索引（ANON）で引く。母の父（母父）は、その母が生まれた年に種牡馬だった馬から、血統表での人気に比べて選ぶ
'use strict';

// depth: 持たせる代（5代血統表の母の側が埋まる）、age: 仔を産んだときの母の年齢（5〜13歳）、sire: 母が生まれたときの母父の年齢（4〜21歳）、
// q: 良い母ほど人気の母父になりやすい度合い、wide: 候補が少ない時代（ゲームが進んで血統表より後の年）は、より前に生まれた種牡馬まで広げる
const DAM = { depth: 5, age: [5, 9], sire: [4, 21], q: 0.5, minPool: 6, wide: 10 };
const isAnon = id => typeof id === 'string' && id[0] === '~';

// 母父の候補: 血統表の牡馬のうち、血統表に産駒がいる馬と種牡馬の一覧の馬で、両親が血統表にいる馬（血統表の途中で途切れないように）。
// 人気 ＝ 血統表の産駒の数 ＋ 種付け料の平方根 ÷ 10
let DAM_POOL = null;
function damPool() {
  if (DAM_POOL) return DAM_POOL;
  const kids = {}; for (const h of Object.values(REAL)) if (h.si) kids[h.si] = (kids[h.si] || 0) + 1;
  DAM_POOL = Object.values(REAL).filter(h => h.sx === 'M' && h.by && REAL[h.si] && REAL[h.da] && (kids[h.id] || h.stock === 'sire')).map(h => ({ id: h.id, by: h.by, w: Math.max(0.5, (kids[h.id] || 0) + Math.sqrt(h.fee || 0) / 10) }));   // 産駒も種付け料もない馬も0にしない（対数が −∞ になって重みが崩れる）
  return DAM_POOL;
}
// 生年 by の牝馬の父の候補（年ごとに覚えておく）。z: 人気の対数を標準化した値
const DAM_YEAR = new Map();
function damYear(by) {
  if (DAM_YEAR.has(by)) return DAM_YEAR.get(by);
  let lo = by - DAM.sire[1], pool = [];
  const hi = by - DAM.sire[0];
  for (let k = 0; k < 20 && pool.length < DAM.minPool; k++, lo -= DAM.wide) pool = damPool().filter(x => x.by >= lo && x.by <= hi);
  const ls = pool.map(x => Math.log(x.w)), m = ls.reduce((a, b) => a + b, 0) / (ls.length || 1), sd = Math.sqrt(ls.reduce((a, b) => a + (b - m) ** 2, 0) / (ls.length || 1)) || 1;
  const out = { pool, z: ls.map(l => Number.isFinite((l - m) / sd) ? (l - m) / sd : 0) };
  DAM_YEAR.set(by, out);
  return out;
}
// 生年 by の牝馬の父を選ぶ。avoid: 近すぎると困る馬（その母の仔の父。血縁係数1/8以上は選び直す）、q: 母の質（σA 単位）
function damSire(by, avoid, q = 0) {
  const { pool, z } = damYear(by);
  if (!pool.length) return null;
  const ws0 = pool.map((x, i) => x.w * Math.exp(DAM.q * q * z[i])), ws = ws0.every(Number.isFinite) ? ws0 : pool.map(() => 1), sum = ws.reduce((a, b) => a + b, 0);
  let x = null;
  for (let t = 0; t < 8; t++) {
    let r = rnd() * sum; x = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) { x = pool[i]; break; } }
    if (!avoid || kin(avoid, x.id) < 0.125) break;
  }
  return x.id;
}

// 索引: id → 母の記録。S かライバルの世界が入れ替わったら作り直す。見つからないときは、馬が増えていれば探し直す（足すだけ。id は重ならない）
const ANON = { map: new Map(), S: null, rv: null, sig: '' };
// 母の記録に id・da・性を付けて索引に入れる（id・da・性は保存しない。仔から決まる）
function anonReg(cid, d) {
  const id = '~' + cid, hide = v => ({ value: v, writable: true, configurable: true, enumerable: false });
  // 前のセーブで父を空けていた実際の5代母（名前だけ）に、あとから分かった父を入れる（js/data/sirefill.js の DAM5）
  if (!d.si && typeof DAM5 === 'object' && DAM5[d.nm] && REAL[DAM5[d.nm][1]]) d.si = DAM5[d.nm][1];
  Object.defineProperties(d, { id: hide(id), da: hide(d.dam ? '~' + id : d.dl || null), sx: hide('F') });   // dl: 母が名牝（名簿の牝馬。damLink）
  ANON.map.set(id, d);
}
const anonSig = () => `${S.nid}|${S.rv ? S.rv.nid : 0}|${(S.market || []).length}|${Object.keys(S.ext || {}).length}|${S.mareSale ? S.mareSale.lots.length : 0}${S.act ? `|${S.act.w}:${S.act.lots.length}` : ''}`;   // S.act: 現役馬の市場（local.js）
// 同じ id の馬が2か所にいるとき（ライバルの世界を作り直したときなど）は H と同じ順で勝つように、後から入れる（自分の馬が最後）
function anonScan() {
  ANON.sig = anonSig();
  const roots = [...(S.mareSale ? S.mareSale.lots : []), ...Object.values(S.ext || {}), ...rvAll(), ...(S.market || []), ...(S.act ? S.act.lots : []), ...Object.values(S.horses)];
  for (const h of roots) { let cid = h.id; for (let d = h.dam; d && d.nm; d = d.dam) { anonReg(cid, d); cid = '~' + cid; } }
}
function anonSync() { if (ANON.S !== S || ANON.rv !== S.rv) { ANON.map.clear(); ANON.S = S; ANON.rv = S.rv; anonScan(); } }
function anonGet(id) {
  if (!S) return null;
  anonSync();
  const d = ANON.map.get(id);
  if (d || ANON.sig === anonSig()) return d || null;
  anonScan(); return ANON.map.get(id) || null;
}

// 仔（id cid、生年 cby）の名前のない母と、その母系。avoid: 仔の父、q: 母の質（σA 単位）、nm・si: 分かっている母の名前と父（古いセーブ・実際のセールの母父）、
// line: 実際の母系（[[母の生年, 母の父, 母の名前], [2代母の生年, その父, 名前], …]。js/data/realdams.js）。分かっている代は生年・父・名前をそれに合わせる。
// 名前だけ分かって父の分からない代（5代母）は、父を空けておく（作らない）
// 実際の母系のその代が名牝（名前と生年が同じ。meisinOf）なら、名前のない母にせず { rl: 名牝の id } を返す（名牝の記録につなぐ。血統表と近交は名牝の血統で）。
// 母の名前と父だけが分かるとき（実際のセールの上場馬の母）は、名前が同じで、仔を産める年の生まれで、父も同じ名牝に
function anonDam(cid, cby, avoid, used, q = 0, depth = DAM.depth, nm = null, si = null, line = null, own = new Set()) {
  const L = line && line[0];
  let link = L ? meisinOf(L[2], L[0] || null, cby) : nm ? meisinOf(nm, null, cby) : null;
  if (link && !L && si && REAL[link].si !== si) link = null;   // 同じ名前で父の違う馬
  if (link) return { rl: link };
  if (si && REAL[si] && REAL[si].by + 4 > cby - 3) si = null;   // 生年が合わない父（資料の生年の誤り）は使わない
  let by = L && L[0] ? L[0] : cby - DAM.age[0] - Math.floor(rnd() * DAM.age[1]);
  if (!(L && L[0]) && REAL[si] && REAL[si].by) by = Math.max(by, Math.min(cby - 3, REAL[si].by + 4));   // 父が分かっている（実際のセールの母父）ときは、その父が4歳以上のときの生まれに
  // 実際の父は、その牝馬が生まれたときに3歳以上で、仔の父と違う馬だけ使う（資料の読み違いで、ありえない血統にならないように）
  const real = L && REAL[L[1]] && L[1] !== avoid && by - REAL[L[1]].by >= 3 ? L[1] : null, named = L && L[2];
  const d = { nm: nm || named || damName(used, own), by, si: real || si || (named && !L[1] ? null : damSire(by, avoid, q)) };
  if (named) own.add(named);
  if (depth > 1) { const x = anonDam('~' + cid, by, d.si, used, 0, depth - 1, null, null, line && line.length > 1 ? line.slice(1) : null, own); if (x.rl) d.dl = x.rl; else d.dam = x; }
  if (S) { anonSync(); anonReg(cid, d); }
  return d;
}
// 母系の牝馬の名前: 生きている馬の名前（used）と、同じ母系の中だけは重ねない。used には足さない（母系の5頭ずつを足すと、生きている馬の名前の組が早く尽きる）。
// 前の部品は NPC_PRE（自分の冠名と重なるものを除く）と足す言葉（NR_WORDS）、後ろは npcName の語尾で、約4万2千通り（9文字まで。前と後ろは同じ言葉にしない）。
// NPC_PRE と語尾の約1,500通りだけのころは、冠名のある馬主の馬の名前と重なって尽き、母系の牝馬の約4分の1が「ミチノク＋数字」（npcName の最後の手段）になっていた
let DAM_PRE = null, DAM_PRE_KAN;
function damName(used, own) {
  const kan = S && S.kan || '';
  if (!DAM_PRE || DAM_PRE_KAN !== kan) { DAM_PRE = [...new Set([...NPC_PRE, ...NR_WORDS])].filter(p => !(kan && (p.startsWith(kan) || kan.startsWith(p)))); DAM_PRE_KAN = kan; }
  NPC_TAIL ||= [...new Set([...NPC_SUF, ...NAME_PARTS, ...NR_WORDS])];
  for (let i = 0; i < 60; i++) {
    const a = pick(DAM_PRE), b = pick(NPC_TAIL), n = a + b;
    if (a !== b && n.length <= 9 && !used.has(n) && !own.has(n) && !ownKan(n) && !realNm(n)) { own.add(n); return n; }   // realNm: 実在の馬の名前（races.js）
  }
  return npcName(used);
}
// 母が名簿にいない馬に母系を持たせる（古いセーブ・最初の世代のライバル）。若駒セールの馬の母（名前と父だけの { nm, si }）は、それを母にして上の代を足す。
// line: 実際の母系（最初の世代のライバル）。mig: 古いセーブで後から付けた母系（その馬の遺伝は母系なしで決まったので、伝える力の推し量りには使わない）
function ensureDam(h, used, line = null, mig = false) {
  if (!h || h.real || (h.da && !isAnon(h.da)) || (h.dam && h.dam.by)) return false;
  const old = h.dam && h.dam.nm ? h.dam : null;
  const d = anonDam(h.id, h.by, h.si, used, 0, DAM.depth, old && old.nm, old && old.si, line);
  if (d.rl) { h.da = d.rl; delete h.dam; return true; }   // 母が名牝
  h.dam = d; h.da = '~' + h.id;
  if (mig) h.dmig = 1;
  return true;
}

// ライバルの保存の形: 母系を [名前, 生年, 父, 名前, 生年, 父, …] の1列に（id は仔から決まる）。いちばん上の母の母が名牝（dl）なら、最後にその id
function packDam(d) { const a = []; for (; d && d.nm; d = d.dam) { a.push(d.nm, d.by, d.si); if (d.dl) a.push(d.dl); } return a; }
function unpackDam(a) {
  const dl = a.length % 3 === 1 ? a[a.length - 1] : null; let d = null;
  for (let i = a.length - (dl ? 4 : 3); i >= 0; i -= 3) d = d ? { nm: a[i], by: a[i + 1], si: a[i + 2], dam: d } : { nm: a[i], by: a[i + 1], si: a[i + 2], ...(dl ? { dl } : {}) };
  return d;
}

// ---- 名牝につなぐ ----
// 名牝（名簿の牝馬 DAMS）の名前 → 名牝（同じ名前が何頭かいれば生年で選ぶ）
let MEISIN_NM = null;
// 名前 nm・生年 by の牝馬が名牝なら、その id。生年が分からなければ（5代母は名前だけのことがある）、仔の生年 cby の4〜22年前に生まれた同じ名前の名牝
function meisinOf(nm, by, cby = null) {
  if (!nm) return null;
  MEISIN_NM ||= DAMS.reduce((m, d) => m.set(d.nm, [...(m.get(d.nm) || []), d]), new Map());
  const d = (MEISIN_NM.get(nm) || []).find(x => by ? x.by === by : cby != null && cby - x.by >= 4 && cby - x.by <= 22);
  return d ? d.id : null;
}
// 馬 h の名前のない母系の中の名牝（名前と生年が同じ牝馬）を、名牝の記録につなぐ（前のセーブ。herd.js の meisinMigrate）。
// 母が名牝なら h.da を名牝の id に、もっと上の代なら1つ下の母の dl に（その上の名前のない代は捨てる。名牝の血統がある）。返り値はつないだか
// sh: 2028年から作り直した世界（前の版）で、実際の母系の生年をずらした年数（herd.js の meisinShift）。ずらした生年でも比べる
function damLink(h, sh = 0) {
  if (!h || !h.dam || !isAnon(h.da)) return false;
  const of = d => meisinOf(d.nm, d.by) || (sh ? meisinOf(d.nm, d.by - sh) : null);
  let id = of(h.dam);
  if (id) { h.da = id; delete h.dam; return true; }
  for (let d = h.dam; d.dam; d = d.dam) if ((id = of(d.dam))) { d.dl = id; delete d.dam; return true; }
  return false;
}
