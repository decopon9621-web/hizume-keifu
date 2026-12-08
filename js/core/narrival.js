// 地方の名前のある地元の馬（南関東4場と門別）: 自分の地方の馬と同じ地元の番組（local.js の locProgram）を、同じ格付け
// （南関東は格付ポイント、門別は番組賞金）で走る。設計は docs/design/nar/rivals.md、実際の頭数の調べは docs/design/nar/rivals-research.md。
// ・世代: 地方の上の40頭（world.js の RG.nar.perCrop。交流重賞を走る馬。12場）のほかに、南関東と北海道の「厚み」の馬を、実際の在厩頭数に合わせて持つ（ユーザーの決め 2026-12-07）。
//   年齢ごとの頭数の目安は NRV.n。毎年1月に2歳を作り、南関東には JRA から来る3歳を足す。強さは地区の世代の中の順位の割合から（NRV.lad。格ごとの出走の割合と相手の強さから）
// ・週ごと（season.js の nextWeek から nrWeek）: 走れる馬が今週の開催日の番組から出られるレースを選ぶ。自分の馬の出るレースは local.js の locWeek が
//   出走表に入れて走らせ（nrField）、ほかのレースは着順を軽く決める（nrLight。映像の計算はしない）。週の選びは馬と週から決まる値（hashU）、軽いレースはレースごとの流れ、
//   故障は馬と週の流れ（subRng）なので、本の乱数の数は名前のある地方馬の数や自分の地方の馬の出る・休むで変わらない
// ・格付け: h.lp が、南関東の馬は格付ポイント、門別の馬は番組賞金（万円）。格と組は自分の馬と同じ式（locGradeOf・monGradeOf）。h.lyr は門別で走った年
// ・戦績の表には、交流重賞・海外・地元の重賞のほかは、直近の NRV.hist 走だけ残す（保存を軽く）
'use strict';

