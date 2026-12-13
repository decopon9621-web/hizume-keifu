// 地方の馬と JRA の行き来（設計 docs/design/nar/jra.md、調べ docs/design/nar/jra-research.md。2026年の JRA の番組一般事項と
// 「中央競馬指定交流競走に出走する地方競馬所属馬の決定方法」「GⅠ競走およびそのステップ競走に出走する地方競馬所属馬の決定方法」）
// 1. 地方の地元のレースの収得賞金を、JRA の数え方で h.r.sk に足す（1着と、2着本賞金100万以上の2着だけ）。地方の競走を走った馬には h.r.nar の印（JRA のクラスは収得賞金で）
// 2. 認定競走を勝つと認定馬（h.cert）。門別のフレッシュチャレンジ・アタックチャレンジ・ウィナーズチャレンジ・2歳重賞と、南関東の夏からの2歳の選抜特別の一部。
//    大井の2歳の選抜特別の一部は JRA 指定競走（勝つと指定競走勝馬 h.jsh）
// 3. 地方の所属のまま出られる JRA のレース（特別指定交流競走・ダートの交流重賞・5つの GⅠ）を、地方の画面の今週のレースに並べる。
//    出走馬の決め方は JRA の馬と同じ（entry.js。地方馬は kind 'nar'。地方馬の優先は narPrio）
// 4. JRA へ移籍（馬の頁）。移ったあとの JRA のクラスは収得賞金で決まる（一般事項Ⅰ4(6)）
// 5. 地方の所属のまま GⅠ のステップ競走に出て、[地]の優先出走権で GⅠ へ（コスモバルクの道。docs/design/nar/classic.md）。名前のある地方の馬もまれに挑む（rgJraPlan）
// JRA の馬だけのゲーム（地方の馬がいないとき）は、ここの関数は何もしない（乱数も引かない）
'use strict';

// ---- 決まりの数 ----
// sk: 地方馬が JRA に出られる・移れる収得賞金（これを超える。2歳150万・3歳300万・4歳以上500万）
// wait: 移籍してから JRA のレースに出られるまでの週（登録の受付は毎週木曜、初めて出る馬は15日前から JRA の厩舎に入る。実例は門別の最後のレースから32日）
// bigSk: ダートの交流重賞と5つの GⅠ に地方の所属のまま申し込める収得賞金（3(4)歳以上は1,600万超、3歳のダートの重賞は500万超）
// owner: 地方の始め方で JRA の馬主に登録できる所持金（万円。実際の個人馬主の資産の条件 7,500万円。所得の条件は見ない。ユーザーの決め 2026-12-07）
// spShare: 3歳以上の条件戦とオープン（重賞を除く）のうち、特別指定交流競走にする割合（2回札幌と5回東京の番組で、3歳以上のレースの約22%。どのレースかは開催の番組で決まるので、ゲームはレースの id で決める）
// spShare は、レースごとの印の表（js/data/jramarks.js）にないレース（前の版の番組など）だけに使う
// stepSk: GⅠのステップ競走に芝実績なしで申し込める収得賞金（2歳のレース150万超・3歳500万超・3(4)歳以上1,600万超。GⅠの決定方法 1(1)②）。turfW: 芝実績を数える週（出走馬決定賞金の対象期間、おおむね1年）
// rgTry・rgMargin: 名前のある地方の馬が JRA の重賞に挑むくじ（馬と週ごと）と、勝ち負けの見込みの下限（出どころのある数ではない。いちばん強い地方の馬でも JRA の重賞の勝ち負けの水準より5〜9点下なので、−8 までの馬が、疲れのない週の半分のくじで、年に数回挑む形にした）
const LOC_JRA = { sk: { 2: 150, 3: 300, 4: 500 }, wait: 3, bigSk: { old: 1600, y3: 500 }, owner: 7500, spShare: 0.22, stepSk: { 2: 150, 3: 500, u: 1600 }, turfW: 52, rgTry: 0.5, rgMargin: -8 };
// JRA の馬主か（中央のゲームはいつも。地方の始め方は、所持金が owner に届いたときに移籍で登録する。S.jraOwner は登録した年）
const jraOwnerOk = () => !narMode() || !!S.jraOwner || S.money >= LOC_JRA.owner;

// ---- 1. 地方の競走の収得賞金（一般事項Ⅰ4(3)ハ） ----
// 1着: 本賞金 1,200万以上は半額・400万以上は400万・それ未満は全額（10万未満は10万）。
// 2着: 本賞金100万以上のときだけ（480万以上は半額・160万以上は160万・それ未満は全額）。10万円未満の端数は切り捨て。
// ダートグレード（Jpn の交流重賞）の1・2着は races.js の skGain（rc.nar）。地方の S重賞・H重賞の2着はここ（2着本賞金100万以上なら）
function narSkGain(rc, pos) {
  if (pos !== 1 && pos !== 2) return 0;
  const p = placeGross(rc, pos);
  if (pos === 2 && p < 100) return 0;
  const v = pos === 1 ? (p >= 1200 ? p / 2 : p >= 400 ? 400 : Math.max(10, p)) : (p >= 480 ? p / 2 : p >= 160 ? 160 : p);
  return Math.floor(v / 10) * 10;
}

