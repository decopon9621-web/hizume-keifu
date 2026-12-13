// 繁殖牝馬セール: 実際のジェイエスの2つのセール（1月の冬季繁殖馬セールと10月の繁殖馬セール）の週だけ開く（sales.js の SALES。売れ残りは主取）。
// ゲームは実際の2026年10月21日のセールの週に始まり、そのセールの上場馬は実際の馬（sales.js の GAME_START）。終わったセールの上場馬は次のセールまで残す（相場の目安と血統の参照）。
// 上場馬の1割はライバルの世界の繁殖牝馬の群れの牝馬（herd.js。群れに残す値打ちの低い牝馬が多い。ほかの買い手に売れた牝馬は世界を出る）、ほかは名前のない繁殖牝馬
// （群れは実際の1世代の上位500頭の母たちで、2勝クラスより上の牝馬ばかり。実際のセールの多くを占める未出走や下級条件の牝馬は群れにいないので、その外の馬として作る）。
// 8割ほどは受胎馬で、翌年の春（種付けの月の11か月後）に仔が生まれる（生まれる前に買えば自分の牧場の生産馬。流産・死産もある）。
// 値段は繁殖牝馬の相場（valueOf と同じ式）。2025年10月の実際のセールの落札価格（MS_REAL）に、上場頭数ごとの中間・平均が合うように決めている
'use strict';

// lots: 上場頭数、preg: 受胎馬の割合（実際は189頭中156頭）、pregK: 受胎馬の値段に足す種付け料の割合、
// min: 最低価格（万円）、damBv: 名前のない上場馬の母の伝える力の平均（ふつうの牝系）、age: 年齢の幅、
// pc・ps: 繁殖牝馬の値段の基準の素質と散らばり（値段 ＝ 280万 × e^((素質 − pc) ÷ ps) × 0.7 × 年齢の割引 ＋ …。中間・平均が実際のセールに合うように）
const MS = { lots: 60, preg: 0.83, pregK: 0.3, min: 30, damBv: -1.5, ageMin: 4, ageSpan: 9, month: 10, pc: 60.15, ps: 7.5 };
// 実際のセールの成績（2025年10月22日 ジェイエス繁殖馬セール、JBIS。万円、税込）
const MS_REAL = { date: '2025-10-22', offered: 189, sold: 132, med: 220, mean: 698, max: 11000, min: 33 };
// セールごとの上場馬: lots 頭数（実際の上場の3分の1ほど）。damBv・ageMin・ageSpan は MS と同じ意味（名前のない上場馬）。
// 冬季は上場が少なく安い（実際の2026年1月21日: 上場35頭・売却24頭・平均405万・最高3,100万、2025年1月22日: 38頭・26頭・平均423万・最高3,100万。税別）。
// 冬季は名前のない上場馬の母の伝える力の平均を下げ（−3）、年齢を1つ上に寄せて、平均を実際に合わせた。
// 冬季の上場は前は12頭。若駒のセールと同じく20頭からにした（season.js の SALE_MIN。ここは season.js より先に読むので数で書く）。
// herd: 群れの牝馬の割合。群れの牝馬は値打ちが高く（年々良くなり、6年ほどで値打ちの中央は680万 → 940万）、全部を群れの牝馬にすると中間が実際の3〜4倍になる。前の作り方のライバルの牝馬6頭（1割）と同じ割合
// real: 実際の2026年の成績 [上場, 売却, 中間（資料にない）, 平均, 最高]（万円・税別。umaichi.com）
// cull・top: 群れの牝馬の選び方（herd.js の herdSaleLots。cull が大きいほど群れに残す値打ちの低い牝馬が出る。top は値打ちの高い牝馬の割合）。
//   10月は前は cull 2・top 0.2。2026年12月に JRA のライバルを1世代1000頭にして群れが1,530頭になり、群れの下の方（世代の1,500位ほどの牝馬）が弱くなって、
//   上場する群れの牝馬の中間が340万 → 200万円・上場馬全体の中間が210万 → 200万円に下がった（新しいゲーム8つ）。cull 1・top 0.3 で群れの牝馬 560万・全体 220万円（実際 220万円）。
//   同じ月に実在の国内の種牡馬を280頭にして（受胎の父が安くなった）、全体の平均が 516万 → 456〜474万円（種31〜33。テストの目安450万円以上、実際698万円）に下がったので、top 0.45（469〜486万円。中間は200〜210万円のまま）
const MSALE = {
  js: { lots: MS.lots, damBv: MS.damBv, ageMin: MS.ageMin, ageSpan: MS.ageSpan, herd: 0.1, cull: 1, top: 0.45, real: [172, 119, null, 819, 12000] },
  jsw: { lots: 20, damBv: -3, ageMin: 5, ageSpan: 10, herd: 0.1, cull: 2, top: 0, real: [35, 24, null, 405, 3100] },
};
// 上場馬のG1勝ちの名前（牝馬のG1から）
const MS_G1 = ['桜花賞', 'オークス', '秋華賞', 'ヴィクトリアマイル', 'エリザベス女王杯', '阪神JF'];

