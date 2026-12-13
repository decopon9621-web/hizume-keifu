// 常駐ライバル: 名前のある架空の競走馬（1世代1000頭）。自分の馬と同じ規則でレースを選んで走り、年を取って引退する。
// 最初の世界は2026年の実際の馬を型にした RIVAL_SEED（js/data/rivals.js）、その後の世代は毎年1月に遺伝の式で作る。
// 設計は docs/design/rivals.md・rivals-data.md。ライバルは S.rv に持ち、セーブは別の文書に分ける（save.js）
'use strict';

// runP・runG1: 走れる状態で実際に申し込む割合（G1は見送りにくい）。hist: 残す戦績の数（詳細シートで全部を見せる。ふつうの馬は引退までに40戦もしない）。
// studs: 世界に残す種牡馬の上限（獲得賞金の多い順。輸入の種牡馬も入る。ふだんは年齢と種付け料でやめる分（RV_STUD）で頭数が決まり、上限は保存の大きさの守り。前は200頭で、これが頭数を決めていた）。mares: 繁殖牝馬の群れの上限（herd.js。群れに残す値打ちの順）。hall: 殿堂に残す数（新しい順）。near: 惜しかった馬（G1 を勝たずに G1 の2着・3着が nearMin 回以上）に残す数（新しい順。rvRetire）。
// 保存は縮めて分けて書くので（save.js）、上限は大きさのためでなく、何十年遊んでも際限なく増えないためのもの
// perCrop: 1世代の頭数。上位100頭は2026年の実際の馬の型、その下（オープン級〜1勝クラス級）は遺伝の式から作る。2026年12月に500頭から1000頭に（牡馬は世代の約750位・牝馬は約1,500位まで。RV_SEX）。2027年からの世代は群れの牝馬の仔（herd.js）。gel: 牡馬のうちせん馬の割合
// g1Max: JRA の G1 に申し込むライバルの上限（当日の見込みの強い順。rvChooseAll）。相手のそろった G1 は、勝ち目の薄い陣営が回避する。
//   実際の G1 は上位10頭ほどが勝ち負けで（5〜9番人気の勝ちは約2割）、10番人気より下はほとんど勝たない（約3%。2017〜2024年の192レースで6勝）。
//   上限がないと古馬の G1 にライバルが12頭ほど申し込み、いちばん強い馬より8〜10点弱い馬が10番人気より下に並んで、10番人気以下が約7%勝った。
//   あふれた馬は次の候補（同じ週の G2・G3 など）へ回る。出走馬の残りは名前のない馬（races.js の fillZ。上が詰まり下が長い）
const RV = { perCrop: 1000, runP: 0.8, runG1: 0.92, hist: 60, retireAge: 8, studs: 340, mares: 700, hall: 500, near: 300, nearMin: 2, gel: 0.08, g1Max: 10 };
// 新しい世代の強さ: 世代の中の順位 → 成長100%の素質。2026年の実際の世代の上位（RIVAL_CROPS の古馬）から、経験の上積みの分を引いた値。
// 200位からは2023年生（2026年に3歳・4,543頭）の順位の値と分位点から（tools/rivals/fit.txt。500位はおよそ2勝クラスの水準。800位から下は牝馬の下の方の順位に使う）。
// 1000位からは分位点（90% 65.6・75% 57.7。75% は1,136位）を正規分布（SD 約13）でつなぎ、800位の値に続くように少し下げた（1,500位はおよそ1勝クラスの下の方）。
// 値は牝馬の減量を込みにした当日の強さ（実際の当てはめと同じ物差し。牝馬の素質はその分高い。下の RV_SEX）
const RV_TARGET = [[1, 94], [10, 86], [50, 78.5], [100, 75], [200, 71.3], [300, 68.5], [400, 66.8], [500, 64.5], [600, 62.9], [700, 61.6], [800, 60.4], [1000, 58.6], [1200, 56.9], [1500, 54.4]];
// 牡馬と牝馬は、それぞれの中の順位で強さを合わせる: 牡馬の j 番目は、牡牝合わせた順位 1 ＋ c ×（j − 1）、牝馬の j 番目は c ÷（c − 1）× j ＋ f0 の強さ（牝馬は当日の強さ。
// 素質は牡馬より弱く走る分 sexTyp を足す。ability.js の sexAdj）。実際の2026年の世代（tools/rivals/fit.pl の当てはめ。2022・2023年生）では、牡牝合わせた上位の約3分の2が牡馬で、
// 牡馬の j 番目は合わせた順位の約1.5j、牝馬の j 番目は約2.9j（たとえば2023年生の100番目の牡馬 72.6・牝馬 68.6）。前は牡牝をまとめて並べ、上位の半分が牝馬だった。
// f0: いちばん上の牝馬を少し下げる（1番目の牝馬が4位）。当日の運を実際の大きさにしたあと（data/races.js の LUCK）、年の最高のレーティングと牝馬の最高の差が平均5.4ポンドに縮んだので
// （実際は2016〜25年度で中央値7・平均6.6）。1.5 では差が7.2・牡馬混合の G1 の牝馬が9.7%（実際 約12%）に下がりすぎた。下の順位はほとんど動かない（30番目で0.3点）
const RV_SEX = { c: 1.5, f0: 1 };
// 世代の年齢ごとの頭数の割合（強い馬は残りやすい。6歳・7歳は引退した分を減らす）。最初の世界で足すときと、毎年の引退（rvNewYear）で使う。
// 2026年に走った馬は5歳1,115頭・6歳568頭・7歳270頭（tools/rivals/fit.txt）
const RV_KEEP = { 3: 1, 4: 1, 5: 1, 6: 0.7, 7: 0.4 };   // 3〜5歳も1世代の頭数まで（名前のない馬がライバルになった分、弱い馬から引退する。rvPromote）
// そのうち牝馬は RV_KEEP_F の割合まで（実際は牝馬の多くが5歳までに繁殖に上がる。2026年に走った馬の上位100頭の牝馬は 5歳36%・6歳18%・7歳14%。tools/rivals/fit.pl の当てはめ）
const RV_KEEP_F = { 6: 0.2, 7: 0.15 };

// rvAll: 地方・海外の馬（world.js。h.rg）も含む全部。rvActive: JRA の現役（毎週レースを選んで走る馬）
const rvAll = () => S && S.rv ? Object.values(S.rv.list) : [];
const rvActive = () => rvAll().filter(r => r.st === 'train' && !r.rg);
const rvGet = id => S && S.rv ? S.rv.list[id] : null;
// 使われている名前（新しい馬の名前と重ならないように）。最初の世代のライバルは、表示がどちらでも、ゲームの名前と実名の両方
const rvNames = () => new Set([...rvAll(), ...mine(), ...Object.values(S.ext || {}), ...(S.mareSale ? S.mareSale.lots : [])].flatMap(h => [h.nm, h.nm0, h.rn]).filter(Boolean));
// 日本で付けられるライバルの種牡馬（JRA と地方と輸入。米国・欧州の海外の世界の種牡馬は、牝馬を送って付ける海外の種牡馬で world.js の rgOvsStuds）
const rvStuds = () => rvAll().filter(h => h.st === 'stud' && rgHomeJP(h));

// 引退したライバルの種牡馬の種付け料（万円）。初年度は獲得賞金（本賞金）から、実際の新種牡馬の初年度の種付け料に合わせて決める
// （イクイノックス 獲得22億円→2,000万円、ドウデュース 13.5億円→1,000万円、コントレイル 12億円→1,200万円、ダノンキングリー 5.3億円→300万円）。
// 50万円 ×（獲得賞金 ÷ 1億円）^1.19。2年目からは毎年1月に、2026年の種牡馬・自家の種牡馬と同じく種牡馬リーディングで見直す（season.js の leadingYear）
const RV_FEE = { base: 50, per: 10000, k: 1.19, min: 30, max: 3000 };
const feeRound = v => v < 100 ? Math.round(v / 10) * 10 : v < 1000 ? Math.round(v / 50) * 50 : Math.round(v / 100) * 100;
const rvFirstFee = e => clamp(feeRound(RV_FEE.base * Math.pow(Math.max(0, e) / RV_FEE.per, RV_FEE.k)), RV_FEE.min, RV_FEE.max);

// ライバルの伝える力（育種価）。配合診断に出す推定（父と母の推定の平均と、走った素質から推した分）に、馬ごとに決まった揺らぎを足したもの。
// 母が名前のない馬なら母の分は0、群れの牝馬（herd.js）ならその推定。id から決まるので、読み込みのたびに作り直しても同じ値になる（保存はしない）。
// 種牡馬・繁殖牝馬に上がったら名馬と同じ規則（genetics.js の breedBv。種牡馬は獲得賞金からの最初の種付け料で、毎年の見直しでは変えない）
// 世界を去って血統にだけ残る馬（st 'past'）は、去る前の扱い（ps）で決める
function rvBv(h) {
  const st = h.st === 'past' ? h.ps : h.st;
  if (h.pbv && st === 'mare') { if (h.pbvk) h.bvk = h.pbvk; return h.pbv.slice(); }   // pbvk: 買ったライバルの牝馬だったときの規則の値の印（そのまま）。あなたがセールで売った牝馬は、本当の伝える力のまま（consign.js の consMareToHerd。bvk を付けないので、推定も自分の馬と同じく成績と産駒から）
  if (st === 'stud' || st === 'mare') { h.bvk = st === 'stud' ? 'sire' : 'mare'; return breedBv(h, h.bvk, h.bvk === 'sire' ? rvFirstFee(h.r.e) : 0); }
  const es = ebvOf(studH(h.si)), ed = ebvOf(H(h.da)), relPA = (es.rel + ed.rel) / 4, sA2 = GEN.sA * GEN.sA, sE2 = GEN.sP * GEN.sP - sA2;   // studH: 海外の型の父は伝える力を持つ写し（genetics.js）
  const b = sA2 * (1 - relPA) / (sA2 * (1 - relPA) + sE2), sd = Math.sqrt(sA2 * (1 - relPA) * (1 - b)), z0 = hashN('rvbv', h.id);
  return STATS.map((k, i) => { const pa = (es.v[i] + ed.v[i]) / 2; return r1(pa + b * (h.g[i] - GEN.mu - pa) + sd * (Math.sqrt(GEN.rhoA) * z0 + Math.sqrt(1 - GEN.rhoA) * hashN('rvbv', h.id, i))); });
}

