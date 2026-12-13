// 配合と遺伝、仔の誕生、種付けの可否
'use strict';

function coatOf(s, m) {
  const cs = [coatBase(s.coat), coatBase(m.coat)];   // 尾花栗毛は栗毛
  if (cs.includes('白毛') && rnd() < 0.5) return '白毛';
  const greys = cs.filter(c => c === '芦毛').length;
  if (greys && rnd() < (greys === 2 ? 0.75 : 0.5)) return '芦毛';
  if (cs[0] === '栗毛' && cs[1] === '栗毛') return '栗毛';
  const r = rnd(); return r < 0.14 ? '栗毛' : r < 0.55 ? '鹿毛' : r < 0.85 ? '黒鹿毛' : r < 0.95 ? '青鹿毛' : '青毛';
}

// 仔を作る。素質と距離は遺伝の式（genetics.js の foalGenes）、ほかの性質は両親の平均＋ばらつき。id: 先に取った id（若駒セールの馬）
function makeFoal(s, m, year, id = 'h' + (S.nid++)) {
  const pv = preview(s.id, m.id);
  const gn = foalGenes(s, m, pv, year);
  const sx = rnd() < 0.5 ? 'M' : 'F';
  const h = {
    id, nm: '', sx, by: year, gy: year, si: s.id, da: m.id, g: gn.g,
    bv: gn.bv, ed: gn.ed, devDone: false, dg: gn.dg, bvd: gn.bvd, xp: 0, d: gn.d, ...(gn.xb ? { xb: gn.xb } : {}),   // xb: アウトブリードと血の多様さで足した分
    ...(sx === 'F' ? { mat: r1((m.mat || 0) / 2 + gauss() * 1.4) } : {}),   // 母の環境（牝系で半分受け継ぐ）
    t: +clamp((s.t + m.t) / 2 + gauss() * 0.25, -1, 1).toFixed(2),
    gr: +clamp((s.gr + m.gr) / 2 + gauss() * 0.45, -1, 1).toFixed(2),
    tm: Math.round(clamp((s.tm + m.tm) / 2 + gauss() * 12, 10, 99)),
    hl: Math.round(clamp((s.hl + m.hl) / 2 + gauss() * 8 + hlAdj(pv), 20, 99)),
    mud: +clamp(0.6 * (mudOf(s) + mudOf(m)) / 2 + gauss() * 0.35, -1, 1).toFixed(2),   // 道悪適性（隠れた値）
    ca: caChild(s, m),   // コース適性（隠れた値。回り・坂・小回り）
    f: [], coat: coatOf(s, m), st: 'young', home: true, fat: 0, inj: 0, r: emptyRec(), hist: [], titles: [],
  };
  h.ev = Math.round(overall(h) + gauss() * SCOUT_SD.birth);   // 牧場長の見立て（誕生時は誤差が大きい）
  return h;
}

// 配合で体質に足し引きする分: 近交（−80×F、血量25%超のクロスでさらに−6）と、アウトブリードの＋6
const hlAdj = pv => -pv.F * 80 - (pv.maxPct > 0.25 ? 6 : 0) + (pv.out ? OUTBREED.hl : 0);

// 牧場長の見立ての誤差: 誕生時と、育成の運が分かる1歳10月
const SCOUT_SD = { birth: 6, oct: 4 };

// 1歳10月: 育成の運が素質に加わり、牧場長が見立てを直す
function revealDevelopment(h) {
  if (h.devDone || !h.ed) { h.devDone = true; return ''; }
  h.g = h.g.map((v, i) => abAdd(v, h.ed[i]));
  const sum = h.ed.reduce((a, b) => a + b, 0) / 6;
  h.devDone = true; h.ev = Math.round(overall(h) + gauss() * SCOUT_SD.oct);
  return sum >= 2 ? '夏を越して見違えるほど良くなりました' : sum <= -2 ? '思ったほど伸びてきません' : '順調に育っています';
}

// 配合の見込み（推定の伝える力から）。g は仔の素質の平均、ov はその総合値、p は各クラス級になる確率
function expectOf(s, m, pv) {
  const o = breedOutlook(s, m, pv);
  Object.assign(o, { t: (s.t + m.t) / 2, gr: (s.gr + m.gr) / 2, tm: (s.tm + m.tm) / 2, hl: clamp((s.hl + m.hl) / 2 + hlAdj(pv), 20, 99) });
  o.ov = overall(o);
  o.p = { op: pAbove(o.ov, o.sd, 76), grd: pAbove(o.ov, o.sd, 79), g1: pAbove(o.ov, o.sd, 86) };
  o.lo = o.ov - 1.28 * o.sd; o.hi = o.ov + 1.28 * o.sd;
  return o;
}