// いま上場している繁殖牝馬（名前のない馬と、まだ世界に残っているライバルの牝馬）。終わったセールの馬は買えない
const saleLots = () => !S || !S.mareSale || S.mareSale.closed ? [] : [...S.mareSale.lots, ...S.mareSale.rv.map(rvGet).filter(h => h && h.st === 'mare')];
// 実際のセールの上場馬は、実際の落札額（主取は相場）。出産のあとは相場に戻る
// あなたが繁殖牝馬セールで売った牝馬（sold: [セール, 年, 落札額]。consign.js）は、売った年と次の年は落札額より安くは買い戻せない（買ったばかりの持ち主は、払った額より安くは売らない。若駒のセールで売って、のちに繁殖に上がった牝馬は相場のまま）
const salePrice = h => h.px ?? (h.stock === 'mare' && REAL[h.id] ? h.price : Math.max(valueOf({ ...h, st: 'mare' }), h.sold && S && SALE_BY[h.sold[0]] && SALE_BY[h.sold[0]].mare && h.sold[1] >= S.year - 1 ? h.sold[2] : 0));   // 群れの現役の名牝は名牝の値段（herd.js）
// 実際のセールの上場馬の競走成績（出走数と勝ち数。賞金は勝ち数からおおよそ）
// 資料に出走数がない馬（勝ち数だけ）は、勝ち数からおおよその出走数にする
const realRecord = ([n, w]) => { n ??= Math.max(w, Math.round(4 + w * 4)); return { ...emptyRec(), n, w, ow: Math.max(0, w - 3), e: Math.round(w * 900 + n * 50) }; };

// 上場馬の競走成績（素質から、おおよその形で作る。値段に効くのはG1の勝ち数だけ）
function saleRecord(h) {
  const P = overall(h), r = emptyRec();
  if (P < 56 && rnd() < 0.4) return r;   // 未出走
  r.n = 4 + Math.floor(rnd() * 18);
  r.w = clamp(Math.round((P - 57) / 5 + gauss() * 0.8), 0, Math.min(8, r.n));
  r.p2 = Math.min(r.n - r.w, Math.floor(rnd() * 4)); r.p3 = Math.min(r.n - r.w - r.p2, Math.floor(rnd() * 4));
  if (P >= 76 && r.w >= 3 && rnd() < (P - 74) / 10) r.gw = 1 + (P >= 82 && rnd() < 0.4 ? 1 : 0);
  if (r.gw && P >= 85 && rnd() < 0.3) { r.g1 = 1; h.titles.push(`${h.by + 3} ${pick(MS_G1)}`); }
  r.ow = Math.max(0, r.w - 3);
  r.e = Math.round(r.w * 900 + r.p2 * 300 + r.p3 * 200 + r.gw * 3000 + r.g1 * 10000 + r.n * 50);
  return r;
}

// 名前のない繁殖牝馬を1頭（id は自分の馬と同じ並び。買えばそのまま自分の馬になる）。母系を持つ（dams.js）。
// id・by: 若駒セールの馬の母にするときは、その仔の母の id（'~' ＋ 仔の id。母系の id もそこから決まる）と、仔を産んだ年に合う生年。
// real: 実際のセールの上場馬（js/data/sale2026.js の1頭。名前・父・母と母父・成績・落札額は実際、能力は遺伝の式から）
function makeSaleMare(used, damBv = MS.damBv, id = 'h' + (S.nid++), by = S.year - MS.ageMin - Math.floor(rnd() * MS.ageSpan), real = null) {
  const { s, dam, rec, gn } = unnamedFoal(by, damBv, id, used, real && { s: REAL[real.si], ds: real.ds, dnm: real.dam });
  const h = { id, nm: real && real.nm || npcName(used), sx: 'F', by, gy: by, si: s.id, da: rec.rl || rec.id, ...(rec.rl ? {} : { dam: rec }), ...unnamedBody(s, gn),   // rl: 母が名牝（dams.js の anonDam）
    bv: gn.bv, dg: gn.dg, bvd: gn.bvd, ...(gn.xb ? { xb: gn.xb } : {}), mat: r1((dam.mat || 0) / 2 + gauss() * 1.4), devDone: true, f: [], coat: coatOf(s, {}),
    st: 'mare', home: false, fat: 0, hist: [], titles: [], preg: null, sale: 1 };
  h.r = real && real.rec ? realRecord(real.rec) : saleRecord(h); h.xp = h.r.n;
  if (real && real.price) h.px = real.price;
  return h;
}