// ライバルの種牡馬で受胎したとき、その馬の控えを S.ext に取る（ライバルの世界から消えても、仔の血統表と遺伝に残す）。
// その馬の血統にいるライバル（ライバルの種牡馬の仔の種牡馬なら、その父も）の控えも取る（keepLine）
function keepRival(s) {
  if (!s || !S.rv || S.rv.list[s.id] !== s) return;
  S.ext ||= {};
  S.ext[s.id] = rvExtCopy(s);
  keepLine(s);
}
const rvExtCopy = h => ({ ...JSON.parse(JSON.stringify(h)), dg: distType(h.d), bvd: bvdOf(h), bv: h.bv || rvBv(h) });
// 馬 h の血統（父母をたどる）にいるライバルのうち、まだ控えのない馬の控えを、戦績を除いて取る（父系が途切れないように）。
// 受胎のほか、元ライバルの牝馬・セールやセリの馬を自分の馬にしたときにも
function keepLine(h) {
  if (!S.rv) return;
  S.ext ||= {};
  for (const id of rvLineIds([h])) { const x = S.rv.list[id]; if (x && !S.ext[id]) S.ext[id] = rvExtCopy({ ...x, hist: [] }); }
}
// 馬たち（roots）の父母をたどって行き着く馬の id（実在の馬・名前のない母系の馬を除く。roots 自身は入れない。受胎の相手もたどる）。
// たどるのは LINE_DEEP 代まで（5代血統表に出る分。群れの仔は母も世界の馬なので、全部たどると何十年かで祖先が際限なく増える）。
// 行き着いた馬の父系（父の父 …）は代を限らずにたどる（系統が途切れないように）
const LINE_DEEP = 5;
function rvLineIds(roots) {
  const out = new Set(), depth = new Map(), q = [];
  const add = (id, d) => { if (!id || REAL[id] || (depth.has(id) && depth.get(id) <= d)) return; depth.set(id, d); q.push(id); };
  for (const h of roots) if (h) { add(h.si, 1); add(h.da, 1); if (h.preg) add(h.preg.si, 1); }
  for (let i = 0; i < q.length; i++) {
    const id = q[i], d = depth.get(id), h = H(id); if (!h) continue;
    if (!isAnon(id)) out.add(id);
    if (d < LINE_DEEP) { add(h.si, d + 1); add(h.da, d + 1); }
  }
  for (const id of [...out]) for (let h = H(id), k = 0; h && h.si && !REAL[h.si] && !isAnon(h.si) && !out.has(h.si) && k < 60; k++) { out.add(h.si); h = H(h.si); }   // 父がもう入っていれば、その父系はその父の番でたどる
  return out;
}

// 戦績（hist）のない馬の、作った成績の収得賞金 sk のうちの芝の分（春の3歳GⅠの並べ方。entry.js の skTurfOf）: 芝の馬（t ≥ −0.15）は、
// 新馬・未勝利の1勝（400万）を引いた分。型と足した馬は戦績を持たないので、前は 0 から始まり、名前のない馬（約1,000万から）の下にいつも並んで除外された
const seedSkT = (t, sk) => t >= -0.15 ? Math.max(0, (sk || 0) - 400) : 0;

// 型から1頭を作る（性 G はせん馬: 牡として走り、種牡馬にはならない）。母系は rvInit で付ける
function rvFromSeed(t, now) {
  const id = 'r' + (S.rv.nid++), gw = [];
  for (let i = 0; i < t.r.g1; i++) gw.push([now - 20 - i * 8, 'G1', false, ageOf({ gy: t.by }) - 1]);
  for (let i = t.r.g1; i < t.r.gw; i++) gw.push([now - 30 - i * 6, 'G3', false, ageOf({ gy: t.by }) - 1]);
  return {
    id, nm: t.nm, sx: t.sx === 'G' ? 'M' : t.sx, gel: t.sx === 'G' ? 1 : undefined, by: t.by, gy: t.by, si: t.si, da: null,
    g: [...t.g], d: t.d, t: t.t, gr: t.gr, tm: t.tm, hl: t.hl, mud: +(gauss() * 0.35).toFixed(2), ca: CA_KIND.map(() => +(gauss() * 0.35).toFixed(2)), plan: t.sty, xp: t.xp,
    st: 'train', fat: 0, r: { ...emptyRec(), ...t.r }, skT: seedSkT(t.t, t.r.sk), hist: [], gwH: gw, coat: coatOf(H(t.si) || {}, {}),
    block: rnd() < 0.5 ? '美浦' : '栗東',
  };
}

// ---- 名前のない馬がライバルになる（ユーザー「名前のない馬も勝ったり2着等になれば名前のある馬になるのかと思ってた」） ----
// 名前のある馬の水準のレース（entry.js の namedLevel: JRA の2勝・3勝クラスとオープン）を勝った名前のない馬と、重賞で2着の名前のない馬は、
// そのレースでの名前・性・年齢・馬主・所属のまま、名前のあるライバルになって走り続ける（applyResult の初め。このレースから戦績に入る）。
// 強さはそのレースで走った当日の強さ（A）が出るように6能力を合わせ、適距離と芝ダートはそのレースの近く。父母は世代の名前のない馬と同じ形
// （その年に供用されていた種牡馬と名前のない母）。それまでの戦績は強さと年齢から作り（rvSynthRec）、そのクラスに出られる勝ち数にそろえる
const PROMOTE_MIN_W = { c2: 2, c3: 3, op: 4 };   // そのクラスのレースに出ていた馬の、それまでの勝ち数の下限（2・3歳のオープンは1）
const promoteOK = (rc, pos) => namedLevel(rc) && !rc.loc && !rc.trip && (pos === 1 || (pos === 2 && isGraded(rc)));
function rvPromote(res) {
  if (!S || !S.rv || !S.rv.list) return 0;
  let n = 0;
  res.runners.forEach((rn, i) => {
    if (rn.rid || rn.hid || rn.mine || rn.local || rn.stop || !rn.nm || !promoteOK(res.rc, i + 1)) return;
    const h = rvFromRunner(rn, res.rc); rn.rid = h.id; rn.promo = 1; n++;   // promo: このレースでライバルになった（テストで名前のない馬の勝ちとして数える）
    for (const f of res.fouls || []) if (f.no === rn.no) f.nm = rn.nm;   // 名前を付け直したとき、不利の記録（foulText・foulNotes）も新しい名前に
  });
  return n;
}
// 名前の一覧（rvNames。約4ms）は週ごと、生年ごとの父の候補（sirePool。約6ms）は年ごとに覚える（1週に数頭なので、毎回作ると週送りが約30ms重くなった）
let PROMO_MEMO = null;
const promoMemo = () => { const w = absWeek(); if (!PROMO_MEMO || PROMO_MEMO.S !== S || PROMO_MEMO.y !== S.year) PROMO_MEMO = { S, y: S.year, w: null, used: null, pools: {} }; if (PROMO_MEMO.w !== w) { PROMO_MEMO.w = w; PROMO_MEMO.used = rvNames(); } return PROMO_MEMO; };
function rvFromRunner(rn, rc) {
  const age = clamp(rn.age || 4, 2, RV.retireAge - 1), by = S.year - age, id = 'r' + (S.rv.nid++), M = promoMemo(), used = M.used;
  // 名前のない馬の名前はそのレースの中でしか重ならないようにしていないので、名前のある馬（自分の馬・控えも）と同じなら馬主の冠名で付け直す（結果の行の名前も）
  if (used.has(rn.nm)) rn.nm = npcName(used, owWorld().byId.get(rn.owId) || null); else used.add(rn.nm);
  const { s, rec, gn } = unnamedFoal(by, 0, id, used, null, M.pools[by] ||= sirePool(by)), body = unnamedBody(s, gn);
  offAdd(s.id, 'n');   // 自家の種牡馬の仔になったら、通算の産駒の数にも入れる（勝ち・賞金は rvRecord から）
  const turf = rc.sf === '芝', t = +clamp((turf ? 0.55 : -0.55) + gauss() * 0.2, turf ? -0.1 : -1, turf ? 1 : 0.1).toFixed(2);
  const h = {
    id, nm: rn.nm, sx: rn.sx === 'F' ? 'F' : 'M', gel: rn.sx !== 'F' && age >= 3 && rnd() < RV.gel ? 1 : undefined, by, gy: by, si: s.id, da: rec.id, dam: rec,
    ...body, d: r100(clamp(rc.dist + gauss() * 150, 1000, 3600)), t, xp: 0, st: 'train', fat: 0, r: emptyRec(), hist: [], gwH: [], coat: coatOf(s, {}),
    block: rn.blk === '栗東' ? '栗東' : '美浦', ow: rn.owId || ownerPick((rn.Ad - 70) / 8).id, tr: rn.tr || undefined,   // 調教師もそのレースのまま
  };
  // その日の強さ（rn.Ad）が、このレースで出るように（成長・経験・適性・牝馬の差を込みにした effRating）。戦績を作ると経験が変わるので、作ったあとにもう一度
  const fit = () => { for (let k = 0; k < 3; k++) { const d = (rn.Ad - effRating(h, rc)) / curMul(h); h.g = h.g.map(v => abAdd(v, d)); } };
  fit();
  const minW = rc.cls === 'op' && (rc.age === '2' || rc.age === '3') ? 1 : PROMOTE_MIN_W[rc.cls] || 0;
  if (age >= 3) rvSynthRec(h); else { h.r = { ...emptyRec(), n: 1 + Math.floor(rnd() * 2), w: 1, e: 560, sk: 400 }; h.xp = h.r.n; h.skT = 0; }
  // そのクラスに出られる勝ち数に（収得賞金は未勝利・1勝・2勝・3勝クラスの勝ちの加算、本賞金も同じ形で）。2勝・3勝クラスはちょうど（多いと上のクラスの馬になる）
  const exact = rc.cls === 'c2' || rc.cls === 'c3';
  if (h.r.w < minW || (exact && h.r.w > minW)) {
    const w = minW, add = w - h.r.w;
    h.r = { ...h.r, n: h.r.n + add, w, sk: [400, 500, 600, 900].slice(0, Math.min(w, 4)).reduce((a, v) => a + v, 0) + Math.max(0, w - 4) * 1200, e: Math.max(0, h.r.e + add * 1000) };
    h.xp = h.r.n; h.skT = seedSkT(h.t, h.r.sk);
  }
  fit();
  h.bv = rvBv(h);
  S.rv.list[id] = h;
  return h;
}

// ---- 前の版の世界を直す（1回だけ。save.js の restoreRivals。S.rv.yd） ----
// 2歳の世代の型は、2歳戦の距離から3歳の距離に直した（tools/rivals/youngd.pl。js/data/rivals.js）。前の版で作った世界のその世代の馬も、
// 同じ形の表で適距離と6能力を直す（世界ごとに6能力をずらしてあることがあるので、型の値で置き換えずに、その馬の値を動かす）
const YD_DA = [1200, 1600, 2000, 2400, 3000];
const YD_OFF = [[9, 5, 0, -3, -6], [-14, -6, 0, 5, 11], [4, 0, -2, -2, -3], [1, 4, 3, 0, -3], [-2, -2, 0, 2, 5], [0, 0, 0, 0, 0]];
const YD_VT = { 逃げ: 8, 先行: 2, 差し: -4, 追込: -10 };
// 適距離 d の6能力の形（build.pl・youngd.pl の shapeOf）。ダート寄り（t < −0.15）はパワーを足す
function ydShape(d, t) {
  const x = clamp(d, 1200, 3000); let i = 0; while (i < 3 && x > YD_DA[i + 1]) i++;
  const f = (x - YD_DA[i]) / (YD_DA[i + 1] - YD_DA[i]), o = YD_OFF.map(r => r[i] + (r[i + 1] - r[i]) * f);
  if (t < -0.15) { o[2] += 8; o[3] -= 6; o[0] -= 1; o[4] += 1; }
  return o;
}
const ydStyle = (g, tm) => { const v = (g[0] - g[3]) + (tm - 50) * 0.12 + (g[1] - 75) * 0.05; return v > 5 ? '逃げ' : v > -1 ? '先行' : v > -7 ? '差し' : '追込'; };
// 6能力 g0 を適距離 d0 の形から d1 の形へ動かし、脚質 sty（気性 tm）と、もとの距離での強さを新しい距離で保つ（youngd.pl の reshape と同じ）
function ydReshape(g0, d0, d1, t, sty, tm) {
  const sf = t >= -0.15 ? '芝' : 'ダ', target = baseRating({ g: g0 }, sf, d0), a = ydShape(d0, t), b = ydShape(d1, t);
  let g = g0.map((v, i) => v + b[i] - a[i]);
  for (let k = 0; k < 12; k++) {
    const m = (g[0] + g[3]) / 2, dl = YD_VT[sty] - (tm - 50) * 0.12 - (g[1] - 75) * 0.05;
    g[0] = m + dl / 2; g[3] = m - dl / 2;
    const sh = target - baseRating({ g }, sf, d1); g = g.map(v => clamp(v + sh, 25, 99));
  }
  g = g.map(v => Math.floor(v + 0.5));
  for (let k = 0; k < 6; k++) { const s = ydStyle(g, tm); if (s === sty) break; const up = YD_VT[s] < YD_VT[sty] ? 1 : -1; g[0] = clamp(g[0] + up, 25, 99); g[3] = clamp(g[3] - up, 25, 99); }
  return g;
}
// 前の版の世界（1回だけ。S.rv.yd）: いちばん若い世代の型の馬（実名で型を引く。引退した馬も）の適距離と6能力を直し、3歳までの現役の芝の収得賞金に
// 作った成績の分（seedSkT）を足す。ゲームの中で得た分は noteRun の記録（芝の分 h.skT・加算 h.skLog）を使う（histGains は、同じ月の同じ名前の
// 芝とダートの条件戦と、走った年の年齢を取り違えるので、記録のない馬だけ）。直した頭数
function rvYoungFix() {
  if (S.rv.yd) return 0;
  const yb = Math.max(...RIVAL_SEED.map(t => t.by)), seed = new Map(RIVAL_SEED.filter(t => t.by === yb).map(t => [realNameOf(t.nm), t]));
  let n = 0;
  for (const h of rvAll()) {
    if (h.rg) continue;
    const t = h.rn && (h.rby ?? h.by) === yb ? seed.get(h.rn) : null;
    if (t && h.d < t.d) { h.g = ydReshape(h.g, h.d, t.d, h.t, h.plan || t.sty, h.tm); h.d = t.d; n++; }   // 引退した馬は脚質（plan）を消してあるので型の脚質
    if (S.year - h.by > 3 || h.st !== 'train') continue;
    const gs = h.skT == null || !h.skLog ? histGains(h) : null;
    const inGame = h.skLog ? h.skLog.reduce((a, x) => a + x[1], 0) : gs.reduce((a, x) => a + x.gain, 0);
    const turf = h.skT ?? gs.filter(x => x.q.sf === '芝' && (x.q.cls === 'op' || x.q.cls === 'c1')).reduce((a, x) => a + x.gain, 0);
    const add = seedSkT(h.t, (h.r.sk || 0) - inGame);
    if (add > 0) { h.skT = turf + add; n++; }
  }
  S.rv.yd = 1;
  return n;
}