// 実際の頭数は docs/design/nar/rivals-research.md: 在厩 南関東4場 2,644頭（2022年11月）・門別 852頭（2025年7月1日。2歳371・3歳160・4歳以上321）。
// 南関東の年に走った頭数（推し）は 2歳 約900・3歳 約3,000（JRA からの転入が多い）・4歳 約1,100・5歳 約550・6歳以上 約1,200、門別は 2歳515・3歳394・4歳181…
const NRV = {
  // 年齢ごとの厚みの馬の頭数の目安（上の40頭のうちのこの地区の馬のほか）。在厩に合わせた（南関東 約2,650・門別 約850 で、上の40頭の分を引いた）。
  // 初めの世界と前の版のセーブはこの頭数を作り、年の替わりは、前の歳からこの頭数の比になるよう引退させる（南関東の C3 の下限に届かない馬を先に）
  n: { 南関東: { 2: 310, 3: 780, 4: 500, 5: 345, 6: 245, 7: 170, 8: 110, 9: 70 }, 北海道: { 2: 360, 3: 200, 4: 100, 5: 72, 6: 40, 7: 26, 8: 17, 9: 12 } },
  // 上の40頭のうちのこの地区の馬（世代あたり。型の所属の割合 NAR_BLOCK_W から）。厚みの馬の順位はその下から。
  // 南関東は A級（のべの5.6%）を上の40頭（世代の約6%）だけにし、厚みの馬は B1 の境（割合 q0）から下に（はじめは上の40頭のすぐ下からで、A2 の強さの厚みの馬が
  // 2・3歳の交流重賞の地元の枠に多く入り、交流重賞の地方馬の勝ちが種3つで 約18% → 約26% に増えた。実際は2026年 4/38）
  top: { 南関東: 20, 北海道: 6 }, q0: { 南関東: 0.083, 北海道: 0 },
  // 南関東の所属の割合（在厩頭数。大井1,006・船橋530・川崎594・浦和514）
  blkW: { 大井: 1006, 船橋: 530, 川崎: 594, 浦和: 514 },
  // 南関東の2歳が3歳に残る割合と、1月に JRA から南関東へ来る3歳の強さ（世代の順位の割合 in3q から下。いちばん上の馬は来ない）。
  // 来る頭数は、3歳の目安から残った2歳と門別から来た馬を引いた数（毎年およそ430頭）
  stay3: 0.92, in3q: 0.1,
  // 門別の開催の終わりに南関東へ移る割合（2歳・3歳・4歳から。実際は2歳の19%）
  toSouth: { 2: 0.19, 3: 0.1, old: 0.03 },
  // 前走から少なくともあける週と、走れる週（疲れが抜けた週）に走る割合（地区ごと）、走らない週に抜ける疲れ（点。自分の馬とほかのライバルは8）。
  // 実際は在厩1頭あたり年に 南関東 約14走・門別は開催の30週に約12走。疲れの抜け方が8・割合 0.85/0.9 だと 9.5走・7.6走で、1レースの名前のある馬は65%・70%だった。
  // 14/16・0.95/1 で 11.7走・10.0走、78%・81%（半年回した値）。ほぼ毎週走れるようにしても 12.2走・11.4走で頭打ち（格ごとのレースの数と名前のある馬の格の数が合わない分は、名前のない馬で埋まる）
  gap: 2,
  rec: { 南関東: 14, 北海道: 16 }, run: { 南関東: 0.95, 北海道: 1 },
  // ふだんのレースの戦績を残す数
  hist: 4,
  // 軽い結果の、当日の運のほかの揺れ（点。LUCK.k 倍する前。展開・枠・馬場・騎手などの分。nrLight を本の計算に合わせた値）
  lsd: 1.0,
  // 重賞に出る強さ（相手の強さからこの点まで弱くても出る）
  sgGap: 8,
  // 世代の中の順位の割合（0 がいちばん上）→ 素質（成長100%・牡馬の当日の強さ）。2025年の3歳以上の格のレースののべの割合（rivals-research.md の表4）の格の境目に、
  // 格の相手の強さ（LOC_KIND の str・MON_OPP）の間で区切った値（nrPlace の NR_SOUTH_CUT と MON_OPP − 2）を置いた。
  // 南関東 A1（オープン・重賞）3.5%・A2 2.1%・B1 2.7%・B2 6.3%・B3 11.6%・C1 21.0%・C2 34.0%・C3 18.7%。
  // 門別 オープン・重賞 2.4%・A1 1.5%・A2 2.6%・A3 1.0%・A4 2.6%・B1 1.3%・B2 1.6%・B3 3.3%・B4 5.5%・C1 6.1%・C2 7.0%・C3 12.4%・C4 52.8%
  lad: {
    南関東: [[0, 79], [0.035, 69], [0.056, 64], [0.083, 62], [0.146, 58], [0.262, 52.5], [0.472, 46], [0.812, 40.5], [1, 33]],
    北海道: [[0, 72], [0.024, 64], [0.039, 59.5], [0.065, 54.5], [0.075, 50.5], [0.101, 48.5], [0.114, 47.5], [0.13, 46.5], [0.163, 45.5], [0.218, 42.5], [0.279, 40.5], [0.349, 39], [0.473, 33.5], [1, 18]],
  },
};
// 2歳の世代の頭数（厚み）と、年の替わりに前の歳から残す割合（門別から南関東へ移った分を数に入れる）
const nrPer = c => NRV.n[c][2];
function nrKeep(c, a) {
  const N = NRV.n[c], T = NRV.toSouth, ts = x => T[x] ?? T.old;
  if (c === '北海道') return Math.min(1, (N[a] ?? 0) / Math.max(1, (N[a - 1] ?? 0) * (1 - ts(a - 1))));
  if (a === 3) return NRV.stay3;
  return Math.min(1, (N[a] ?? 0) / Math.max(1, (N[a - 1] ?? 0) + NRV.n.北海道[a - 1] * ts(a - 1)));
}
// 1月に JRA から南関東へ来る3歳の頭数
const nrIn3 = () => Math.max(0, Math.round(NRV.n.南関東[3] - NRV.stay3 * NRV.n.南関東[2] - NRV.toSouth[2] * NRV.n.北海道[2]));
const NR_CIRCS = ['南関東', '北海道'];
// 地区（南関東・北海道。ほかの所属と海外の馬は null）・地元の場・名前のある地元の現役馬
const nrCirc = h => h && h.rg === 'nar' ? (NAR_SOUTH.has(h.blk) ? '南関東' : h.blk === '北海道' ? '北海道' : null) : null;
const nrAt = h => h.blk === '北海道' ? '門別' : h.blk;
const nrLocals = () => rvAll().filter(h => h.st === 'train' && nrCirc(h));
// 南関東の所属を割合で選ぶ
const nrBlk = c => c === '北海道' ? '北海道' : (k => k[pickU(k.map(b => NRV.blkW[b]), rnd())])(LOC_SOUTH);
// 世代の順位の割合 q の素質
function nrLadder(c, q) {
  const L = NRV.lad[c], i = L.findIndex(([x]) => x >= q);
  if (i <= 0) return L[Math.max(0, i)][1];
  const [qa, va] = L[i - 1], [qb, vb] = L[i];
  return va + (vb - va) * (q - qa) / Math.max(1e-9, qb - qa);
}

// ---- 格付け ----
// 格 g と組 ku（自分の馬と同じ式。md はその週の月日）
function nrGrade(h, md = locMdNow()) {
  const a = ageOf(h), p = h.lp || 0;
  if (h.blk === '北海道') { const g = monGradeOf(p, a, h.r.n, h.r.w, md); return { g, ku: monSub(p, g) }; }
  const m = mdMonth(md), g = locGradeOf(p, a, m, h.r.n);
  return { g, ku: g ? locKumiOf(p, g, a, m) : 0 };
}
// 自分の馬の形（locCan・locRaceFor に渡す）
const nrPseudo = (h, gk) => ({ sx: h.sx, r: h.r, hist: h.hist, cert: h.cert, jsh: h.jsh, loc: { at: nrAt(h), g: gk.g, kumi: gk.ku, pts: h.lp || 0 } });
// 格の表示（馬の頁）
function nrGradeText(h) {
  if (!nrCirc(h) || h.lp == null) return '';
  const gk = nrGrade(h);
  if (h.blk === '北海道') return `${monGradeName(gk.g, gk.ku)}（番組賞金 ${Math.round(h.lp)}万円）`;
  const g = gk.g;
  return `${g === '2n' ? '2歳（未出走）' : g === '2' ? '2歳' : g === '3' ? '3歳（格付け前）' : g ? `${g}・${LOC_KUMI.nm[gk.ku || 0]}の組` : '格付けなし'}（格付ポイント ${Math.round(h.lp)}）`;
}
// 一覧の短い格（ライバルのタブ）
function nrGradeShort(h) {
  const { g, ku } = nrGrade(h);
  if (h.blk === '北海道') return /^[ABC]\d$/.test(g || '') ? monGradeName(g, ku) : g === '2n' ? '2歳新馬' : /^2/.test(g || '') ? '2歳' : '3歳';
  return g === '2n' || g === '2' ? '2歳' : g === '3' ? '3歳' : g || '格付けなし';
}
// ライバルのタブの地方の一覧の1回に見せる頭数（ui/rivals.js）
const RV_SHOW = 60;
// 地方の重賞の格の名前（戦績の表の札）
const NR_BIG = g => !!g && /^(G|Jpn|S|H)/.test(g);