// ---- 2. 認定馬 ----
// 認定の段 k: 0 認定競走・1 上級認定競走（各開催の上位）・2 重賞級認定競走（各開催の最上位）。d: JRA 指定競走（大井）。
// 門別は番組の rc.cert（フレッシュチャレンジ・アタックチャレンジは認定、ウィナーズチャレンジは上級とみる）と2歳重賞（重賞級とみる。どれが上級・重賞級かは調べで確かめられなかった）。
// 南関東は認定の新馬・未勝利がなく、2歳の勝ち馬の特別だけ（7〜12月。ほかに3歳の ネクストスター東日本）。実際の番組（js/data/locprog.js）の名前の「JRA認定」「JRA指定」で印を付ける
// （local.js の locRealDay。2026年の浦和4・船橋7・川崎6・大井の指定競走7と、前の年度で埋めた12月の川崎1・大井1）。番組のない日は表（js/data/loccert.js の24レース）で locCertFix。勝つと認定馬（大井は指定競走勝馬）
function locCertOf(rc) {
  if (!rc || !rc.loc) return null;
  if (rc.mon) return rc.sg && rc.age === '2' ? { k: 2 } : rc.cert ? { k: rc.lk === 'm2w' ? 1 : 0 } : null;
  return rc.lcert === 'd' ? { d: true } : rc.lcert === 'n' ? { k: 0 } : null;
}
const LOC_CERT = new Map(LOC_CERT_SRC.trim().split('\n').map(l => { const [md, venue, r, nm, dist, sx, prize, kind] = l.split('|'); return [venue + md, { md, venue, r: +r, nm, dist: +dist, sex: sx, prize: +prize, d: kind === '指定' }]; }));
// その日の番組の同じ R を、実際の認定競走・指定競走にする（local.js の locProgram が作ったあとに呼ぶ）。
// 実際の番組の日（local.js の locRealDay。名前のある行）は、その R のレースそのものに印を付ける（勝ち馬の2歳の特別なので種類は '2s'）。
// 作った番組の日は、その日の2歳戦（R の近いもの）を置き換え（格の約束を崩さないように）、もとからその R にあったレースと R を入れ替える。内外は locLay、頭数はその距離の上限まで
function locCertFix(a, d) {
  const c = LOC_CERT.get(d.venue + d.md); if (!c) return a;
  const ir = a.findIndex(rc => rc.r === c.r); if (ir < 0) return a;
  if (a[ir].rnm) { a[ir] = { ...a[ir], lk: '2s', str: LOC_KIND['2s'].str, lcert: c.d ? 'd' : 'n' }; return a; }
  let i = ir, gap = Infinity;
  a.forEach((rc, j) => { if (/^2/.test(rc.lk || '') && !rc.sg && Math.abs(rc.r - c.r) < gap) { gap = Math.abs(rc.r - c.r); i = j; } });
  const id = r => `l:${d.md}${d.venue}${r}`;
  if (i !== ir) { const r0 = a[i].r; a[ir] = { ...a[ir], r: r0, id: id(r0) }; }
  const lay = locLay(d.venue, c.dist), full = locGate(LOC_TRACK[d.venue], c.dist, '2s', null, d.md).full;
  a[i] = { ...a[i], id: id(c.r), r: c.r, nm: c.nm, lk: '2s', sg: null, age: '2', sex: c.sex, dist: c.dist, lay, prize: c.prize, str: LOC_KIND['2s'].str, cls: 'loc', lcert: c.d ? 'd' : 'n', heads: Math.min(a[i].heads, full), field: Math.min(a[i].field, full) };
  return a.sort((x, y) => x.r - y.r);
}
const isCert = h => !!(h && h.cert);
const certName = k => ['認定競走', '上級認定競走', '重賞級認定競走'][k] || '認定競走';
// 前2走の決まりが外れ、条件クラスの順位が上の馬（重賞級・上級認定競走の勝ち馬と指定競走勝馬）
const locCertUp = h => !!((h.cert && h.cert.k >= 1) || h.jsh);
// 地元のレースを走ったあと（races.js の applyResult）: 地方の競走を走った印と、認定馬・指定競走勝馬の印
function locJraRun(h, rc, pos, rep) {
  h.r.nar = 1;   // 地方の競走を走った馬（JRA のクラスは収得賞金で。horseLevel）
  if (pos !== 1) return;
  const c = locCertOf(rc); if (!c) return;
  if (c.d) {
    if (!h.jsh) { h.jsh = { y: S.year, nm: rc.nm }; if (rep) rep.notes.push(`${esc(h.nm)}が${esc(rc.nm)}（JRA 指定競走）を勝ち、指定競走勝馬になりました（地方の所属のまま JRA の特別指定交流競走に申し込めます）`); }
    return;
  }
  const first = !h.cert;
  if (first) h.cert = { y: S.year, nm: rc.nm, k: c.k };
  else if (c.k > h.cert.k) Object.assign(h.cert, { k: c.k, nm: rc.nm });
  else return;
  if (rep && first) rep.notes.push(`${esc(h.nm)}が${esc(rc.nm)}（JRA ${certName(c.k)}）を勝ち、認定馬になりました（地方の所属のまま JRA の特別指定交流競走に申し込め、3歳の12月まで賞金によらず JRA へ移籍できます）`);
}

