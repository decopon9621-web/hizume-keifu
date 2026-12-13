// 引退・種牡馬入り・収支・出産・新年、月送り
'use strict';

const kidsOf = id => mine().filter(k => k.si === id || k.da === id);
// ライバルの世界にいる産駒（現役・種牡馬・繁殖牝馬。群れの牝馬とライバルの種牡馬の仔。獲得賞金の多い順。馬の詳細の「産駒」）
const rvKidsOf = id => rvAll().filter(k => (k.si === id || k.da === id) && k.st !== 'young' && k.st !== 'past' && k.st !== 'gone').sort((a, b) => b.r.e - a.r.e);

// 自家の種牡馬の産駒の通算（S.sr[父の id] = { n: 生まれた仔, w: 勝ち, gw: 重賞勝ち, g1: G1勝ち, e: 本賞金 }）。自分の牧場の仔とライバルの世界の仔（群れの牝馬の仔）の両方。
// 生まれたとき（births・herd.js の herdBirths）とレースのたび（leadAdd）に足す。ライバルの産駒は引退すると世界から消えるので、いる馬からは数えない
const offAdd = (id, k, v = 1) => { if (!S.horses[id]) return; const t = (S.sr ||= {})[id] ||= { n: 0, w: 0, gw: 0, g1: 0, e: 0 }; t[k] += v; };
function offStats(id) { const t = S.sr && S.sr[id]; return t ? { ...t } : { n: 0, w: 0, gw: 0, g1: 0, e: 0 }; }
// 通算を持つ前のセーブ: いまいる産駒（自分の馬・ライバル・控え・まだ世代でない群れの仔）から数えはじめる（save.js の migrate）
function offInit() {
  if (S.sr) return;
  S.sr = {};
  const ids = new Set(mine().filter(h => h.sx === 'M' && (h.st === 'stud' || h.wasStud)).map(h => h.id)), seen = new Set();
  for (const k of [...mine(), ...rvAll(), ...Object.values(S.ext || {})]) {
    if (!ids.has(k.si) || seen.has(k.id)) continue;
    seen.add(k.id); offAdd(k.si, 'n');
    for (const f of ['w', 'gw', 'g1', 'e']) offAdd(k.si, f, (k.r && k.r[f]) || 0);
  }
  for (const p of (S.rv && S.rv.pend) || []) if (ids.has(p[2])) offAdd(p[2], 'n');
}

const studOK = h => h.r.g1 >= 1 || h.r.gw >= 2 || (overall(h) >= 84 && h.r.w >= 3);

// 自家の種牡馬の最初の種付け料: ライバルの種牡馬と同じく獲得賞金から（rivals.js の rvFirstFee。実際の新種牡馬の初年度の額に合わせた式。
// イクイノックス 22億円 → 2,000万円・ダノンキングリー 5.3億円 → 300万円）。前は G1 1勝で約500万円からで、実際の G1 1勝の新種牡馬（150万〜300万円）の2〜3倍だった。
// 2年目からは毎年1月に、産駒の成績で見直す（leadingYear）
const studFee = h => rvFirstFee(h.r.e);

// 3月（その年の外の繁殖牝馬の配合が決まる。studBooks）より後に種牡馬入りしたときの知らせ
const studLate = () => S.month >= 3 ? '。外の繁殖牝馬への種付けは来年の春から（今年の配合はもう決まっています。自分の繁殖牝馬にはすぐ付けられます）' : '';

function becomeStud(h) { h.st = 'stud'; h.wasStud = true; S.sr ||= {}; h.fee = h.fee0 = studFee(h); delete S.entries[h.id]; log(`${h.nm}が種牡馬入り`, 'stud'); }

function valueOf(h) {
  // 育成馬は、まだ出せるいちばん良いセールの相場の9割（名牝の仔はセレクトセールの相場。今年買った馬は買ったセールの相場で、払った額の9割まで。consign.js の consYoungValue）
  if (h.st === 'young' && !h.mk) return consYoungValue(h);
  // 南関東の所属の現役馬は、地方の現役馬の相場（local.js の actValue）。地方の始め方ではそれだけ、中央のゲームで転厩させた馬は前の式との高いほう。
  // 現役馬の市場で買った馬は、買ってから26週は払った額の9割まで（買ってすぐ売る・繁殖に上げて売ると儲かる抜け道をふさぐ。若駒の consYoungValue と同じ考え）
  const own = S && S.horses[h.id] === h, cap = v => own && h.actW != null && absWeek() - h.actW < 26 ? Math.min(v, Math.round(h.paid * 0.9 / 10) * 10) : v;
  if (h.st === 'train' && h.loc && own && narMode()) return cap(actValue(h));
  // 能力は99までで数える（能力の天井をなくしても、売値が数十億〜数百億円にならないように。前は能力が99で止まっていた）
  const p = Math.min(99, (h.st === 'young' || h.mk) ? h.ev : overall(h));
  let v = h.st === 'mare' ? 280 * Math.exp((p - MS.pc) / MS.ps) : 280 * Math.exp((p - 65) / 6.5);
  if (h.st === 'train') { const a = ageOf(h); v *= a >= 6 ? 0.35 : a >= 5 ? 0.55 : 1; v += h.r.e * 0.25 + h.r.g1 * 2500; }
  // 繁殖牝馬は繁殖牝馬セールの値段と同じ（受胎していれば種付け料の3割を足す。世界の牝馬（群れ・セールの上場馬）は相場の種付け料で、自家の種牡馬の受胎も。自分の繁殖牝馬は払った種付け料で、
  // 自家の種牡馬の受胎は0（買ってすぐ自家の種牡馬で付けて売るだけで儲からないように。breeding.js の feeOf）。最低30万円は実際のセールの最低価格）
  if (h.st === 'mare') { v *= 0.7 * clamp(1 - (ageOf(h) - 6) * 0.05, 0.25, 1); if (h.preg) { const s = studOf(h.preg.si); v += (S && S.horses[h.id] === h ? feeOf(s) : feeNow(s)) * MS.pregK; } v += (h.r.g1 || 0) * 1500; }
  if (h.st === 'stud') v = studValue(h);
  const out = Math.max(h.st === 'mare' ? MS.min : 100, Math.round(v / 10) * 10);
  return cap(h.st === 'train' && h.loc && own ? Math.max(out, actValue(h)) : out);
}

function retire(h, why) {
  delete S.entries[h.id]; h.retY = S.year;
  if (h.sx === 'F') { h.st = 'mare'; h.preg = null; log(`${h.nm}が引退し繁殖入り`); return `${esc(h.nm)}が${why}引退し、繁殖牝馬になりました`; }
  if (studOK(h)) { becomeStud(h); return `${esc(h.nm)}が${why}引退し、種牡馬入りしました（種付け料 ${yen(h.fee)}）${studLate()}`; }
  const v0 = h.loc ? valueOf(h) : null;   // 南関東の所属の馬は、地方の相場で計ってから（local.js の actValue）
  h.st = 'gone'; const v = Math.round((v0 ?? valueOf(h)) * 0.3 / 10) * 10; S.money += v; ys().sale += v;
  return `${esc(h.nm)}が${why}引退し、乗馬として譲渡されました（${yen(v)}）`;
}

// 1週間の費用（万円）: 現役馬の預託料、牧場の馬（育成馬・繁殖牝馬・種牡馬）の飼養費（飼い葉・獣医・装蹄・保険。施設と人の分は下の牧場の維持費）
// 地方の始め方の自家の2歳は、4月までは育成の費用（実際は3〜4月に厩舎へ入り、能力試験を受ける。デビューは5月の開催から）
// 種牡馬は自分の牧場で繋養し、繁殖牝馬より飼い葉・運動・種付けの手間が多い分を上に（推し量り）
const FEED = { young: 2, mare: 2, stud: 3, jra: 14 };
const horseCost = h => h.st === 'train' ? (h.loc ? (narMode() && ageOf(h) === 2 && !h.r.n && S.month < 4 ? FEED.young : locFee(h)) : FEED.jra) : FEED[h.st] || 0;
const weeklyCost = () => mine().reduce((a, h) => a + horseCost(h), 0) + farmOut().cost;