const nameTaken = n => mine().some(h => h.nm === n);

function autoName() { for (let i = 0; i < 80; i++) { const n = S.kan + pick(NAME_PARTS); if (n.length <= 12 && !nameTaken(n)) return n; } return S.kan + S.nid; }

// いまの種付け料（万円）。2026年の種牡馬は毎年1月に種牡馬リーディングで見直した額（S.fees。名簿の fee は最初の額 fee0 のまま）、
// 時代を越えた名馬はいつも同じ額、自家とライバルの種牡馬はその馬の fee（これも毎年見直す。season.js の leadingYear）
const feeNow = s => !s ? 0 : s.real && s.ovs ? ovsFeeNow(s) : s.real ? (S && S.fees && S.fees[s.id]) ?? s.fee ?? 0 : s.fee || 0;
// 海外の種牡馬（データの馬）は、現地の通貨の額をその年の為替で円に（world.js の ovsFeeNow）。自分の馬の h.ovs は海外のセールで買った国の文字（ovssale.js）なので見ない
// 種付けに払う額: 自家の種牡馬は無料。海外の世界の種牡馬（world.js の rgOvsStud）は現地の通貨の額（ovsOf）をその年の為替で円に（データの海外の種牡馬と同じ。世界の中は万円の feeNow のまま）
const feeOf = s => s && !(S && S.horses[s.id]) ? (rgOvsStud(s) ? ovsFeeNow(s) : feeNow(s)) : 0;

// 種牡馬の出どころ: legend（時代を越えた名馬）・now（2026年に日本で供用の種牡馬。js/data/stock.js）・ovs（海外で供用の種牡馬。js/data/ovsstud.js と、米国・欧州で種牡馬になった
// 海外の世界のライバル。world.js の rgOvsStud）・own（自家）・rv（引退したライバル。JRA・地方・輸入）
// 時代を越えた名馬は、もう供用されていない馬（引退した・死んだ）だけ（ユーザー「現役の種牡馬がなぜか時代を超えた名馬になってる。引退した馬のみ」）。
// 2026年も供用中の名馬9頭（stand。キタサンブラック・イクイノックスなど）は、ゲームの中でやめる年（studOut）までは2026年の種牡馬、やめたら時代を越えた名馬
const sireKind = s => S && S.horses[s.id] ? 'own' : s.real ? (s.ovs ? 'ovs' : s.era || (s.stand && (!S || S.year < studOut(s).y)) ? 'now' : 'legend') : rgOvsStud(s) ? 'ovs' : 'rv';
// プレイヤーだけが付けられる名馬: 時代を越えた名馬のうち、2026年に日本で供用されていない馬（ディープインパクト・ドゥラメンテなど）。
// ライバル・セールの馬・地方と海外の世代の父にはしない（プレイヤーのお楽しみ）。2026年に実際に供用されている9頭（キタサンブラック・イクイノックスなど。
// stock.js の LEGEND_STAND）は、2026年の種牡馬と同じく、やめる年までライバルの世代の父にもなる
const playerOnly = s => !!s && !!FD[s.id] && !s.ovs && !s.stand;   // FD: 名馬（horses.js）。Frankel など海外で供用の3頭は海外の種牡馬（world.js）