// ---- JRA のクラス（一般事項Ⅰ4(5)(6)。収得賞金で決まる） ----
// 未勝利 0・1勝クラス 500万以下・2勝クラス 1,000万以下・3勝クラス 1,600万以下・それより上はオープン。2歳は1勝クラスより上がオープン
// 地方の競走を走った馬（h.r.nar）と地方の所属の馬はこれで（races.js の horseLevel）。JRA だけの馬は勝ち数のまま（JRA の馬は勝ち数と収得賞金のクラスがほぼ同じ）
const skLevel = (sk, a) => sk <= 0 ? 0 : sk <= 500 ? 1 : a <= 2 ? 4 : sk <= 1000 ? 2 : sk <= 1600 ? 3 : 4;
const narLevelOn = h => !!(h.r && h.r.nar) || !!(h.loc && h.st === 'train');
// 地方馬の競走条件（申し込めるクラス）: 収得賞金のクラス。3歳の5月までは3歳以上の番組がないので、500万を超えればオープン
const locCondLv = (h, a, m) => { const sk = h.r.sk || 0; return a === 3 && m < 6 && sk > 500 ? 4 : skLevel(sk, a); };

// ---- 3. 地方の所属のまま JRA のレース ----
// ダートの交流重賞（GⅠを除く。決定方法の「2026年度ダート交流重賞競走」の表）
const LOC_JRA_DIRT = new Set(['プロキオンS', '根岸S', 'マーチS', 'アンタレスS', 'ユニコーンS', '平安S', '東海S', 'エルムS', 'レパードS', 'シリウスS', 'みやこS', '武蔵野S', 'カペラS']);
// 出走資格があり収得賞金1,600万超なら申し込める GⅠ（GⅠの決定方法 2(1)①）。ほかの GⅠ は[地]のステップの権利・芝実績で、まだ入れない
const LOC_JRA_G1 = new Set(['フェブラリーS', '宝塚記念', 'ジャパンC', 'チャンピオンズC', '有馬記念']);
// GⅠのステップ競走（JRA の馬の優先出走の表と、地方馬だけの[地]ステップ）。地方馬は芝実績で申し込む（まだ入れない）
const LOC_JRA_STEP = new Set([...PRIORITY_RIGHTS, ...NAR_RIGHTS].map(r => r[0]));
// 前の2歳戦の2着以内が要る2歳重賞（決定方法の夏の表）
const LOC_JRA_2YO = { 新潟2歳S: ['函館2歳S', 'ダリア賞'], 中京2歳S: ['函館2歳S', 'ダリア賞'], 札幌2歳S: ['函館2歳S', 'コスモス賞', 'クローバー賞'] };
const LOC_JRA_NOT = new Set(['ひまわり賞']);   // 九州産馬限定（番組の行に印がないので名前で）
// 地方馬に開いた JRA のレースの種類: 'sp' 特別指定交流競走・'dirt' ダートの交流重賞・'g1' 5つの GⅠ・'step' GⅠのステップ競走・'g1r' ほかの GⅠ。開いていなければ null。
// 特別指定交流競走は、2・3歳の1勝クラスとオープン（GⅠのステップを除く）、GⅠのステップでない芝の重賞、3歳以上の条件戦とオープンの一部（spShare）
// レースごとの印（js/data/jramarks.js。2026年の番組の (特指)・(指)。tools/program/marks.pl が元データから作る）。表にないレースは null
const JRA_SP = new Set(JRA_MARKS.sp.split(',')), JRA_SH = new Set(JRA_MARKS.sh.split(',')), JRA_NONE = new Set(JRA_MARKS.none.split(','));
const jraMarkOf = p => { const k = p.id.slice(2); return JRA_SP.has(k) ? 'sp' : JRA_SH.has(k) ? 'sh' : JRA_NONE.has(k) ? null : ''; };   // none: 元データのないレース
function locJraKind(p) {
  if (!p || p.extra || p.abroad || LOC_JRA_NOT.has(p.nm)) return null;
  const m = p.id ? jraMarkOf(p) : null;
  if (m === '') return null;   // 印がない（地方馬は出られない）
  if (m === 'sp') return 'sp';
  if (LOC_JRA_G1.has(p.nm)) return 'g1';
  if (LOC_JRA_DIRT.has(p.nm)) return 'dirt';   // ダートの交流重賞（GⅠのステップの根岸S・プロキオンS・武蔵野S・みやこS も、この表の決まり）
  if (isG1(p)) return 'g1r';   // ほかの GⅠ（[地]の優先出走権か、芝の GⅠ の2着以内）
  if (m === 'sh' || LOC_JRA_STEP.has(p.nm)) return 'step';   // (指) の GⅠ のステップ競走など（芝実績馬は優先、ほかは収得賞金で申し込める）
  // ここから印の表のないレース（前の版の番組など）: 決まりから推し量る
  if (p.cls === 'shinba' || p.cls === 'mishori') return null;
  if (p.age === '2' || p.age === '3') return 'sp';
  if (isGraded(p)) return p.sf === '芝' ? 'sp' : null;
  return hashU('tokushi', p.id) < LOC_JRA.spShare ? 'sp' : null;
}
// JRA に登録されたことのある馬（中央から転厩した馬と、市場の中央を出た馬）。1・2歳で抹消されて、それまでに走っていない馬は除く
// （h.loc.jr: 地方へ移ったときの { n: 戦数, a: 年齢 }。local.js の locMove）
const locExJra = h => { const j = h.loc ? h.loc.jr : h.jr; return !!j && (j.n > 0 || j.a >= 3); };   // 名前のある地方の馬は h.jr（narrival.js の nrFromJra）
// 地方で勝った数（いまの地方の所属の間。JRA のレースの勝ちも入れる）
const locStintWins = h => (h.loc.r[1] || 0) + (h.loc.jw || 0);
// 特別指定交流競走に出られる馬か（決定方法の1・2）: 4歳まで・JRA に登録されたことのない馬で、認定馬・指定競走勝馬か収得賞金（2歳150万・3歳300万・4歳500万を超える）
function locJraWho(h, a = ageOf(h)) {
  if (a >= 5) return { ok: false, why: '5歳からは JRA の特別指定交流競走に出られません' };
  if (locExJra(h)) return { ok: false, why: 'JRA に登録されたことのある馬は、地方の所属のまま JRA の特別指定交流競走に出られません（JRA へ移籍すれば出られます）' };
  if (isCert(h) || h.jsh) return { ok: true, cert: true };
  const t = LOC_JRA.sk[Math.min(4, a)], sk = h.r.sk || 0;
  return sk > t ? { ok: true } : { ok: false, why: `${a}歳は認定馬か、収得賞金${yen(t)}超が要ります（いま${yen(sk)}）` };
}
// ダートの交流重賞と5つの GⅠ に申し込める収得賞金（ダートの3歳の重賞は500万超、ほかは1,600万超）
const locJraBigSk = p => p.age === '3' && !LOC_JRA_G1.has(p.nm) ? LOC_JRA.bigSk.y3 : LOC_JRA.bigSk.old;
// 前2走がどちらも6着以下（取消・中止も）なら条件戦に申し込めない（重賞級・上級認定競走の勝ち馬と指定競走勝馬は別）
const locJraBad2 = h => !locCertUp(h) && (h.hist || []).length >= 2 && h.hist.slice(0, 2).every(x => !(x[4] >= 1 && x[4] <= 5));
// そのレースに地方の所属のまま出られるか（年齢・性は canEnter と同じ。クラスは地方馬の競走条件と同じものだけ）
// 2歳の夏の重賞の決まり: 函館2歳S は上級認定・重賞級認定の馬だけ、新潟2歳S・中京2歳S・札幌2歳S はその年の決まった2歳戦（LOC_JRA_2YO）の2着以内。
// 自分の地方の馬（locJraCan）と名前のある地方の馬（rgJraCan）で同じ。名前のある地方の馬は認定（h.cert）を持たないので、函館2歳S には出ない
function locJra2yoOk(h, p) {
  if (p.nm === '函館2歳S') return !!(h.cert && h.cert.k >= 1);
  const pre = LOC_JRA_2YO[p.nm];
  return !pre || (h.hist || []).some(x => x[0] === S.year && pre.includes(x[2]) && x[4] >= 1 && x[4] <= 2);
}
function locJraCan(h, p, a = ageOf(h)) {
  const k = locJraKind(p); if (!k || !canEnter(h, p, a)) return false;
  if (k === 'step') return locStepOk(h, p);
  if (k === 'g1r') return locG1Ok(h, p);
  if (k !== 'sp') return (h.r.sk || 0) > locJraBigSk(p);
  if (!locJraWho(h, a).ok) return false;
  const lv = locCondLv(h, a, WEEKS[p.wk].m);
  if (p.cls !== 'op') return LEVEL[p.cls] === lv && !locJraBad2(h) && !(p.age === '3+' && p.cls === 'c1' && a >= 4) && !(p.age === '3' && p.cls === 'c1' && locJraC1Out(h));
  if (p.nm === '函館2歳S') return locJra2yoOk(h, p);
  if (!locJra2yoOk(h, p)) return false;
  const sap2 = p.venue === '札幌' && p.kai === 2 && p.age === '2';   // 2回札幌の2歳オープンは、どのクラスの地方馬も申し込める
  return (lv === 4 || sap2) && !locJraBad2(h);
}
// 3歳1勝クラスに3回出て、8着以内のない馬
const locJraC1Out = h => { const r = (h.hist || []).filter(x => x[0] === S.year && !LOC_ALL.includes(x[19]) && programByNm(x[2], x[1]).some(q => q.age === '3' && q.cls === 'c1')); return r.length >= 3 && !r.some(x => x[4] >= 1 && x[4] <= 8); };
// 今週出られる JRA のレース（地方の画面の今週のレース。local.js の locOptions）。shut: 出馬表のレース（出走馬が決まっている）
function locJraOptions(h, wk = S.week, shut = null) {
  if (!h.loc || h.st !== 'train') return [];
  const a = ageOf(h); if (a === 2 && WEEKS[wk].m < 6) return [];
  if (!locJraWho(h, a).ok && (h.r.sk || 0) <= LOC_JRA.stepSk[2] && !locTurfOk(h) && !(h.rights || []).length) return [];   // どの JRA のレースにも出られない
  return WEEK_RACES[wk].filter(p => !(shut && shut.has(p.id)) && locJraCan(h, p, a)).map(raceOf);
}
// おまかせの値打ち（local.js の locScore）: 勝ち負けの見込みがある（格上挑戦の下限 −4 以上）ときだけ、出られる見込みを掛けた期待値と出走手当。
// 見込みが薄ければ選ばない（地方の馬を JRA へ使うのは、勝ち負けになるときだけ）
function locJraScore(h, rc) {
  const o = evOf(h, rc);
  if (o.margin < CHALLENGE_FLOOR) return -Infinity;
  return (o.ev + ALLOW.base) * entryChance(h, PROGRAM_BY_ID.get(rc.id), absWeek()).p;
}
// weekGroups（season.js）: 今週 JRA のレースに出る地方の所属の自分の馬（rid → 馬の配列）。出馬表に入った馬は出馬表のとおり
function locJraEntries() {
  const out = new Map();
  for (const h of locHorses()) {
    if (locCardRid(h)) continue;
    const rc = locChoice(h); if (!rc || rc.loc || rc.extra) continue;
    if (!out.has(rc.id)) out.set(rc.id, []); out.get(rc.id).push(h);
  }
  return out;
}
// JRA のレースを走ったあと（season.js）: 地方の成績（h.loc.r）には入れない。格付けの点に足す（南関東は着内賞金の6割を1万で割る、
// 門別は表3の JRA の割合 500万以上15%・未満20%（上限75万））。地方の所属の間の JRA の勝ちは h.loc.jw（移籍の勝ち数）
function locJraAfter(res, rep) {
  const rc = res.rc;
  res.runners.forEach((rn, i) => {
    const pos = rn.stop ? null : i + 1;
    if (rn.rid) { const v = rvGet(rn.rid); if (v && v.rg === 'nar') locJraRights(v, rc, pos); return; }   // 名前のある地方の馬の[地]の優先出走権
    const h = rn.mine && S.horses[rn.hid]; if (!h || !h.loc) return;
    const L = h.loc, e = pos && pos <= 5 ? rn.prize || 0 : 0, tk = turfRunKind(rc, pos);
    if (tk) (L.trf ||= {})[tk] = absWeek();   // 芝実績（GⅠのステップ競走に優先で申し込める）
    if (pos && pos <= 2 && rc.sf === '芝' && (isG1(rc) || (rc.abroad && rc.g === 'G1'))) L.g1w = absWeek();   // 芝の GⅠ・外国の G1 の2着以内（ほかの GⅠ に申し込める）
    locJraRights(h, rc, pos);
    if (rc.extra) return;   // ここから JRA のレースだけ（外国のレースの格付けの点と成績は local.js の locAfter）
    h.r.nar = 1;
    if (pos === 1) L.jw = (L.jw || 0) + 1;
    const add = !e ? 0 : isMon(L.at) ? Math.round(e >= 500 ? e * 0.15 : Math.min(75, e * 0.2)) : Math.round(e * 0.6);
    if (add) { L.pts += add; if (isMon(L.at)) L.pts = Math.min(MON_YEAR.cap, L.pts); rn.lpt = add; }
  });
}