// 前の版の世界の「ミチノク＋数字」（1回だけ。S.rv.nf）: 名前の部品が少なかったころ（js/data/names.js の NR_WORDS を足す前）は、名前の組を使い切ると
// npcName が「ミチノク＋4けた」を付けていた（始めたときで母系の名前のない牝馬の約4分の1・ライバル約70頭。1年で約140頭ずつ増える）。
// その名前ごとに新しい名前を1つ決め（生きている馬はふつうの名前の付け方、母系だけの名前は母系の名前の付け方）、S の中のすべての文字列で置き換える
// （ライバル・自分の馬・海外の馬・セールと市場の上場馬・母系の入れ子・重賞の勝ち馬の記録 S.rr・殿堂・戦績・牧場の歩み・出馬表など。名前が鍵の表は鍵も）。
// 番号の名前は生きている馬の名前と重ならないように付けたので、置き換えでほかの馬を書き換えることはない（母系どうしは同じ番号の名前を持ちうるが、同じ新しい名前になるだけ）。
// 置き換えた名前の数
const NF_RE = /ミチノク\d{4}/g, NF_ONE = /^ミチノク\d{4}$/;
// S を深くたどり、文字列の値（と鍵）を f で置き換える。配列とふつうの object の、自分の列挙できる鍵だけ（Map・Set・隠した欄は見ない）。同じ object は1回
function nfWalk(root, f) {
  const seen = new Set(), st = [root];
  const val = (o, k) => { const v = o[k]; if (typeof v === 'string') { if (v.includes('ミチノク')) { const w = f(v); if (w !== v) o[k] = w; } } else if (v && typeof v === 'object') st.push(v); };
  while (st.length) {
    const o = st.pop();
    if (seen.has(o)) continue; seen.add(o);
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) val(o, i); continue; }
    const p = Object.getPrototypeOf(o); if (p !== Object.prototype && p !== null) continue;
    for (const k of Object.keys(o)) {
      val(o, k);
      if (k.includes('ミチノク')) { const w = f(k); if (w !== k && !(w in o)) { o[w] = o[k]; delete o[k]; } }
    }
  }
}
function rvNameFix() {
  if (!S || !S.rv || S.rv.nf) return 0;
  const olds = new Set();
  nfWalk(S, s => { for (const m of s.match(NF_RE) || []) olds.add(m); return s; });
  // プレイヤーが付けた名前は残す: 牧場名の中の文字と、自分の冠名が「ミチノク」と重なるときの自分の馬の名前（その名前はどこでもそのまま）
  const kanMi = S.kan && ('ミチノク'.startsWith(S.kan) || S.kan.startsWith('ミチノク'));
  for (const s of [S.farm, ...(kanMi ? mine().flatMap(h => [h.nm, h.nm0]) : [])]) for (const m of (s || '').match(NF_RE) || []) olds.delete(m);
  const map = new Map();
  if (olds.size) {
    const hs = [...rvAll(), ...mine(), ...Object.values(S.ext || {}), ...(S.mareSale ? S.mareSale.lots : []), ...(S.market || []), ...(S.act ? S.act.lots : [])];
    const used = rvNames(), live = new Map();
    for (const h of hs) for (const v of [h.nm, h.nm0, h.rn]) if (v) { used.add(v); if (NF_ONE.test(v) && !live.has(v)) live.set(v, h); }
    // 母系だけの名前も、この直しの中では used に足す（違う番号の名前どうしが同じ新しい名前にならないように）。
    // 冠名の名前は、馬主の付いた馬（ライバル h.ow）だけ（セール・市場の上場馬や地方の馬は、付けたときと同じく冠名なし）
    for (const o of [...olds].sort()) {
      const h = live.get(o), own = h && S.horses[h.id] === h;
      const nn = !h ? damName(used, new Set()) : h.rg === 'nar' && !own ? nrName(used) : npcName(used, !own && !h.rg && h.ow ? ownerOf(h) : null);
      used.add(nn); map.set(o, nn);
    }
    nfWalk(S, s => s.replace(NF_RE, m => map.get(m) || m));
    if (typeof saveMark === 'function') saveMark();   // 操作しないで閉じても書く（閉じる・隠れるときの saveSync）。書かないと、次に開いたときに別の名前で付け直す
  }
  S.rv.nf = 1;
  return map.size;
}

// 生年 by の仔（前の年 by − 1 の種付け）の父の候補と重み。その年に供用されていた種牡馬:
// 実在の種牡馬（2026年の種牡馬と、2026年に供用されている名馬はやめる年まで。breeding.js の studOut）、その年までに種牡馬入りしたライバルの種牡馬、
// 自家の種牡馬（外の繁殖牝馬にも付けている。season.js の studIncome。own: false で除く）。minFee・maxFee: 種付け料の下限と上限（若駒のセールごと。season.js の MK）。
// 時代を越えた名馬のうち2026年に供用されていない馬は、プレイヤーだけが付けられる（breeding.js の playerOnly。ここでは選ばない）。
// 重み ＝ √（種付け料 ×（1 ＋ 0.6 × 産駒のG1勝ち ＋ 0.15 × 産駒のほかの重賞勝ち））。産駒はライバル（血統にだけ残る馬も）と自分の馬で数えるので、
// 産駒が走る種牡馬ほど付けられ、ライバルと自分の父系が広がる。候補がいなければ（ふつうはない）2026年の種牡馬の全部から
const SIRE_POP = { g1: 0.6, gw: 0.15 };
function sirePool(by, { minFee = 0, maxFee = Infinity, own = true } = {}) {
  const y = by - 1, offs = new Map();
  for (const h of [...rvAll(), ...mine()]) if (h.si && h.r && (h.r.gw || h.r.g1)) { const o = offs.get(h.si) || { g1: 0, gw: 0 }; o.g1 += h.r.g1 || 0; o.gw += Math.max(0, (h.r.gw || 0) - (h.r.g1 || 0)); offs.set(h.si, o); }
  const ok = s => s.g && feeNow(s) >= minFee && feeNow(s) <= maxFee;
  let c = [...SIRES.filter(s => ok(s) && !s.ovs && !playerOnly(s) && realStands(s, y)),   // 海外の種牡馬（world.js）は日本の生産では選ばない
    ...rvStuds().filter(h => ok(h) && (h.retY ?? 0) <= y), ...(own ? byStatus('stud').filter(h => ok(h) && (h.retY ?? 0) <= y) : [])];
  if (!c.length) c = SIRES.filter(s => ok(s) && !s.ovs && !playerOnly(s) && s.by <= y - STUD_OUT.start);
  return c.map(s => { const o = offs.get(s.id) || { g1: 0, gw: 0 }; return { s, w: Math.sqrt(Math.max(10, feeNow(s)) * (1 + SIRE_POP.g1 * o.g1 + SIRE_POP.gw * o.gw)) }; });
}
function drawSire(pool) {
  let r = rnd() * pool.reduce((a, x) => a + x.w, 0);
  for (const x of pool) { r -= x.w; if (r <= 0) return x.s; }
  return pool[pool.length - 1].s;
}

// 名前のない両親から生まれた1頭の遺伝（ライバルの新しい世代と、繁殖牝馬セールの上場馬・若駒セールの馬の母）。生年 by、仔の id cid。
// 父はその年に供用されていた種牡馬から人気に応じて（sirePool）、母は名前のない馬（伝える力の平均 damBv、ふつうは0）で、母系を持つ（dams.js）。
// 仔の遺伝は自分の配合と同じく、両親の血統のインブリード・ニックス・近交を入れる。返り値の rec は仔の dam に入れる母系、dam は遺伝に使う母
// fix: 実際の馬（実際のセールの上場馬）の父 s と母父 ds（血統表の id）。父が能力を持たない血統表の馬なら、ふつうの種牡馬の値で遺伝を計る
// pool: 父の候補（同じ年の仔を何頭も作るときに使い回す）
function unnamedFoal(by, damBv, cid, used, fix = null, pool = null) {
  let s = fix && fix.s ? (fix.s.g ? fix.s : { ...fix.s, g: [62, 62, 62, 62, 62, 62], d: 1800, t: 0, gr: 0, tm: 55, hl: 75 }) : null;
  if (!s) s = drawSire(pool || sirePool(by));
  const z0 = gauss(), bv = STATS.map(() => r1((damBv || 0) + GEN.sA * (Math.sqrt(GEN.rhoA) * z0 + Math.sqrt(1 - GEN.rhoA) * gauss())));
  const rec = anonDam(cid, by, s.id, used, ovOf(bv) / GEN.sAov, DAM.depth, fix && fix.dnm || null, fix && REAL[fix.ds] ? fix.ds : null);
  const dam = rec.rl ? H(rec.rl) : { ...rec, id: '~' + cid, da: rec.da, mat: gauss() * GEN.sM, d: r100(clamp(s.d + gauss() * 300, 1000, 3200)), bv };   // rl: 母が名牝（実際のセールの上場馬。dams.js の anonDam）
  return { s, dam, rec, gn: foalGenes(s, dam, preview(s.id, dam.id), by) };
}
// その馬の素質（育成の運まで足した値）・距離と、両親から決まるほかの性質
const unnamedBody = (s, gn) => ({
  g: gn.g.map((v, k) => abAdd(v, gn.ed[k])), d: gn.d, t: +clamp(s.t * 0.6 + gauss() * 0.4, -1, 1).toFixed(2),
  gr: +clamp(gauss() * 0.4, -1, 1).toFixed(2), tm: Math.round(clamp(55 + gauss() * 15, 10, 99)), hl: Math.round(clamp(75 + gauss() * 8, 40, 99)),
  mud: +clamp(0.6 * mudOf(s) / 2 + gauss() * 0.35, -1, 1).toFixed(2), ca: caChild(s, null),
});