// ---- 牧場の維持費（2026年12月。ユーザー「維持費は施設費や人件費固定資産税等の話」「牧場がある以上はなにもかからないてことはなくない？
//   牧場長の分はいると思うんだけど。オーナー兼任て考えでもいいけど」「設備改修したらその費用とかもかかるよね？」） ----
// 牧場の馬がいなくても毎週かかる（現役馬は厩舎に預けているので数えない）。値の出どころは docs/mechanics.md「お金」:
//   施設: base ＋ box × 馬房の数（固定資産税・地代・修繕・光熱・組合の負担金・借入の利子。日本軽種馬協会「軽種馬生産費等調査」2020年度の
//     繁殖牝馬1頭あたり 租税206・修繕179・地代158・光熱82・負担金71・利子23 千円/年 × 平均11.1頭 ≒ 年800万円。馬房25で 3 ＋ 0.5 × 25 ＝ 週15.5万円 ≒ 年806万円）
//   人: 牧場長はオーナーが兼ねる（給料なし）。オーナーと家族で crew 頭まで見て、超えると per 頭ごとに1人雇う
//     （日高の牧場の求人の月給 18〜35万円 → 月22万円＋賞与・社会保険で年約340万円 ＝ 週 wage 万円。1人で見る頭数は推し量り）
//   馬房: 始めは box0。牧場の馬が馬房より多いと、あふれた分はよその牧場に預ける（1頭 週 out 万円 ＝ 繁殖牝馬・1歳の預託料 1日5,500円。
//     自分の牧場の飼養費の分は引いて足す）。馬房は牧場の頁で厩舎1棟（bStep 馬房）を build 万円で建てる
//     （簡易厩舎の業者の価格 1馬房あたり坪25万円〜（2024年）× 約6坪 ≒ 150万円〜 を、ふつうの厩舎として 1馬房200万円に。推し量り）
const FARM_UPKEEP = { base: 3, box: 0.5, box0: 10, crew: 15, per: 10, wage: 6.5, out: 3.85, build: 1000, bStep: 5 };
// 前の版の地方の「個人馬主」（S.kind 'owner'。牧場を持たない始め方）は馬房0・維持費0で、牧場の馬はみなよその牧場に預ける
const farmLess = () => S.kind === 'owner';
const farmBoxes = () => farmLess() ? 0 : S.box ?? FARM_UPKEEP.box0;
// いま牧場にいる馬: 育成馬・繁殖牝馬・種牡馬と、牧場で休ませている現役馬（門別の冬と、地方の始め方の2歳の1〜3月。horseCost の牧場の額の馬）
const atFarm = h => h.st === 'young' || h.st === 'mare' || h.st === 'stud'
  || (h.st === 'train' && !!h.loc && (isMon(h.loc.at) ? monWinter() : narMode() && ageOf(h) === 2 && !h.r.n && S.month < 4));
const farmHorses = () => mine().filter(atFarm);
// あふれてよその牧場に預ける頭数と、その差額（預託料 − 自分の牧場の飼養費）
function farmOut() {
  const hs = farmHorses(), n = Math.max(0, hs.length - farmBoxes());
  return { n, cost: n ? Math.round(n * (FARM_UPKEEP.out - FEED.mare) * 100) / 100 : 0 };
}
// 牧場の維持費（万円/週）: 施設と人
function farmUpkeep() {
  const U = FARM_UPKEEP, box = farmBoxes(), home = Math.min(farmHorses().length, box), staff = Math.ceil(Math.max(0, home - U.crew) / U.per);
  const fac = farmLess() ? 0 : U.base + U.box * box;
  return { fac, staff, wage: staff * U.wage, total: Math.round((fac + staff * U.wage) * 100) / 100, box, home };
}
function buildBoxes() {
  const U = FARM_UPKEEP; if (S.money < U.build) return false;
  S.money -= U.build; ys().cost += U.build; S.box = farmBoxes() + U.bStep;
  log(`厩舎を建てる（${U.bStep}馬房・${yen(U.build)}）。馬房は${S.box}に`);
  return true;
}

// ---- 自家の種牡馬の種付け（外の繁殖牝馬）と、種付け料の収入 ----
// 外の繁殖牝馬の頭数（実際の数の目盛り。日本の1年の種付けは BOOK.real 頭）。値の出どころは docs/mechanics.md「自家の種牡馬」:
//   種付け料 f の頭数 max × f ÷ (f ＋ f50)（2023〜25年の日本の種牡馬: 1,000万円以上 110〜220頭・300〜700万円 40〜170頭・150〜250万円 30〜170頭。
//     50万円で40頭・200万円で100頭・1,000万円で167頭）
//   新しい種牡馬（はじめの3年。4年目は newT4 だけ）は人気で多い: G1馬は 175 ＋ 10 × (G1の勝ち − 1)頭まで（イクイノックス 204・ドウデュース 202・コントレイル 193・
//     エフフォーリア 198・サリオス 176（種付け料150万円）・タイトルホルダー 159）、重賞馬は 80 ＋ 15 × 重賞の勝ち頭まで（確かめていない目安。G1馬の175頭を超えない）
//   5年目からは産駒の成績で: 前の年の種付け料の見直し（leadingYear）の上げ下げの trend 乗（レイデオロは初年度の産駒が走らず 149 → 39頭、キズナは 152 → 218頭）
//   年齢: age0 歳から毎年 ageK ずつ減る（ハーツクライ 18歳で180頭・19歳で71頭）
// この頭数の「この春に群れで付ける頭数 ÷ BOOK.real」の分がライバルの世界の群れの牝馬（herd.js の herdCover。仔はライバルになる）、残りは数だけの外の繁殖牝馬。
// 種付け料は受胎確認後払い（breeding.js の FERT.check）: 10月に、生きた仔が生まれる分だけ入る（流産・死産・生まれて30日以内の死亡で払い戻す分は先に引く）。
// 群れの牝馬はそれぞれの受胎で、ほかは日本の種付けあたりの生産の割合 paid（2020〜24年 73.7〜75.6%）
const BOOK = { max: 200, f50: 200, g1: 175, g1k: 10, gw: 80, gwk: 15, newMax: 210, newT4: 0.6, trend: 2, trendLim: [0.4, 1.6], age0: 17, ageK: 0.12, sd: 0.15, min: 3, cap: 260, real: 10900, paid: 0.75, val: 2 };
// s の y年の外の繁殖牝馬の頭数。sd: 年ごとの揺れ（値打ちの見込みは0）
function studBook(s, y = S.year, sd = BOOK.sd) {
  const f = Math.max(10, feeNow(s)), t = Math.max(1, y - (s.bk0 ?? y) + 1), a = y - (s.gy ?? s.by), r = s.r || emptyRec();
  let n = BOOK.max * f / (f + BOOK.f50);
  // 重賞馬は G1馬の頭数（g1）まで（重賞を多く勝った馬が、G1を勝った馬より多く付けないように）
  const fresh = r.g1 ? Math.min(BOOK.newMax, BOOK.g1 + BOOK.g1k * (r.g1 - 1)) : r.gw ? Math.min(BOOK.g1, BOOK.gw + BOOK.gwk * r.gw) : 0, w = t <= 3 ? 1 : t === 4 ? BOOK.newT4 : 0;
  n += w * Math.max(0, fresh - n);
  const lr = t >= 5 && S && S.leadLast && S.leadLast.y === y - 1 && S.leadLast.rank[s.id];   // [順位, 前の種付け料, 見直した種付け料]
  if (lr && lr[1] > 0) n *= clamp((lr[2] / lr[1]) ** BOOK.trend, ...BOOK.trendLim);
  n *= clamp(1 - BOOK.ageK * Math.max(0, a - BOOK.age0), 0.1, 1);
  return clamp(Math.round(n * (sd ? Math.exp(gauss() * sd) : 1)), BOOK.min, BOOK.cap);   // 揺れのないときは乱数を使わない（画面の値打ちでゲームの乱数を進めない）
}
// 3月（群れの種付けの前）: 自家の種牡馬の今年の外の繁殖牝馬の頭数を決める（bk = { y, n: 頭数, h: うち群れの牝馬, c: 群れの牝馬で生きた仔が生まれる頭数 }。bk0: 初めて付けた年）。
// 3月より後に種牡馬になった馬は、外の繁殖牝馬は来年から（外の牝馬の配合は年の初めに決まる）
function studBooks(y) {
  for (const h of byStatus('stud')) { h.bk0 ??= y; h.bk = { y, n: studBook(h, y), h: 0, c: 0 }; }
}
// 10月: 外の繁殖牝馬の種付け料が入る（群れの牝馬はそれぞれの受胎、ほかは BOOK.paid の割合。払う頭数 p を bk に残す）
function studIncome(rep) {
  let tot = 0;
  for (const h of byStatus('stud')) {
    const b = h.bk && h.bk.y === S.year ? h.bk : null;
    if (!b) { rep.notes.push(`${esc(h.nm)}：今年は外の繁殖牝馬に種付けしていません（種付けのシーズンが始まってから種牡馬入りしたため。来年の春から）`); continue; }
    if (b.old) { rep.notes.push(`${esc(h.nm)}：今年の外の繁殖牝馬の種付け料は、前の版の規則で7月に受け取っています`); continue; }   // 前の版のセーブ（save.js の migrate）
    const rest = b.n - b.h, q = BOOK.paid, paid = b.c + clamp(Math.round(rest * q + gauss() * Math.sqrt(rest * q * (1 - q))), 0, rest);
    const inc = Math.round(h.fee * paid / 10) * 10; tot += inc; b.p = paid;
    rep.notes.push(`${esc(h.nm)}：外の繁殖牝馬${b.n}頭に種付け（うちライバルの世界の群れの牝馬${b.h}頭）。受胎を確かめ、流産・死産の払い戻しを引いて${paid}頭分、種付け料の収入 ${yen(inc)}`);
  }
  if (tot) { S.money += tot; ys().stud += tot; rep.income = tot; }
}
// 種牡馬の値打ち（売るときの値段）: 種付け料の収入の1年分の見込み（いまの種付け料・年齢での頭数 × paid × 種付け料）の BOOK.val 倍を、年を取るほど減らす。
// 実際: ディープインパクトのシンジケートは51億円（8,500万円 × 60株。2006年）で、初年度の種付け料1,200万円 × 約215頭 × 0.75 の約2.6倍。
// ほかの種牡馬のシンジケートの額は公になっていないので、それより少し低い2倍とした（確かめていない目安）
function studValue(h) {
  const inc = h.fee * studBook(h, S.year, 0) * BOOK.paid;
  return inc * BOOK.val * clamp((24 - ageOf(h)) / 16, 0.1, 1);
}