// ---- 5. GⅠ とそのステップ競走（地方の所属のまま。「GⅠ競走およびそのステップ競走に出走する地方競馬所属馬の決定方法」・一般事項Ⅴ2(4)ハ(一)） ----
// コスモバルク（北海道所属）は百日草特別（2歳の特別指定交流）→ ラジオたんぱ杯2歳S → 弥生賞1着で皐月賞の優先出走権 → 皐月賞2着。この道を表で持つ。
// [地]の優先出走権の表（r.nar。表に行を足せば道が増える）: 古馬の GⅠ のステップは2着以内（JRA の馬は1着）、地方馬だけのステップ（NAR_RIGHTS）は2着以内。
// クラシックのトライアル（弥生賞3着以内で皐月賞など）は JRA の馬と同じ表（PRIORITY_RIGHTS）で、noteRun が地方馬にも付ける
const LOC_G1_RIGHTS = [
  ...PRIORITY_RIGHTS.filter(([, to]) => !LOC_JRA_G1.has(to) && g1Group({ nm: to, age: (PROGRAM.find(q => q.nm === to && !q.extra) || {}).age }) === 'older').map(([from, to]) => [from, to, 2]),
  ...NAR_RIGHTS.map(([from, to]) => [from, to, 2]),
];
// 重賞の1着で付く[地]の優先出走権: 芝の2歳重賞 → 2歳の GⅠ 全部、春（5月まで）の芝の3歳重賞 → 春の3歳の GⅠ 全部、芝の GⅠ → その年のほかの GⅠ（5つを除く）
const LOC_G1_BY = (() => {
  const g1 = PROGRAM.filter(q => isG1(q) && !q.extra && !q.abroad && !LOC_JRA_G1.has(q.nm));
  return { 2: g1.filter(q => q.age === '2').map(q => q.nm), 3: g1.filter(q => q.age === '3' && q.m <= 6).map(q => q.nm), all: g1.filter(q => q.age !== '2').map(q => q.nm) };
})();
// 地方の所属の馬（自分の馬と名前のある地方の馬）が JRA のレースを走ったあと: [地]の優先出走権を足す（今年の分。同じ権利は1つ）
function locJraRights(h, rc, pos) {
  if (!pos || rc.loc || (rc.extra && !rc.abroad)) return;
  if (rc.abroad) { if (pos === 1 && rc.sf === '芝' && rc.g === 'G1') locJraRightsAdd(h, rc, pos, LOC_G1_BY.all); return; }   // 外国の芝の G1 の1着 → その年の GⅠ
  const to = LOC_G1_RIGHTS.filter(([from, , top]) => from === rc.nm && pos <= top).map(r => r[1]);
  if (pos === 1 && rc.sf === '芝' && isGraded(rc)) {
    if (rc.age === '2') to.push(...LOC_G1_BY[2]);
    else if (rc.age === '3' && WEEKS[rc.wk].m <= 5) to.push(...LOC_G1_BY[3]);
    if (isG1(rc)) to.push(...LOC_G1_BY.all.filter(nm => nm !== rc.nm));
  }
  locJraRightsAdd(h, rc, pos, to);
}
function locJraRightsAdd(h, rc, pos, to) {
  if (!to.length) return;
  const all = [...rightsOf(h, S.year).filter(r => r.y === S.year), ...to.map(t => ({ to: t, y: S.year, from: rc.nm, pos, nar: true }))];
  h.rights = all.filter((r, i) => all.findIndex(x => x.to === r.to && x.from === r.from && !!x.nar === !!r.nar) === i);
}
// 芝実績（GⅠの決定方法 1(1)①。その GⅠ の出走馬決定賞金の対象期間、おおむね1年に、地方の所属として芝で）の1走の種類:
// 'all' どのステップ競走にも（イ JRA の重賞2着以内・ロ JRA の(指定)競走〈GⅠ・ステップ・ダートの交流重賞など。九州産馬限定を除く〉の1着・ハ 外国の重賞1着・ニ JRA のオープン・3勝クラスの(特指)1着）、
// 'young' 2歳と春季（6月まで）の3歳のステップ競走に申し込むときだけ（ホ ほかの(特指)の1着。百日草特別など）。PDF の記号は絵なので、頁を描いて読んだ（classic.md）
function turfRunKind(rc, pos) {
  if (!pos || !rc || rc.sf !== '芝' || rc.loc) return null;
  if (rc.abroad) return pos === 1 && rc.g ? 'all' : null;
  if (rc.extra) return null;
  if (isGraded(rc) && pos <= 2) return 'all';
  if (pos !== 1 || LOC_JRA_NOT.has(rc.nm)) return null;
  const k = locJraKind(rc);
  return !k ? null : k !== 'sp' || rc.cls === 'op' || rc.cls === 'c3' ? 'all' : 'young';
}
// そのステップ競走 p（なければどれか）で芝実績になる種類か
const turfFits = (k, p) => k === 'all' || (k === 'young' && (!p || p.age === '2' || (p.age === '3' && WEEKS[p.wk].m <= 6)));
// 芝実績があるか。自分の馬は走ったときの記録（h.loc.trf = { all: 週, young: 週 }）、名前のある地方の馬は戦績（JRA の番組と外国の重賞の格）から
function locTurfOk(h, now = absWeek(), p = null) {
  if (h.loc) { const t = h.loc.trf || {}; return ['all', 'young'].some(k => t[k] != null && now - t[k] <= LOC_JRA.turfW && turfFits(k, p)); }
  if (h.rg !== 'nar') return false;
  const m0 = S.year * 12 + S.month - 12;
  return (h.hist || []).some(x => x[0] * 12 + x[1] >= m0 && /^芝/.test(x[12] || '') && !LOC_ALL.includes(x[19]) && turfFits(locHistTurf(x), p));
}
// 戦績の行の芝実績の種類（外国の重賞は格の字、JRA は番組の同じ月の同じ名前のレース）
function locHistTurf(x) {
  const pos = x[4]; if (!(pos >= 1)) return null;
  if (/^海外/.test(x[3] || '')) return pos === 1 && /^海外G/.test(x[3]) ? 'all' : null;
  const q = programByNm(x[2], x[1]).find(p => !p.extra && p.sf === '芝');
  return q ? turfRunKind(raceOf(q), pos) : null;
}
// JRA の数え方の収得賞金。名前のある地方の馬は地元のレースの分を持たないので、勝ち数（1勝を400万まで）と本賞金の半分の少ないほうを足して推し量る（出どころのある式ではない）
const jraSkOf = h => (h.r.sk || 0) + (h.rg === 'nar' && !h.loc ? Math.min(400 * h.r.w, 0.5 * h.r.e) : 0);
// GⅠのステップ競走: 芝実績馬（優先出走。entry.js の narPrio）か、収得賞金が 2歳のレース150万・3歳500万・3(4)歳以上1,600万を超える馬（JRA の馬と同じ順位で）
// JRA に登録されたことのある馬は、収得賞金で申し込むなら、地方へ移ったあとに収得賞金を足した馬だけ（GⅠの決定方法 1(1)②。jr.sk は移ったときの収得賞金。ない前の版のセーブは足したとみる）
const locStepOk = (h, p) => locTurfOk(h, absWeek(), p) || (jraSkOf(h) > LOC_JRA.stepSk[p.age === '2' ? 2 : p.age === '3' ? 3 : 'u'] && !(locExJra(h) && jraSkOf(h) <= ((h.loc ? h.loc.jr : h.jr).sk ?? -1)));
// ほかの GⅠ: その GⅠ の優先出走権（[地]の表か、JRA の馬と同じトライアルの表）があるか、芝の GⅠ の2着以内が1年のうちにある馬
const locG1Ok = (h, p) => rightsOf(h, S.year).some(r => r.to === p.nm && r.y === S.year) || (h.loc ? h.loc.g1w != null && absWeek() - h.loc.g1w <= LOC_JRA.turfW
  : h.rg === 'nar' && (h.hist || []).some(x => x[0] * 12 + x[1] >= S.year * 12 + S.month - 12 && /^芝/.test(x[12] || '') && /^(海外)?G1$/.test(x[3] || '') && x[4] >= 1 && x[4] <= 2));   // 芝の GⅠ・外国の G1 の2着以内（申し込めるだけ）