// 新しい世代（生年 by）を作る。順位 from〜to の馬（ふつうは1〜500位の全部。足すときは今いる頭数の次から）。
// foals: 群れの牝馬の仔（herd.js の rvHerdCrop）。slots: いま作る頭数（2歳のセールに取り分けた分を除く）。足りない分と、foals のないとき（最初の世界の世代）は
// 名前のない母の仔で、父はその年に供用されていた種牡馬から人気に応じて（sirePool）。
// 強さは世代の中の順位で決めた水準に合わせる（年々強くも弱くもならない）。頭数が順位の幅と違うときは、順位を幅いっぱいに広げる。体つき・距離・血統は遺伝の式から。
// 3歳以上なら、強さと年齢に合う戦績を付ける。群れの仔の世代は、あとから加わる馬（2歳のセールの売れ残り）のために、合わせる前と後の強さの対応を S.rv.lv に残す。返り値は作った馬
function rvMakeCrop(by, from = 1, to = RV.perCrop, foals = [], slots = to - from + 1) {
  const used = rvNames(), crop = [...foals];
  for (const h of foals) if (h.sx === 'M' && h.gel === undefined && rnd() < RV.gel) h.gel = 1;   // 牡馬の8%はせん馬（名前のない母の仔と同じ）
  let pool = null;
  for (let i = crop.length; i < slots; i++) {
    const id = 'r' + (S.rv.nid++), { s, rec, gn } = unnamedFoal(by, 0, id, used, null, pool ||= sirePool(by));
    const sx = rnd() < 0.5 ? 'F' : 'M';
    crop.push({
      id, nm: '', sx, gel: sx === 'M' && rnd() < RV.gel ? 1 : undefined, by, gy: by, si: s.id, da: rec.id, dam: rec,
      ...unnamedBody(s, gn), xp: 0, st: 'train', fat: 0, r: emptyRec(), hist: [], gwH: [], coat: coatOf(s, {}),
      block: rnd() < 0.5 ? '美浦' : '栗東',
    });
  }
  // 順位ごとの水準に合わせる（牡馬と牝馬は、それぞれの中の順位で。RV_SEX）。牡馬の1番目が from 位、牝馬は3位ごと（from + 2 位から）。
  // 世代でいちばん強い牝馬は、いちばん強い牡馬より約1.8点弱い（実際の2026年の当てはめで、1番目どうしの差は平均1.8点。JPN の年の最高のレーティングでも、牝馬の最高は中央値で7ポンド低い）。
  // from が2位より下なら、上の from − 1 頭は牡馬3分の2・牝馬3分の1とみて、その次の順位から
  // 群れの仔の世代は、あとから加わる馬のための合わせる前と後の対応（S.rv.lv。[素の総合, 当日の強さ, 性]）を、牡牝それぞれ10頭ごとに残す（牡牝で対応が違う。herd.js の joinTarget）
  // 世代の頂点（1位〜5位）は、合わせる前の素の差で揺らす（rvPeak。そろった世代と抜けた1位の世代）。最初の世界の型の下の順位を足すとき（from > 1）は揺らさない。
  // あなたが売った馬（sold。若駒のセールで売った1歳・当歳）は、その馬の素の強さより弱くしない（売った馬は売る前と同じ強さで走る）
  crop.sort((a, b) => overall(b) - overall(a));
  const n = crop.length, pts = [], rk = sexRanker(from, to, n), cnt = { M: 0, F: 0 }, peak = from === 1 ? rvPeak(crop) : null, jx = { M: 0, F: 0 };
  crop.forEach((h, k) => {
    const x = h.sx === 'F' ? 'F' : 'M', raw = overall(h), e0 = rvTargetAt(rk(h)), eff0 = peak ? peak[x](jx[x]++, e0) : e0, eff = h.sold ? Math.max(eff0, raw - sexTyp(h)) : eff0, target = eff + sexTyp(h), delta = target - raw;
    if (foals.length && (cnt[x]++ % 10 === 0 || k === n - 1)) pts.push([r1(raw), r1(eff), x]);
    h.g = h.g.map(v => abAdd(v, delta));
    h.st = 'train'; for (const x of ['gbv', 'dg', 'bvd', 'xb', 'mat', 'rsv', 'ls']) delete h[x];   // 群れの仔の、買われたときのための値（herd.js）
    h.bv = rvBv(h);
    const o = ownerPick((eff - 70) / 8); h.ow = o.id; h.nm = npcName(used, o);   // 強い馬ほど勝率の高い馬主に。名前は馬主の冠名から
    if (S.year - by >= 3) rvSynthRec(h); else if (S.year - by === 2) h.rdy = rvDebutWeek(by);
    S.rv.list[h.id] = h;
  });
  if (foals.length) S.rv.lv = { by, p: pts };
  return crop;
}
// 世代の頂点の形: 順位の表（RV_TARGET）は毎年同じなので、そのままでは世代の1位がいつも94・2位が約92.7になり、遺伝の裾（genetics.js の t 分布）は並びの順にしか効かない。
// 牡牝それぞれ、合わせる前の素の強さ（牝馬は当日の強さ）の1番目と2番目の差 q から、1番目を上げ（up）、2番目から下を詰める（down）。
//   up: q0 から q1 までは1点あたり k1（世代の中で抜ける）、q1 から先は k2（年齢をまとめても抜ける怪物）、max まで。q0 より下は k1 で下げる（lo まで。そろった世代は1位も低い）
//   down: 2番目から下で、順位の表の at 位（牡馬の6番目）の強さより上の馬を、その強さに向けて詰める。2番目の下げ幅が d ×（q − q0）（dq まで）になる割合で、
//     並びは変わらない（牝馬の2番目は at 位より少し上なので、少しだけ下がる）。q0 より下は d0 の割合で広げる（そろった世代は2〜5位が1位に近い）
//   素の差は世代でまちまち（群れの仔の世代、種を変えて33世代: 牡馬の1番目と2番目の差の中央値3.3点、9点を超える世代が3つ・15点を超える世代が2つ）
// 実際の目安は docs/mechanics.md「怪物とたらればの馬」（生涯の JRA の G1 5勝以上は約1.7年に1頭・7勝以上は約5年に1頭、年のレーティングの1位と2位の差はふつう0〜2ポンドで、5ポンド以上は13年に1回）
const RV_PEAK = { q0: 2.5, q1: 11, k1: 0.5, k2: 1.2, max: 8, lo: -0.6, d: 0.45, d0: 0.2, dq: 8, at: 8.5 };
// 1番目の上げ幅（2番目との素の差 q から）
const rvPeakUp = q => Math.max(RV_PEAK.lo, Math.min(RV_PEAK.max, RV_PEAK.k1 * (Math.min(q, RV_PEAK.q1) - RV_PEAK.q0) + RV_PEAK.k2 * Math.max(0, q - RV_PEAK.q1)));
// 世代（強い順に並べた馬）の頂点の形。返り値は牡牝それぞれの関数（その性の j 番目（0 から）の、順位の表からの強さ e → 揺らした強さ）
function rvPeak(crop) {
  const P = RV_PEAK, A = rvTargetAt(P.at), span = rvTargetAt(1 + RV_SEX.c) - A, f = sx => {
    const xs = crop.filter(h => (h.sx === 'F') === (sx === 'F')).slice(0, 2).map(h => overall(h) - sexTyp(h));
    if (xs.length < 2) return (j, e) => e;
    const q = xs[0] - xs[1], up = rvPeakUp(q);
    const c = 1 - (q >= P.q0 ? P.d * Math.min(q - P.q0, P.dq) : P.d0 * (q - P.q0)) / span;   // 2番目から下の詰め方（A からの差に掛ける）
    return (j, e) => j === 0 ? e + up : e > A ? A + (e - A) * c : e;
  };
  return { M: f('M'), F: f('F') };
}
// 牡牝それぞれの順位（RV_SEX）: 強い順に並べた n 頭を from 位から to 位までに置くとき、次の馬の順位を返す関数（牡馬の1番目が from 位、牝馬は from + 2 位から3位ごと）。
// rvMakeCrop・前の版のセーブの直し（rvResex）・地方と海外の世代（world.js の rgMakeCrop）で使う
function sexRanker(from, to, n) {
  const cF = RV_SEX.c / (RV_SEX.c - 1), j = { M: 0, F: 0 }, stretch = n ? (to - from + 1) / n : 1;
  return h => h.sx === 'F' ? from - 1 + cF * ++j.F * stretch + RV_SEX.f0 : from + RV_SEX.c * j.M++ * stretch;
}
// 前の版（牡牝をまとめて並べていた。88c6151 より前）のセーブの世代を、牡牝それぞれの順位に合わせ直す（読み込みで1回だけ。S.rv.sx。save.js の restoreRivals）。
// 型の馬（実名 rn。実際の成績からの強さ）は動かさず、その下の順位から。世代の中の当日の強さの順はそのまま。JRA は世代の頭数の上限（6歳・7歳は RV_KEEP。弱い馬から引退させている）までに置く。
// 地方・海外は world.js の rgResex。前は直さず、前の世代が引退するまでの最大6年、牡馬が1〜2点弱いままだった
function rvResex() {
  const eff = h => overall(h) - sexTyp(h);
  for (let a = 2; a < RV.retireAge; a++) {
    const all = rvActive().filter(h => h.by === S.year - a), crop = all.filter(h => !sexReal(h)).sort((x, y) => eff(y) - eff(x));
    if (!crop.length) continue;
    const from = all.length - crop.length + 1, rk = sexRanker(from, Math.max(from + crop.length - 1, Math.round(RV.perCrop * (RV_KEEP[a] ?? 1))), crop.length);
    for (const h of crop) { const d = rvTargetAt(rk(h)) + sexTyp(h) - overall(h); h.g = h.g.map(v => abAdd(v, d)); h.bv = rvBv(h); }
  }
  if (typeof rgResex === 'function') rgResex();
}
// 世代の中の順位 rank の強さ（RV_TARGET の間を結ぶ。いちばん下の順位より下は、最後の間の傾きで延ばす）
function rvTargetAt(rank) {
  const L = RV_TARGET.length, f = RV_TARGET.findIndex(([r]) => r >= rank), i = f < 0 ? L - 1 : f, [r1_, v1] = RV_TARGET[Math.max(0, i - 1)], [r2, v2] = RV_TARGET[i];
  return r2 === r1_ ? v2 : v1 + (v2 - v1) * (rank - r1_) / (r2 - r1_);
}
// 2歳のデビューの準備ができる週（絶対週）。新馬戦の枠（2歳の6月〜12月と3歳の1〜3月）の多さに比べて引く（実際も新馬戦の数がデビューの数）。
// 1世代1000頭がみな6月にデビューしようとしないように
function rvDebutWeek(by) {
  const W = WEEKS.length, slots = PROGRAM.filter(p => p.cls === 'shinba' && !p.extra).map(p => [(by + (p.age === '3' ? 3 : 2)) * W + p.wk, p.heads || 14]);
  return slots.length ? slots[pickU(slots.map(s => s[1]), rnd())][0] : (by + 2) * W;
}
// 途中から足した3歳以上の馬の戦績: 強さ（成長に合わせて年齢で引く）の水準のクラスまで勝ち上がった形にする。
// 勝ち上がりの水準は2026年の実際のクラスごとの平均（tools/rivals/fit.txt: 2歳の未勝利44・1勝51、古馬の未勝利46・1勝57・2勝63・3勝68）に、抜け出す分の1〜5点を足した値。
// 2歳の秋まででは成長しきっていないので、3歳の1月は強さから20点引いてばらつきを大きくする（1勝が7割・未勝利が2割・2勝が1割ほど）
// 収得賞金はセーブの移し替えと同じ式、本賞金はおおよそ
function rvSynthRec(h) {
  const a = S.year - h.by, ov = overall(h) - sexTyp(h), L = a <= 3 ? ov - 20 + gauss() * 4 : ov - (a === 4 ? 6 : 0) + gauss() * 2;   // 牝馬は当日の強さ（sexTyp を引く）
  const steps = a <= 3 ? [44, 56] : [46, 59, 65, 70], w = steps.filter(v => L >= v).length;
  const n = a <= 3 ? (w ? w + Math.floor(rnd() * 3) : rnd() < 0.4 ? 0 : 1 + Math.floor(rnd() * 3)) : Math.max(w, Math.round(3 + 7 * (a - 3) + gauss() * 2));
  const p2 = Math.round((n - w) * 0.16), p3 = Math.round((n - w) * 0.14);
  const sk = [400, 500, 600, 900].slice(0, w).reduce((s, v) => s + v, 0), e = [560, 780, 1060, 1580].slice(0, w).reduce((s, v) => s + v, 0) + p2 * 250 + p3 * 160;
  h.r = { ...emptyRec(), n, w, p2, p3, e, sk }; h.xp = n; h.skT = seedSkT(h.t, sk);
}
// 世代ごとの頭数を perCrop まで足す（ゲームの初めの型の世代と、前の版の100頭のセーブ）。6歳・7歳は引退した分を減らす（RV_KEEP）
function rvTopUp() {
  for (let a = 2; a < RV.retireAge; a++) {
    const by = S.year - a, have = rvJra().filter(h => h.by === by).length, want = Math.round(RV.perCrop * (RV_KEEP[a] ?? 1));
    if (!have || have >= want) continue;
    const made = rvMakeCrop(by, have + 1, want);
    // 6歳・7歳の牝馬は RV_KEEP_F の頭数まで（足した牝馬の弱い方から除く。型の馬は残す。毎年1月の引退と同じ割合）
    if (RV_KEEP_F[a]) {
      const over = rvJra().filter(h => h.by === by && h.sx === 'F').length - Math.round(want * RV_KEEP_F[a]);
      made.filter(h => h.sx === 'F').sort((x, y) => overall(x) - sexTyp(x) - overall(y) + sexTyp(y)).slice(0, Math.max(0, over)).forEach(h => delete S.rv.list[h.id]);
    }
  }
  S.rv.pc = RV.perCrop;
}