// 受胎馬の父（名前のない上場馬と実際の上場馬）: 繁殖牝馬の値打ちに見合う種付け料の種牡馬（2026年の種牡馬と、ライバルの種牡馬。自家の種牡馬とプレイヤーだけの名馬は使わない）
// 近交係数は、無作為に選んだ1頭ずつ確かめる（全頭を確かめると、種牡馬が250頭を超えて遅い）
function saleCover(m) {
  const cap = Math.max(300, 0.6 * salePrice({ ...m, preg: null }));
  const pool = stallionList().filter(s => sireKind(s) !== 'own' && !ovsOf(s) && !playerOnly(s) && feeOf(s) <= cap);   // 海外の種牡馬（海外の世界の米国・欧州の種牡馬も。world.js の ovsOf）は除く
  for (let i = 0; i < 12 && pool.length; i++) { const s = pick(pool); if (kin(s.id, m.id) < 0.125) return s; }
  return null;
}

// セールを開く（k: MSALE の鍵。前のセールは閉じる）。上場馬の1割（herd）はライバルの世界の繁殖牝馬の群れから（herd.js の herdSaleLots。受胎はその牝馬のいまの受胎）、
// ほかは名前のない牝馬（受胎の相手は saleCover）。群れの牝馬が足りないときも名前のない牝馬で埋める。
// 2026年（ゲームを始めた週）の10月のセールは、実際の2026年10月21日のセールの上場馬だけ（受胎馬は翌年の春に出産）
function openMareSale(k = 'js') {
  closeMareSale();
  const c = MSALE[k], due = S.month >= 3 ? S.year + 1 : S.year, used = rvNames(), lots = [];   // 3月（群れの出産と種付け）より後なら、この春に付けた仔（来年の春）
  // ゲームを始めたとき（実際のセールの翌年の10月より前）は、実際のセールの上場馬（js/data/sale2026.js）。受胎の相手も実際（種牡馬の一覧にいなければ相場の相手）
  const real = k === 'js' && typeof REAL_SALE === 'object' && S.year === +REAL_SALE.date.slice(0, 4) ? REAL_SALE.lots.filter(l => REAL[l.si]) : null, cover = new Map();   // 2026年（ゲームを始めた週）は実際の上場馬
  const rv = real ? [] : herdSaleLots(Math.round(c.lots * c.herd), c.cull, c.top);   // JRA と地方の群れの牝馬（world.js）。実際のセールは実際の上場馬だけ
  if (real) for (const l of real) { const m = makeSaleMare(used, MS.damBv, undefined, l.by, l); lots.push(m); cover.set(m, l.cover); }
  else for (let i = lots.length + rv.length; i < c.lots; i++) lots.push(makeSaleMare(used, c.damBv, undefined, S.year - c.ageMin - Math.floor(rnd() * c.ageSpan)));
  S.mareSale = { k, y: S.year, m: S.month, wk: S.week, lots, rv: rv.map(h => h.id), real: real ? REAL_SALE.date : undefined };   // 先に置く（近交係数を引くときに上場馬を H で引けるように）
  for (const m of lots) {
    if (cover.has(m)) { const c = cover.get(m), s = c && REAL[c] && REAL[c].g ? REAL[c] : c ? saleCover(m) : null; if (s) m.preg = pregOut(m, s, due); continue; }
    if (rnd() < MS.preg) { const s = saleCover(m); if (s) m.preg = pregOut(m, s, due); }
  }
  if (k === 'js') S.mareRef = mareRefOf([...lots, ...rv]);
}

// セールを閉じる。上場馬は次のセールまで残す（買えない。相場の目安と血統の参照のため）。売れ残った群れの牝馬は受胎のまま世界へ
function closeMareSale() {
  const ms = S.mareSale; if (!ms || ms.closed) return;
  ms.closed = 1; ms.rv = []; delete ms.until;
}

// 標準の繁殖牝馬（種牡馬の一覧の仔の見込みの相手）の推定の伝える力: 10月のセールの上場馬（群れの牝馬と、実際の上場馬）の平均。次の10月のセールまで変えない
function mareRefOf(lots) {
  const es = lots.filter(m => m.sale || m.st === 'mare').map(ebvOf), k = Math.max(1, es.length);
  return { v: ZERO6.map((x, i) => r1(es.reduce((a, e) => a + e.v[i], 0) / k)), rel: es.length ? +(es.reduce((a, e) => a + e.rel, 0) / k).toFixed(3) : 0.5 };
}

// 出産の月（月の初め。season.js の monthBreeding）: 売れ残っていた受胎馬は売り手のもとで出産する（空胎になって値段が下がる。実際の落札額もやめて相場に）
function saleFoaled() { for (const h of saleLots()) if (h.preg && pregBorn(h.preg)) { h.preg = null; delete h.px; } }

// 一覧の見出しに出す数字（上場頭数・中間・最高・最低）
function saleStats(list = saleLots()) {
  const p = list.map(salePrice).sort((a, b) => a - b);
  return p.length ? { n: p.length, med: p[Math.floor(p.length / 2)], mean: Math.round(p.reduce((a, b) => a + b, 0) / p.length), max: p[p.length - 1], min: p[0] } : { n: 0 };
}