// 名前のある地方の馬（rg 'nar'）が、まれに地方の所属のまま JRA の重賞に挑む: 疲れのない馬のうち、馬と週のくじ（rgTry）に当たった馬が、
// 出られる重賞（ステップ競走・GⅠ・ダートの交流重賞・2・3歳の重賞）で勝ち負けの見込み（rgMargin）があるいちばんのレースへ。乱数は引かない（JRA だけの週の結果を変えない）
function rgJraCan(h, p, a) {
  if (!ageFits(p.age, a) || (p.sex === 'F' && h.sx !== 'F') || (a === 2 && WEEKS[p.wk].m < 6)) return false;
  const k = locJraKind(p), sk = jraSkOf(h);
  if (!k || !isGraded(p)) return false;
  if (k === 'step') return locStepOk(h, p);
  if (k === 'g1r') return locG1Ok(h, p);
  if (k === 'sp') return a <= 4 && !locExJra(h) && locJra2yoOk(h, p) && sk > (a <= 2 || (a === 3 && WEEKS[p.wk].m < 6) ? 500 : 1600);   // オープンの競走条件の馬だけ（JRA に登録されたことのある馬は特別指定交流に出られない）。2歳の夏の重賞は自分の馬と同じ決まり
  return sk > locJraBigSk(p);
}
function rgJraPlan() {
  const out = new Map(); if (!S || !S.rv || !rgOn()) return out;
  const ps = WEEK_RACES[S.week].filter(p => isGraded(p) && !p.extra && !p.abroad && locJraKind(p)); if (!ps.length) return out;
  const now = absWeek();
  for (const h of rgActive('nar')) {
    if (jraSkOf(h) <= LOC_JRA.stepSk[2] && !(h.rights || []).length) continue;   // どの重賞にも出られない
    if (isInj(h) || h.fat > REST_FAT || hashU(S.seed || 1, 'rgj', h.id, now) >= LOC_JRA.rgTry) continue;
    const a = ageOf(h); let best = null, bv = LOC_JRA.rgMargin;
    for (const p of ps) {
      if (!rgJraCan(h, p, a)) continue;
      const rc = raceOf(p), m = effRating(h, rc) + dayAdj(h, rc) - rc.str - fieldMax(rc.field);
      if (m >= bv) { bv = m; best = p; }
    }
    if (best) { if (!out.has(best.id)) out.set(best.id, []); out.get(best.id).push(h); }
  }
  return out;
}