// ---- 受胎と、流産・死産 ----
// 種付けは2〜6月に月1回（実際の発情は約3週ごと）。1回で受胎する割合 p は年齢と体質で決まり、シーズンごとに受胎しない牝馬（その年は何回付けても受胎しない。
// 馬ごと・年ごとに決まる）が u の割合でいる。受胎したら、早期の胚の死滅（翌月に分かる。6月までなら付け直せる）・流産（妊娠2か月から出産の前の月まで）・
// 死産と生まれてまもない死（出産のとき）を、受胎したときに決めておく（preg.lx。[種類, 分かる月 ym]）。
// FERT.band: [年齢まで, p, u, 早期の胚の死滅, 流産, 死産・生まれてまもない死]。実際（日本）: 種付けした牝馬あたりの生産は 2020〜24年に 73.7〜75.6%
// （農水省・JRA の統計。種付け 10,231〜10,890頭 → 翌年の生産 7,730〜8,233頭）。日高の1,476頭の調べ（Miyakoshi 2012）で、17日目の受胎のうち
// 17〜35日に5.8%・35日から出産までに8.7%が流れ、シーズンで17日目に受胎していたのは約88%。1回の発情の受胎は海外の調べで55〜64%。
// 年齢の差は南アフリカの調べ（10歳まで69〜72%・16歳から46〜55%）の形。年齢の並びが4〜20歳で同じくらいの牝馬を実際の日取り（herd.js の HSEASON。
// 出産した牝馬は出産のあとの発情から、ほかはシーズンの初めから遅れて、発情ごとに）で付けると、生産は約76%・付けた回数あたりの受胎は約57%になる（tools/test-stud.js）。
// p は、前は 0.60〜0.40 だったが、群れの日取りを実際に直したとき（出産が3・4月の山になり、付けられる回数が減った）に、群れの生きた仔の割合（HERD.live）が前と同じになるように 0.20 上げた
const FERT = {
  band: [[12, 0.80, 0.05, 0.05, 0.055, 0.025], [15, 0.75, 0.09, 0.065, 0.07, 0.03], [18, 0.68, 0.15, 0.085, 0.09, 0.035], [99, 0.60, 0.22, 0.11, 0.11, 0.04]],
  hl: 250,   // 体質の効き: 1回の受胎に (体質 − 75) ÷ 250 を足す
  gest: [343, 7],   // 妊娠の日数（日高で343日 ± 7日。11か月と9日ほどなので、同じ日に付ければ翌年は22日ほど早く生まれる）。付けた日から出産の日を決める（pregMake）
  check: 10,   // 種付け料は受胎確認後払い（日本軽種馬協会の規程: 9月30日の受胎で10月31日までに払い、流産・死産・生まれて30日以内の死亡は払い戻す）。外の繁殖牝馬の種付け料はこの月に入る
};
// 年の中の日（1月1日が0。うるう年は数えない）: 月の初めの日、日の月、月の中の無作為の日
const MDAY = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
const dayMonth = d => { let i = 1; while (i < 12 && d >= MDAY[i]) i++; return i; };
const monthDayR = mo => MDAY[mo - 1] + Math.floor(rnd() * (MDAY[mo] - MDAY[mo - 1]));
// 牝馬 m が y年に出産した日（出産のとき herd.js の herdDeliver・season.js の births が m.fl ＝ [年, 日] を書く。その年でなければ null）
const foaledDay = (m, y) => m.fl && m.fl[0] === y ? m.fl[1] : null;
// 出産のあとの発情（フォールヒート）は出産の7〜12日後（FOAL_HEAT）。自分の牝馬をその月に出産した月に付けるときは、その日より前には付けない（cover）
const FOAL_HEAT = [7, 12];
const fertRow = (m, y = S.year) => { const a = y - (m.gy ?? m.by); return FERT.band.find(r => a <= r[0]); };
// 1回の種付けで受胎する割合（シーズンの不受胎を除く。配合の画面に出す）
const tryRate = (m, y = S.year) => clamp(fertRow(m, y)[1] + ((m.hl ?? 75) - 75) / FERT.hl, 0.15, 0.85);
// この年のシーズンは受胎しない牝馬か（ゲームの種と馬と年で決まる。読み込み直しても同じ）
const seasonBarren = (m, y = S.year) => hashU('barren', S ? S.seed || 1 : 1, m.id, y) < fertRow(m, y)[2];
const tryConceive = (m, y = S.year) => !seasonBarren(m, y) && rnd() < tryRate(m, y);
// 配合の画面の「受胎率」: 1回の種付けで受胎する見込み（シーズンの不受胎も入れた平均）
const conceiveRate = m => tryRate(m) * (1 - fertRow(m)[2]);
// from 月から6月まで毎月付けたときの見込み: conc ＝ 9月30日に受胎している、live ＝ 生きた仔が生まれる（1頭の牝馬あたり）
function fertOutlook(m, y = S.year, from = 2) {
  const [, , u, e, ab, sb] = fertRow(m, y), p = tryRate(m, y);
  let open = 1, conc = 0;
  for (let mo = from; mo <= 6; mo++) { const c = open * p; open += -c + (mo < 6 ? c * e : 0); conc += c * (1 - e); }
  return { conc: conc * (1 - u) * (1 - ab * 0.5), live: conc * (1 - u) * (1 - ab) * (1 - sb) };   // 流産のおよそ半分は9月より前
}
// 受胎（y年 cm 月の種付け。day: 付けた日（年の中の日）。なければ月の中の無作為の日）: 出産の年と月（fm）と日（fd）、流れる受胎の印（lx）。
// 出産の日は付けた日 ＋ 妊娠の日数（FERT.gest）。月の初めに付けて妊娠が短いと2か月前の月になることがまれにある（0.5%ほど）が、前の月の初めの日に寄せる（11か月後ほど）
function pregMake(m, s, y, cm, day = null) {
  const [, , , e, ab, sb] = fertRow(m, y), d = day ?? monthDayR(cm), g = Math.round(FERT.gest[0] + clamp(gauss(), -2.5, 2.5) * FERT.gest[1]);
  const fd = clamp(d + g - 365, MDAY[Math.max(0, cm - 2)], MDAY[6] - 1), fm = dayMonth(fd), born = (y + 1) * 12 + fm, r = rnd();
  const lx = r < e ? ['ed', y * 12 + cm + 1] : r < e + (1 - e) * ab ? ['ab', y * 12 + cm + 2 + Math.floor(rnd() * Math.max(1, born - (y * 12 + cm + 2)))] : r < e + (1 - e) * (ab + (1 - ab) * sb) ? ['sb', born] : null;
  return { si: s.id, due: y + 1, fm, fd, ...(lx ? { lx } : {}) };
}
// 出産の日（前の版の受胎は出産の月の中の無作為の日）
const pregFd = p => p.fd ?? monthDayR(pregFm(p));
// 受胎の出産の月（前の版のセーブの受胎は3月）と、もう生まれたか
const pregFm = p => p.fm || 3;
const pregBorn = (p, y = S.year, mo = S.month) => p.due < y || (p.due === y && mo >= pregFm(p));
// 外の繁殖牝馬（セールの上場馬）の受胎（due 年に出産）: 付けた月は受胎した月の並び（COVER_MONTH。日本 jp と海外のセール ovs）から、いまの受胎として合う月だけで引く
// （今年付けた受胎はいまの月まで、今年生まれる受胎はまだ生まれていない月。1月のセールの受胎馬が、もう生まれた仔の受胎にならないように）。
// 受胎した月の並びは、群れの種付け（herd.js の HSEASON。出産の月の並びを実際に合わせた）を落ち着くまで回したときの、生きた仔になる受胎の月
// （日本は2月4%・3月27%・4月33%・5月24%・6月12%で、出産は1月2%・2月20%・3月33%・4月27%・5月17%・6月1%）。
// いまより前に流れる分は流れなかったことにする（いま受胎している牝馬として出す）
const COVER_MONTH = { jp: [[2, 0.04], [3, 0.27], [4, 0.33], [5, 0.24], [6, 0.12]], ovs: [[2, 0.115], [3, 0.32], [4, 0.27], [5, 0.20], [6, 0.095]] };
function pregOut(m, s, due, rg = 'jp') {
  const ok = COVER_MONTH[rg].filter(([c]) => due - 1 === S.year ? c <= Math.max(2, S.month) : due === S.year ? c >= S.month + 2 : true), cm = ok[pickU(ok.map(x => x[1]), rnd())][0];
  const p = pregMake(m, s, due - 1, cm);
  if (p.lx && p.lx[0] !== 'sb' && p.lx[1] <= ym()) delete p.lx;
  return p;
}
// 群れの牝馬の1シーズン: d0 日（その牝馬の最初の発情。herd.js の herdStart）から、発情の周期（HSEASON.cyc 日）ごとにシーズンの終わり（HSEASON.end）まで付ける。
// 早期の胚の死滅は HSEASON.ed 日あとに分かり、そのあとの発情でまだシーズンなら付け直す。受胎（pregMake の形）か null
function fertSeason(m, s, y, d0) {
  if (seasonBarren(m, y)) return null;
  for (let d = d0; d <= HSEASON.end; d += HSEASON.cyc) {
    if (rnd() >= tryRate(m, y)) continue;
    const p = pregMake(m, s, y, dayMonth(d), d);
    if (p.lx && p.lx[0] === 'ed' && d + HSEASON.ed <= HSEASON.end) { d += HSEASON.ed - HSEASON.cyc; continue; }
    return p;
  }
  return null;
}