// 新しいライバルの番号の始まり: 自分の馬と控え（S.ext）にいる元ライバル（r…）の番号の次から（世界を作り直しても id が重ならないように）
const rvNidFloor = () => 1 + Math.max(0, ...[...Object.keys(S.horses || {}), ...Object.keys(S.ext || {})].filter(k => /^r\d+$/.test(k)).map(k => +k.slice(1)));

// ゲームを始めるとき: 2026年の型から5世代（2026年の秋に2〜6歳。7歳の世代は年明けに引退する年齢なので作らない）を作る（ゲームは2026年10月第4週に始まる。sales.js の GAME_START）
// 2027年より後から始めるとき（古いセーブ・テスト）は、型の年齢が合うように生年をずらし、その年の2歳の世代を作る
function rvInit() {
  S.rv = { nid: rvNidFloor(), list: {}, hall: [], near: [], key: Math.random().toString(36).slice(2, 10), pend: [], hr: [], sx: 1, yd: 1, nf: 1 };   // sx: 世代を牡牝それぞれの順位で作った世界（rvResex）、yd: 2歳の世代の型を3歳の距離に直した世界（rvYoungFix）、nf: 名前の部品を足したあとの世界（rvNameFix）
  // 型は2026年の世界（2024年生の2歳まで。成績は2026年11月22日まで）。2026年の秋から始めるときは型のまま、
  // 2027年から後に始めるときは、その年の始めの世界として生年をずらし、その年の2歳の世代を作る
  const now = absWeek(), late = S.year > 2026, shift = late ? S.year - 2027 : 0;
  const seedNm = new Map();
  // 型の父（架空）が実際の母父と同じ馬は、実際の父にする（REAL_SIRES。js/data/realdams.js）
  const realSire = t => (typeof REAL_SIRES === 'object' && REAL[REAL_SIRES[t.nm]] ? REAL_SIRES[t.nm] : t.si);
  for (const t of RIVAL_SEED) { const h = rvFromSeed({ ...t, by: t.by + shift, si: realSire(t) }, now); h.bv = rvBv(h); S.rv.list[h.id] = h; seedNm.set(h.id, t.nm); if (realNameOf(t.nm)) { h.rn = realNameOf(t.nm); if (shift) h.rby = t.by; } }   // rby: ずらす前の実際の生年（名牝の型の馬を見つける。herd.js の meisinJoin）
  // 馬主を強さから決め、名前を馬主に合わせて付け直す（型の名前の冠名がその馬主のものなら、そのまま）。実名のある馬はゲームの名前を nm0 に控える
  const used = rvNames();
  for (const h of rvAll()) { const o = ownerPick((overall(h) - 70) / 8); h.ow = o.id; if (!owKan(o) || !h.nm.startsWith(owKan(o))) h.nm = npcName(used, o); if (h.rn) h.nm0 = h.nm; }
  // 型の馬の母系: 実際の母系の生年・父・名前（js/data/realdams.js。型の名前で引く。付け直すのはライバル自身の名前だけ）。ない馬は名前のない母系を作る
  // 名牝の代は生年をずらさない（名牝の記録につなぐ。dams.js の meisinOf）
  const realLine = h => { const l = typeof REAL_DAMS === 'object' ? REAL_DAMS[seedNm.get(h.id)] : null; return l ? l.map(([y, s, nm]) => [y ? (meisinOf(nm, y) ? y : y + shift) : null, s, nm]) : null; };
  for (const h of rvAll()) ensureDam(h, used, realLine(h));
  rvTopUp();   // 型は1世代100頭なので、その下の順位を足す
  // 繁殖牝馬の群れ: いまいるライバルの母から（型の馬の母は実際の母の名前。herd.js）。まだ世代になっていない年の仔と、いまの受胎も
  herdInit();
  if (late) rvHerdCrop(S.year - 2);   // 2026年の秋は、2歳（2024年生）が型にいる。2025年生は年が明けてから群れの仔で（rvNewYear）
  for (const h of rvActive()) if (ageOf(h) >= 3) h.fat = Math.round(rnd() * 30);   // 始めの週にみなが申し込まないよう、前の年の疲れを残す（8ずつ抜ける）
  rgInit();   // 地方・海外のライバル（world.js）
  S.rv.rpc = rgPcNow();   // 地域の1世代の頭数（前の版のセーブで足すかどうかを決める。world.js の rgTopUp）
}

// 実名で表示（系譜タブの「設定とデータ」、S.ui.realNm）。型から作った最初の世代のライバルは、実名 rn（js/data/realnames.js）とゲームの名前 nm0 を持つ。
// 表示に使う nm を、入れているときは実名、ほかはゲームの名前にそろえる（控え S.ext・買った牝馬・出馬表と先週の結果の出走馬も）。後の世代は架空の名前のまま。
// レースの乱数（中止・映像の毛色）と名前の重なりの確かめは nm0 を使うので、切り替えても結果は変わらない。殿堂はゲームの名前と実名を持ち、表示のときに選ぶ
const realNameOf = nm => typeof REAL_NAMES === 'object' && REAL_NAMES[nm] || null;
function setRealName(o) { if (o && o.rn && o.nm0) o.nm = S.ui.realNm ? o.rn : o.nm0; }
function applyNames() {
  if (!S || !S.ui) return;
  for (const h of [...rvAll(), ...Object.values(S.ext || {}), ...mine()]) setRealName(h);
  const runs = [...(S.card ? S.card.races.flatMap(x => x.F) : []), ...(lastRep ? lastRep.races.flatMap(res => res.runners) : [])];
  for (const r of runs) { const h = r.rid && (rvGet(r.rid) || (S.ext || {})[r.rid]); if (h && h.rn && !r.rn) { r.rn = h.rn; r.nm0 = h.nm0; } setRealName(r); }
  if (lastRep) for (const res of lastRep.races) for (const f of res.fouls || []) { const r = res.runners.find(x => x.no === f.no); if (r) f.nm = r.nm; }
}
const rvHallName = e => S.ui.realNm && e[6] ? e[6] : e[0];