// ---- 種牡馬リーディングと種付け料の見直し ----
// 産駒の1年の成績を父ごとに数える（ライバルの世界と自分の牧場。レースの結果を記録するときに足す）。
// S.lead = { y: 年, t: { 父の id: [出走頭数, 勝利数, 本賞金（万円）, 重賞勝ち, G1勝ち, 出走回数, 2着, 3着] } }（後ろの3つは成績タブの表だけに使う）。
// 馬には h.ly（その年に走ったか。頭数を1回だけ数える）と h.le（その年の本賞金。種付け料の見直しで、同じ年齢の馬と比べる）
function leadAdd(h, rc, pos, prize) {
  if (!S || !h.si) return;
  if (!S.lead || S.lead.y !== S.year) S.lead = { y: S.year, t: {} };
  const a = S.lead.t[h.si] ||= [0, 0, 0, 0, 0, 0, 0, 0];
  if (h.ly !== S.year) { h.ly = S.year; h.le = 0; a[0]++; }
  a[5] = (a[5] || 0) + 1;
  if (pos === 1) { a[1]++; if (isGraded(rc)) a[3]++; if (isG1(rc)) a[4]++; } else if (pos === 2) a[6] = (a[6] || 0) + 1; else if (pos === 3) a[7] = (a[7] || 0) + 1;
  a[2] += prize || 0; h.le = (h.le || 0) + (prize || 0);
  if (S.horses[h.si]) { if (pos === 1) { offAdd(h.si, 'w'); if (isGraded(rc)) offAdd(h.si, 'gw'); if (isG1(rc)) offAdd(h.si, 'g1'); } if (prize) offAdd(h.si, 'e', prize); }   // 自家の種牡馬の産駒の通算
}

// 種付け料の見直し（毎年1月）。前の年の産駒の出来を、種付け料から見込んだ出来と比べて上げ下げする。実際の種付け料も、産駒の成績（リーディング）で毎年動く。
//   産駒1頭の出来 ＝ その年の本賞金 ÷ 同じ年齢の馬（ライバルと自分の馬で、その年に走った馬）の平均。年を取った産駒の多い父を不利にしない
//   種牡馬の出来は1頭あたりで見る: ライバルの世界は各世代の上位の馬だけで、上位に入る産駒の数は、父の良さより種付け料（世代を作るときの選ばれやすさ）と
//   供用の年数で決まる（本賞金の合計で比べると、名の知れた種牡馬は数だけで上がり続け、産駒の少ない若い種牡馬は下がり続けた）
//   見込み ＝ e^(a ＋ b × ln 種付け料)。b は ln(1頭あたりの出来) を ln(種付け料) で当てはめた傾き（毎年。重み n÷(n＋2)、0〜bHi）。
//     種付け料の高い種牡馬ほど伝える力が高く、産駒の出来の見込みも高い。a は見込みの合計が出来の合計に合うように決める（全体の水準は年々ずれない）
//   比べた値 ＝ ln((出来の合計 ＋ k × 見込み) ÷ ((出走頭数 ＋ k) × 見込み))。出走頭数の少ない種牡馬は、見込みどおりの産駒 k 頭を足して見る（1頭の当たり外れで大きく動かさない）。
//     G1を勝つと本賞金が同じ年齢の平均の10倍ほどになるので、産駒の少ない種牡馬でも上がる
//   新しい種付け料 ＝ 種付け料 × e^(lam × 比べた値) を dn〜up 倍（1年に約±30%）に収め、feeRound で丸める（100万円未満は10万円、1,000万円未満は50万円の単位なので、丸めで30%を1単位まで超えることがある）
// 動かすのは2026年の種牡馬（2026年も供用されている名馬 stand を含む）・自家・ライバルの種牡馬で、産駒が走った馬。ほかの時代を越えた名馬は動かさない:
// 産駒の成績が史実で出そろった歴史上の馬で、ゲームの中の少ない産駒の当たり外れで値打ちを変えると史実の評価から外れる
// （種付け料は、名馬を使う値段として決めた額）。リーディングの表には出る。伝える力は最初の種付け料（fee0）で決めていて、種付け料が動いても変わらない
const LEAD = { k: 4, lam: 0.5, up: 1.3, dn: 0.7, min: 10, max: 4000, bHi: 1, top: 20 };
const leadMovable = r => r.kind === 'now' || (r.kind === 'legend' && r.s.stand) || ((r.kind === 'own' || r.kind === 'rv') && r.s.st === 'stud' && (r.kind === 'own' || rvGet(r.id) === r.s));
function leadingYear(rep) {
  const L = S.lead; if (!L || L.y !== S.year - 1) return;
  delete S.lead;
  const rows = Object.entries(L.t).map(([id, [n, w, e, gw, g1]]) => ({ id, s: H(id), n, w, e, gw, g1 })).filter(r => r.s && r.n > 0);
  if (!rows.length) return;
  const N = rows.reduce((a, r) => a + r.n, 0), E = rows.reduce((a, r) => a + r.e, 0);
  // 海外の世界の種牡馬（world.js の rgOvsStud。出どころは海外の種牡馬）は、前のままライバルの種牡馬と同じに見直す（万円の種付け料 h.fee。現地の通貨の額はそこから決まる）
  for (const r of rows) { r.kind = rgOvsStud(r.s) ? 'rv' : sireKind(r.s); r.f0 = (r.kind === 'own' || r.kind === 'rv') && r.s.st !== 'stud' ? 0 : feeNow(r.s); r.f1 = r.f0; r.I = 0; }
  // 産駒1頭の出来（同じ年齢の平均との比。7歳から上はまとめる）を父ごとに足す
  const ran = [...rvAll(), ...mine()].filter(h => h.ly === L.y && h.si), ageY = h => Math.min(7, L.y - (h.gy ?? h.by)), avg = {}, I = {};
  for (const h of ran) { const g = avg[ageY(h)] ||= [0, 0]; g[0]++; g[1] += h.le || 0; }
  for (const h of ran) { const [n, e] = avg[ageY(h)]; if (e > 0) I[h.si] = (I[h.si] || 0) + (h.le || 0) * n / e; }
  for (const h of ran) { delete h.ly; delete h.le; }   // 使い終わった（ライバルの保存を大きくしない。次に走ったときにまた付く）
  for (const r of rows) r.I = I[r.id] || 0;
  // 見込みの線（種付け料のある種牡馬。名馬も入れる）
  const fit = rows.filter(r => r.f0 > 0), pts = fit.map(r => ({ w: r.n / (r.n + 2), x: Math.log(r.f0), y: Math.log((r.I + 0.2) / (r.n + 0.2)) }));
  const sw = pts.reduce((s, p) => s + p.w, 0), xm = pts.reduce((s, p) => s + p.w * p.x, 0) / sw, ym = pts.reduce((s, p) => s + p.w * p.y, 0) / sw;
  const sxx = pts.reduce((s, p) => s + p.w * (p.x - xm) ** 2, 0);
  const b = clamp(sxx > 0 ? pts.reduce((s, p) => s + p.w * (p.x - xm) * (p.y - ym), 0) / sxx : 0, 0, LEAD.bHi);
  const a = Math.log(Math.max(1e-6, fit.reduce((s, r) => s + r.I, 0)) / Math.max(1e-6, fit.reduce((s, r) => s + r.n * Math.exp(b * Math.log(r.f0)), 0)));
  S.fees ||= {};
  // ゲームを始めた年（2026年は10月第4週から）は成績が数週分しかないので、種付け料は見直さない（表には出す）
  const part = S.start && L.y === S.start.y && S.start.wk > 0;
  for (const r of rows.filter(r => !part && r.f0 > 0 && leadMovable(r))) {
    const X = Math.exp(a + b * Math.log(r.f0)), pi = Math.log((r.I + LEAD.k * X) / ((r.n + LEAD.k) * X));
    r.f1 = clamp(feeRound(r.f0 * clamp(Math.exp(LEAD.lam * pi), LEAD.dn, LEAD.up)), LEAD.min, LEAD.max);
    if (r.s.real) { if (r.f1 === r.s.fee0) delete S.fees[r.id]; else S.fees[r.id] = r.f1; }
    else r.s.fee = r.f1;
  }
  // 表に残す: 本賞金の順。上位 LEAD.top 頭は名前ごと、全部の順位と種付け料の動き（種牡馬の一覧の「前年」）
  rows.sort((x, y) => y.e - x.e || y.g1 - x.g1 || y.w - x.w);
  S.leadLast = { y: L.y, n: N, e: E, fit: [+a.toFixed(3), +b.toFixed(3)], top: rows.slice(0, LEAD.top).map(r => [r.id, r.s.nm, r.n, r.w, r.e, r.gw, r.g1, r.f0, r.f1]),
    rank: Object.fromEntries(rows.map((r, i) => [r.id, [i + 1, r.f0, r.f1]])) };
  const moved = rows.filter(r => r.f1 !== r.f0), up = moved.filter(r => r.f1 > r.f0).length;
  const lead = rows[0], own = rows.filter(r => r.kind === 'own' && r.s.st === 'stud');
  rep.lead = { y: L.y, top: rows.slice(0, 10), own, moves: moved.sort((x, y) => Math.abs(Math.log(y.f1 / y.f0)) - Math.abs(Math.log(x.f1 / x.f0))).slice(0, 6) };
  rep.notes.push(`${L.y}年の種牡馬リーディングは${esc(lead.s.nm)}（産駒の本賞金 ${yen(lead.e)}）。${part ? `ゲームを始めた${weekLabel(S.start.wk)}からの成績なので、種付け料は見直しません` : `種付け料の見直し: ${up}頭が上がり、${moved.length - up}頭が下がりました`}`);
}