// 実在の種牡馬が種付けをやめる年（その年の1月にやめる。引退か死亡）。2026年に供用の種牡馬（stock.js の era）は2027年から、毎年1月に年齢に応じた確率でやめる。
// 確率は、2026年に供用の206頭の年齢の並び（8〜13歳は各年約20頭、14〜17歳は約12頭、18〜21歳は約5頭、22歳より上は2頭ほどで、最高齢は23歳）から推した
// 年あたり 12歳まで3%・13〜16歳10%・17〜20歳20%・21〜23歳30%・24歳から50%（27歳で必ず）。種付け料の安い馬ほど早くやめる
// （中央値80万円で1倍、1,000万円で0.6倍、10万円で1.5倍）。やめた馬のうち死亡の割合は年齢とともに増える（13歳まで1割、25歳で6割）。
// 乱数はゲームの種（S.seed）と馬で決まるので、保存しなくても読み込みのたびに同じ年になる。
// 時代を越えた名馬（era のない名馬）は、プレイヤーはいつでも付けられる。ライバルの世代やセールの馬の父になるのは自分の時代だけで、
// 2026年に供用中の名馬（stand。2026年に25歳のブラックタイドも）と23歳以下の名馬は2026年に供用中とみて同じ規則、それより古い馬は4歳から同じ規則でやめる年を決める
// （ライバルの父にならないので、ゲームには出ない。実際の供用の年は horses.js の STUD_LIFE で馬の頁に出す）
const STUD_OUT = { haz: [[12, 0.03], [16, 0.10], [20, 0.20], [23, 0.30], [99, 0.50]], max: 27, start: 4, feeK: -0.2, fee0: 80, y0: 2027, old: 23, die: [13, 0.1, 0.04, 0.6] };
const STUD_OUT_MEMO = new Map();
// 種付け料はデータの額（2026年）で見る（ゲームの中で種付け料が変わっても、やめる年は変わらない）
const STUD_FEE26 = new Map(SIRES.map(s => [s.id, s.fee]));
function studOut(s) {
  const seed = S ? S.seed || 1 : 1, key = seed + '|' + s.id;
  if (STUD_OUT_MEMO.has(key)) return STUD_OUT_MEMO.get(key);
  const O = STUD_OUT, k = Math.pow(Math.max(10, STUD_FEE26.get(s.id) || O.fee0) / O.fee0, O.feeK);
  let y = s.era || s.stand || O.y0 - 1 - s.by <= O.old ? O.y0 : s.by + O.start;
  for (; y - s.by < O.max; y++) { const a = y - s.by; if (hashU('studout', seed, s.id, y) < O.haz.find(([x]) => a <= x)[1] * k) break; }
  const a = y - s.by, [a0, p0, dp, pMax] = O.die, out = { y, age: a, died: hashU('studdie', seed, s.id) < Math.min(pMax, p0 + Math.max(0, a - a0) * dp) };
  STUD_OUT_MEMO.set(key, out);
  return out;
}
// その年の種付けシーズン（y年2〜6月）に供用されている実在の種牡馬か（名馬は自分の時代だけ。プレイヤーの種付けは stallionList で別に決める）
const realStands = (s, y) => y >= s.by + STUD_OUT.start && y < studOut(s).y;
// 年が替わったとき: この年から種付けをやめた2026年の種牡馬を知らせる（種付け料300万円以上の馬と、自分の牧場に産駒のいる馬は名前を出す）
function studOutNews(rep) {
  const out = SIRES.filter(s => s.era && studOut(s).y === S.year);
  if (!out.length) return;
  const named = out.filter(s => feeNow(s) >= 300 || mine().some(k => k.si === s.id)), rest = out.length - named.length;
  rep.notes.push(`2026年に供用されていた種牡馬のうち${out.length}頭が種付けをやめました${named.length ? `：${named.map(s => { const o = studOut(s); return `${esc(s.nm)}（${o.age}歳・${o.died ? '死亡' : '引退'}）`; }).join('・')}${rest ? `ほか${rest}頭` : ''}` : ''}`);
}