// ---- 4. JRA へ移籍（一般事項Ⅱ2・5） ----
// JRA に登録されたことのない馬: 収得賞金が 2歳150万・3歳300万・4歳以上500万を超える（1月は前の年の基準でもよい）か、認定馬で3歳まで。
// JRA に登録されたことのある馬（再登録）: 地方の所属の間に、3歳までに2勝（4歳の1月まで）か、3勝。どちらも、申し込む前の半年（26週）に走っていること。
// 8歳からは JRA の現役に戻れない（JRA の馬は8歳で引退。season.js）
function jraMoveCheck(h) {
  if (!h || h.st !== 'train' || !h.loc) return { ok: false, why: '地方の所属の現役馬だけが移れます' };
  if (locCardRid(h) || (cardNow() && cardNow().races.some(c => c.F.some(r => r.hid === h.id)))) return { ok: false, why: '今週の出馬投票を済ませています' };
  const a = ageOf(h), sk = h.r.sk || 0, lv = skLevel(sk, a);
  if (a >= 8) return { ok: false, why: '8歳からは JRA へ移れません' };
  if (!h.r.n) return a === 2 || (a === 3 && S.month < 7) ? { ok: true, lv: 0, debut: true } : { ok: false, why: '3歳の7月からは、まだ走っていない馬は JRA へ移れません' };
  if (h.lastW == null || absWeek() - h.lastW > 26) return { ok: false, why: '申し込む前の半年に走っていない馬は移れません' };
  if (locExJra(h)) {
    const w = locStintWins(h);
    if (w >= 3 || (w >= 2 && (a <= 3 || (a === 4 && S.month === 1)))) return { ok: true, lv, re: true };
    return { ok: false, why: `JRA に登録されたことのある馬は、地方で3勝（3歳までなら2勝）が要ります（いま地方で${w}勝）`, lv, re: true };
  }
  if (isCert(h) && a <= 3) return { ok: true, lv, cert: true };   // 認定競走の1着馬（最初の登録だけ。指定競走勝馬はこの例外に入らない）
  const t = LOC_JRA.sk[Math.min(4, a)], t0 = S.month === 1 && a >= 3 ? LOC_JRA.sk[Math.min(4, a - 1)] : t;
  if (sk > Math.min(t, t0)) return { ok: true, lv };
  return { ok: false, why: `${a}歳は収得賞金${yen(t)}超${a <= 3 ? 'か認定馬' : ''}が要ります（いま${yen(sk)}）`, lv };
}
// 移籍: 地方の所属を外し、地方の成績を残す（h.lhist）。JRA の厩舎は前の JRA の厩舎（なければおまかせ）。JRA の出走は LOC_JRA.wait 週あとから
function jraMove(h) {
  const c = jraMoveCheck(h); if (!c.ok || !jraOwnerOk()) return null;
  const L = h.loc;
  if (narMode() && !S.jraOwner) { S.jraOwner = S.year; log('JRA の馬主に登録'); }
  (h.lhist ||= []).push({ at: L.at, y0: L.y0, y1: S.year, r: [...L.r], sw: L.sw || 0, ti: [...(L.ti || [])] });
  if (S.loc && S.loc.e && S.loc.e.m) delete S.loc.e.m[h.id];
  delete h.loc; delete h.ltr;
  if (h.r.n) h.r.nar = 1;   // クラスは収得賞金で（horseLevel）
  if (L.jtr && trGet(L.jtr)) { h.tr = L.jtr; h.trA = false; h.block = trGet(L.jtr).blk; } else { delete h.tr; h.trA = true; }
  if (L.jjk && jkGet(L.jjk)) h.jk = L.jjk; else delete h.jk;
  const t = ensureTrainer(h);
  h.jrw = absWeek() + LOC_JRA.wait; if (h.r.n) h.jtf = true;   // jtf: 移って JRA で初めて走るまで（出走馬を決める順の「転入初出走」。entry.js）
  delete S.entries[h.id]; delete h.rot; delete h.plan;
  S.money -= LOC_MOVE.cost; ys().cost += LOC_MOVE.cost;
  log(`${h.nm}が${L.at}から JRA の${t.nm}厩舎（${t.blk}）へ移籍`);
  return { tr: t, lv: c.lv };
}
// 移籍を待つ間（JRA の出走ができない週）
const jraWaiting = (h, w = absWeek()) => !!(h && h.jrw && w < h.jrw);