// 系統の確立: 産駒（自分の馬とライバルの世界の馬。offStats の通算）がG1を合わせて3勝し、息子から種牡馬が1頭出る（自分の種牡馬か、ライバルの世界の種牡馬）
function checkLines(rep) {
  for (const h of mine()) {
    if (h.real || h.sx !== 'M' || !h.wasStud || S.lines[h.id] || offStats(h.id).g1 < 3) continue;
    const sons = mine().filter(k => k.si === h.id && k.wasStud).length + rvAll().filter(k => k.si === h.id && (k.st === 'stud' || k.ps === 'stud')).length;
    if (sons >= 1) {
      S.lines[h.id] = { nm: h.nm + '系', p: lineOf(h.si), y: S.year };
      log(`${h.nm}系が確立`, 'line'); rep.lines.push(h.id);
      rep.notes.push(`<b class="goldt">${esc(h.nm)}系が確立しました</b>`);
    }
  }
}

// 自分の繁殖牝馬の月の出来事（月が替わったとき。1月は年が替わったあと newYear から）: 流れた受胎（早期の胚の死滅・流産。breeding.js の pregMake で
// 受胎したときに決めてある）と、出産（付けた月の11か月後。死産・生まれてまもない死もある）。流れた受胎・死産・生まれてまもない死は、払った種付け料が戻る（breeding.js の FERT.check）
function births(rep) {
  const refund = p => { if (!p.fee) return ''; S.money += p.fee; ys().cost -= p.fee; return `。種付け料 ${yen(p.fee)}は払い戻されます`; };
  for (const m of mine()) {
    const p = m.preg; if (!p) continue;
    const sn = esc(H(p.si)?.nm || '—');
    if (p.lx && p.lx[0] !== 'sb' && p.lx[1] <= ym()) {
      m.preg = null;
      if (m.st !== 'mare') continue;   // 売った牝馬（受胎の値打ちは売値に入っている）
      const back = refund(p);
      if (p.lx[0] === 'ed') rep.notes.push(`${esc(m.nm)}の受胎が確認できなくなりました（早期の胚の死滅。父 ${sn}）${back}${inSeason() && canBreed(m).ok ? '。6月まではもう一度種付けできます' : ''}`);
      else rep.notes.push(`${esc(m.nm)}が流産しました（父 ${sn}。${p.due}年${pregFm(p)}月に出産の予定でした）${back}`);
      log(`${m.nm}の受胎が流れた（父${H(p.si)?.nm || '—'}）`, 'breed');
      continue;
    }
    if (!pregBorn(p)) continue;
    const s = studOf(p.si), ovs = p.ovs; m.preg = null;   // studOf: 海外の型の父は仮の能力の写し（world.js）
    if (!s || m.st !== 'mare') continue;
    m.fl = [S.year, pregFd(p)];   // 出産した日（死産も。この月に付けるときは出産のあとの発情から。breeding.js の cover）
    if (p.lx) { rep.notes.push(`${esc(m.nm)}の仔（父 ${sn}）は${hashU('sb', S.seed || 1, m.id, S.year) < 0.5 ? '死産でした' : '生まれてまもなく死にました'}${refund(p)}`); log(`${m.nm}の仔が死産（父${s.nm}）`, 'breed'); continue; }
    const f = makeFoal(s, m, S.year); f.nm = autoName(); f.bm = S.month; S.horses[f.id] = f;   // bm: 生まれた月
    if (ovs) f.mochi = ovs;   // 海外で付けて日本で生まれた仔（持込馬。world.js）
    offAdd(s.id, 'n');
    rep.notes.push(`${esc(f.nm)}（${f.sx === 'M' ? '牡' : '牝'}・父 ${esc(s.nm)}・母 ${esc(m.nm)}）が誕生。牧場長の見立ては<span class="stars">${stars(f.ev)}</span>`);
    log(`${f.nm}が誕生（父${s.nm}・母${m.nm}）`, 'birth');
  }
}

function newYear(rep) {
  monthBreeding(rep);   // 1月の出産と流れた受胎
  for (const h of mine()) {
    const a = ageOf(h);
    if (h.st === 'young' && a >= 2) {
      h.st = 'train'; h.fat = 0;
      // 地方の始め方では、馬の頁で選んだ競馬場（locWantAt。選ばなければ預け先の既定）の厩舎に入る（local.js の locMove。能力試験のあと、2歳戦は南関東は5月の開催から、門別は4月半ばの開幕から）
      const at = narMode() ? locWantAt(h) : null;
      if (narMode() && locMove(h, at, { enter: true })) rep.notes.push(`${esc(h.nm)}が${esc(at)}の${esc(h.loc.tr)}厩舎に入厩しました（${isMon(at) ? '能力検査のあと、4月半ばの開幕からデビュー' : '能力試験のあと、2歳戦は5月の開催から'}）`);
      else rep.notes.push(`${esc(h.nm)}がトレセンに入厩しました`);
    }
    else if (h.st === 'train' && a >= 8 && !h.loc) rep.notes.push(retire(h, ''));   // 南関東の所属は10歳（locNewYear）
    else if (h.st === 'mare' && a >= 21 && !h.preg) { h.st = 'gone'; rep.notes.push(`${esc(h.nm)}が繁殖を引退し、功労馬になりました`); }
    else if (h.st === 'stud' && a >= 25) { h.st = 'gone'; rep.notes.push(`${esc(h.nm)}が種牡馬を引退しました`); }
  }
  locNewYear(rep);   // 南関東の所属: 10歳の引退と、C3 の下限に届かなかった馬（local.js）
  leadingYear(rep);   // 前の年の種牡馬リーディングと、種付け料の見直し（ライバルの引退・世代の入れ替えより前）
  studOutNews(rep);
  rvNewYear(rep);
  ppNewYear(rep);   // 騎手・調教師の名簿の入れ替わり（引退した調教師の馬は転厩）
}