// 種付けできる種牡馬: 時代を越えた名馬と、まだ供用されている2026年の種牡馬、自家の種牡馬、引退したライバルの種牡馬（世界にいる馬）、
// 海外の世界の米国・欧州の種牡馬（world.js の rgOvsStuds。データの海外の種牡馬と同じく牝馬を送って付ける）
const stallionList = () => [...SIRES.filter(s => (!s.era || !S || S.year < studOut(s).y) && ovsBreedable(s)),   // 海外の種牡馬は北半球の国だけ（world.js）
 ...byStatus('stud'), ...rvStuds(), ...rgOvsStuds()];
const standsNow = s => !!s && (S.horses[s.id] ? S.horses[s.id] === s && s.st === 'stud' : s.real ? s.stock === 'sire' && (!s.era || S.year < studOut(s).y) : !!S.rv && S.rv.list[s.id] === s && s.st === 'stud');

// 受胎させる（種付け料を払う）。ライバルの種牡馬は、世界を去っても仔の血統に残るように控えを取る
// 海外の種牡馬は、牝馬を送る費用（world.js の ovsTrip）も払い、受胎に国を控える（生まれる仔は持込馬）。
// 出産はこの月の11か月後（pregMake）。流産・死産・生まれてまもない死なら種付け料が戻るので、払った額を控える（fee。FERT.check）
// 付けた日は月の中の無作為の日。その月に出産した牝馬は、出産のあとの発情（FOAL_HEAT の早い方の日）より前には付けない（出産の日が月の終わりなら翌月の初めにかかる）
function cover(m, s) {
  const o = ovsOf(s), trip = o ? ovsTrip(s) : 0, sf = feeOf(s), fee = sf + trip; S.money -= fee; ys().cost += fee;   // o: 海外の種牡馬の国と種付け料（world.js。海外の世界の種牡馬も）
  const f = foaledDay(m, S.year), lo = f != null && dayMonth(f) === S.month ? f + FOAL_HEAT[0] : null;
  const day = lo == null ? null : lo + Math.floor(rnd() * Math.max(1, MDAY[S.month] - lo));
  m.preg = { ...pregMake(m, s, S.year, S.month, day), ...(sf ? { fee: sf } : {}), ...(o ? { ovs: o.ctry } : {}) };
  keepRival(s);
  return fee;
}
// 種付けを試す（配合の画面と釣り合いの自動プレイ）。受胎すれば種付け料を払って true
function tryCover(m, s) {
  m.tryYM = ym();
  if (!tryConceive(m)) return false;
  cover(m, s);
  return true;
}