// ---- セーブ ----
// この仕組みの前のセーブ: 地方の地元のレースを走った馬の収得賞金（地元のレースの分）と認定馬の印を、戦績から数え直す。
// 地方へ移ったときの戦数（h.loc.jr）は、JRA の厩舎がいたか、地方の外の戦数から
function locJraMigrate() {
  for (const h of mine()) {
    if (h.loc && !h.loc.jr && (h.loc.jtr || h.r.n > h.loc.r[0])) h.loc.jr = { n: Math.max(0, h.r.n - h.loc.r[0]), a: (h.loc.y0 || S.year) - h.by };
    if (h.r.nar || !(h.hist || []).some(x => LOC_ALL.includes(x[19]) && !/^Jpn|^G/.test(x[3] || ''))) continue;
    h.r.nar = 1; let sk = 0;
    for (const x of h.hist) {
      if (!LOC_ALL.includes(x[19]) || /^Jpn|^G/.test(x[3] || '') || (x[4] !== 1 && x[4] !== 2)) continue;
      const rc = locHistRace(x); if (!rc) continue;
      sk += narSkGain(rc, x[4]);
      const c = x[4] === 1 ? locCertOf(rc) : null;
      if (c && c.d) h.jsh ||= { y: x[0], nm: rc.nm };
      else if (c && !(h.cert && h.cert.k >= c.k)) h.cert = { y: x[0], nm: rc.nm, k: c.k };
    }
    h.r.sk = (h.r.sk || 0) + sk;
  }
}
// 戦績の行から、その年のその場の番組のレース（名前・月・距離が合う最初のもの。普通戦の組の名前は番組の名前の後ろに付く）
function locHistRace(x) {
  const [y, m, nm, , , , , , , , , , cs, , , , , , , venue] = x;
  for (const d of LOC_DAYS) {
    if (d.venue !== venue || +d.md.slice(0, 2) !== m) continue;
    const rc = locProgram(d, y).find(r => (!cs || cs === r.sf + r.dist) && (r.nm === nm || nm.startsWith(r.nm) || (r.mon && r.lk === 'mC4' && /^C4/.test(nm))));
    if (rc) return rc;
  }
  return null;
}