// 若駒のセールの値段の式（開く週は sales.js の SALES）。select0・select1: セレクトセール（良血の当歳・1歳。1割ほどは名牝の仔）、selection: セレクションセール（1歳）、
// summer: サマーセール（1歳）、september・autumn: セプテンバー・オータムセール（1歳）、kyushu・hachinohe: 九州1歳市場・八戸市場、
// breezeup: JRAブリーズアップセール（2歳）、training: HBAトレーニングセール（2歳）、chiba: 千葉サラブレッドセール（2歳）。
// 値段 ＝ 中間価格 × e^(σ ×（値打ち − v0）÷ vs ＋ 名牝の仔の上乗せ)。med・σ・v0 は、上場馬（セレクトは名牝の仔でない馬）の中間と平均が実際に合うように当てはめた。
// 値打ち ＝（見込み − 65）÷ 6.5 ＋ 0.8 × ln(1 ＋ 父の種付け料 ÷ 100)。見込み ＝ 両親の推定の伝える力からの平均 ＋ 0.6 ×（見立て − その平均）
// 実際の2026年の落札（税抜。umaichi.com の各セールの頁と JRHA・HBA の公式の結果）: セレクト1歳 250頭 中間5,200万・平均7,064万・最高4.2億・最低600万、
// セレクト当歳 228頭 中間5,000万・平均6,940万・最高4.1億・最低600万、セレクション 269頭 中間1,600万・平均1,954万・最高8,000万、
// サマー 1,103頭 中間600万・平均785万・最高5,400万・最低100万、セプテンバー 509頭 中間350万・平均458万・最高3,600万、オータム 264頭 中間240万・平均301万・最高1,650万、
// ブリーズアップ 76頭 中間735万・平均1,002万・最高8,200万、トレーニング 58頭 中間450万・平均544万・最高1,950万・最低100万、千葉 57頭 中間2,700万・平均3,668万・最高2.2億。
// 九州と八戸は頭数が少ないので2025・26年を合わせた（九州 44頭 平均350万・中間310万〜320万、八戸 26頭 平均320万・中間230万〜350万）。
// セレクトの全体にはG1牝馬の仔が少しまじるので、名牝の仔でない馬は中間5,000万・平均6,600万（1歳）、4,800万・6,500万（当歳）に合わせた。
// 最高はこれまでの記録（セレクト当歳5.8億、トレーニング6,200万）より少し上で止める。最低は、資料にないセールは中間のおよそ5分の1。
// n: ゲームの上場頭数（下の SALE_SCALE で実際の上場から決める）。minFee・maxFee: 父の種付け料の範囲、damBv: 母の母の伝える力の平均。sel: セレクト（群れの仔がいないときの母は MK_SEL）。
// 実際も、セールの格は父と母系で決まる（セレクト・セレクションと千葉は良血、九州・八戸・オータムは種付け料の安い父が多い）
const MK = {
  select1: { nm: 'セレクトセール（1歳）', age: 1, med: 5000, sig: 0.571, v0: 1.437, vs: 1, min: 600, max: 70000, minFee: 200, sel: 1, real: [262, 250, 5200, 7064, 42000] },
  select0: { nm: 'セレクトセール（当歳）', age: 0, med: 4800, sig: 0.611, v0: 1.448, vs: 1, min: 600, max: 70000, minFee: 200, sel: 1, real: [247, 228, 5000, 6940, 41000] },
  selection: { nm: 'セレクションセール（1歳）', age: 1, med: 1600, sig: 0.446, v0: 0.978, vs: 1, min: 300, max: 12000, minFee: 100, damBv: 1.5, real: [299, 269, 1600, 1954, 8000] },
  summer: { nm: 'サマーセール（1歳）', age: 1, med: 600, sig: 0.481, v0: 0.682, vs: 1, min: 100, max: 6000, real: [1331, 1103, 600, 785, 5400] },
  september: { nm: 'セプテンバーセール（1歳）', age: 1, med: 350, sig: 0.682, v0: -0.271, vs: 1, min: 70, max: 4000, maxFee: 300, damBv: -0.5, real: [671, 509, 350, 458, 3600] },
  autumn: { nm: 'オータムセール（1歳）', age: 1, med: 240, sig: 0.604, v0: -0.485, vs: 1, min: 50, max: 2000, maxFee: 150, damBv: -1, real: [346, 264, 240, 301, 1650] },
  kyushu: { nm: '九州1歳市場', age: 1, med: 315, sig: 0.435, v0: -0.46, vs: 1, min: 60, max: 900, maxFee: 150, damBv: -1, real: [35, 19, 310, 344, 660] },
  hachinohe: { nm: '八戸市場（1歳）', age: 1, med: 290, sig: 0.441, v0: -0.447, vs: 1, min: 60, max: 900, maxFee: 150, damBv: -1, real: [23, 11, 350, 368, 660] },
  breezeup: { nm: 'JRAブリーズアップセール（2歳）', age: 2, med: 735, sig: 0.476, v0: 0.535, vs: 1, min: 150, max: 9000, real: [77, 76, 735, 1002, 8200] },
  training: { nm: 'HBAトレーニングセール（2歳）', age: 2, med: 450, sig: 0.395, v0: 0.621, vs: 1, min: 100, max: 7000, real: [74, 58, 450, 544, 1950] },
  chiba: { nm: '千葉サラブレッドセール（2歳）', age: 2, med: 2700, sig: 0.57, v0: 1.081, vs: 1, min: 500, max: 25000, minFee: 100, damBv: 1.5, real: [60, 57, 2700, 3668, 22000] },
};
// セールの上場頭数は、実際の上場頭数の SALE_SCALE 分の1（3頭から）。ゲームの世界は実際の約7分の1の大きさ（日本の生産 2023年産 7,798頭、ゲームの JRA の群れの仔は1世代 約1,150頭。
// 上場馬はその群れの仔から出るので、世代に占める上場の割合が実際（のべ約4割）と同じになる）。セレクト1歳37・当歳35・セレクション43・サマー190など、国内の若駒 合わせて約490頭（小さいセールを20頭からにして約550頭）。
// 前は実際の上場の平方根のおよそ5分の2（合わせて67頭）で、実際よりずっと少なかった（ユーザー「セリに出る馬の数少なくない？」）。2026年12月に1世代を500頭から1000頭にするまでは14分の1（約250頭）。
// 海外のセール（ovssale.js の OVS_LOTS）は14分の1のまま（OVS_SALE_SCALE）
// 小さいセールは20頭（SALE_MIN）から。実際の上場頭数は超えない。前は3頭からで、八戸3・九州5・千葉9・ブリーズアップとトレーニング11・海外のサラトガ13・アルカナ8月19頭しかなく、
// 初期資金で買える若駒がほとんどいなかった（ユーザー「10頭前後のセールは頭数増やしたほうがよくない？せめて20頭くらいいないと初期資金で買える馬がサラオク馬くらいしかいなくなりそう」）。
// いまは八戸20（実際23）・九州20（実際35）・2歳の3つとサラトガ・アルカナ8月が20頭
const SALE_SCALE = 7, SALE_MIN = 20;
const saleLotsOf = (real, scale = SALE_SCALE) => Math.min(real, Math.max(SALE_MIN, Math.round(real / scale)));
for (const c of Object.values(MK)) c.n = saleLotsOf(c.real[0]);
// 群れに合う仔がいないときのセレクトセールの上場馬の母: 名前のない良血の牝馬（その母の伝える力の平均 damBv。繁殖牝馬セールの牝馬より上）。
// 名牝の仔は、群れにいる現役の名牝（2026年に繁殖している名牝。herd.js の meisinHerd）の仔だけ（時代を越えた名牝はプレイヤーだけが迎えられ、その仔はセールに出ない）。
// 実際のセレクトセールも、G1を勝った牝馬の仔は一部で、多くは一流の種牡馬 × 良い牝系の仔
const MK_SEL = { damBv: 3 };
// 名牝の仔の上乗せ（値段の対数に足す）: base ＋ k × ln(名牝の値段 ÷ 9.34億円（名牝の中央値）)。名牝の中央で約2.7倍、アーモンドアイで約3.2倍。
// 実際の2025・26年のセレクトセールで、一流の種牡馬 × G1牝馬の仔は2.1億〜5.8億（中央3.3億）、同じ種牡馬の仔の全体（平均1.5億）の2〜3倍
const MK_FAME = { base: 1.0, k: 0.3, p0: 93400 };
// 値打ちの父の種付け料の効き。実際のセレクトセールでは値段をいちばん決めるのは父（2026年1歳: イクイノックス・キタサンブラックの仔は平均1.5億、
// 全体は平均7,064万）。0.8 で、名牝でない仔の中央が 種付け料2,000万円以上 1.0億・1,000万円台 6,800万・300〜1,000万円 3,900万・300万円未満 2,700万
const MK_FEE = 0.8;
const damFame = h => { const d = H(h.da); return d && d.stock === 'mare' ? MK_FAME.base + MK_FAME.k * Math.log((d.price || MK_FAME.p0) / MK_FAME.p0) : 0; };
// fee は父の相場の種付け料（feeNow。自家の種牡馬の仔も、外の繁殖牝馬に付けるときの額で数える。払う額 feeOf は0なので使わない）
const worthOf = (pa, ev, fee) => (pa + 0.6 * (ev - pa) - 65) / 6.5 + MK_FEE * Math.log(1 + fee / 100);
function youngWorth(h) {
  const sr = studOf(h.si), es = ebvOf(sr), em = ebvOf(H(h.da)), pa = GEN.mu + ovOf(STATS.map((k, i) => (es.v[i] + em.v[i]) / 2));
  return worthOf(pa, h.ev, feeNow(sr));
}
const mkPrice = (k, worth, fame) => { const c = MK[k]; return clamp(Math.round(c.med * Math.exp(c.sig * (worth - c.v0) / c.vs + fame) / 10) * 10, c.min, c.max); };
// そのセールでの値段（万円）。k を省くと、その年齢で出せるセールのうち相場のいちばん高いセール（審査を通るもの。consign.js の consBestMk）
function youngPrice(h, k) {
  k ||= consBestMk(h);
  return mkPrice(k, youngWorth(h), damFame(h));
}
// 配合の見込み o（expectOf）の仔が1歳のセールに出たときの値段の見込み（見立てが見込みの平均どおりのときの中央）。
// 種付け料で何が買えるかを見せる（種牡馬の一覧・配合診断）。セールは庭先の値段・上場と同じ決め方（1歳で出せて審査を通るセールのうち相場のいちばん高いもの。consign.js の consBestOf）
function foalPrice(s, m, o) {
  const fee = feeNow(s), pa = GEN.mu + ovOf(STATS.map((x, i) => (o.es.v[i] + o.em.v[i]) / 2)), w = worthOf(pa, o.ov, fee);
  const fame = m.stock === 'mare' ? MK_FAME.base + MK_FAME.k * Math.log((m.price || MK_FAME.p0) / MK_FAME.p0) : 0;
  const k = consBestOf(1, { w, ped: worthOf(pa, pa, fee) + fame, fame, fee, foreign: false });
  return { k, p: mkPrice(k, w, fame) };
}
// 標準の繁殖牝馬: いま繁殖牝馬セールに出ている名前のない牝馬の、推定の伝える力と信頼度の平均（8歳。血統の相性はなし）。種牡馬の一覧の「仔の見込み」の相手
const REF_PV = { bonus: {}, miracle: false, F: 0, maxPct: 0 };
function refMare() {
  const ebv = S.mareRef || mareRefOf(S.mareSale ? S.mareSale.lots : []);   // 10月のセールの上場馬の平均（maresale.js の mareRefOf）
  return { id: 'refmare', nm: '標準の繁殖牝馬', sx: 'F', ebv, bv: ebv.v, gy: S.year - 8, dg: 1, bvd: 0, t: 0, gr: 0, tm: 50, hl: 75, si: null, da: null };
}
// 名前のない繁殖牝馬（セールの上場馬と同じ作り方）を、仔（id fid、生年 fby）の母にする。母は仔の dam に入れ、id '~' ＋ fid で血統表と近交に出る。
// damBv: その母の母の伝える力の平均。母の生年は、仔を産んだときに5〜13歳（名前のない母系と同じ）
function unnamedDam(used, damBv, fid, fby) {
  const m = makeSaleMare(used, damBv, '~' + fid, fby - DAM.age[0] - Math.floor(rnd() * DAM.age[1])), rec = { nm: m.nm, by: m.by, si: m.si, dam: m.dam };
  anonSync(); anonReg(fid, rec);
  return { m, rec };
}