// 近親（親子・全きょうだい相当。近交係数25%以上）。前は付けられなかったが、実際にもいるので付けられる（仔の下がりは近交係数の分。foalGenes・hlAdj）。
// 配合の画面は「近親」の印と近交係数を出し、種付けの2度押しの文言に近交係数とクロスを入れる。相性の良い順では下に置き、初めに選ぶ種牡馬にはしない。
// 釣り合いの自動プレイ（tools/sim/balance.js）とライバルの群れ（herd.js の mateSire。仔の近交係数12.5%から付けない）は付けない
const CLOSE_KIN = 0.25;
function canBreed(m, s) {
  if (!inSeason()) return { ok: false, why: '種付けは2〜6月のシーズン中だけできます' };
  if (m.st !== 'mare') return { ok: false, why: '繁殖牝馬ではありません' };
  if (m.preg) return { ok: false, why: `受胎済み（父 ${H(m.preg.si)?.nm || '—'}）` };
  if (m.tryYM === ym()) return { ok: false, why: '今月はすでに種付けしました。来月また挑戦できます' };
  if (ageOf(m) > 20) return { ok: false, why: '高齢のため種付けできません' };
  if (s) {
    if (s.id === m.id) return { ok: false, why: '同じ馬です' };
    if (!standsNow(s)) return { ok: false, why: '種付けをやめた種牡馬です' };
    const o = ovsOf(s);
    if (S.money < feeOf(s) + (o ? ovsTrip(s) : 0)) return { ok: false, why: o ? `資金が足りません（種付け料と、牝馬を${o.ctry}へ送る費用 ${yen(ovsTrip(s))}）` : '資金が足りません' };
  }
  if (S.money < 0) return { ok: false, why: '資金がマイナスのため種付けできません' };
  return { ok: true };
}