// その週に出るレースを選ぶ（自分の馬のおまかせと同じ考え方。走れる状態でも2割は見送る）。
// 重賞は出られる見込みを掛け、数週先の大きな重賞を狙うなら今週は待つ。
// ライバルは現実の申込馬の代わり（entryDraw でフィラーと入れ替わる）なので、1つのレースに申し込むのは、そのレースの申込頭数
// （entryDraw が同じ乱数で引く、実際の混み具合の頭数）まで。超えたら順位の下の馬から次に良いレースへ回し（想定を見て投票先を変える）、
// 回した先も同じように見直す。行き先がなければ今週は申し込まない（疲れが抜けたまま次の週に申し込む）。返り値は レースid → ライバルの配列。
// 決める間は馬の状態が変わらないので、馬ごとに決まる分は1回だけ計る（ability.js の calcBatch）
const rvChoose = () => calcBatch(rvChooseAll);
function rvChooseAll() {
  const now = absWeek(), at = new Map(), picks = new Map();
  for (const h of rvActive()) {
    const a = ageOf(h);
    rvTrainer(h);   // 使い方の癖・デビューの時期は厩舎で変わる
    if (isInj(h) || h.fat > G1_FAT || a < 2 || (a === 2 && S.month < 6) || (h.rdy && now < h.rdy)) continue;   // rdy: デビューの準備ができる週
    const opts = rvSpread(h, weekOptions(h, a, S.week, now, true));
    if (!opts.length || rnd() > (isG1(opts[0].rc) ? RV.runG1 : RV.runP) || waitFor(h, a, opts[0].rc, opts[0].ev, true)) continue;
    at.set(h, { opts, i: 0 });
  }
  const races = new Map(), lim = new Map(), year = Math.floor(now / WEEKS.length);
  const put = (h, i) => { const rc = at.get(h).opts[i].rc; at.get(h).i = i; races.set(rc.id, rc); if (!picks.has(rc.id)) picks.set(rc.id, []); picks.get(rc.id).push(h); };
  const limit = rc => {
    // 実際の申込頭数には外国馬（JRA の国際 G1。FILL.foreign の平均の頭数）も入るので、その分はライバルで埋めない（entryFillers が外国馬にするフィラーを残す）
    // 海外の大レースは、実際に遠征した JRA の馬の頭数（平均 ABROAD_JP）から引く頭数まで
    if (!lim.has(rc.id)) {
      const cap = fullGate(rc), fx = isG1(rc) && !rc.extra ? Math.round(FILL.foreign[rc.nm] || 0) : 0, rng = entryRng(S.seed || 1, 'entry', now, rc.id);
      // ケンタッキーダービーは点の招待を受けた馬だけが出られる（canEnter の tripEnterGate。expedition.js）ので、頭数では切らない
      lim.set(rc.id, rc.nm === KYD.nm ? Infinity : rc.abroad ? abroadDemand(rc, rng) : isFinite(cap) ? Math.max(0, sampleDemand(rc, rng, cap) - fx) : Infinity);
    }
    return lim.get(rc.id);
  };
  for (const h of at.keys()) put(h, 0);
  const cands = new Map(), cand = (h, rc) => { const k = h.id + '|' + rc.id; if (!cands.has(k)) cands.set(k, entryCandidate(h, rc, now)); return cands.get(k); };   // 回るたびに同じ馬を数え直さない
  const next = (h, rid) => { const o = at.get(h), j = o.opts.findIndex((x, k) => k > o.i && x.rc.id !== rid); if (j >= 0) put(h, j); return j >= 0; };
  // JRA の G1 は、当日の見込み（planTop と同じ）の強い順に RV.g1Max 頭まで。下の馬は次の候補へ
  const g1Str = new Map(), strOf = (h, rc) => { const k = h.id + '|' + rc.id; if (!g1Str.has(k)) g1Str.set(k, effRating(h, rc) + dayAdj(h, rc)); return g1Str.get(k); };
  // 回すたびに馬の候補の番号が進むので、必ず終わる
  for (let moved = true; moved;) {
    moved = false;
    for (const [rid, hs0] of [...picks]) {
      const rc = races.get(rid), n = limit(rc);
      let hs = hs0;
      if (isG1(rc) && !rc.extra && hs.length > RV.g1Max) {
        const byS = [...hs].sort((a, b) => strOf(b, rc) - strOf(a, rc) || (a.id < b.id ? -1 : 1));
        hs = byS.slice(0, RV.g1Max); picks.set(rid, hs);
        for (const h of byS.slice(RV.g1Max)) if (next(h, rid)) moved = true;
      }
      if (hs.length <= n) continue;
      // 海外の大レースは、海外遠征に慣れた厩舎の馬が先（招待・登録の段取りに慣れている）。そのあとは収得賞金の順
      const plan = entryPlan(rc), rest = plan.rest, ab = h => rc.abroad && !trFxOf(h).abroad ? 1 : 0;
      // 古馬GⅠ（出走馬の決定の最初の段がレーティング上位）: 110（牝馬106）以上の上位10頭を先に残す（entry.js の stageList と同じ並べ方）
      const cs = hs.map(h => ({ h, c: cand(h, rc) })), rt = ENTRY_RULE.rating, rkey = c => c.rating + (c.sex === 'F' ? rt.fBonus : 0);
      const top = new Set(plan.stages.includes('rating') ? cs.filter(({ c }) => c.kind !== 'foreign' && c.rating != null && c.rating >= (c.sex === 'F' ? rt.minF : rt.min)).sort((a, b) => rkey(b.c) - rkey(a.c)).slice(0, rt.top).map(x => x.h) : []);
      const ranked = cs.map(({ h, c }) => ({ h, k: [top.has(h) ? 0 : 1, hasRight(c, rc, year) ? 0 : 1, ab(h), ...restKey(c, rest, rc, now)], t: rnd() })).sort(cmpKey);
      picks.set(rid, ranked.slice(0, n).map(x => x.h));
      for (const { h } of ranked.slice(n)) {
        const o = at.get(h), j = o.opts.findIndex((x, k) => k > o.i && x.rc.id !== rid);
        if (j >= 0) { put(h, j); moved = true; }
      }
    }
  }
  for (const [rid, hs] of picks) if (!hs.length) picks.delete(rid);
  return picks;
}