// そのセールの馬の父の候補（同じセールの馬で使い回す）
const marketPool = k => sirePool(S.year - MK[k].age, { minFee: MK[k].minFee || 0, maxFee: MK[k].maxFee, own: false });
// 上場馬は、ライバルの世界の繁殖牝馬の群れの仔（herd.js の herdLot。父はその牝馬に付けた種牡馬で、セールの種付け料の範囲 MK の minFee・maxFee と母の格で選ぶ。買われなければライバルになる）。
// 名牝の仔は、群れにいる現役の名牝の仔（実際も、G1を勝った牝馬の仔は一部）。群れに合う仔がいないとき（ゲームを始める前の世代など）は、前と同じ作り方:
// 父はその年に供用されていた種牡馬から人気に応じて（rivals.js の sirePool。自家の種牡馬は除く）、母は名前のない牝馬（セレクトは良血）
// 実際のセレクトセールも、上場の多くは300万〜2,000万円の種牡馬の仔（イクイノックスとキタサンブラックで1割ほど）
function makeMarketHorse(k, used, pool = null) {
  const c = MK[k], by = S.year - c.age, sel = !!c.sel, herd = herdLot(k);
  if (herd) return marketLot(herd, k, H(herd.da));
  for (let i = 0; i < 40; i++) {
    // 仔の id は先に取る（名前のない母の id がそこから決まる。近すぎてやり直すときは新しい id にする）
    const fid = 'h' + (S.nid++), s = drawSire(pool ||= marketPool(k));
    const u = unnamedDam(used, sel ? MK_SEL.damBv : c.damBv, fid, by), m = u.m;
    if (kin(s.id, m.id) >= 0.125) continue;
    const h = makeFoal(s, m, by, fid);
    h.dam = u.rec;   // 名前のない母と、その母系
    return marketLot(h, k, m);
  }
  return null;
}
function marketLot(h, k, m) {
  const c = MK[k];
  h.mk = true; h.home = false; h.sale = k; h.st = c.age >= 2 ? 'train' : 'young';
  h.nm = `${m.nm}の${h.by}`;
  if (c.age >= 2 || (c.age === 1 && S.month >= 10)) revealDevelopment(h);   // 2歳と10月からの1歳は育成の運まで分かっている（1歳の10月に見立てを直す。monthEvents）
  h.price = youngPrice(h, k);
  return h;
}

let lastRep = null;

// 月の初めの繁殖: 自分の繁殖牝馬の出産と流れた受胎（births）、群れの牝馬・セールの上場馬の流れた受胎と1・2月の群れの出産（herd.js の herdMonth）と、セールの上場馬の出産
function monthBreeding(rep) { births(rep); herdMonth(); saleFoaled(); }

// 月が替わったときの行事（1月は年が替わる前に呼ぶので、1月の繁殖は newYear で）
function monthEvents(prev, cur, rep) {
  if (cur !== 1) monthBreeding(rep);
  if (cur === FERT.check) studIncome(rep);   // 10月1日の受胎の確認で、外の繁殖牝馬の種付け料が入る
  if (cur === 2) rep.notes.push('種付けシーズンが始まりました（6月まで）');
  if (cur === 3) { studBooks(S.year); herdSpring(); }   // 自家の種牡馬の今年の外の繁殖牝馬の頭数を決め、ライバルの世界の繁殖牝馬が出産し、種付けする（herd.js）
  if (cur === 6 && !narMode()) rep.notes.push('2歳馬のデビュー（新馬戦）が始まります');
  // 地方の始め方: 門別の開幕・冬の休みと南関東の2歳戦（預けている馬と、2歳で入る馬の行き先から。js/core/local.js）
  const narAt = narMode() ? [...locHorses().map(h => h.loc.at), ...mine().filter(h => h.st === 'young' && ageOf(h) >= 1).map(locWantAt)] : [];
  if (narAt.some(isMon) && cur === 4) rep.notes.push('門別が4月15日に開幕します（2歳の新馬戦フレッシュチャレンジも始まります）');
  if (narAt.some(v => !isMon(v)) && cur === 5) rep.notes.push('南関東の2歳戦が始まります');
  if (narAt.some(isMon) && cur === 11) rep.notes.push('門別の開催は11月12日までです。冬（4月半ばまで）は牧場で休ませるか、南関東へ移籍して走らせます');
  // セールは月ではなく、実際の日程の週に開く（sales.js の saleWeek）
  // 1歳の10月: 夏を越した育ち具合が分かり、牧場長が見立てを直す
  if (cur === 10) {
    for (const h of mine()) if (h.st === 'young' && ageOf(h) === 1 && !h.devDone) rep.notes.push(`${esc(h.nm)}：牧場長「${revealDevelopment(h)}」見立ては<span class="stars">${stars(h.ev)}</span>`);
    for (const h of S.market) if (!h.devDone && ageOf(h) === 1) revealDevelopment(h);
  }
}