// ---- 週ごと ----
// NR_PLAN: { w: 通しの週, plan: Map(レースの id → { rc, hs: 名前のある馬, ku: 組 }) }。自分の馬の出るレース（locWeek）が出走表に入れる
let NR_PLAN = null;
// 門別の開催の終わりの次の週（南関東へ移る）
const NR_MON_END = (() => { const d = LOC_DAYS.filter(x => x.venue === '門別'); return d.length ? d[d.length - 1].wk + 1 : -1; })();
// 自分の馬の今週の地元のレース（id → 組）。locWeek と同じ選び（交流重賞を走った馬は除く）
function nrMineRaces(raced) {
  const by = new Map();
  for (const h of locHorses()) {
    if (raced.has(h.id)) continue;
    const rc = locChoice(h); if (!rc || !rc.loc) continue;
    if (!by.has(rc.id)) by.set(rc.id, { rc, hs: [] });
    by.get(rc.id).hs.push(h);
  }
  return new Map([...by].map(([id, x]) => [id, { ku: !x.rc.jx && locKind(x.rc.lk) && locKind(x.rc.lk).kumi ? locRaceFor(x.rc, x.hs).kumi : null, n: x.hs.length }]));
}
// 走らせる（nextWeek。JRA と交流重賞のあと、自分の地方の馬の locWeek の前）。走った馬は raced に足す
function nrWeek(raced) {
  NR_PLAN = null;
  if (!S || !S.rv || !rgOn()) return;
  if (S.week === NR_MON_END) nrMonEnd();
  const days = LOC_WEEK[S.week] || [], all = days.length ? nrLocals().filter(h => !raced.has(h.id)) : [];
  if (!all.length) return;
  const w = absWeek(), mineR = locHorses().length ? nrMineRaces(raced) : new Map(), plan = new Map();
  // 名前のある馬の頭数の枠は、自分の馬がそのレースに出るかによらない（自分の馬の分は頭数を越える。exchange.js の exchJraIn・expedition.js の tripInbound と同じ）。
  // 前は自分の馬の分を引いたので、自分の馬が出る週はそのレースから1頭が押し出され、ほかのレースの顔ぶれまで玉突きで変わった（重賞では押し出された上の馬が休み、
  // 次の週の交流重賞の地元の枠が変わって、自分の地方の馬が走るか休むかで JRA の結果と本の乱数の順が変わった）
  for (const d of days) for (const rc of locProgram(d)) { const m = mineR.get(rc.id); plan.set(rc.id, { rc, hs: [], ku: m ? m.ku : null, cap: rc.heads }); }
  // くじは馬と週から決まる値（hashU）。1つの流れで引くと、自分の馬のレースに入る馬が1頭変わっただけで、その週のほかの馬（A級の馬も）の選びがみなずれ、
  // 交流重賞の地元の枠に出られる馬の数が変わって本の乱数の数が変わった（自分の地方の馬が走るか休むかで JRA の結果が変わる）
  {
    const md = locMdNow(), U = (k, h) => hashU(S.seed || 1, k, S.year, S.week, h.id);
    const ready = all.filter(h => !isInj(h) && h.fat <= REST_FAT && !(h.lastW != null && w - h.lastW < NRV.gap)).map(h => [U('nro', h), h]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    const info = new Map(ready.map(h => { const gk = nrGrade(h, md); return [h, { a: ageOf(h), gk, ps: nrPseudo(h, gk), go: U('nrg', h) < NRV.run[nrCirc(h)] }]; }));
    const used = new Set();
    // 0) 全国交流の重賞（TRIP_OPEN）: よその地区の名前のある地方馬が、他地区の枠まで先に入る（expedition.js の tripInbound）
    for (const x of plan.values()) { tripInbound(x, used, raced); exchJraIn(x, used, raced); }   // JRA 交流には名前のある JRA のライバル（exchange.js）
    // 0') JRA 交流の地元の馬は、ほかのレースより先に、出られる馬から馬とレースのくじで頭数まで（自分の馬がほかのレースに出ても休んでも、JRA 交流の顔ぶれと
    // JRA のライバルの着順が変わらないように。ほかのレースは自分の馬で頭数や組が変わり、そこから押し出された馬が JRA 交流に入ると JRA の結果まで変わっていた）
    for (const x of plan.values()) {
      if (!x.rc.jx) continue;
      const want = ready.filter(h => !used.has(h) && info.get(h).go && locCan(info.get(h).ps, x.rc, info.get(h).a)).map(h => [U('nrj' + x.rc.id, h), h]).sort((p, q) => p[0] - q[0]);
      for (const [, h] of want.slice(0, Math.max(0, x.cap - x.hs.length))) { x.hs.push(h); used.add(h); }
    }
    // 1) 重賞: 出られて強さの届く馬を、格付ポイント・番組賞金の多い順に頭数まで（実際も賞金とポイントの順で選ばれる）
    for (const x of plan.values()) {
      if (!x.rc.sg) continue;
      const want = ready.filter(h => !used.has(h) && info.get(h).go && locCan(info.get(h).ps, x.rc, info.get(h).a) && effRating(h, x.rc) >= x.rc.str - NRV.sgGap).sort((p, q) => (q.lp || 0) - (p.lp || 0));
      for (const h of want.slice(0, Math.max(0, x.cap - x.hs.length))) { x.hs.push(h); used.add(h); }
    }
    // 2) ほかの馬: 地区の割合で走り、出られるレースから（在厩の場を重く。普通戦の組は先に入った馬か自分の馬の組）
    // 出られるレースは、場・格・組・年齢・性・勝ちの有無が同じ馬で同じ（locCan の重賞でない番組の決まり）なので、その組み合わせごとに1度だけ調べる。
    // 門別の3歳条件の馬は番組賞金の一般の格でも変わる（locCan）ので、その格も組み合わせに入れる。JRA 交流は番組賞金の条件（exchCan）があるので馬ごとに調べる
    // 選ぶのは上の格の馬から（同じ格はくじの順）。空きのあるレースへ順に入るので、くじの順のままだと、下の格で1頭の選びが変わると
    // 格をまたぐレース（「Ｂ３・Ｃ１」「Ａ２・Ｂ１」など）を伝って A級まで玉突きが届き、交流重賞の地元の枠と JRA の結果が変わった。
    // 上の格から選べば、ある馬の選びが変わっても、動くのはその馬より下の格の馬だけ
    const races = [...plan.values()].filter(x => !x.rc.sg), can = new Map();
    for (const h of ready.map((h, j) => [nrTier(h, info.get(h)), j, h]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(x => x[2])) {
      const { a, gk, ps, go } = info.get(h);
      if (used.has(h) || !go) continue;
      const at = nrAt(h), g2 = isMon(at) && /^3-/.test(gk.g || '') ? monGen(h.lp || 0) : '', sig = `${at}|${gk.g}|${gk.ku}|${a}|${h.sx}|${h.r.w ? 1 : 0}|${g2}`;
      let plain = can.get(sig); if (!plain) can.set(sig, plain = new Set(races.filter(x => !x.rc.jx && locCan(ps, x.rc, a))));
      const ok = races.filter(x => x.rc.jx ? locCan(ps, x.rc, a) : plain.has(x));
      const opts = ok.filter(x => x.hs.length < x.cap && (x.ku == null || x.rc.jx || !locKind(x.rc.lk).kumi || x.ku === (gk.ku || 0)));
      if (!opts.length) continue;
      const x = opts[pickU(opts.map(o => o.rc.venue === at ? 3 : 1), U('nrc', h))];
      if (x.ku == null && !x.rc.jx && locKind(x.rc.lk) && locKind(x.rc.lk).kumi) x.ku = gk.ku || 0;
      x.hs.push(h); used.add(h);
    }
  }
  NR_PLAN = { w, plan };
  for (const x of plan.values()) {
    if (!x.hs.length) continue;
    for (const h of x.hs) raced.add(h.id);
    if (mineR.has(x.rc.id)) continue;   // 自分の馬のレースは locWeek が走らせる
    subRng(`${S.seed || 1}|nrr|${S.year}|${x.rc.id}`, () => nrLight(x.rc, x.hs, x.ku));
  }
}
// nrWeek の手順2で選ぶ順の格（小さいほど上）。南関東は LOC_GRADES、門別は MON_GRADES の順。格付け前の南関東の3歳はポイントを3歳の格の下限に当てた格、
// 門別の3歳条件の馬は一般の番組に出るときの格（monGen）。2歳と格のない馬はいちばん下
function nrTier(h, { a, gk }) {
  if (h.blk === '北海道') { const i = MON_GRADES.indexOf(/^3-/.test(gk.g || '') ? monGen(h.lp || 0) : gk.g); return i < 0 ? 99 : i; }
  let i = LOC_GRADES.indexOf(gk.g);
  if (i < 0 && a === 3) i = LOC_GRADE_THR[locHalf()][3].findIndex(t => t != null && (h.lp || 0) >= t);
  return i < 0 ? 99 : i;
}
// 自分の馬の地元のレースに入れる名前のある馬と、残りの名前のない馬（makeField の opt）。名前のある馬がいなければ前と同じ頭数（乱数も同じ）
function nrField(rc, g) {
  const x = NR_PLAN && NR_PLAN.w === absWeek() ? NR_PLAN.plan.get(rc.id) : null;
  const rv = x ? x.hs.filter(h => h.st === 'train' && !isInj(h)) : [];
  if (!rv.length) return {};
  const n = Math.max(rc.field, g.length + 4, g.length + rv.length) - g.length - rv.length;
  return { rivals: rv, fillers: new Array(Math.max(0, n)).fill(null) };
}
// 着順を軽く決める（自分の馬のいないレース）: 強さ（当日の強さ）に当日の運と、ほかの揺れ（NRV.lsd）を足して並べる。名前のない馬は相手の強さのまわり（makeField と同じ散らばり）
function nrLight(rc0, hs, ku) {
  const rc = ku != null && locKind(rc0.lk) && locKind(rc0.lk).kumi ? locRaceFor(rc0, [{ loc: { kumi: ku } }]) : rc0;
  const N = Math.max(rc.heads || hs.length, hs.length), k = LUCK.k, nu = LUCK.nu, fr = condSig(3.4) * expLuck(fillRuns(rc, null));
  const runs = hs.map(h => ({ h, p: effRating(h, rc) + k * (luckZ(nu) * condSig(sigmaOf(h)) * expLuck(h.r.n) + NRV.lsd * gauss()) }));
  const fill = [];
  for (let i = hs.length; i < N; i++) fill.push(rc.str + fillZ(rc, gauss()) * fillOf(rc) + k * (luckZ(nu) * fr + NRV.lsd * gauss()));
  const ps = [...runs.map(r => r.p), ...fill].sort((a, b) => b - a);
  // 騎手は同じレースで重ならないように（主戦が乗れなければ同じ所属のほかの騎手。makeField と同じ rgPeople。乱数は使わない）。地方のリーディングにも数える（narleading.js）
  const jks = typeof nlJockeys === 'function' ? nlJockeys(hs) : [], at = runs.map(r => ps.indexOf(r.p) + 1);
  runs.forEach((r, i) => nrRun(r.h, rc, at[i], N, jks[i]));
  if (typeof nlLight === 'function') nlLight(rc, runs.map((r, i) => [r.h, at[i], jks[i]]), N);
}
// 軽く決めたレースの記録（rivals.js の rvRecord の軽い形。戦績の表の行は world.js の rgHome と同じ形）
function nrRun(h, rc, pos, N, jk = null) {
  const a = ageOf(h), jra = !h.rg, wasMaiden = h.r.w === 0, gain = jra ? exchJraGain(h, rc, pos) : 0;   // JRA 交流の JRA のライバル: 勝てば JRA の収得賞金（exchange.js）
  h.r.n++; h.xp = (h.xp || 0) + xpGain(rc);
  if (pos === 1) h.r.w++; else if (pos === 2) h.r.p2++; else if (pos === 3) h.r.p3++;
  if (pos <= 5) h.r.e += locGross(rc, pos);
  h.lastW = absWeek();
  if (jra) { h.r.sk = (h.r.sk || 0) + gain; noteRun(h, rc, pos, { gain, wasMaiden }); }   // JRA のライバル: 前走・続けての出走・除外の印を JRA のレースと同じ記録に（地方なので前走の着順の優先には数えない）
  if (h.rg === 'nar') nrPts(h, rc, pos, a);   // 格付けの点は地方の馬だけ（JRA 交流に来た JRA のライバルは持たない。exchange.js）
  h.hist.unshift([S.year, S.month, rc.nm, rc.sg || '', pos, N, clamp(pos + Math.round(gauss() * 1.5), 1, N), locWeight(h.sx, a, rc), 1 + Math.floor(rnd() * N), '良', null, null, `ダ${rc.dist}`, '', (h.rg === 'nar' ? jk || rgPeople(h).jk : ''), h.bwL || null, 0, '', null, rc.venue, null, null]);
  if (h.rg === 'nar') nrHistTrim(h); else if (h.hist.length > RV.hist) h.hist.length = RV.hist;
  h.fat = clamp(fatAfter(h.fat, rc, h), 0, 100);
  nrInj(h);
}
// レースのあとの故障（world.js の rgHome と同じ割合）。くじは馬と週から決まる流れなので、本の計算で走っても軽く決めても、自分の馬が同じレースを走っても休んでも同じ
// （故障で引退した牝馬は地方の群れに入り、春の種付けで本の乱数を引く。くじがレースの流れによると、自分の地方の馬の出る・休むで JRA の結果が変わっていた）
function nrInj(h) {
  subRng(`${S.seed || 1}|nri|${h.id}|${absWeek()}`, () => { if (rnd() < injP(h) * 0.8) { const o = injDraw(h); if (o.kind === 'retire') rvRetire(h); else injApply(h, o); } });
}
// 格付ポイント・番組賞金と、地元の重賞の勝ち（h.lg。SI と H1 は勝ち鞍に）
function nrPts(h, rc, pos, a) {
  // ほかの地区の交流重賞は、自分の馬の遠征と同じ決まり（expedition.js の tripPtsAt。門別の馬は表3、南関東の馬は表のポイント）
  const at = nrAt(h), add = !pos ? 0 : tripKindAt(at, rc) ? tripPtsAt(at, rc, pos, placeGross(rc, pos)) : locPts(rc, pos, a);
  h.lp = (h.lp || 0) + add;
  if (h.blk === '北海道') { h.lp = Math.min(MON_YEAR.cap, h.lp); if (rc.mon) h.lyr = S.year; }
  if (pos === 1 && rc.sg) { h.lg = (h.lg || 0) + 1; if (rc.sg === 'SI' || rc.sg === 'H1') (h.titles ||= []).push(`${S.year} ${rc.nm}`); }
}
// 戦績の表: 交流重賞・海外・地元の重賞（NR_BIG）は RG.nar.hist まで、ふだんのレースは新しい NRV.hist 走だけ
function nrHistTrim(h) {
  let n = 0;
  h.hist = h.hist.filter(e => NR_BIG(e[3]) || n++ < NRV.hist);
  if (h.hist.length > RG.nar.hist) h.hist.length = RG.nar.hist;
}
// 走ったあと（本の計算で走ったレース: 自分の馬の地元のレースと、交流重賞・海外）: 名前のある地元の馬の格付ポイント・番組賞金と戦績の表
function nrAfter(res) {
  const rc = res.rc;
  res.runners.forEach((rn, i) => {
    if (!rn.rid) return;
    const h = rvGet(rn.rid); if (!h) return;
    if (nrCirc(h)) {
      nrPts(h, rc, rn.stop ? null : i + 1, ageOf(h));
      nrHistTrim(h);
    }
    if (rc.loc && h.st === 'train') nrInj(h);   // 地元の番組のレースの故障は、どのライバルも軽いレースと同じ馬と週のくじ（rivals.js の rvRecord は引かない）
  });
}

// ---- 交流重賞の地元の枠（world.js の rgRank） ----
// 名前のある地元の馬が交流重賞に出られるか（自分の馬の locExtraCan と同じ決まり。ほかの地区の交流重賞にも出る）: 古馬は A級、3歳は B1 の下限以上（門別は番組賞金 350超）、2歳は1勝以上
function nrExtraOk(h, p, a = ageOf(h)) {
  if (a === 2) return h.r.w >= 1;
  const md = p.md || locMdNow(), gk = nrGrade(h, md);
  if (h.blk === '北海道') return a === 3 && p.age === '3' ? (h.lp || 0) > MON_THR[4] : /^A/.test(gk.g || '');
  if (a === 3 && p.age === '3') return (h.lp || 0) >= LOC_GRADE_THR[locHalf(mdMonth(md))][3][2];
  return gk.g === 'A1' || gk.g === 'A2';
}

// ---- 門別の開催の終わり: 一部の馬が南関東へ移る（実際は2歳の19%が南関東へ。冬に移る馬は57%） ----
function nrMonEnd() {
  subRng(`${S.seed || 1}|nrm|${S.year}`, () => {
    for (const h of nrLocals()) {
      if (h.blk !== '北海道') continue;
      const a = ageOf(h), p = NRV.toSouth[a] ?? NRV.toSouth.old;
      if (rnd() >= p) continue;
      const pts = Math.round(h.r.e || 0), fl = a >= 3 ? LOC_FLOOR[Math.min(6, a)] ?? 0 : 0;   // 地方の賞金は全額がポイントに（local.js の locFromMon）
      if (pts < fl) continue;
      h.blk = nrBlk('南関東'); h.lp = pts; delete h.lyr;
    }
  });
}

// ---- 年の替わり（world.js の rgNewYear から。年齢が上がったあと） ----
// 引退: 10歳。ほかは地区・年齢ごとに、前の歳の頭数に残す割合（nrKeep。頭数の目安 NRV.n の比）を掛けた数まで。南関東は前の年の末に C3 の下限（LOC_FLOOR）に
// 届かなかった馬を先に（実際は南関東で走れない）、残りは種の別の流れでくじ（格の低い馬からではない。南関東は格付ポイントが減らないので、低い格の古馬もいる）。
// 門別で前の年に走った馬の番組賞金は年齢の割合に。新しい2歳の厚みの世代と、南関東に JRA から来る3歳
function nrNewYear() {
  if (!S.rv || !rgOn()) return;
  subRng(`${S.seed || 1}|nry|${S.year}`, () => {
    const by = new Map();
    for (const h of nrLocals()) {
      const a = ageOf(h), c = nrCirc(h);
      if (a >= RG.nar.retire) { rvRetire(h); continue; }
      if (c === '北海道' && h.lyr === S.year - 1) { const r = MON_YEAR[Math.min(7, a)]; if (r) h.lp = Math.round((h.lp || 0) * r); }
      if (a >= 3) { const k = c + a; if (!by.has(k)) by.set(k, { c, a, hs: [] }); by.get(k).hs.push(h); }
    }
    for (const { c, a, hs } of by.values()) {
      const fl = c === '南関東' && a >= 4 ? LOC_FLOOR[Math.min(6, a - 1)] : null, want = Math.round(hs.length * nrKeep(c, a));
      const out = fl != null ? hs.filter(h => (h.lp || 0) < fl) : [], rest = hs.filter(h => !out.includes(h)).map(h => [rnd(), h]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      out.push(...rest.slice(Math.max(0, want)));
      for (const h of out) rvRetire(h);
    }
    for (const c of NR_CIRCS) nrMakeCrop(c, S.year - 2, nrPer(c));
    for (const h of nrMakeCrop('南関東', S.year - 3, nrIn3(), NRV.in3q)) nrFromJra(h);
    for (const h of nrLocals()) if (h.lp == null) h.lp = 0;   // 上の40頭の新しい2歳（world.js の rgHerdCrop）
  });
}
// JRA から南関東へ来た3歳: JRA の戦績（2〜9戦。1割は1勝）と、本賞金からの格付ポイント（自分の馬の転入と同じ locPtsFromJra）
function nrFromJra(h) {
  const w = rnd() < 0.1 ? 1 : 0, n = 2 + Math.floor(rnd() * 8), p2 = Math.floor(rnd() * 2), p3 = Math.floor(rnd() * 2);
  const e = w * 560 + p2 * 224 + p3 * 140 + Math.floor(rnd() * 3) * 70;
  h.r = { ...emptyRec(), n: Math.max(n, w + p2 + p3), w, p2, p3, e, sk: w * 400 };
  h.xp = h.r.n; h.lastW = absWeek() - 4 - Math.floor(rnd() * 12);
  h.lp = locPtsFromJra(e);
  h.jr = { n: h.r.n, a: 3, sk: h.r.sk };   // JRA に登録されていた（再登録とステップ競走の申し込みの決まり。locjra.js の locExJra）
}

// ---- 名前 ----
// 地元の馬の名前の部品。冠名のない名前（races.js の npcName）は部品が 74 個（74×74 通り）で、地元の馬を千頭単位で足すと尽きて「ミチノク＋数字」になる。
// 地元の馬は、前の部品（NPC_PRE と NR_WORDS）と後ろの部品（NPC_TAIL と NR_WORDS）で約4万通りから（9文字まで。冠名で始まる名前は除く。npcName と同じ決まり）
const NR_WORDS = ['アカツキ', 'アケボノ', 'イカヅチ', 'イナホ', 'ウララ', 'オボロ', 'カガリビ', 'カスミ', 'カナタ', 'キララ', 'コハク', 'コマチ', 'サザナミ', 'シオン', 'シズク', 'シラユキ', 'スズラン', 'センリ',
  'タチバナ', 'ツムギ', 'トキワ', 'ナデシコ', 'ハヤテ', 'ヒバリ', 'ヒメユリ', 'フブキ', 'ホタル', 'マツリ', 'ミヤビ', 'ムサシ', 'モミジ', 'ヤマト', 'ユウナギ', 'ヨツバ', 'リンドウ', 'ワカバ', 'ヒナタ', 'ミソラ',
  'アマネ', 'イズミ', 'カエデ', 'サツキ', 'チハヤ', 'ツクシ', 'ナギ', 'ハルカ', 'ヒスイ', 'ミズキ', 'ユズ', 'レンゲ', 'アドミラル', 'アトラス', 'アンバー', 'イーグル', 'ウィナー', 'エコー', 'エンペラー', 'オーロラ',
  'オリオン', 'カーニバル', 'キャプテン', 'クイーン', 'グランド', 'グローリー', 'コメット', 'サファイア', 'サンダー', 'シャイン', 'ジャスパー', 'シリウス', 'スカイ', 'ステップ', 'ストライク', 'スピリット', 'セレナ',
  'ソニック', 'ダイヤ', 'ダンサー', 'チャンプ', 'ティアラ', 'テンポ', 'トパーズ', 'トレジャー', 'ナイト', 'ネオン', 'ハーモニー', 'バロン', 'ピース', 'ファイヤー', 'フェアリー', 'フラッシュ', 'プリンス', 'ブルーム',
  'フロンティア', 'ヘブン', 'ペガサス', 'ベル', 'ホープ', 'マジック', 'ミラクル', 'メロディ', 'モーメント', 'ライジング', 'ラッキー', 'リバティ', 'リズム', 'ルビー', 'レジェンド', 'レインボー', 'ロイヤル', 'ワンダー',
  'エメラルド', 'オパール', 'ガイア', 'キング', 'クリスタル', 'ゴールド', 'シルバー', 'スマイル', 'センチュリー', 'ソウル', 'タイタン', 'チャーム', 'ドリフト', 'ノーブル', 'バニラ', 'ビート', 'ブリーズ', 'ポラリス',
  'マリン', 'ミスト', 'メテオ', 'ラピス', 'ルミナス', 'ロータス', 'アモーレ', 'ヴィータ', 'エスポワール', 'グラツィア', 'セレーノ', 'ドルチェ', 'ベラ', 'ボヌール', 'リベルタ', 'ルナ', 'アルバ', 'ソーレ', 'フィオーレ',
  'プリマ', 'ノーチェ', 'カムイ', 'ピリカ', 'シリカ', 'ハマナス', 'ライラック', 'エゾ', 'トカチ', 'ヒダカ', 'ミナミ', 'サウス', 'ベイ', 'ハーバー', 'リバー', 'ブリッジ', 'タワー', 'シティ', 'パーク', 'ガーデン'];
let NR_NAME_A = null, NR_NAME_B = null;
function nrName(used) {
  NR_NAME_A ||= [...new Set([...NPC_PRE, ...NR_WORDS])]; NR_NAME_B ||= [...new Set([...NAME_PARTS, ...NPC_SUF, ...NR_WORDS])];
  const kans = owWorld().kans;
  for (let i = 0; i < 80; i++) {
    const n = pick(NR_NAME_A) + pick(NR_NAME_B);
    if (n.length <= 9 && !used.has(n) && !ownKan(n) && !kans.some(k => n.startsWith(k))) { used.add(n); return n; }
  }
  return npcName(used);
}

// ---- 世代を作る ----
// 地区 c の生年 by の厚みの馬を n 頭（名前のない母の仔。父は地方の世代と同じ narPool）。強さは地区の世代の順位の割合で（上の40頭のこの地区の馬の下から。
// q0 を渡せば、割合 q0 から下に並べる: JRA から来る3歳）
function nrMakeCrop(c, by, n, q0 = null) {
  const crop = []; if (!(n > 0)) return crop;
  const used = rvNames(), pool = narPool(by); if (!pool.length) return crop;
  for (let i = 0; i < n; i++) {
    const id = 'r' + (S.rv.nid++), { s, rec, gn } = unnamedFoal(by, -1, id, used, { s: drawSire(pool), ds: null }, pool);
    const sx = rnd() < 0.45 ? 'F' : 'M', body = unnamedBody(s, gn);
    body.t = +clamp(body.t - 0.6, -1, 1).toFixed(2);   // 地方はダート（world.js の rgMakeCrop と同じ）
    crop.push({ id, rg: 'nar', blk: nrBlk(c), nm: '', sx, gel: sx === 'M' && rnd() < 0.15 ? 1 : undefined, by, gy: by, si: s.id, da: rec.id, dam: rec,
      ...body, xp: 0, st: 'train', fat: 0, r: emptyRec(), hist: [], gwH: [], coat: coatOf(s, {}), lp: 0 });
  }
  // 牡牝それぞれの中の順位の割合で（地方は牝馬も同じ格を走る。牝馬の素質には当日に弱く走る分 sexTyp を足し、当日の強さを牡馬と同じにする）
  crop.sort((a, b) => overall(b) - overall(a));
  const top = NRV.top[c], lo = q0 ?? Math.max(NRV.q0[c], top / (top + nrPer(c))), nS = { M: crop.filter(h => h.sx !== 'F').length, F: crop.filter(h => h.sx === 'F').length }, j = { M: 0, F: 0 };
  for (const h of crop) {
    const k = h.sx === 'F' ? 'F' : 'M', q = lo + (j[k]++ + 0.5) / nS[k] * (1 - lo);
    const d = nrLadder(c, q) + sexTyp(h) - overall(h);
    h.g = h.g.map(v => abAdd(v, d)); h.bv = rvBv(h); h.nm = nrName(used);
    S.rv.list[h.id] = h;
  }
  return crop;
}
// 初めの世界と前の版のセーブ: 2〜9歳の厚みの世代（年齢ごとの頭数の目安 NRV.n）を作り、3歳以上には戦績を、名前のある地元の馬みなに格付ポイント・番組賞金を付ける
function nrInit() {
  if (!S.rv || !rgOn()) return;
  for (const c of NR_CIRCS) for (let a = 2; a < RG.nar.retire; a++) {
    for (const h of nrMakeCrop(c, S.year - a, NRV.n[c][a] ?? 0)) if (a >= 3) { nrSynth(h); nrPlace(h); }
  }
  for (const h of nrLocals()) if (h.lp == null) nrPlace(h);
}
// 前の版のセーブ（名前のある地元の馬に格付けがない）: 読み込みで1回だけ（save.js の restoreRivals）
function nrTopUp() {
  if (!S || !S.rv || !rgOn()) return;
  const L = nrLocals();
  if (!L.length || L.some(h => h.lp != null)) return;
  nrInit();
}
// 強さに合う格に置く（格付ポイント・番組賞金をその格の幅の中に）。2歳と、まだ走っていない馬は0
function nrPlace(h) {
  const a = ageOf(h); h.lp = 0;
  if (a <= 2 || !h.r.n) return;
  const md = locMdNow(), e = effRating(h, { sf: 'ダ', dist: 1600, venue: nrAt(h), md, cls: 'loc' });   // 当日の強さ（牝馬の減量と弱く走る分を含む）
  if (h.blk === '北海道') {   // 門別: 格ごとの相手の強さ（MON_OPP）の近い格の、番組賞金の幅の中に
    const i = MON_GRADES.findIndex(g => e >= MON_OPP[g] - 2), j = i < 0 ? MON_GRADES.length - 1 : i, lo = Math.max(0, MON_THR[j]), hi = j > 0 ? MON_THR[j - 1] : lo + 400;
    h.lp = Math.round(lo + (hi - lo) * (0.2 + 0.6 * rnd()));
    return;
  }
  // 南関東: 格の相手の強さ（LOC_KIND の str）の間の中ほどで区切った格の、格付ポイントの幅の中に（3歳の C級は格付け前の目安の幅）
  const g = NR_SOUTH_CUT.find(([, v]) => e >= v)[0], T = LOC_GRADE_THR[locHalf()][Math.min(8, Math.max(3, a))], i = LOC_GRADES.indexOf(g);
  let lo = T[i], hi = i > 0 ? T[i - 1] : lo + 1500;
  if (lo == null) [lo, hi] = NR_C3Y[g];
  h.lp = Math.round(lo + (hi - lo) * (0.2 + 0.6 * rnd()));
}
const NR_SOUTH_CUT = [['A1', 69], ['A2', 64], ['B1', 62], ['B2', 58], ['B3', 52.5], ['C1', 46], ['C2', 40.5], ['C3', -Infinity]];
const NR_C3Y = { C1: [400, 700], C2: [150, 400], C3: [0, 150] };
// 3歳以上の厚みの馬の今までの戦績（地元の格の勝ち方から）: 出走は2歳の秋から年 NRV の割合ほど、勝ちは強さから
function nrSynth(h) {
  const a = ageOf(h), yrs = a - 2 + (S.month - 1) / 12, per = h.blk === '北海道' ? 7 : 9;
  const n = Math.max(1, Math.round(yrs * per * (0.7 + 0.3 * rnd()))), wr = clamp(0.1 + 0.02 * gauss(), 0.03, 0.3);
  const w = clamp(Math.round(n * wr), 0, n), p2 = Math.round((n - w) * 0.12), p3 = Math.round((n - w) * 0.11);
  h.r = { ...emptyRec(), n, w, p2, p3, e: Math.round(w * (h.blk === '北海道' ? 45 : 150) + (p2 + p3) * (h.blk === '北海道' ? 10 : 40)) };
  h.xp = +Math.min(40, n * 1.0).toFixed(1); h.lastW = absWeek() - 3 - Math.floor(rnd() * 6);
}