// ライバルの申し込み先の順: 期待値の2乗 × 所属の地域の場か（0.2＋その場に来る馬の所属の割合 VENUE_EAST）の重みで引いた順に並べ替える。
// 同じ組のライバルがみな同じレースに集まらないように（実際も美浦の馬の88%は東の場、栗東の馬の75%は西の場で走る）。大きなレースは期待値が大きいので集まる。
// 海外の大レースは RV_ABROAD.pull 倍（遠征する頭数は rvChoose で実際の頭数までに切るので、申し込む側を多めに）
function rvSpread(h, opts) {
  const pref = o => { const e = VENUE_EAST[o.p.venue] ?? 0.5; return (0.2 + (h.block === '美浦' ? e : 1 - e)) * (o.p.abroad ? RV_ABROAD.pull : 1); };
  return opts.map(o => [Math.log(rnd()) / (o.ev ** 2 * pref(o)), o]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
}

// 今週のライバルの申込（想定）。週の初めに1回だけ決めて S.rvPlan に持ち、出走登録の画面（印・おまかせ）と週送りの両方で使う。
// 実際の競馬でも、出馬投票の前に特別登録と想定で相手が分かる
function rvPlan() {
  if (!S.rv) return new Map();
  rvPlanMake();
  return new Map(Object.keys(S.rvPlan.picks).filter(rid => PROGRAM_BY_ID.has(rid)).map(rid => [rid, rvPlanOf(rid)]));
}
function rvPlanMake() {
  const now = absWeek();
  if (S.rvPlan && S.rvPlan.w === now) return;
  S.rvPlan = { w: now, picks: Object.fromEntries([...rvChoose()].map(([rid, hs]) => [rid, hs.map(h => h.id)])) };
  // 保存のあとに決めた（ふだんは週送りの保存の前に決める。読み込んだセーブの写しが別の週・新しいゲーム）: 次の保存か、閉じる・隠れるときに書く（save.js）
  if (typeof saveMark === 'function') saveMark();
}
// 1つのレースの想定（rvPlan().get(rid) と同じ。出られる見込み・相手の強さで1レースずつ引くときに、全部の想定を作り直さない）。
// 読み込みのあとなどで想定と馬の状態が合わなくても、その週に出られない馬は入れない
function rvPlanOf(rid) {
  if (!S.rv) return [];
  rvPlanMake();
  const ids = S.rvPlan.picks[rid], p = PROGRAM_BY_ID.get(rid);
  return ids && p ? ids.map(rvGet).filter(h => h && h.st === 'train' && !isInj(h) && rvCanEnter(h, p)) : [];
}
// そのレースに申し込む予定のライバルのうち、当日の見込み（斤量・馬場などを含む）がいちばん高い値。いなければ0
function planTop(rc) {
  let top = 0;
  for (const r of rvPlanOf(rc.id)) top = Math.max(top, effRating(r, rc) + dayAdj(r, rc));
  return top;
}

// ライバルの結果を記録する（自分の馬の applyResult と同じ項目。お金はライバルの陣営のもの）。pos: 着順（競走中止は null）
function rvRecord(h, rc, pos, rn, res) {
  const wasMaiden = h.r.w === 0;
  const jxG = rc.jx && !h.rg ? exchJraGain(h, rc, pos) : null;   // JRA 交流を勝った JRA の馬の収得賞金（勝ちを数える前のクラス。exchange.js）
  h.r.n++;
  if (pos === 1) { h.r.w++; if (rc.cls === 'op') h.r.ow++; if (isGraded(rc)) { h.r.gw++; h.gwH.push([absWeek(), rc.g, rc.sex === 'F', ageOf(h)]); } if (isG1(rc)) { h.r.g1++; (h.titles ||= []).push(`${S.year} ${rc.nm}`); } }
  else if (pos === 2) h.r.p2++; else if (pos === 3) h.r.p3++;
  if (pos) h.r.e += placeGross(rc, pos);
  if (!h.rg && !rc.loc && !rc.trip) leadAdd(h, rc, pos, pos ? placeGross(rc, pos) : 0);   // 父の種牡馬リーディング（JRA の馬だけ。地方の地元のレースと番組にない全国交流の重賞は入れない。applyResult と同じ）
  const gain = jxG ?? (pos ? skGain(rc, pos, h) : 0); h.r.sk = (h.r.sk || 0) + gain;
  noteRun(h, rc, pos ?? STOP_POS, { gain, wasMaiden });
  h.xp = (h.xp || 0) + xpGain(rc);
  if (pos && !rc.loc) h.hr = Math.round((0.6 * rn.PF + 0.4 * (h.hr ?? rn.PF)) * 10) / 10;
  if (!rc.loc && !rc.trip) rtNote(h, rc, rn, pos);   // レーティング（rating.js）
  if (!rc.loc) { h.bwL = rn.bw; h.bwV = rn.bwV; }   // 地元の番組のレース（自分の馬と走った回）は、見立てと馬体重を書かない（軽いレース nrRun とそろえる。書くと次の本の計算で引く乱数の数が変わる）
  h.hist.unshift(histRow(rc, pos, rn, res));   // 自分の馬と同じ項目（races.js）
  const cap = h.rg ? RG[h.rg].hist : RV.hist;
  if (h.hist.length > cap) h.hist.length = cap;
  h.fat = clamp(fatAfter(h.fat, rc, h), 0, 100);
  // 中止のあとは引退か休養。完走した馬はレースのあとの故障（中止になった分を引く）。
  // 地元の番組のレース（名前のある地元の馬・よその地区の馬・JRA 交流の JRA の馬）の故障は、軽いレースと同じ馬と週のくじ（narrival.js の nrAfter → nrInj）。
  // 自分の地方の馬が同じレースに出るかで、故障のくじと本の乱数が変わらないように
  if (rc.loc) return;
  if (!pos) { const o = stopAfter(); if (o.kind === 'retire') rvRetireRun(h); else h.injW = absWeek() + o.wks; }
  else if (rnd() < Math.max(0, injP(h) - stopP(rc, rn.risk ?? 1))) { const o = injDraw(h); if (o.kind === 'retire') rvRetireRun(h); else injApply(h, o); }   // 故障の重さは自分の馬と同じ（races.js の injDraw）
}
// レースのあとの年の途中の引退。名牝の型の馬（レガレイラ）が群れに入ったら、すぐ名牝の記録に替える（herd.js の meisinJoin。年明けまで群れの相場で買えないように）
function rvRetireRun(h) { rvRetire(h); if (h.st === 'mare' && h.rn) meisinJoin(h.rg || ''); }

// 引退: 牡馬は種牡馬の条件を満たせば種牡馬に、牝馬は繁殖牝馬の群れに（herd.js。実際もほとんどの牝馬が繁殖に上がる。群れに残すのは値打ちの上位で、年明けに決める）。それ以外は去る
function rvRetire(h) {
  h.retY = S.year;
  // 地方・海外の馬は地域の条件（world.js の rgStudOK。繁殖牝馬は群れのある地域だけ。香港は生産をしない）
  // sn: この1年に種牡馬になった印、sc: 種牡馬の条件に届かないが、年明けに足す候補の印（どちらも年明けの rvStudYear で数えて消す）
  if (h.sx === 'M' && !h.gel && (h.rg ? rgStudOK(h) : studOK(h))) { h.st = 'stud'; h.fee = h.fee0 = rvFirstFee(h.r.e); h.sn = 1; }
  else if (h.sx === 'F' && (h.rg ? RG[h.rg].mares > 0 : RV.mares > 0)) h.st = 'mare';
  else { h.st = 'gone'; if (rvStudCand(h)) h.sc = 1; }
  if (h.st !== 'gone') { h.coat ||= coatOf(H(h.si) || {}, {}); h.bv = rvBv(h); }   // 種牡馬・繁殖牝馬として名簿に載るときに毛色と、繁殖の規則の伝える力を決める
  if (h.r.g1) {
    // 名前はゲームの名前（実名は7つ目、地方・海外の馬は8つ目に所属。表示のときに選ぶ）
    S.rv.hall.push([h.nm0 || h.nm, h.by, h.r.n, h.r.w, h.r.g1, (h.titles || []).slice(-3), ...(h.rn || h.rg ? [h.rn || null] : []), ...(h.rg ? [h.blk] : [])]);
    S.rv.hallN = (S.rv.hallN ?? S.rv.hall.length - 1) + 1;
    if (S.rv.hall.length > RV.hall) S.rv.hall.splice(0, S.rv.hall.length - RV.hall);
  } else if (!h.rg) {
    // G1 に届かなかった JRA の馬のうち、G1 で2着・3着が RV.nearMin 回以上の馬は「惜しかった馬」に残す（去る馬は戦績が消えるので）。
    // [名前, 生年, 戦数, 勝ち, G1 の2着, 3着, おもな G1 の着（3つまで）, 実名, 重い故障の回数, 引退の年齢]
    const g1 = h.hist.filter(e => e[3] === 'G1' && (e[4] === 2 || e[4] === 3));
    if (g1.length >= RV.nearMin) {
      (S.rv.near ||= []).push([h.nm0 || h.nm, h.by, h.r.n, h.r.w, g1.filter(e => e[4] === 2).length, g1.filter(e => e[4] === 3).length, g1.slice(0, 3).map(e => `${e[0]} ${e[2]}${e[4]}着`), h.rn || null, h.tdn || 0, ageOf(h)]);
      if (S.rv.near.length > RV.near) S.rv.near.splice(0, S.rv.near.length - RV.near);
    }
  }
  for (const k of ['gwH', 'skLog', 'skT', 'rights', 'excl', 'fat', 'injW', 'ijl', 'lastW', 'lastPos', 'runs', 'hr', 'rt', 'plan', 'xp', 'tr', 'bwL', 'bwV']) delete h[k];
  h.gwH = [];
  if (h.st === 'gone') h.hist = h.sc ? rgKeepHist(h, h.rg ? RG[h.rg].keep : RV_STUD.keep) : [];   // 種牡馬は戦績を残す（詳細シートで見せる）。去る馬は年明けに世界から消える（年明けに足す候補は格の高いレースだけ残す）
  else if (h.rg) h.hist = rgKeepHist(h);   // 地方・海外の馬は格の高いレースだけ（world.js）
  else if (h.st === 'mare') h.hist = rgKeepHist(h, HERD.keep);   // 群れの牝馬も格の高いレースだけ（群れは700頭あり、全部の戦績を持つと保存が重い）
  // データの海外の種牡馬（world.js の OVS_TWIN）になる型の馬は、実在の種牡馬のほうで付ける（世界の種牡馬にも、年明けに足す候補 sc にもしない）。
  // 年明けの引退（world.js の rgNewYear）でも、年の途中の故障の引退（地元のレースの rgHome など）でも同じ。前は年明けの引退のときだけで、
  // 故障で引退した型の馬が年明けに世界の種牡馬になり、群れの父の候補に実在の馬と2頭並んだ
  if (h.sx === 'M' && ovsTwin(h)) { h.st = 'gone'; delete h.sn; delete h.sc; }
}

// ライバルを世界から消す。自分の馬の血統にいる馬と、セールの受胎馬の父は、控え（S.ext）を最後の姿で残す。
// まだ血統に要る馬（need: 世界に残る馬・自分の馬・市場とセールの馬・控えの父母をたどって行き着く馬）は、
// 戦績を除いた形で世界に残す（st 'past'。種付けの一覧・ライバルの表には出ない。ライバルの父系が途切れないように）
function rvDrop(h, need = null) {
  if (h.st !== 'past' && ((S.ext && S.ext[h.id]) || saleLots().some(m => m.preg && m.preg.si === h.id))) { S.ext ||= {}; S.ext[h.id] = { ...rvExtCopy(h), st: 'gone' }; }   // 血統にだけ残っていた馬は、控えをもう取ってある
  if (need && need.has(h.id)) rvPast(h);
  else delete S.rv.list[h.id];
}
function rvPast(h) {
  if (h.st !== 'past') h.ps = h.st;   // 去る前の扱い（伝える力の決め方に使う）
  h.st = 'past'; h.hist = []; h.gwH = [];
  for (const k of ['fee', 'preg', 'block', 'fat', 'injW']) delete h[k];
}

// JRA の G1 を勝った牡馬（せん馬を除く）が、年明けに種牡馬入りする割合（年明けの年齢ごと。4 は3歳の暮れ）。
// 実際も、種牡馬の値打ちの高い馬は4歳・5歳の暮れに引退する（イクイノックス・コントレイル・ディープインパクトは4歳、キタサンブラック・ドウデュースは5歳）。
// 設計の表（docs/design/rivals.md §7）の G1 勝ちの牡馬は 3歳末0.15・4歳末0.55・5歳末0.60。3歳で引退する G1 馬は実際にはまれなので小さくした。
// 前はこの道がなく、G1 を勝った牡馬も8歳まで（6歳・7歳は頭数の上限で弱い馬から）走った。世界の海外の欧米の牡馬は world.js の rgNewYear（4・5歳で0.6）
const RV_STUD_EARLY = { 4: 0.05, 5: 0.45, 6: 0.55 };

// ---- 日本で付けられるライバルの種牡馬と、海外の世界の米国・欧州の種牡馬の入りと出（年明けの rvStudYear・rvStudOut） ----
// 実際の日本の供用種牡馬は253頭（2022年。農水省 畜産局競馬監督課「馬産地をめぐる情勢」令和8年6月）、2026年の名簿は JBIS 301頭・JAIRS 290頭。
// 2026年の種牡馬の名簿（stock.js）は8〜14歳が各歳25頭ほどで、毎年25〜30頭が新しく入り、同じくらいがやめる形。
// 前は入りが種牡馬の条件（season.js の studOK・world.js の rgStudOK）を満たした馬だけ、出が25歳と頭数の上限（獲得賞金の順。JRA 200・地方 20頭）だけで、
// 2026年の種牡馬がやめていくと日本で付けられる種牡馬が220頭ほどまでしか戻らず、年を取った種牡馬が残って若い種牡馬が上限で消えた。
// in: 毎年種牡馬になる頭数（'' は JRA、nar は地方、us・eu は海外の世界の米国・欧州）。年明けに、その1年に種牡馬の条件を満たした馬（引退のときに種牡馬になった馬）と、
//   条件に届かない足せる馬（rvStudCand）を値打ちの順（rvStudRank: G1 の勝ち・重賞の勝ち・獲得賞金）に並べ、上から in 頭を種牡馬にし、残りはほかの牡馬と同じく去らせる。
//   条件を満たした馬が多い年は、値打ちの低い馬が年明けに一覧を去り（年の途中に引退した馬は、それまで一覧に出ている）、少ない年は足せる馬で足す。
//   3〜5歳の暮れに種牡馬入りする JRA の G1 馬（RV_STUD_EARLY）も同じ頭数のうち（G1 の勝ちが先なので、まず残る）。
//   前（2026年12月のこの前の版）は in が下限だけで、JRA で条件を満たす馬が毎年32〜44頭あり、日本で付けられる種牡馬が2035年に350頭・2036年に362頭と上（ceil）を超えた。
//   足せる馬（rvStudCand）: JRA は重賞勝ちか本賞金 minE 万円以上（オープンで数勝した馬ほど）、地方は重賞か地元の重賞の勝ち、米国・欧州は1勝以上（ovs.minW）
// imp: 輸入。海外の世界でその1年に種牡馬になった馬（rgs の地域）から n 頭まで（実際も毎年、米国・欧州・豪州から数頭を輸入する）。日本の種牡馬になる（h.rg を消し、もとの地域を h.imp に）
// 出は2026年の種牡馬と同じ年齢の割合と種付け料の効き（breeding.js の STUD_OUT。27歳で必ず）。種付け料が最初の額の poor.r 倍を切った馬
// （産駒が走らず毎年の見直しで下がった。種付けの頭数が減った馬）は poor.k 倍。引退した年の grace 年後まではやめない（年明けに引退した馬は2シーズン、年の途中で引退した馬は1シーズン）。
// out: 日本の種牡馬（JRA・地方・輸入）のやめる割合に掛ける倍率（海外の世界の米国・欧州は ovs.out）。上限（RV.studs・RG.nar.studs）は保存の大きさの守り。
//   毎年29頭が入るので、頭数はおよそ 29 × 平均の供用年数 に落ち着く。1倍では平均約11年で約320頭になり、2045年からの数年で上（ceil）を超える種があった
//   （テストの22年の種で 2047年333・2049年340頭）。1.3倍で平均約10年（約290頭。実際の253〜301頭のうち）。13歳からの割合に効くので、若い種牡馬の多い2030年ごろの谷はほとんど動かない
// keep: 足した馬に残す戦績の数（格の高いレースだけ。群れの牝馬と同じ）。
// 測った値（2026年12月。テストのゲームを2027年から）: 新しい種牡馬は毎年 JRA 24・地方2・輸入3頭（種1・種2で、JRA で条件を満たした馬は毎年13〜45頭、
//   多い年は0〜21頭が去り、足りない年（最初の2年など）は1〜12頭を足した）。日本で付けられる種牡馬は、テストの「22年」の種（20261123）で2049年まで回して
//   2028〜2035年 252〜263頭（2026年の種牡馬がやめる分をライバルが埋める）、2036年 271頭、2041〜2049年 276〜292頭で落ち着く（2026年の種牡馬は2045年に0頭）
// テスト（test.js の studJudge。「10年たった種付けの一覧」と「22年: 種付けの一覧」）の判定: floor〜ceil は日本で付けられる種牡馬（2026年の種牡馬・ライバル・自家）の頭数、
// inMin はその1年に新しく一覧に入ったライバルの種牡馬の下限（JRA 24＋地方2＋輸入3 から少し引いた数。前の前の決まりで足りなかったかを見分ける）。
// 新しくが JRA・地方・輸入の頭数の和を超えても不合格（条件を満たした馬を全部入れていた前の決まりを見分ける）
// ovs: 海外の世界の種牡馬のうち、日本から牝馬を送って付けられる「海外の種牡馬」になる地域（rgs。北半球の米国・欧州。豪州は南半球の時期、香港はせん馬、
//   中東・韓国は牝馬を送る国の表 OVS_TRIP にない）。データの海外の種牡馬（ovsstud.js）は2026年の名簿だけで、年を取ってやめていく（付けられる北半球の馬は
//   2026年 384頭 → 2036年 148頭 → 2046年 12頭）ので、その入れ替わり。ユーザー「年数がたつにつれ種牡馬が減っていく」
//   世界の米国・欧州の馬は世代の上の層だけ（各40頭が、実際の何万頭の仔のうちの上の馬の代わり）なので、実際ならそのうちの牡馬はほとんどが種牡馬になる。
//   足せる馬は、その1年に引退した1勝以上（minW）の牡馬（せん馬を除く）の全部（種付け料は獲得賞金から。下限 RV_FEE.min）。輸入で日本へ行く馬も in の数に入る。
//   データの名簿の年齢は4〜8歳が各歳32〜47頭で、毎年約35頭が入る形。前の版は足せる馬が重賞か地元の重賞の勝ちだけで、入るのは2地域で毎年18〜34頭、
//   海外の種牡馬（データと世界）は 2036年343頭・2046年 約265頭まで減る見込みだった。
//   in の us・eu（25頭）は測った最多（1地域22頭）より多く、ふつうは候補の全部が種牡馬になる（多い年の守り）。
//   出は日本の種牡馬と同じ年齢の割合と種付け料の効き（rvStudOut。前の前は25歳を超えたら）。倍率は ovs.out（日本の out より小さい。入る馬の数が候補の全部で決まるので、
//   頭数は供用年数で決まる。日本と同じ1.3倍では世界の馬が約345頭に落ち着く見込みで、海外の床を割る）。
//   測った値（上と同じ回し方）: 世界に残る新しい種牡馬は2地域で毎年23〜44頭（輸入の3頭は別）。海外の種牡馬（データと世界）は 2028〜2030年 376〜391頭、
//   2033〜2037年 417〜429頭、2040年 400頭、2043〜2048年 365〜377頭、2049年 392頭（世界の馬は2045年 348頭 → 2049年 390頭とまだ増える途中。
//   種1では2045〜2047年に390〜395頭・世界の馬 約380頭で落ち着き、種付け料が下限の馬は2047年に約70頭）。データの馬が多いうちに世界の馬が増えるので、2030年代の半ばに420〜430頭の山がある
//   studs: 地域ごとの上限（world.js の RG の studs。獲得賞金の順。保存の大きさの守りで、ふだんは届かない（測った最多 201頭）。前の前は50頭で、25歳まで残る馬で埋まっていた）。
//   floor: テスト（studJudge）が年ごとに出す海外の種牡馬（データの馬と世界の馬）の下限（測った最少 365頭（テストの22年の種の2045年）から揺れの分を引いた）。
//   前の前のままなら付けられるのはデータの馬だけで 2028年337頭・2036年148頭・2046年12頭、前の版は2036年に343頭
const RV_STUD = { in: { '': 24, nar: 2, us: 25, eu: 25 }, minE: 6000, imp: { n: 3, rgs: ['us', 'eu', 'au'] }, poor: { r: 0.5, k: 2 }, grace: 1, out: 1.3, keep: 8, floor: 230, ceil: 330, inMin: 26,
  ovs: { rgs: ['us', 'eu'], minW: 1, out: 1, studs: 230, floor: 350 } };
// 直近の年明けの内訳（テストと調べ用。保存しない）: ok は条件を満たした頭数、c は足せる候補の頭数、add は足した頭数、cut は条件を満たしたが去らせた頭数（地域ごと）、imp は輸入の頭数
let rvStudLog = null;
const rvStudCand = h => h.sx === 'M' && !h.gel && RV_STUD.in[h.rg || ''] != null &&
  (RV_STUD.ovs.rgs.includes(h.rg) ? h.r.w >= RV_STUD.ovs.minW : h.rg ? h.r.gw >= 1 || (h.lg || 0) >= 1 : h.r.gw >= 1 || h.r.e >= RV_STUD.minE);
// 種牡馬になる値打ちの順: G1（JpnI）の勝ち、重賞の勝ち（地方・海外は地元の重賞の勝ちも足す）、獲得賞金、同じなら id の順（乱数を使わない）
const rvStudRank = (a, b) => b.r.g1 - a.r.g1 || b.r.gw + (b.lg || 0) - (a.r.gw + (a.lg || 0)) || b.r.e - a.r.e || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// 足した馬を種牡馬にする（rvRetire の種牡馬と同じ。毛色はふつう走っていたときのまま。決めるときも世界の乱数を使わない）
function rvStudIn(h) {
  h.st = 'stud'; h.fee = h.fee0 = rvFirstFee(h.r.e);
  if (!h.coat) h.coat = subRng(`${S.seed || 1}|rvstudcoat|${h.id}`, () => coatOf(H(h.si) || {}, {}));
  h.bv = rvBv(h);
}
// 年明け（その1年の引退が済んだあと）: 地域ごとに、条件を満たした馬と足せる馬を値打ちの順に in 頭まで種牡馬にし（足りない分を足し、多い分を去らせる）、輸入を選ぶ。
// 選び方は値打ちの順（rvStudRank）と、ゲームの種と馬で決まる順（世界の乱数を使わない）。去らせた馬はこのあと rvNewYear が世界から消す（血統に要る馬は残す）
function rvStudYear() {
  const all = rvAll(), log = { y: S.year, ok: {}, c: {}, add: {}, cut: {}, imp: 0 };
  for (const [rg, n] of Object.entries(RV_STUD.in)) {
    const ok = all.filter(h => h.st === 'stud' && h.sn && (h.rg || '') === rg), cand = all.filter(h => h.st === 'gone' && h.sc && (h.rg || '') === rg);
    const pool = [...ok, ...cand].sort(rvStudRank), add = pool.slice(0, n).filter(h => h.st === 'gone'), cut = pool.slice(n).filter(h => h.st === 'stud');
    add.forEach(rvStudIn); for (const h of cut) h.st = 'gone';
    log.ok[rg] = ok.length; log.c[rg] = cand.length; log.add[rg] = add.length; log.cut[rg] = cut.length;
  }
  // 型の馬で、データの海外の種牡馬になる馬（world.js の ovsTwin）は輸入しない（日本の種牡馬と海外の種牡馬の二重になる）
  const u = h => hashU('rvimp', S.seed || 1, h.id);
  for (const h of all.filter(h => h.st === 'stud' && h.sn && RV_STUD.imp.rgs.includes(h.rg) && !ovsTwin(h)).sort((a, b) => u(a) - u(b)).slice(0, RV_STUD.imp.n)) { h.imp = h.rg; delete h.rg; log.imp++; }
  rvStudLog = log;
  for (const h of all) { if (h.sn) delete h.sn; if (h.sc) delete h.sc; }
}
// 種牡馬をやめるか（年明け）。日本と、日本から付けられる海外の世界の種牡馬（RV_STUD.ovs の米国・欧州）は年齢と種付け料から。
// ほかの海外の世界の種牡馬（豪州・中東・韓国）は前のまま25歳を超えたら（上限は獲得賞金の順）
function rvStudOut(h) {
  const a = ageOf(h);
  if (!rgHomeJP(h) && !RV_STUD.ovs.rgs.includes(h.rg)) return a > 25;
  if (a >= STUD_OUT.max) return true;
  if (h.retY != null && h.retY >= S.year - RV_STUD.grace) return false;
  const f = Math.max(10, feeNow(h)), k = Math.pow(f / STUD_OUT.fee0, STUD_OUT.feeK) * (h.fee0 && f < h.fee0 * RV_STUD.poor.r ? RV_STUD.poor.k : 1);
  return hashU('rvstudout', S.seed || 1, h.id, S.year) < STUD_OUT.haz.find(([x]) => a <= x)[1] * k * (rgHomeJP(h) ? RV_STUD.out : RV_STUD.ovs.out);
}
// 年が替わったとき: 8歳になった馬と、7歳で勝てなくなった馬は引退。G1 を勝った牡馬は4・5歳の暮れに種牡馬入りすることがある（RV_STUD_EARLY）。6歳・7歳の世代は、最初の世界と同じ頭数の割合（RV_KEEP）まで
// 弱い馬から引退させる（強さに運の分の揺れを足して比べる。実際も6歳・7歳まで走る馬は少なく、残るのは強い馬が多い）。
// 去った馬は記録から消し（血統に要る馬は残す）、群れの牝馬の仔から新しい2歳の世代を作る（herd.js の rvHerdCrop）
function rvNewYear(rep) {
  if (!S.rv) return;
  if (KIN.size > 1e6) KIN.clear();   // 血縁係数の覚え（pedigree.js）が大きくなりすぎないように（群れの種付けと仔で毎年8万組ほど増える。10年で約100万組・ページの記憶で約50MB）
  for (const h of rvActive()) { const a = ageOf(h); if (a >= RV.retireAge || (a >= 7 && h.r.w < 2 && rnd() < 0.5) || (h.sx === 'M' && !h.gel && h.r.g1 >= 1 && RV_STUD_EARLY[a] && rnd() < RV_STUD_EARLY[a])) rvRetire(h); }
  // 牝馬は当日の強さで比べ、RV_KEEP_F の頭数を超えた分も弱い牝馬から引退させる
  for (const [a, k] of Object.entries(RV_KEEP)) {
    const crop = rvActive().filter(h => ageOf(h) === +a), cap = Math.round(RV.perCrop * k), fCap = Math.round(cap * RV_KEEP_F[a]);
    let n = 0, nF = 0;
    for (const [, h] of crop.map(h => [overall(h) - sexTyp(h) + gauss() * 3, h]).sort((x, y) => y[0] - x[0])) {
      if (n >= cap || (h.sx === 'F' && nF >= fCap)) { rvRetire(h); continue; }
      n++; if (h.sx === 'F') nF++;
    }
  }
  // 去る馬: 引退して残らない馬、種付けをやめた種牡馬（rvStudOut）、繁殖を終えた牝馬（herd.js の herdOld）、上限を超えた分（種牡馬は獲得賞金、繁殖牝馬は群れに残す値打ちの低い順）
  rgNewYear(rep);   // 地方・海外の馬の引退と新しい世代（world.js）
  rvStudYear();   // 新しい種牡馬の足りない分と輸入（RV_STUD）
  const out = new Set(rvAll().filter(h => h.st === 'gone' || (h.st === 'stud' && rvStudOut(h)) || (h.st === 'mare' && herdOld(h))));
  // 上限は JRA と地域ごと
  const keep = herdScorer();
  for (const rg of ['', ...Object.keys(typeof RG === 'object' ? RG : {})])
    for (const [st, cap] of [['stud', rg ? RG[rg].studs : RV.studs], ['mare', herdCap(rg)]])
      rvAll().filter(h => h.st === st && (h.rg || '') === rg && !out.has(h)).map(h => [st === 'mare' ? keep(h) : h.r.e, h]).sort((a, b) => b[0] - a[0]).slice(cap).forEach(([, h]) => out.add(h));
  // 群れの牝馬のうち出ていく馬は、いまの受胎を持たない（仔は新しい持ち主のもとで生まれる。去年生まれた仔は世界に残る）
  for (const h of out) if (h.st === 'mare') delete h.preg;
  const need = rvLineIds([...rvAll().filter(h => h.st !== 'past' && !out.has(h)), ...mine(), ...S.market, ...saleLots(), ...(S.mareSale ? S.mareSale.lots : []), ...Object.values(S.ext || {}), ...herdPendRoots()]);
  for (const h of rvAll()) if (out.has(h) || (h.st === 'past' && !need.has(h.id))) rvDrop(h, need);
  for (const rg of herdRegions()) meisinJoin(rg);   // 前の年に引退した現役の名牝が群れに入る（herd.js）
  const c = rvHerdCrop(S.year - 2);
  const g1 = S.rv.hallN ?? S.rv.hall.length;
  if (rep) rep.notes.push(`新しい2歳の世代（ライバル${c.crop.length + c.rsv}頭）がデビューを待っています。${cropSires(c.crop)}・母は${herdNote(c)}${g1 ? `。これまでに${g1}頭のライバルがG1馬として引退しました` : ''}`);
}
// 世代の父の内訳（年の初めの知らせ）。自家の種牡馬の産駒は名前も。2026年に供用されている名馬（キタサンブラックなど）は2026年の種牡馬に数える
function cropSires(crop) {
  const n = { now: 0, legend: 0, rv: 0, own: 0, ovs: 0 }, own = new Map();
  for (const h of crop) { const s = H(h.si); if (!s) continue; const k = sireKind(s) === 'legend' && s.stand ? 'now' : sireKind(s); n[k]++; if (k === 'own') own.set(s.nm, (own.get(s.nm) || 0) + 1); }
  const parts = [['rv', 'ライバルの種牡馬'], ['own', 'あなたの種牡馬'], ['now', '2026年の種牡馬'], ['legend', '名馬']].filter(([k]) => n[k]).map(([k, l]) => `${l}${n[k]}頭`);
  return `父は${parts.join('・')}${own.size ? `（${[...own].map(([nm, c]) => `${esc(nm)} ${c}頭`).join('・')}）` : ''}`;
}

// ライバルの勝負服（馬主の服。冠名の陣営の2人のどちらかで、馬ごとに決まる）
const rvSilk = h => ownerOf(h).silk;