// その週のレースごとの出走馬。自分の馬（登録したレース）と申込予定のライバルを集め、JRAの規則で出走できる馬を決める
// （自分の馬もライバルも同じ。地方の交流重賞のJRA枠もここ）。足りない分はその場の馬。除外された自分の馬は notes に書く。
// only: 自分の馬が登録したレースだけ（出馬投票）、skip: 出走馬がもう決まっているレース（出馬表のレース）
function weekGroups(now, notes, { only = false, skip = new Set() } = {}) {
  const groups = new Map();
  for (const h of byStatus('train')) {
    const rid = S.entries[h.id];
    if (!rid || rid === 'rest' || skip.has(rid) || !eligible(h).some(r => r.id === rid)) continue;
    if (!groups.has(rid)) groups.set(rid, { rc: raceFromId(rid), hs: [] });
    groups.get(rid).hs.push(h);
  }
  // 地方の所属の自分の馬が、地方の所属のまま JRA のレース（特別指定交流競走など）に出る（locjra.js）。JRA の馬と同じ出走馬の決め方に、地方馬として入る
  for (const [rid, hs] of locJraEntries()) {
    if (skip.has(rid)) continue;
    if (!groups.has(rid)) groups.set(rid, { rc: raceFromId(rid), hs: [] });
    groups.get(rid).hs.push(...hs);
  }
  // 南関東の所属の自分の馬: 南関東で開く交流重賞に地方の枠で出る（local.js。JRA の申し込みの数に入れない）
  for (const [rid, hs] of locExtraEntries()) {
    if (skip.has(rid)) continue;
    if (!groups.has(rid)) groups.set(rid, { rc: raceFromId(rid), hs: [] });
    groups.get(rid).loc = hs;
  }
  // 名前のあるライバルも、その週に出るレースを選ぶ（週の初めに決めた想定。出走登録の画面に出ているのと同じ）
  if (S.rv) for (const [rid, rvs] of rvPlan()) {
    if (!rvs.length || skip.has(rid) || (only && !groups.has(rid))) continue;
    if (!groups.has(rid)) groups.set(rid, { rc: raceFromId(rid), hs: [] });
    groups.get(rid).rvs = rvs;
  }
  // 名前のある地方の馬が、まれに地方の所属のまま JRA の重賞に挑む（locjra.js。馬と週のくじで、乱数は引かない）。ライバルと同じく JRA の出走馬の決め方に地方馬として入る
  const rgj = rgJraPlan();
  for (const [rid, hs] of rgj) {
    if (skip.has(rid) || (only && !groups.has(rid))) continue;
    if (!groups.has(rid)) groups.set(rid, { rc: raceFromId(rid), hs: [] });
    const g = groups.get(rid); g.rvs = [...(g.rvs || []), ...hs];
  }
  // 番組のレースは、自分の馬も名前のある馬も申し込まなくても、名前のない馬で走らせる（勝ち馬・騎手・調教師の成績と重賞の記録を残す。leading.js）。
  // 前は飛ばしていたので、2歳の世代の型が短い距離のままだった年は皐月賞・日本ダービー・オークスも走らず、勝ち馬がいなかった。
  // 地方の交流重賞・海外の大レースは、地元の馬（world.js の rgPickWeek）でも埋める
  if (!only) for (const p of WEEK_RACES[S.week]) if (!skip.has(p.id) && !groups.has(p.id)) groups.set(p.id, { rc: raceOf(p), hs: [] });
  const taken = new Set(cardNow() ? cardNow().races.flatMap(c => c.F.map(r => r.rid)).filter(Boolean) : []);   // 出馬表のレースに出る地元の馬
  for (const hs of rgj.values()) for (const h of hs) taken.add(h.id);   // JRA の重賞に挑む地方の馬は、同じ週の交流重賞に出ない
  const local = [];   // 地元の馬で埋める交流重賞・海外の大レース（同じ週のレースでまとめて選ぶ。world.js の rgPickWeek）
  for (const [rid, g] of groups) {
    if (!g.rc) { groups.delete(rid); continue; }   // 番組にないレース（古いセーブの想定など）
    // ライバルには強さ（A）も渡す（フィラーをライバルに入らなかった残りの強さにする。entryDraw）
    const rvs = g.rvs || [], known = [...g.hs.map(h => entryCandidate(h, g.rc, now)), ...rvs.map(h => ({ ...entryCandidate(h, g.rc, now), A: effRating(h, g.rc) }))];
    const res = entryDraw(g.rc, known, entryRng(S.seed || 1, 'entry', now, rid), { now });
    const out = new Map(res.excluded.map(e => [e.c.id, e]));
    for (const h of g.hs.filter(h => out.has(h.id))) {
      const t = recordExclusion(h, g.rc, now);
      notes.push(`${esc(h.nm)}は${esc(g.rc.nm)}を除外されました（${esc(out.get(h.id).text || '')}）${t ? '。' + esc(t) : ''}`);
    }
    for (const h of rvs.filter(h => out.has(h.id))) recordExclusion(h, g.rc, now);
    g.hs = g.hs.filter(h => !out.has(h.id)); g.rvs = rvs.filter(h => !out.has(h.id));
    // JRAの申込馬（所属・前走の週と着順も渡す）
    // JRA の国際 G1 の「外国馬」の枠（出走馬の決め方で選ばれた分）は、名前のある海外の馬（world.js の rgIntl）。いなければその場の馬のまま
    const fr = res.runners.filter(c => c.filler), intl = g.rc.extra ? [] : rgIntl(PROGRAM_BY_ID.get(rid), fr.filter(c => c.kind === 'foreign').length, taken);
    let nIntl = intl.length;
    g.fillers = fr.filter(c => !(c.kind === 'foreign' && nIntl-- > 0)).map(c => ({ z: c.z, block: c.block, lastW: c.lastW, lastPos: c.lastPos, n: c.starts }));
    // 地方・海外は、JRAから申し込んだ馬のほかに地方馬・外国馬が走る（番組の頭数まで、名前のある地元の馬 rgs（world.js）、足りなければその場の馬で埋める）。JRAも5頭は下回らない
    g.rgs = intl;
    g.loc ||= [];
    if (g.rc.extra) local.push({ p: PROGRAM_BY_ID.get(rid), g, n: g.rc.field - g.hs.length - g.rvs.length - g.fillers.length - g.loc.length });
  }
  // 出馬投票（only）では、自分の馬の出る交流重賞・海外の大レースも、その週のほかの交流重賞・海外の大レースと一緒に1頭ずつ順に選ぶ（ほかのレースの分は捨てる。
  // ほかのレースは nextWeek で、出馬表の馬を除いて選び直す）。自分のレースだけで選ぶと、地域の上位を先に取り、同じ日の牝馬限定のレースより先にもなる
  if (only && local.length) for (const p of WEEK_RACES[S.week]) if (p.extra && !groups.has(p.id) && rgRuns(p)) local.push({ p, g: { rgs: [] }, n: raceOf(p).field - rvPlanOf(p.id).length });
  rgPickWeek(local, taken);
  for (const g of groups.values()) while (g.hs.length + g.loc.length + g.rvs.length + g.rgs.length + g.fillers.length < (g.rc.extra ? g.rc.field : 5)) g.fillers.push(fillZ(g.rc, gauss()));
  return groups;
}

// 出馬投票: 自分の馬が登録したレースの出走馬・騎手・斤量・枠順を決め、出馬表として S.card に持つ（走らせるのは nextWeek。
// セーブに残るので、読み込み直しても同じ出馬表）。除外の知らせは週のレポートに回す
function voteWeek() {
  ensureEntries();
  const now = absWeek(), notes = [], groups = weekGroups(now, notes, { only: true });
  S.card = { w: now, notes, races: [...groups].map(([rid, g]) => ({ rid, F: makeField(g.rc, [...g.hs, ...g.loc], { rivals: [...g.rvs, ...g.rgs], fillers: g.fillers }).F })) };
}
const cardNow = () => S && S.card && S.card.w === absWeek() ? S.card : null;
// 「次の週へ」: 自分の馬が出る週は、まず出馬投票をして出馬表を見せる（発走は出馬表から）。投票を済ませていれば走らせる
function advanceWeek() {
  if (modalOn) return;
  if (S.over) { queueModal(showOver); return; }   // 地方の始め方で牧場をたたんだ（local.js）
  ensureEntries();
  if (entryCount() && !cardNow()) { voteWeek(); render(); save(); queueModal(showCard); return; }
  nextWeek();
}

// 1週進める。レースを走らせ、費用を払い、月や年が替われば行事を行う。
// レースかできごとがあればレポートを出して true を返す（何もない週は短い通知だけ）
// carry: 「出走まで進む」で先に進めた週の数と費用（レポートに書き添える）
function nextWeek(quiet = false, carry = null) {
  if (modalOn) return false;
  ensureEntries();
  locFixChoices();   // 南関東の馬の今週のレースは、どのレースも走らせる前に決める（local.js）
  const rep = { y: S.year, m: S.month, wk: S.week, races: [], notes: [], prize: 0, cost: 0, income: 0, lines: [], year: null };
  // 出馬投票を済ませていれば、自分の馬のレースは出馬表のとおりに走らせる（ほかのレースはここで決める）
  const now = absWeek(), card = cardNow();
  if (card) rep.notes.push(...card.notes);
  const groups = weekGroups(now, rep.notes, { skip: new Set(card ? card.races.map(c => c.rid) : []) });
  const raced = new Set();
  for (const c of card ? card.races : []) {
    const rc = raceFromId(c.rid);
    // 投票のあとに売った・引退させた自分の馬は取消（枠順はそのまま）
    const F = c.F.filter(r => !r.mine || (S.horses[r.hid] && S.horses[r.hid].st === 'train'));
    if (!rc || !F.length) continue;   // 自分の馬が除外・取消になっても、その場の馬で走らせる（番組の全部を走らせる。weekGroups）
    const res = runField({ rc, F });
    rep.prize += applyResult(res, rep);
    if (rc.extra) locAfter(res, rep);   // 南関東の所属の馬の格付ポイント（交流重賞）
    if (!rc.loc) locJraAfter(res, rep);   // 地方の所属の馬が JRA・外国のレースを走ったとき（locjra.js。芝実績と[地]の権利。JRA のレースは格付けの点も）
    nrAfter(res);   // 名前のある地元の馬（南関東・門別）の格付ポイント・番組賞金（narrival.js）
    if (F.some(r => r.mine)) rep.races.push(res);
    for (const r of F) raced.add(r.hid || r.rid);
  }
  delete S.card;
  for (const { rc, hs: hj, loc, rvs, rgs, fillers } of groups.values()) {
    const named = [...rvs, ...rgs], hs = [...hj, ...loc];
    const res = simulate(rc, hs, { rivals: named, fillers });   // 名前のない馬だけのレースも走らせる（weekGroups）
    rep.prize += applyResult(res, rep);
    if (loc.length) locAfter(res, rep);
    if (!rc.loc) locJraAfter(res, rep);   // 地方の所属のまま JRA・外国のレース（自分の馬と名前のある地方の馬。locjra.js）
    if (rgs.length) nrAfter(res);   // 名前のある地元の馬の格付ポイント・番組賞金（narrival.js）
    if (hs.length) rep.races.push(res);   // レポートと映像は自分の馬が出たレースだけ
    [...hs, ...named].forEach(h => raced.add(h.id));
    for (const r of res.runners) if (r.rid) raced.add(r.rid);   // このレースでライバルになった名前のない馬も（rivals.js の rvPromote。週末の回復を受けないように）
  }
  nrWeek(raced);   // 名前のある地元の馬（南関東・門別）がその週の開催日の番組を走る（narrival.js。自分の馬のレースは locWeek で一緒に走る。別の乱数の流れで）
  tripWeek(rep, raced);   // 地方の馬の遠征のうち、番組にない全国交流の重賞（expedition.js。遠征する馬がいなければ何もしない。いれば別の乱数の流れで）
  locWeek(rep, raced);   // その週の南関東の開催日（local.js。自分の馬がいなければ何もしない。いれば別の乱数の流れで）
  gdjWeek(rep);   // グランダム・ジャパンの最終戦の週なら順位とボーナス（expedition.js。自分の地方の牝馬がいなければ何もしない）
  LOC_FIX = null;   // 週の初めに決めた選びはこの週かぎり
  rep.races.sort((a, b) => gradeRank(b.rc.g) - gradeRank(a.rc.g));
  for (const h of [...byStatus('train'), ...rvActive()]) if (!raced.has(h.id)) h.fat = Math.max(0, h.fat - 8);
  rgWeek(raced);   // 地方・海外の馬: 地元のレースか、疲れが抜ける（world.js）
  rep.cost = weeklyCost(); S.money -= rep.cost; ys().cost += rep.cost;
  rep.farm = farmUpkeep().total; S.money -= rep.farm; ys().cost += rep.farm;   // 牧場の維持費（馬がいなくてもかかる）
  const prev = S.month;
  S.week++; S.rvPlan = null;
  if (S.week >= WEEKS.length) {
    monthEvents(prev, 1, rep);
    const ld = ldClose();   // 成績・リーディングの年を閉じる（自分の牧場の生産者・馬主の順位を S.ys に書く）
    rtClose();   // レーティングの年の表を閉じる（rating.js。ライバルが引退する newYear の前）
    rep.year = { ...ys(), y: S.year, ld };
    S.week = 0; S.year++; S.month = WEEKS[0].m; jbcApply(); newYear(rep);   // jbcApply: その年の JBC の開催地（expedition.js）
  } else {
    S.month = WEEKS[S.week].m;
    if (S.month !== prev) monthEvents(prev, S.month, rep);
  }
  saleWeek(rep);   // 過ぎたセールを閉じ（結果）、今週のセールを開く
  if (S.act) delete S.act;   // 現役馬の市場の上場は週かぎり（次に市場を見たときに作る。local.js）
  locMoney(rep);   // 地方の始め方: 融資の返済と、資金がマイナスの週の数（local.js）
  locRegrade(rep);   // 南関東の格と組の付け直し（月が替わったあとの基準で）
  locPinTidy(rep);   // 地方の馬の過ぎた目標と、新しい格で出られなくなった目標を外す（local.js。目標のない馬は何もしない）
  tripConsult(rep);   // 地方の馬の海外の招待競走の相談（expedition.js。地方の馬がいなければ何もしない）
  checkLines(rep);
  for (const h of byStatus('train')) rotTidy(h, rep.notes);   // 過ぎた登録と、もう出られない登録を外す
  S.entries = {}; ensureEntries();
  raceComments(rep);   // レース後のコメント（調教師は立て直した予定から次走を話す）
  if (S.money < 0 && (rep.races.length || rep.notes.length)) rep.notes.push('<b class="neg">資金がマイナスです。</b>馬を売却して立て直しましょう。種付けと購入はできません。');
  const show = rep.races.length || rep.notes.length || rep.year || rep.lines.length;
  if (show) lastRep = rep;
  // 自分の馬が走った週は、結果を見るまで後ろの画面は前の週のまま（holdView。所持金や戦績で結果が先に分からないように）。
  // 映像で見るレースは先に流し、ほかのレースはレポートで映像を見るか「結果を見る」を押すまで結果を隠す（showReport）
  const vids = show ? rep.races.filter(r => S.ui.allReplays || r.rc.g || r.rc.sg) : [];
  if (show && rep.races.length) viewHold = true;
  // 週の初めに決める中身（今週の本当の天気と馬場・ライバルの申込の想定）は、この週の保存の前に引く。画面で初めて引くと保存のあとになり、
  // 見ただけで閉じて開き直すと引き直して変わっていた（読み込み直しで天気や相手を引き直せた）
  ensureWeather(); if (S.rv) rvPlanMake();
  render(); save();
  if (!show) { if (!quiet) toast(`${weekLabel()}へ（費用 −${yen(rep.cost + rep.farm)}）`); return false; }
  if (carry) rep.notes.unshift(`この週の前に${carry.n}週を進めました（その間の費用 −${yen(carry.cost)}）`);
  for (const r of vids) queueModal(() => showReplay(r));
  queueModal(() => showReport(rep));
  if (rep.year) queueModal(() => showYear(rep.year));
  for (const id of rep.lines) queueModal(() => showLine(id));
  return true;
}

// 出走する週か、何かが起きる週まで進める（最大12週）
function skipWeeks() {
  if (S.over) { queueModal(showOver); return; }
  let n = 0, cost = 0;
  for (let i = 0; i < 12; i++) {
    if (modalOn || entryCount() || locWeekCount()) break;
    const c = weeklyCost() + farmUpkeep().total;
    if (nextWeek(true, n ? { n, cost } : null)) return;
    n++; cost += c;
  }
  toast(n ? `${n}週進めて${weekLabel()}へ（費用 −${yen(cost)}）${entryCount() || locWeekCount() ? '。出走する馬がいます' : ''}` : '今週は出走する馬がいます');
}
