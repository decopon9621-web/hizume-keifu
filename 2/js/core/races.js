// レースの番組・出走可否・シミュレーション・結果の反映
'use strict';

// 2・3歳限定戦の相手の強さの補正（古馬の表からの差）。2026年の実際の結果から（docs/design/rivals-data.md §2.3）:
// 2・3歳の1勝クラスは表より強く、2・3歳のオープン・重賞は弱い（勝ち上がった馬どうしの差が小さい）
function ageAdj(grp, m, p = {}) {
  if (grp !== '2' && grp !== '3') return 0;
  const k = p.g || p.cls === 'op' ? 'op' : p.cls;
  if (grp === '2') return k === 'c1' ? 2 : k === 'op' ? (isG1(p) ? -12 : m <= 9 ? -15 : -13) : k === 'shinba' ? (m <= 9 ? -5 : -3) : m <= 9 ? -9 : -6;
  if (k === 'c1') return 2;
  if (k === 'op') return m >= 6 ? -7 : isG1(p) ? -6.5 : p.g === 'G2' || p.g === 'Jpn2' ? -9.5 : p.g === 'G3' || p.g === 'Jpn3' ? -7 : -8;
  return -4;
}

const raceFromId = id => raceOf(PROGRAM_BY_ID.get(id));

// 馬のクラス: 0=未勝利（新馬を含む） 1〜3=1〜3勝クラス 4=オープン
// （オープン・リステッド・重賞を勝つか4勝でオープン。2歳は2勝で）。a を渡すとその年齢として数える
const LEVEL = { shinba: 0, mishori: 0, c1: 1, c2: 2, c3: 3, op: 4 };
// 地方の競走を走った馬と地方の所属の馬は、JRA の決まりのとおり収得賞金で（locjra.js の skLevel。地方の勝ちは JRA のクラスの勝ちに数えない）
const horseLevel = (h, a = ageOf(h)) => narLevelOn(h) ? skLevel(h.r.sk || 0, a) : (h.r.gw > 0 || h.r.ow > 0 || h.r.w >= 4 || (a === 2 && h.r.w >= 2)) ? 4 : Math.min(3, h.r.w);
const horseClass = h => { const L = horseLevel(h); return L === 0 ? (h.r.n === 0 && ageOf(h) === 2 ? 'shinba' : 'mishori') : ['', 'c1', 'c2', 'c3', 'op'][L]; };
const ageFits = (age, a) => age === '2' ? a === 2 : age === '3' ? a === 3 : age === '3+' ? a >= 3 : a >= 4;

// そのレースに出られるか。年齢・牝馬限定・クラスを見る（上のクラスへの格上挑戦はできる）
function canEnter(h, p, a = ageOf(h)) {
  if (p.sex === 'F' && h.sx !== 'F') return false;
  if (!ageFits(p.age, a)) return false;
  const L = horseLevel(h, a);
  if (p.cls === 'shinba') return h.r.n === 0;
  if (p.cls === 'mishori') return L === 0;
  if (p.cls !== 'op') return LEVEL[p.cls] >= L;
  if (h.r.w < 1) return false;
  // 海外: G1はG1馬か重賞2勝以上、それ以外はオープン馬（ライバルは rvCanEnter で招待の目安も）。地方の交流重賞: オープン馬（2歳は1勝でも）、JpnIは重賞勝ちも
  if (p.abroad) { const t = tripEnterGate(h, p, a); if (t != null) return t; }   // 招待競走（自分の馬は調教師の相談で登録したとき）とケンタッキーダービー（点の招待）。expedition.js
  if (p.abroad) return p.g === 'G1' ? h.r.g1 >= 1 || h.r.gw >= 2 : L === 4;
  if (p.nar) return (L === 4 || (a === 2 && h.r.w >= 1)) && (!isG1(p) || h.r.gw >= 1 || h.r.w >= 2 || a === 2);
  if (isG1(p)) return h.r.gw >= 1 || h.r.w >= 2 || p.age === '2' || p.age === '3';   // 2・3歳のG1は1勝馬も申し込める（収得賞金の順で決まる）
  return true;
}

// 今週出られるレース（2歳は6月から）。南関東の所属の馬は JRA のレースに出ない（地元のレースと交流重賞は local.js の locOptions）
function eligible(h) {
  const a = ageOf(h);
  if (h.st !== 'train' || h.loc || isInj(h) || (a === 2 && S.month < 6) || jraWaiting(h)) return [];   // jraWaiting: 地方から移籍して JRA の登録・入厩を待つ間（locjra.js）
  return WEEK_RACES[S.week].filter(p => canEnter(h, p, a)).map(raceOf);
}

// 頭数ごとの勝ち負けの水準（基準値からの上積み）
const fieldMax = n => n <= 12 ? 7.3 : n <= 14 ? 7.7 : 8.2;
// 名前のない馬の強さの SD（data/races.js の LUCK.fill）
const fillG1 = rc => rc.cls === 'op' && rc.g === 'G1' && !rc.extra;   // JRA の G1（名前のない馬の散らばりと形が別）
const fillOf = rc => rc.cls === 'op' ? (fillG1(rc) ? LUCK.fill.g1 : LUCK.fill.op) : rc.cls === 'shinba' || rc.cls === 'mishori' ? LUCK.fill.mdn : LUCK.fill.cond;
// 名前のない馬の z（強さ ＝ 基準値 ＋ z × fillOf）: 正規分布の値 u から。JRA の G1 は上を詰め、下を長くする（data/races.js の LUCK.g1z）。ほかのレースは u のまま
const fillZ = (rc, u) => fillG1(rc) ? (u > 0 ? LUCK.g1z.up : LUCK.g1z.lo) * u + LUCK.g1z.c : u;

// 勝つ見込み（勝ち負けの見込み margin から）と、見込みからの期待値（1着の取り分×勝つ見込み＋入着の分−遠征費）。
// レース選び（自分の馬のおまかせ・ライバル・ローテーション・印・挑戦の下限）の見込みは、当日の運を LUCK.k 倍する前の尺度のまま（data/races.js の LUCK）。
// 実際の尺度の運で見込むと、強い馬の G1 の勝つ見込みが G3 と同じほどの値打ちになり、ライバルが G1 に出なくなった（実際の陣営は格と種牡馬の値打ちで G1 を選ぶ）
const winP = m => 1 / (1 + Math.exp(-m / 2.2));
const evAt = (rc, margin) => rc.prize * ownerRate(rc, 1) * (winP(margin) + 0.22 * winP(margin + 5)) - (rc.cost || 0);
// 勝ち負けの見込み（margin）と期待値。相手の水準は、フィラーの上位（基準値＋頭数ごとの上積み）か、
// 自分の馬なら、そのレースに申し込む予定のライバルのいちばん強い馬の、高いほう。自分の馬の海外の見込みは遠征の不利を引く。
// 申し込む予定の JRA のライバルも当日は同じ遠征の不利を引かれるので、ライバルの水準からも引く（地元のその場の馬の水準からは引かない）。
// ライバルが遠征を選ぶときの見込みには入れない（遠征の頭数は実際の頭数に合わせて選ぶ。rivals.js の rvChoose）
// evMargin: 期待値（evAt）を計らない形（planOf。レース選びでは何万回も引き、期待値は planVal で計り直すので）
function evMargin(h, rc) {
  const own = !!(S && S.rv && S.horses[h.id]), away = own && rc.abroad ? ovsAway(rc) : 0;
  const bar = Math.max(rc.str + fieldMax(rc.field), own ? planTop(rc) - away : 0);
  return { margin: effRating(h, rc) + dayAdj(h, rc) - bar - away, bar };
}
function evOf(h, rc) { const o = evMargin(h, rc); return { margin: o.margin, ev: evAt(rc, o.margin), bar: o.bar }; }
// 画面に出す見込み（出走登録と検索の印・調教師のコメント・騎手が依頼を受けるか）。名前のない馬の強さの水準を、いまの散らばり（fillOf）に合わせる
// （fieldMax は散らばり 3 のときの勝ち負けの水準。そのままだと、新馬・未勝利で◎の馬が1番人気になるのは4回に1回ほどだった）。
// レース選び（evOf の margin。おまかせ・ライバル・下限）は変えない（ライバルの世界の出走の割合は前の水準で合わせてある）。
// JRA の G1 の名前のない馬は上が詰まっているので（fillZ）、上の半分の散らばり（LUCK.g1z.up 倍）とずらし（c）で
const markBar = rc => { const f = fillOf(rc), g1 = fillG1(rc); return rc.str + (g1 ? LUCK.g1z.c * f : 0) + fieldMax(rc.field) * Math.hypot(g1 ? LUCK.g1z.up * f : f, 3.4) / Math.hypot(3, 3.4); };
const markAdj = (rc, bar) => Math.max(markBar(rc), bar) - bar;   // bar: レース選びの相手の水準
function markMargin(h, rc) { const o = evOf(h, rc); return o.margin - markAdj(rc, o.bar); }

const mark = m => m >= 4 ? '◎' : m >= 0 ? '○' : m >= -3 ? '▲' : m >= -7 ? '△' : '✕';

// おまかせ: 疲労が REST_FAT を超えていれば休ませ、出られるレースの中で期待値の高いものを選ぶ
// （1走の疲労 34〜50 と週 −8 の回復から、条件戦のあとは中3週、重賞のあとは中4週、G1の長距離のあとは中5週）
const REST_FAT = 12;
// G1 だけは疲労がもう少し残っていても向かう（トライアル・前哨戦から中2週で本番へ。G1 から中2週の G1 へ）。
// G1 の前に残っていた疲れは、G1 のあとに半分だけ残る（G1_CARRY。G1 に向けて仕上げる間に抜く）。
// 前は G1 の上限が22で、残りの疲れがそのまま足されたので、前哨戦から天皇賞(秋)→ジャパンC（中3週）と使えるのは詰めて使う厩舎だけ、秋の G1 を3つ続けられるのは
// 使い方 rest 6 以上の厩舎（約14%）だけだった。実際の強い馬は天皇賞(秋)→ジャパンC、大阪杯→天皇賞(春)、ヴィクトリアマイル→安田記念（中2週）とふつうに使う。
// いまは前哨戦（G2、4週前）からの天皇賞(秋)→ジャパンC が使い方 rest −1 以上の厩舎で（約6割）、休み明けからの天皇賞(秋)→ジャパンC→有馬記念が rest 1 以上で通る
const G1_FAT = REST_FAT + 16;
const G1_CARRY = 0.5;
const fatLimit = p => isG1(p) ? G1_FAT : REST_FAT;
// 走ったあとの疲労（いまの疲労 f の馬 h がレース rc を走ったとき）
const fatAfter = (f, rc, h) => Math.min(100, (isG1(rc) ? f * G1_CARRY : f) + runFat(rc, h));
// 1走で溜まる疲労（G1 44・重賞 38・ほか 34。2500m以上と海外は上乗せ）。
// 調教師の使い方の癖（people.js の trFx の rest）で増減する: 詰めて使う厩舎ほど少なく（次に使えるまでが短い）、間隔をあける厩舎ほど多い（rest 1あたり TR_FX.restK）。
// 休ませる目安（REST_FAT）をずらしても、1走の疲労を週の回復で割った間隔は変わらないので、1走の疲労で変える。海外遠征に慣れた厩舎の馬は遠征の分が半分
const runFat = (rc, h) => {
  const x = trFxOf(h);
  return Math.round(((gradeRank(rc.g) === 4 ? 44 : gradeRank(rc.g) >= 2 ? 38 : 34) + (rc.dist >= 2500 ? 6 : 0) + (rc.abroad ? TRAVEL_FAT * (x.abroad ? 0.5 : 1) : 0)) * (1 - TR_FX.restK * x.rest));
};
// 出られる見込み（entry.js の entryChance。出走馬の決定と同じ規則で、レースと週ごとに引いた12回の決定に加わったら入るかの割合）。
// known を省くと名前のない申込馬だけ（ライバルの選び方と、先の週の予定。今週の自分の馬は申込予定のライバルも入れる）
const quickChance = (h, p, now, known) => entryChance(h, p, now, known).p;
// レースを選ぶときの重み: 大きなレースは賞金のほかに、出ること・勝つことの値打ち（馬の格・種牡馬や繁殖の価値）がある
const PRESTIGE = { G1: 1.6, Jpn1: 1.3, G2: 1.15, Jpn2: 1.1 };
// 勝ち上がりの値打ち（万円）: 未勝利〜3勝クラスの馬が勝ってクラスが上がる分。勝つ見込みを掛けて期待値に足す。
// 賞金が同じくらいなら、格上挑戦で入着を拾うより、勝ち負けになるレースで勝ち上がりを狙う
const CLASS_UP = [400, 300, 400, 600];
// 適性の外のレースは、勝ち負けになりそうでも調教師は使いたがらない（試しに使うことはある）: 馬場の適性が✕なら×0.35・△なら×0.8、得意な距離から500m以上は×0.7・800m以上は×0.4。
// 牝馬は牝馬の路線（阪神JF・桜花賞・オークス・秋華賞・エリザベス女王杯・ヴィクトリアマイルとその前哨戦、牝馬限定のオープン）が先: 牝馬限定でないオープン級のレース
// （重賞・リステッド。3歳からはオープン特別も）は、年齢ごとに FILLY_MIX の [G1, ほか] を掛ける（近くに牝馬のレースがあれば待つ。waitFor）。
// 実際の牡馬混合の重賞の出走のうち牝馬は 2歳23%・3歳8.5%・4歳以上16%（2026年。2010〜20年は G1 10.3%・G2 8.4%・G3 14.8%）。オープン級の4歳以上の牝馬は、
// 牡馬混合のオープン級を1頭あたり牡馬の0.64倍しか走らず（2.11走と3.31走）、牝馬限定を1.24走（2026年）。前は2・3歳の重賞だけ（G1 ×0.6・ほか ×0.85）で、ライバルの出走の4割が牝馬だった
const FILLY_MIX = { 2: [0.5, 0.6], 3: [0.3, 0.4], 4: [0.3, 0.35] };
function fitMul(h, rc) {
  const t = rc.sf === '芝' ? h.t : -h.t, dd = Math.abs(rc.dist - h.d), a = ageOf(h);
  const filly = h.sx === 'F' && !rc.sex && rc.cls === 'op' && (rc.g || a >= 3) ? FILLY_MIX[clamp(a, 2, 4)][isG1(rc) ? 0 : 1] : 1;
  return (t <= -0.3 ? 0.35 : t <= 0.1 ? 0.8 : 1) * (dd > 800 ? 0.4 : dd > 500 ? 0.7 : 1) * filly;
}
// レースの値打ち（期待値に勝ち上がりの分を足し、大きなレースの重みと適性の分を掛ける）。margin を渡すと、その見込みで計る（先の週の予定）
const planVal = (h, rc, margin, L = horseLevel(h)) => (evAt(rc, margin) + (L < 4 ? CLASS_UP[L] * winP(margin) : 0)) * (PRESTIGE[rc.g] || 1) * fitMul(h, rc);
const planOf = (h, rc) => { const { margin } = evMargin(h, rc); return { margin, v: planVal(h, rc, margin) }; };
const planEv = (h, rc) => planOf(h, rc).v;

// ---- 調教師の決まりごと（おまかせのローテーションとライバルで同じ。docs/mechanics.md「ローテーション」） ----
// 見込みのないレースには出さない。格上挑戦（自分のクラスより上のレースと、重賞を勝っていない馬のG1）は、印が▲に近い見込み（−4）のあるときだけ。
// 重賞を勝った馬のG1は−5、オープンの馬のほかのレースは−6（印の△の半ば）まで。未勝利〜3勝クラスの馬の自分のクラスのレースは、走る場所がそこしかないので見込みを問わない
const CHALLENGE_FLOOR = -4, G1_FLOOR = -5, RUN_FLOOR = -6;
const isChallenge = (h, p, a = ageOf(h)) => (LEVEL[p.cls] ?? 4) > horseLevel(h, a) || (isG1(p) && !h.r.gw);
function challengeOK(h, p, a, margin) {
  if (isChallenge(h, p, a)) return margin >= CHALLENGE_FLOOR;
  if (isG1(p)) return margin >= G1_FLOOR;
  return horseLevel(h, a) < 4 || margin >= RUN_FLOOR;
}
// ライバルの3歳からの牝馬は、牡馬混合のオープン級（重賞・リステッド・オープン特別）を、その週のそのレースごとに FILLY_RUN の [G1, ほか] の割合でしか候補にしない
// （2歳は G1 だけ。前の週に阪神JF がある）。馬・週・レースで決まる乱数（画面の申込の想定と同じ）。強さでは選ばない: 実際も牝馬限定の路線の日程しだいで、
// 牡馬混合に出る牝馬の1走あたりの勝率は牡馬並み（2026年 牝馬6.2%・牡馬7.0%、2010〜20年の G1 で6.9%・5.9%）。見込みで絞ると（勝ち負けになる牝馬だけが出ると）、1走あたりの勝率が牡馬の1.6倍になった。
// 牝馬が牡馬混合の G1 を勝ったのは2016〜25年で、2歳（朝日杯FS・ホープフルS）1回・3歳（皐月賞・NHKマイルC・日本ダービー・菊花賞）1回（2017年の NHKマイルC）。
// 3歳の G1 は牡馬の路線（皐月賞・日本ダービー）と牝馬の路線（桜花賞・オークス）が同じ時期で、牝馬はほとんど出ない（2026年の3歳の G1 の出走の2.8%）
const FILLY_RUN = { 2: [0.2, 1], 3: [0.1, 0.3], 4: [0.6, 0.38] };
const fillyPass = (h, p, a, now) => h.sx === 'F' && !p.sex && (a >= 3 ? p.cls === 'op' : isG1(p)) && hashU(S.seed || 1, 'fmix', h.id, now, p.id) > FILLY_RUN[clamp(a, 2, 4)][isG1(p) ? 0 : 1];
// 夏休み: G1馬と重賞2勝以上の馬は7・8月を休ませる。G1・G2（札幌記念など）と、G1の優先出走権がかかる前哨戦（キーンランドC）、海外は別
const RIGHTS_FROM = new Set(PRIORITY_RIGHTS.map(r => r[0]));
const isTopHorse = h => h.r.g1 >= 1 || h.r.gw >= 2;
const summerRest = (h, p) => (p.m === 7 || p.m === 8) && isTopHorse(h) && !(isG1(p) || p.g === 'G2' || p.g === 'Jpn2' || p.abroad || RIGHTS_FROM.has(p.nm));
// 放牧: 8週以上あけずに続けて5走したら、次は最後のレースから8週あける（中7週以上）。詰めて使う厩舎は6走、間隔をあける厩舎は4走で
const BREAK_W = 8, LOAD_MAX = 5;
const loadMax = h => LOAD_MAX + Math.sign(Math.trunc(trFxOf(h).rest / 4));
// 続けての出走の数（最後に8週以上あいてからの出走数。最後のレースから8週たっていれば0）。h.runs は走った週（noteRun）
function campaignN(h, now = absWeek()) {
  const r = h.runs || (h.lastW != null ? [h.lastW] : []);
  if (!r.length || now - r[r.length - 1] >= BREAK_W) return 0;
  let n = 1;
  for (let i = r.length - 1; i > 0 && r[i] - r[i - 1] < BREAK_W; i--) n++;
  return n;
}
const needBreak = (h, now) => campaignN(h, now) >= loadMax(h);
// デビューの時期: 仕上がりの早い馬は6月、ふつうは7月、奥手は9月から（デビューの週 rdy が決まっている馬はその週から）。
// 2歳から動かす厩舎は1か月（4週）早く、じっくり育てる厩舎は1か月遅く（6月より前にはしない）
function debutOK(h, a, m, now) {
  if (h.r.n > 0 || a > 2) return true;
  const e = trFxOf(h).early;
  return h.rdy ? now >= h.rdy + 4 * e : m >= Math.max(6, (h.gr < -0.33 ? 6 : h.gr > 0.33 ? 9 : 7) + e);
}
// ライバルの海外遠征。ライバルは実際の申込馬の代わりなので、1つのレースに遠征する頭数は、実際に遠征した JRA の馬の頭数（js/data/entry.js の ABROAD_JP）から
// 引いた数まで（rivals.js の rvChoose）。行けるのは規則で出られる馬（canEnter）。pull: 申し込み先を引くときの海外のレースの重み（rvSpread）、
// floor: 勝ち負けの見込みの下限（調教師の決まりごとの代わり。大きなレースは見込みが薄くても遠征する陣営がある）
const RV_ABROAD = { pull: 3, floor: -8 };
// ライバルの JRA の G1 は、下限を LUCK.rvG1 だけ下げる（当日の運を実際の大きさにしたので、見込みの薄い馬でも G1 を勝つことがある。実際の G1 は16〜18頭が走る。
// 下げないと G1 の出走馬のうちライバルが約4分の1で、名前のない馬の G1 勝ちが半分を超えた）
// ライバルの JRA の G2・G3 も LUCK.rvGr だけ下げる（実際のオープン馬は無印の人気薄でも重賞に出る）。3歳のライバルの同じ性のクラシックは、さらに LUCK.rvCl だけ
const CLASSICS = { M: new Set(['皐月賞', '日本ダービー', '菊花賞']), F: new Set(['桜花賞', 'オークス', '秋華賞']) };
const classicFor = (h, p, a) => a === 3 && !p.extra && !h.gel && CLASSICS[h.sx === 'F' ? 'F' : 'M'].has(p.nm);
const rvFloorAdj = (h, p, a) => (isG1(p) ? LUCK.rvG1 : isGraded(p) && !p.extra ? LUCK.rvGr : 0) + (classicFor(h, p, a) ? LUCK.rvCl : 0);
const marginOK = (h, p, a, margin, rival) => rival && p.abroad ? margin >= RV_ABROAD.floor : challengeOK(h, p, a, margin - (rival ? rvFloorAdj(h, p, a) : 0));
// ライバルの出られるレース。海外の G1 は、レーティングがG1の基準（113ポンド）以上のオープン馬も（実際の招待はレーティングで決まる。
// 最初の世界のライバルは戦績が2026年の分だけで、G1馬・重賞2勝の馬が少ない）
const rvCanEnter = (h, p, a = ageOf(h)) => canEnter(h, p, a) || (!!p.abroad && p.g === 'G1' && (ratingOf(h) ?? 0) >= RATING_LBS.lbs && canEnter(h, { ...p, g: 'G2' }, a));
const enterOK = (h, p, a, rival) => rival ? rvCanEnter(h, p, a) : canEnter(h, p, a);
// 出られるかの組（性・年齢・クラス・勝ち数。canEnter が見るものだけ）。同じ組の馬は、どのレースにも同じように出られる
const enterKey = (h, a) => { const x = h.r; return `${h.sx}|${a}|${horseLevel(h, a)}|${x.n === 0}|${x.w >= 1}|${x.gw >= 1 || x.w >= 2}|${x.g1 >= 1 || x.gw >= 2}`; };
// 週 wk のレースのうち、その組の馬が出られるもの（ok）と、海外の G1 でレーティング次第のもの（ok が false。馬ごとに enterOK で確かめる）。番組の順。
// まとめて計る間（ability.js の calcBatch）は組ごとに1回だけ作る（何千頭が同じ週の何十のレースを見る）。外では null（番組の全部を見る）
function enterList(h, a, wk) {
  const c = calcOf(WEEK_RACES[wk]); if (!c) return null;
  const key = enterKey(h, a), m = (c.enter ||= new Map());
  let L = m.get(key);
  if (!L) {
    L = { ps: [], ok: [] };
    // 海外の大レースは馬ごとに確かめ直す（ok を false に。招待競走の自分の馬の登録とケンタッキーダービーの招待は馬ごとに違い、組では決まらない。expedition.js の tripEnterGate）
    for (const p of WEEK_RACES[wk]) { if (p.abroad) { L.ps.push(p); L.ok.push(false); continue; } const ok = canEnter(h, p, a); if (ok) { L.ps.push(p); L.ok.push(ok); } }
    m.set(key, L);
  }
  return L;
}

// その週のレースの期待値（出られる見込みを掛ける。自分の馬は条件戦も、ライバルは重賞だけ）。高い順。
// 見込みは手間がかかり、掛けると値は下がるだけなので、上位2つが決まるまでだけ掛ける。rival: ライバル（海外の見込みの下限は RV_ABROAD.floor）
function weekOptions(h, a, wk, now, rival = false) {
  const out = [];
  if (needBreak(h, now) || !debutOK(h, a, WEEKS[wk].m, now)) return out;
  const L = enterList(h, a, wk), ps = L ? L.ps : WEEK_RACES[wk];
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    if (h.fat > fatLimit(p) || (!(L && L.ok[i]) && !enterOK(h, p, a, rival)) || summerRest(h, p) || (rival && fillyPass(h, p, a, now))) continue;
    const rc = raceOf(p), { margin, v: ev } = planOf(h, rc);
    // ケンタッキーダービーの招待を受けたライバル（canEnter で招待を見る。expedition.js）は、見込みが薄くても行く（実際の Japan Road・UAEダービーの馬は5〜13着）
    const kydGo = rival && p.nm === KYD.nm;
    if (kydGo || (ev > 0 && marginOK(h, p, a, margin, rival))) out.push({ rc, ev: kydGo ? Math.max(ev, KYD.goEv) : ev, p, raw: !rival || !!p.g });   // ライバルは重賞だけ（何百頭もいるので。条件戦は混み具合のぶれが大きくない）
  }
  out.sort((x, y) => y.ev - x.ev);
  for (let i; (i = out.findIndex(o => o.raw)) >= 0 && i < 2;) {
    out[i].ev *= quickChance(h, out[i].p, now); out[i].raw = false;
    out.sort((x, y) => y.ev - x.ev);
  }
  return out;
}
// 先を見る: 今週 rc（期待値 ev）を走ると疲れが抜けずに出られなくなる重賞（およそ3〜5週先まで）に、
// PLAN_WAIT 倍を超えるものがあるか。年をまたいでは見ない
const PLAN_WAIT = 1.3;
// 走った週は疲労が抜けないので、k週先のレースを選ぶときの疲労は after − 8(k−1)。rival: ライバル（weekOptions と同じ）
function waitFor(h, a, rc, ev, rival = false) {
  if (isG1(rc)) return false;   // G1 を見送ってまで待つことはしない
  const now = absWeek(), after = fatAfter(h.fat, rc, h), weeks = Math.ceil((after - REST_FAT) / 8), bar = PLAN_WAIT * ev;
  for (let k = 1; k <= weeks && S.week + k < WEEKS.length; k++) {
    const L = enterList(h, a, S.week + k), ps = L ? L.ps : WEEK_RACES[S.week + k];
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!p.g || after - 8 * (k - 1) <= fatLimit(p) || (!(L && L.ok[i]) && !enterOK(h, p, a, rival)) || summerRest(h, p)) continue;
      const o = planOf(h, raceOf(p));
      if (o.v > bar && marginOK(h, p, a, o.margin, rival) && o.v * quickChance(h, p, now + k) > bar) return true;
    }
  }
  return false;
}
// 今週だけを見た選び方（ライバルと同じ）。自分の馬のおまかせは、先の週まで組む調教師の予定（rotation.js の rotPick）
function autoPick(h) {
  if (isInj(h) || h.fat > G1_FAT) return 'rest';
  const a = ageOf(h);
  if (h.st !== 'train' || (a === 2 && S.month < 6)) return 'rest';
  const opts = weekOptions(h, a, S.week, absWeek());
  // 候補がない: 疲れで出られないか、残るのが赤字の海外遠征だけ。ライバルと同じく休ませる
  if (!opts.length) return 'rest';
  if (waitFor(h, a, opts[0].rc, opts[0].ev)) return 'rest';
  return opts[0].rc.id;
}

// 今週の出走登録（S.entries）。決めていない馬と、出られなくなった馬は、プレイヤーの登録（予定の週）か調教師の予定から埋める。
// 出馬投票のあとは変えない
// 予定を組む間は馬の状態が変わらないので、馬ごとに決まる分は1回だけ計る（ability.js の calcBatch）
function ensureEntries() {
  const voted = typeof cardNow === 'function' && !!cardNow();
  calcBatch(() => {
    for (const h of byStatus('train')) {
      if (h.loc) continue;   // 南関東の所属（JRA の調教師と予定を付けない。local.js）
      ensureTrainer(h);   // 入厩した馬・買った馬・古いセーブの馬に調教師を付ける
      const cur = S.entries[h.id];
      if (!voted && (cur === undefined || (cur !== 'rest' && !eligible(h).some(r => r.id === cur)))) S.entries[h.id] = rotPick(h);
    }
  });
}

const entryCount = () => byStatus('train').filter(h => S.entries[h.id] && S.entries[h.id] !== 'rest').length;

const gradeRank = g => g === 'G1' || g === 'Jpn1' ? 4 : g === 'G2' || g === 'Jpn2' ? 3 : g === 'G3' || g === 'Jpn3' ? 2 : g === 'L' ? 1.5 : 1;

// 架空の馬の名前。プレイヤーの冠名と同じ頭は使わない（自分の馬と見分けがつくように）
const ownKan = n => !!(S && S.kan && n.startsWith(S.kan));
// 血統表にいる実在の馬の名前（REAL。読み込みのときに作り、あとは変わらない）は付けない。部品を足すと「ラッキー＋ライラック」のように実在の名前ができ、
// 名牝と同じ名前と生年の母は名牝につなぎ直される（dams.js の damLink）ので
let REAL_NM = null;
const realNm = n => (REAL_NM ||= new Set(Object.values(REAL).map(h => h.nm))).has(n);
// 馬主（o）が冠名を使うなら冠名＋語尾、使わなければ語尾を2つ（同じ語尾を重ねない。どの馬主の冠名とも同じ頭にならないもの）。JRAの馬名は9文字まで。
// 語尾（NPC_TAIL）は NPC_SUF・自分の馬の名前の部品・足す言葉（NR_WORDS。js/data/names.js）の 229 で、冠名ごとに約229通り・冠名なしで約4万3千通り。
// 冠名の名前が取れなければ（その馬主の馬が多い）冠名なしの名前に。それも60回で取れなければ、全部の組を順に見る。番号を付けた名前（ミチノク＋数字）は組を使い切ったときだけ
let NPC_TAIL = null;
function npcName(used, o) {
  const kan = owKan(o), kans = owWorld().kans;
  NPC_TAIL ||= [...new Set([...NPC_SUF, ...NAME_PARTS, ...NR_WORDS])];
  const T = NPC_TAIL, free = (a, b) => { const n = a + b; return a !== b && n.length <= 9 && !used.has(n) && !ownKan(n) && !kans.some(k => n.startsWith(k)) && !realNm(n) ? n : null; };
  if (kan) for (let i = 0; i < 60; i++) { const t = pick(T), n = kan + t; if (t !== kan && n.length <= 9 && !used.has(n) && !realNm(n)) { used.add(n); return n; } }   // 冠名と同じ言葉の語尾（ホタルホタル）にしない
  for (let i = 0; i < 60; i++) { const n = free(pick(T), pick(T)); if (n) { used.add(n); return n; } }
  for (let k = 0, s = Math.floor(rnd() * T.length * T.length); k < T.length * T.length; k++) {
    const j = (s + k) % (T.length * T.length), n = free(T[Math.floor(j / T.length)], T[j % T.length]);
    if (n) { used.add(n); return n; }
  }
  let n; do { n = 'ミチノク' + Math.floor(rnd() * 9000 + 1000); } while (used.has(n));
  used.add(n); return n;
}

const STYLE_LANE = { '逃げ': .05, '先行': .2, '差し': .38, '追込': .55 };

function marginStr(dt) {
  if (dt < 0.02) return 'ハナ'; if (dt < 0.05) return 'アタマ'; if (dt < 0.08) return 'クビ';
  const b = dt / 0.16;
  for (const [lim, s] of [[.6, '1/2'], [.85, '3/4'], [1.1, '1'], [1.35, '1 1/4'], [1.65, '1 1/2'], [1.9, '1 3/4'], [2.25, '2'], [2.75, '2 1/2'], [3.5, '3'], [4.5, '4'], [5.5, '5'], [6.5, '6'], [7.5, '7'], [8.5, '8'], [9.5, '9'], [10.1, '10']]) if (b < lim) return s;
  return '大差';
}

const fmtTime = s => s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : s.toFixed(1);

// 走破タイムの、距離（点の間はまっすぐつなぐ）と場・コースのずれ（秒）。js/data/times.js
function timeFit(sf, dist, venue, lay) {
  const p = TIME_FIT.dist[sf] || [[0, 0]];
  let v = dist <= p[0][0] ? p[0][1] : p[p.length - 1][1];
  for (let i = 1; i < p.length; i++) if (dist > p[i - 1][0] && dist <= p[i][0]) { v = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (dist - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); break; }
  return v + venueFit(sf, dist, venue, lay);
}
// 場とコースのずれ（距離ごとのずれを除いた分）。地方・海外の場は、場ごとの1kmあたりのずれ（VENUE_TIME）も入る
// LOC_COURSE_TIME: 南関東の地元のレースだけが使うコース（js/data/local.js）
const venueFit = (sf, dist, venue, lay) => { const k = `${venue}${sf}${dist}${lay || ''}`; return (VENUE_TIME[venue + sf] || 0) * dist / 1000 + (COURSE_TIME[k] ?? EXTRA_COURSE_TIME[k] ?? LOC_COURSE_TIME[k] ?? 0); };
// 地方・海外の勝ち馬の上がり3Fのずれ: 場とコースのずれのうち最後の600mの分（同じ割合で遅い・速いとみる）に、場ごとに残ったずれ（VENUE_UP。実際の上がりのある地方とフレミントン）を足す
const extraUp = rc => venueFit(rc.sf, rc.dist, rc.venue, rc.lay) * 600 / rc.dist + (VENUE_UP[rc.venue + rc.sf] || 0);

// 走破時計と着差に使う強さ。名馬の上のほう（98）までは出来のまま、その上はなだらかに（120で約109、140で約113）。
// 能力の天井をなくしたので、代を重ねた自家の馬でも、時計がレコードを何秒も縮めたり何十馬身も離したりしないように。勝ち負け（着順）は出来のまま
const TIME_TOP = { p0: 98, k: 8 };
const timePerf = p => p <= TIME_TOP.p0 ? p : TIME_TOP.p0 + TIME_TOP.k * Math.log(1 + (p - TIME_TOP.p0) / TIME_TOP.k);

// ---- 調子・休み明け・追い切り（COND。docs/mechanics.md「調子・休み明け・追い切り」） ----
// 調子: 馬ごとに週ごとに動く見えない値。前の週の a を残して新しい揺れを足す（揺れは馬と週から決まる乱数なので、保存しない）。
// ローテーションの予定を組むときに何度も引くので、馬と週ごとに覚えておく
const COND_MEMO = new Map();
function condMemo(tag, h, w, f) {
  const key = (S.seed || 1) + '|' + tag + '|' + h.id + '|' + w;
  let v = COND_MEMO.get(key);
  if (v === undefined) { if (COND_MEMO.size > 50000) COND_MEMO.clear(); v = f(); COND_MEMO.set(key, v); }
  return v;
}
// 週ごとの揺れ（乱数の値そのもの）も馬と週ごとに覚える。続く週の調子は前の週までの揺れを使い直すので、毎週16回引かずに済む
const COND_RAW = new Map();
function condRaw(tag, h) {
  const key = (S.seed || 1) + '|' + tag + '|' + h.id;
  let m = COND_RAW.get(key);
  if (!m) { if (COND_RAW.size > 30000) COND_RAW.clear(); m = new Map(); COND_RAW.set(key, m); }
  return w => { let v = m.get(w); if (v === undefined) { v = hashN(S.seed || 1, tag, h.id, w); m.set(w, v); } return v; };
}
const condAt = (h, w = absWeek()) => condMemo('c', h, w, () => {
  const s = COND.sd * Math.sqrt(1 - COND.a ** 2), z = condRaw('cond', h);
  let c = 0, k = 1;
  for (let i = 0; i < COND.K; i++) { c += k * s * z(w - i); k *= COND.a; }
  return c;
});
// 厩舎の見立て: 調子に見立ての揺れ（週ごとに少し残る）を足したもの。画面の「調子」と追い切り評価はこれから出す
const condSeen = (h, w = absWeek()) => condMemo('s', h, w, () => {
  const s = COND.seen * Math.sqrt(1 - COND.aSeen ** 2), z = condRaw('condSeen', h);
  let n = 0, k = 1;
  for (let i = 0; i < 8; i++) { n += k * s * z(w - i); k *= COND.aSeen; }
  return condAt(h, w) + n;
});
// 見立てから見込む調子（調子と見立ての揺れの分散が同じなら、見立ての半分）
const COND_R2 = COND.sd ** 2 / (COND.sd ** 2 + COND.seen ** 2);
const condExp = (h, w) => COND_R2 * condSeen(h, w);
// 画面に出す調子（自分の馬は厩舎の仕上げも入る）。5段階と、レースの週の追い切り評価（A〜D）
const COND_MARK = [[1.8, '↑', '絶好調'], [0.6, '↗', '好調'], [-0.6, '→', '平行線'], [-1.8, '↘', '下降気味'], [-Infinity, '↓', '不調']];
const condView = (h, w = absWeek()) => condSeen(h, w) + (S.horses[h.id] ? finOf(h) : 0);
function condMark(h, w) { const v = condView(h, w), i = COND_MARK.findIndex(([x]) => v >= x); return { i, ar: COND_MARK[i][1], nm: COND_MARK[i][2], v }; }
const workGrade = (h, w) => { const v = condView(h, w); return v >= 1.4 ? 'A' : v >= 0 ? 'B' : v >= -1.4 ? 'C' : 'D'; };
// 仕上がり: 前走から16週を超える休み明けは COND.lay、休み明け（中9週以上）から中8週以内で続けた3走目は COND.third。runs: 走った週（h.runs）
function layAdj(h, now = absWeek()) {
  if (h.lastW == null || h.lastW >= now) return 0;
  if (now - h.lastW > 16) return COND.lay;
  // 前の週までの最後の3走 a・b・c と今週（毎週何百万回も引くので、配列を作らずに数える）
  let a = null, b = null, c = null, n = 0;
  for (const x of h.runs || [h.lastW]) if (x < now) { a = b; b = c; c = x; n++; }
  return n >= 3 && b - a >= 10 && c - b <= 8 && now - c <= 8 ? COND.third : 0;
}
// 出走馬に付ける調子: cd（その日の出来に足す。休み明けの仕上がりを含む）と cdK（発走前に分かる分で、人気に入る: 仕上がりと、見立てから見込む調子の mkt）。
// 当日の運は調子の分だけ小さくする（condSig）
const condSig = sig => Math.sqrt(Math.max(1, sig ** 2 - COND.sd ** 2));
function condRun(h, rc) {
  const w = absWeek(), l = layAdj(h, w);
  return { cd: condAt(h, w) + l, cdK: l + COND.mkt * condExp(h, w) };
}
// 名前のない馬: その場で引く調子と見立て（馬名とレースから決まる乱数）。前走の週が分かれば休み明けも
function condFill(nm, rc, zo) {
  const c = COND.sd * hashN(S.seed || 1, 'condF', nm, rc.id), seen = c + COND.seen * hashN(S.seed || 1, 'condFS', nm, rc.id);
  const l = zo && zo.lastW != null && absWeek() - zo.lastW > 16 ? COND.lay : 0;
  return { cd: c + l, cdK: l + COND.mkt * COND_R2 * seen };
}

// 1レースを走らせる。出走馬をそろえ、斤量・枠順・馬場・展開・騎手を能力点の加減点として足し、当日の運を加えた順に着順を決める
// opt.rivals: 名前のあるライバル（自分の馬と同じ計算で走る）、opt.fillers: 出走馬の決め方で選ばれたその場の馬
// （強さ z の数か、{ z, block, lastW, lastPos }。数だけのものは、地方・海外のレースでは地元の馬）
const simulate = (rc, hs, opt = {}) => runField(makeField(rc, hs, opt));

// 位置取りの補正（序盤の位置の組 grp ごと。tab は posSt の表）。新馬・未勝利は大きく、重賞は小さい。直線の長いコースは差し・追込の不利が小さい
const EXP_GRP = { '逃げ': [0.5, 0.5, 0, 0], '先行': [0, 1, 0, 0], '差し': [0, 0, 1, 0], '追込': [0, 0, 0, 1] };
function posBonus(rc, lam) {
  const turf = rc.sf === '芝', clsMul = rc.cls === 'shinba' || rc.cls === 'mishori' ? 1.2 : isGraded(rc) ? 0.7 : 1, smul = straightMul(rc);
  const front = turf ? [0.5 * lam, 0.5 * lam, 0, 0] : [0.6 * lam, 0.3 * lam, 0, 0];
  return (tab, grp) => tab[grp] * clsMul * (grp >= 2 ? smul : 1) + front[grp];
}
// 人気と単勝オッズ（発走前に分かる見込み base の順。見込みの尺度は LUCK.mkt）。力の差が大きいと見込みの確率がほぼ0になり、何百万倍にもなるので、
// 差をなだらかに見た分（ODDS_FLAT: 割合と尺度）を混ぜ、999.9倍で止める。2026年の実際の単勝は 中央値24.4・90% 208・99% 475倍、最大962倍（新馬を除く。tools/sim/luck.js の LUCK_REAL）
// 尺度はどちらも当日の要素の尺度（LUCK.k 倍して使う）
// 経験の浅い馬の当日の運の倍率（r.lm。LUCK.deb）は、出走馬の平均だけ見込みの尺度も広げる
const ODDS_FLAT = [0.04, 15];
// 当日の運の倍率: 走った回数 n が少ないほど大きい（デビュー戦 1 ＋ LUCK.deb、走るたびに e^(−1/LUCK.debK) 倍ずつ 1 に近づく）
const expLuck = n => 1 + LUCK.deb * Math.exp(-Math.max(0, n) / LUCK.debK);
// レースごとの当日の運の倍率: JRA の G1 は LUCK.g1 倍（力どおりに決まりやすい。実際の1番人気の勝率 G1 34.9%・ほかの重賞 24〜32%）
const rcLuck = rc => rc.g === 'G1' && !rc.extra ? LUCK.g1 : 1;
// レースごとの当日の運の t 分布の自由度: JRA の G1 は LUCK.nuG1（裾が細い。人気薄の大駆けが少ない）
const rcNu = rc => rc.g === 'G1' && !rc.extra ? LUCK.nuG1 : LUCK.nu;
// 名前のない馬の走った回数: 出走馬の決め方で引いた回数（zo.n）か、クラスからの目安
// JRA の条件戦（1〜3勝クラス）の当日の運の倍率: 名前のある馬（ライバルと自分の馬）の割合 s で 1 − LUCK.cond × s（data/races.js の LUCK.cond。名前のない馬だけなら1）
const COND_CLS = new Set(['c1', 'c2', 'c3']);
// オープン（リステッド・G2・G3。G1 は LUCK.g1）も同じ形で LUCK.opN（名前のある馬だけで重賞が埋まると、上位の力が詰まって1番人気の勝ちが実際より少なかった）
const condLuck = (rc, F) => {
  if (rc.extra || !F.length) return 1;
  const k = COND_CLS.has(rc.cls) ? LUCK.cond || 0 : rc.cls === 'op' && !isG1(rc) ? LUCK.opN || 0 : 0;
  return k ? 1 - k * F.filter(r => r.rid || r.mine).length / F.length : 1;
};
const fillRuns = (rc, zo) => zo && zo.n != null ? zo.n : rc.cls === 'shinba' ? 0 : rc.cls === 'mishori' ? 3 : 10;
function setOdds(F) {
  const am = F.reduce((t, r) => t + (r.lm || 1), 0) / F.length;
  const byBase = [...F].sort((a, b) => b.base - a.base), top = byBase[0].base, w = ODDS_FLAT[0], s = ODDS_FLAT[1] * LUCK.k, m = LUCK.mkt * LUCK.k * am;
  const ex = byBase.map(r => Math.exp((r.base - top) / m)), fl = byBase.map(r => Math.exp((r.base - top) / s));
  const se = ex.reduce((a, b) => a + b, 0), sf = fl.reduce((a, b) => a + b, 0);
  byBase.forEach((r, i) => { r.pop = i + 1; r.odds = clamp(Math.round(0.8 / ((1 - w) * ex[i] / se + w * fl[i] / sf) * 10) / 10, 1.1, 999.9); });
}

// 出走馬をそろえる（出馬表に出る分）。顔ぶれ・調教師・馬主・馬体重・騎手・斤量・枠順と、発走前に分かる加減点（馬場とコース適性 gd・斤量・枠・見込みの位置・騎手・馬体重）、人気。
// 返す F は JSON にできる（出馬投票のあと、走らせるまでセーブに持つ）
function makeField(rc, hs, opt = {}) {
  const rivals = opt.rivals || [], fz = opt.fillers;
  const used = new Set([...hs, ...rivals].flatMap(h => [h.nm0 || h.nm, h.rn]));   // 実名で表示していてもゲームの名前で（乱数の流れを変えない）
  const N = fz ? hs.length + rivals.length + fz.length : Math.max(rc.field, hs.length + 4), sf = rc.sf, turf = sf === '芝', mo = mdMonth(rc.md);
  const going = goingAt(rc), lam = GOING_LAMBDA[sf][going];
  const k = kappa(rc.dist), refR = hcRef(rc, N), rule = wtRule(rc), mudK = turf ? 2.0 : 1.2, cf = courseFeat(rc);
  const xExp = clamp(paceMean(rc, N) / 0.9, -1, 1), stOf = posBonus(rc, lam);
  // 調教師・馬主（勝負服は馬主のもの）・馬体重。自分の馬は自分の牧場の服。lp・lw: その場の馬の前走の着順と週（出馬表に出す）
  // 地方・海外の名前のある馬（world.js）は地元の人（所属・調教師・馬主・主戦騎手）
  const ljTaken = new Set();   // 地元の馬の騎手（同じレースで重ならないように）
  const F = [...hs, ...rivals].map(h => {
    const away = rgAway(h, rc);   // 遠征の不利（JRA のレースに来た海外の馬・海外の大レースの日本の馬。world.js）
    // 南関東の所属の自分の馬は、その場の厩舎と主戦騎手（local.js。厩舎の持ち味はない）。馬主は自分の牧場
    const age = ageOf(h), A = effRating(h, rc) - away, own = !!S.horses[h.id], lp = own ? (h.loc ? locPeople(h, ljTaken) : null) : h.rg ? rgPeople(h, ljTaken) : null, t = own && !lp ? ensureTrainer(h) : lp ? null : rvTrainer(h), ow = lp && !own ? lp.ow : ownerOf(h);
    return { mine: own, hid: own ? h.id : undefined, rid: own ? undefined : h.id, nm: h.nm, nm0: h.nm0, rn: h.rn, silk: ow.silk, owNm: ow.nm, owId: ow.id || null, tr: t ? t.id : null, trNm: t ? t.ab : lp.tr, blk: t ? t.blk : lp.lab, local: !!lp, lj: lp ? lp.jk : null, lp: null, lw: null, risk: injP(h) / INJ_BASE, ...bwToday(h, rc),
      trf: t ? trDay(trFx(t), rc, h.lastW != null ? absWeek() - h.lastW : null, own ? finOf(h) : 0) : 0,   // 地元の馬（厩舎の持ち味なし）は0（その場の地元の馬と同じ）
      ...condRun(h, rc),
      sx: h.sx, gel: h.gel ? 1 : undefined, age, A, lm: expLuck(h.r.n) * rcLuck(rc), sig: condSig(sigmaOf(h)) * expLuck(h.r.n) * rcLuck(rc), tac: tacticOf(h), es: 0.5 * h.g[0] + 0.3 * h.g[2] + 0.2 * h.tm, tm: h.tm, int: h.g[5],
      gd: goingShift(h, sf, lam) + mudK * lam * mudOf(h) + caFit(h, cf), pf1: 0.04 * h.g[3] + 0.01 * h.g[0] - 0.03 * h.g[1] - 0.02 * h.g[4], R: h.hr ?? A + gauss() * 1.5,
      wstd: stdWeight(h.sx, age, rc), inc: bonusWeight(h, rc), ...(away < 0 ? { bn: -away } : {}) };   // bn: 遠征の不利が負のレースの上乗せ（見立て・時計には入れない）
  });
  while (F.length < N) {
    const zf = fz && fz[F.length - hs.length - rivals.length], zo = zf != null && typeof zf === 'object' ? zf : null, z0 = zo ? zo.z : zf;
    // 性: 出走馬の決め方の申込馬と同じ割合（FILL.female。牝馬は 条件戦33%・オープン18%・重賞14%・G1 11%。2026年の実際の出走）。強さ A は性を込みにした当日の強さ（牝馬の差 sexAdj は足さない）。
    // 散らばりは fillOf（実際の点）。z を渡されなければ、ここで引く（G1 の形は fillZ）
    // 名前のある馬の水準の牡馬混合レース（entry.js の namedLevel）の名前のない馬は牡馬: 牝馬は名前のある馬だけで実際の割合ほど出ている（牡馬混合の重賞の出走の約16%。実際12〜15%）。
    // 名前のない牝馬は強さを性と別に引くので、勝ってライバルになると（rivals.js の rvPromote）牡馬と同じ強さの牝馬になり、10年で牡馬混合の G1 の牝馬の勝ちが約21%（実際 約12%）になった
    const A = rc.str + (z0 != null ? z0 : fillZ(rc, gauss())) * fillOf(rc), fem = rc.sex === 'F' || rnd() < FILL.female[isG1(rc) ? 'g1' : isGraded(rc) ? 'graded' : rc.cls === 'op' ? 'op' : 'cond'];
    const sx = fem && (rc.sex === 'F' || !namedLevel(rc)) ? 'F' : 'M';   // 乱数は前と同じ順（強さ、性）に引く
    const age = rc.age === '2' ? 2 : rc.age === '3' ? 3 : rc.age === '3+' && mo >= 6 && rnd() < 0.25 ? 3 : rc.age === '4+' && mo <= 3 && rnd() < 0.35 ? 4 : 4 + Math.floor(rnd() * 3);
    // 地方・海外のレースの、JRAから申し込んでいない馬は地元の馬（所属・国、騎手・調教師・馬主は地方・海外の名簿から。名前は冠名なし）
    const z = (A - rc.str) / fillOf(rc), local = !!rc.extra && !zo, lp = local ? localPeople(rc, ljTaken) : null, ow = lp ? lp.ow : ownerPick(z), nm = npcName(used, lp ? null : ow);
    const blk = lp ? lp.lab : zo && zo.block ? zo.block : rnd() < (VENUE_EAST[rc.venue] ?? 0.5) ? '美浦' : '栗東', t = local ? null : trPick(blk, z, nm + '|' + rc.id, trKind(rc.sf === 'ダ', rc.dist <= 1400, sx === 'F'));
    F.push({ mine: false, hid: undefined, rid: undefined, nm, silk: ow.silk, owNm: ow.nm, owId: ow.id || null, tr: t ? t.id : null, trNm: t ? t.ab : lp ? lp.tr : LOCAL_PEOPLE[rc.abroad ? 'abroad' : 'nar'], blk, local, lj: lp ? lp.jk : null,
      lp: zo ? zo.lastPos ?? null : null, lw: zo ? zo.lastW ?? null : null, risk: t ? trFx(t).inj : 1, ...bwFiller(sx, age, rc, z, zo ? zo.lastW : null),
      trf: t ? trDay(trFx(t), rc, zo && zo.lastW != null ? absWeek() - zo.lastW : null) : 0,
      ...condFill(nm, rc, zo),
      sx, age, A, lm: expLuck(fillRuns(rc, zo)) * rcLuck(rc), sig: condSig(3.4) * expLuck(fillRuns(rc, zo)) * rcLuck(rc), tac: pickW(TACTIC_P), es: 70 + gauss() * 6, tm: 60, int: 75,
      gd: lam * gauss() * 0.6 + mudK * lam * gauss() * 0.4 + caNoise(cf), pf1: null, R: A + gauss() * 1.5,
      wstd: stdWeight(sx, age, rc), inc: rule && z > 0.8 ? Math.floor(clamp((z - 0.8) * 1.6 + gauss() * 0.6, 0, 3)) : 0 });
  }
  // 騎手（腕の差 jsk と、一般競走の見習・女性騎手の減量）。減量は牝馬・3歳の減量と同じく釣り合いの分とし、規定の斤量も下げる
  // （2026年の実際の結果では、同じ騎手の減量ありとなしで出来に差がなかった。印のある騎手の不利は腕の値に入っている）
  assignJockeys(rc, F);
  F.forEach(r => { if (r.akg) r.wstd -= r.akg; r.bwk = bwEffect(r.bwd); });
  // 斤量
  if (rc.wt === 'ハンデ') { const top = Math.max(refR, ...F.filter(r => r.mine || r.rid).map(r => r.R)); F.forEach(r => { r.inc = 0; r.w = hcWeight(r.wstd, r.R, top, refR, rc); }); }
  else F.forEach(r => { r.w = r.wstd + r.inc; });
  // 枠順（抽選）
  F.map(r => [rnd(), r]).sort((a, b) => a[0] - b[0]).forEach(([, r], i) => { r.no = i + 1; r.waku = wakuOf(r.no, N); r.rel = N > 1 ? i / (N - 1) : 0.5; });
  const gb = gateB(rc) * gateF(rc, N) + (turf ? turfBias(rc) : 0), StE = posSt(sf, xExp);
  F.forEach(r => {
    r.wt = -k * (r.w - r.wstd);
    r.gt = gb * (0.5 - r.rel);
    r.stE = EXP_GRP[r.tac].reduce((a, p, g) => a + p * stOf(StE, g), 0);
  });
  // レースの中で平均を0にそろえる（相手の強さの表と印の目安を作り直さずに済む）。騎手・馬体重・厩舎（trf）は発走前に分かるので、人気（base）にも入る。調子は分かる分（cdK）だけ。
  // 当日の要素は LUCK.k 倍して、強さ A・斤量 wt（実際の点）に足す
  for (const key of ['gd', 'wt', 'gt', 'stE', 'jsk', 'bwk', 'trf', 'cd', 'cdK']) { const m = F.reduce((a, r) => a + r[key], 0) / F.length; F.forEach(r => { r[key] -= m; }); }
  F.forEach(r => { r.base = r.A + r.wt + LUCK.k * (r.gd + r.gt + r.stE + r.jsk + r.bwk + r.trf + r.cdK); });
  setOdds(F);
  return { rc, F };
}

// 当日の運の揺れ（分散1）。自由度 LUCK.nu の t 分布: 正規分布より裾が厚い（実際の1走の揺れは、外れ値に強い SD 10.5 点に対して MAD から 6〜8.6 点。
// 大きく走る・走らない日がときどきある）。人気薄の勝ち（単勝 100 倍以上の馬の勝率 0.33%・200 倍以上 0.21%）が正規分布では実際の 1/5〜1/20 だった
// nu: 自由度（レースごとに rcNu。JRA の G1 は裾が細い）
function luckZ(nu = LUCK.nu) {
  if (!(nu > 2) || nu === Infinity) return gauss();
  let c = 0; for (let i = 0; i < nu; i++) c += gauss() ** 2;
  return gauss() / Math.sqrt(c / nu) * Math.sqrt((nu - 2) / nu);
}
// 最後の cn 個のコーナーの地点（レースの進み 0〜1。ゴール側から数える）。コースの形（makeLoop。映像の fxGeom と同じコーナーの位置）から出す。
// 形が分からない・コーナーが足りないときは、前の決めごと（最初 0.1・最後 0.65。1つだけなら 0.45）
function cornerAt(rc, cn) {
  if (!cn) return [];
  const { v, d } = courseInfo(rc.venue, rc.sf, rc.dist, rc.lay), lp = v.loops && v.loops[d.lp], left = [];
  if (lp && d.st !== 'straight') { const L = makeLoop(lp, 0); for (const s of L.corners) for (let k = L.lap - s; k < rc.dist - 5; k += L.lap) left.push(k); }
  if (left.length < cn) return Array.from({ length: cn }, (_, c) => cn === 1 ? 0.45 : 0.1 + 0.55 * c / (cn - 1));
  return left.sort((a, b) => a - b).slice(0, cn).reverse().map(k => 1 - k / rc.dist);
}
// 出走馬を走らせる。出馬投票のあとに取り消した馬がいれば、人気を数え直す（枠順はそのまま）
function runField(fd) {
  const rc = fd.rc, F = fd.F, N = F.length, sf = rc.sf, turf = sf === '芝', mo = mdMonth(rc.md);
  const going = goingAt(rc), lam = GOING_LAMBDA[sf][going], weather = skyAt(rc);
  const xExp = clamp(paceMean(rc, N) / 0.9, -1, 1), stOf = posBonus(rc, lam);
  setOdds(F);
  // 当日の運・掛かり・出遅れ・序盤の位置
  const nu = rcNu(rc), cl = condLuck(rc, F);
  F.forEach(r => {
    r.kk = rnd() < (r.pf1 !== null ? kakariP(r.tm, r.int, xExp) : 0.05);
    r.dk = rnd() < (r.pf1 !== null ? deokureP(r.tm) : 0.04);
    r.eps = luckZ(nu) * r.sig * (LUCK.sf[sf] ?? 1) * cl * (turf ? 1 + 0.25 * lam : 1) * (turf && r.dk && r.rel < 1 / 3 ? 1.15 : 1);
    r.cdx = (r.cd || 0) * (turf ? 1 + 0.25 * lam : 1);   // 調子（当日の運と同じく、芝の道悪では差が広がる。trf・cd のない出馬表（前の版のセーブ）は0）
    r.q = TACTIC_Q[r.tac] + 0.25 * (r.es - 70) + (turf ? GATE_GAMMA : 0) * (0.5 - r.rel) + 0.3 * (r.eps + r.cdx) + gauss() * 3 + (r.kk ? 6 : 0) - (r.dk ? 10 : 0);
  });
  const byQ = [...F].sort((a, b) => b.q - a.q), nf = Math.min(5, Math.floor(N / 3)), nSashi = Math.floor((N - 1 - nf) / 2);
  byQ.forEach((r, i) => { r.qi = i; r.grp = i === 0 ? 0 : i <= nf ? 1 : i <= nf + nSashi ? 2 : 3; });
  // ペース（逃げたい馬が多いほど速い。先頭争いが競ればさらに速い）
  const K = F.filter(r => r.tac === '逃げ').length + 0.5 * F.filter(r => r.tac === '先行' && r.tm >= 85).length;
  const seri = byQ[0].tac === '逃げ' && byQ[1] && byQ[1].tac === '逃げ' && byQ[0].q - byQ[1].q < 1.5;
  const dF3 = paceMean(rc, N) - 0.12 * (K - 1.4) - (seri ? 0.35 : 0) + gauss() * (PACE[sf] || PACE['芝']).sd;
  const x = clamp(dF3 / 0.9, -1, 1), St = posSt(sf, x);
  F.forEach(r => {
    r.st = stOf(St, r.grp);
    r.pf = r.pf1 === null ? x * gauss() * 0.4 : x * r.pf1;
    r.kkPen = (r.kk ? -4 * (0.6 + 0.4 * rc.dist / 2000) : 0) + (r.dk ? -1 : 0);
  });
  for (const key of ['st', 'pf']) { const m = F.reduce((a, r) => a + r[key], 0) / F.length; F.forEach(r => { r[key] -= m; }); }
  F.forEach(r => {
    // 着順を決める走り: 強さと斤量（実際の点）に、当日の要素の LUCK.k 倍。trf のない出馬表（前の版のセーブ）は0
    r.perf = r.A + r.wt + LUCK.k * (r.gd + r.gt + r.st + r.pf + r.kkPen + r.eps + r.jsk + r.bwk + (r.trf || 0) + r.cdx);
    // ハンデキャッパーの見立て（レースごとの有利不利を除いた出来。その日の調子は入る。当日の要素は割り戻した尺度）。遠征の不利が負のレース（韓国など）の上乗せ bn は除く。
    // 当日の運は、経験の浅い馬の倍率を除き、裾の厚い分を ±2.5 SD で切って LUCK.pf 倍だけ見る（1走の大駆けをそのまま値にしない。レーティングの年の最高が実際の JPN より上に出る）
    const lm = r.lm || 1, sb = r.sig / lm;
    r.lc = clamp(r.eps / lm, -2.5 * sb, 2.5 * sb);   // 経験の倍率を除いて切った運（前の尺度）。見立て（PF）と時計（下の tp）に使う
    r.PF = r.A + LUCK.pf * r.lc + r.cdx - (r.bn || 0);
    r.Ad = r.A;   // その日の強さ（A は終わりに映像の振れ幅で上書きする。名前のない馬をライバルにするときに使う。rivals.js の rvFromRunner）
    r.style = POS_NAMES[r.grp];
  });
  // 競走中止（故障・落馬など）。乱数は馬名とレースから引く（ほかの乱数の流れを変えないので、中止のないレースは今までと同じになる）。中止した馬は着順の後ろに回す
  // 馬名は、実名で表示していてもゲームの名前（nm0）
  const stopKey = [S.seed || 1, 'stop', S.year, S.week, rc.id];
  F.forEach(r => { r.stop = hashU(...stopKey, r.nm0 || r.nm) < stopP(rc, r.risk); });
  if (F.every(r => r.stop)) F.forEach(r => { r.stop = false; });
  // 不利（騎手の制裁のつく斜行など）。乱数は中止と同じくレースから引く。被害を受けた馬の出来から引くので、着順を決める前に起こす
  const ci = courseInfo(rc.venue, sf, rc.dist, rc.lay), cn = clamp((ci.d && ci.d.cn) || (rc.lay === '直' ? 0 : rc.dist <= 1600 ? 2 : 4), 0, 4);
  const fouls = runFouls(rc, F.filter(r => !r.stop), cn);
  // 直線の不利の前の着順（通過順はこちらへ寄せる。直線の不利は4コーナーの位置に出ず、発走・コーナー・向正面の不利は出る）
  const preOf = r => r.perf + LUCK.k * (r.fuS || 0), pre = new Map(F.filter(r => !r.stop).sort((a, b) => preOf(b) - preOf(a)).map((r, i) => [r, i]));
  const runners = F.filter(r => !r.stop).sort((a, b) => b.perf - a.perf), stops = F.filter(r => r.stop);
  // そのレースのレーティングの元（PFr）: 見立て PF を、前の着順の馬の値（＋斤量の差。重い斤量で負けた馬はその分だけ上でもよい）までに抑える。
  // 実際のレースのレーティングは、勝ち馬を負かした馬より下にしない（斤量・牝馬の減量の分を除く）。PF は運を一部しか見ないので、抑えないと運よく勝った馬の値が負かした馬より低く出た
  runners.forEach((r, i) => { const p = runners[i - 1]; r.PFr = i === 0 ? r.PF : Math.min(r.PF, p.PFr + (p.wt - r.wt)); });
  // 時計: 基準 ＋ 距離とコースのずれ ＋ 勝ち馬の強さ ＋ 馬場・季節・洋芝・芝の傷み。着差はペースで広がり方が変わる。
  // 基準・ずれ・強さの効き・上がりのクラスの差は、2026年の JRA の勝ち時計に合わせてある。地方・海外は、場とコースのずれを2022〜2026年の実際の勝ち時計に合わせてある（js/data/times.js）
  // 門別の地元の番組の 1800外 は、交流重賞で合わせた値（EXTRA_COURSE_TIME）の上に足すずれがある（js/data/monbetsu.js の MON_COURSE_ADD）
  const km = rc.dist / 1000, T0 = 56.5 * Math.pow(km, 1.07) * (turf ? 1 : 1.03) + timeFit(sf, rc.dist, rc.venue, rc.lay) + ((TIME_FIT.cls[rc.cls] || {})[sf] || 0)
    + (rc.mon ? MON_COURSE_ADD[`${rc.venue}${sf}${rc.dist}${rc.lay || ''}`] || 0 : 0);
  const adj = GOING_TIME[sf][going] + SEASON_TIME[mo - 1] + (turf && YOSHIBA.has(rc.venue) ? 0.3 : 0) + (turf ? Math.min(0.3, 0.03 * (rc.wear || 0)) : 0);
  // 時計は当日の要素を LUCK.k で割り戻した走り（tp。前の尺度で実際の勝ち時計に合わせてある）。運は見立てと同じく切った分（lc）の LUCK.tl 倍
  // （運が大きくなり、勝ち馬は運のよかった馬が多くなった。そのままでは勝ち時計が実際より 0.4 秒速く、新馬のダートは 1 秒速かった）。着差は着順の走りの差を LUCK.k で割った分
  const tp = r => r.A + r.wt + (r.perf - r.A - r.wt) / LUCK.k - r.eps + LUCK.tl * (r.lc ?? r.eps), w0 = runners[0], tp0 = tp(w0);
  // 南関東の小さな場の地元のレースは、勝ち馬の力の差が時計に tk 倍で出る（支点 LOC_TK0 で今の式と同じ。js/data/local.js の LOC_TRACK）
  const tk = rc.loc ? LOC_TRACK[rc.venue].tk || 1 : 1, pw = timePerf(tp0 - (w0.bn || 0));
  const tw = T0 + (tk === 1 ? 80 - pw : (80 - pw) + (tk - 1) * (LOC_TK0 - pw)) * TIME_FIT.slope[sf] * km + adj * km + gauss() * 0.3;   // bn: PF と同じ
  const mp = turf ? 1 - 0.15 * x : 1 - 0.1 * Math.max(0, x);
  const upFit = TIME_FIT.up[sf], upAdj = upFit[0] + upFit[1] * (rc.str - 50) + (rc.extra ? extraUp(rc) : 0);
  const PS = PASS_FIT[sf] || PASS_FIT['芝'], [f3b, l3b] = f3l3Base(sf, rc.dist), l3 = l3b - 0.38 * dF3 + upAdj + gauss() * 0.3, spread = PS.spread - 0.4 * x;
  // 前半3F は、勝ち時計と上がり3F に合うように寄せる（あいだの200mごとのラップが芝11.0〜12.8秒・ダート11.6〜13.2秒に収まる範囲。1200mはちょうど残り）。
  // 勝ち時計を実際に合わせたぶんを、あいだのラップだけに押しつけないため
  let f3 = f3b + dF3;
  if (rc.dist >= 1200) { const mid = (rc.dist - 1200) / 200, [lo, hi] = turf ? [11.0, 12.8] : [11.6, 13.2]; f3 = rc.dist === 1200 ? tw - l3 : clamp(f3, tw - l3 - mid * hi, tw - l3 - mid * lo); }
  runners.forEach((r, i) => {
    r.time = i === 0 ? tw : Math.max(runners[i - 1].time + 0.004, tw + (timePerf(tp0) - timePerf(tp0 - (w0.perf - r.perf))) * LUCK.mg[sf] * Math.sqrt(rc.dist / 1600) * mp);
    r.margin = i === 0 ? '' : marginStr(r.time - runners[i - 1].time);
    r.fin = i;
  });
  // タイム指数: 走破タイムから、コースと距離の基準・クラスのずれ・馬場・季節・洋芝・芝の傷みの分を引いて、能力点の尺度に直す（勝ち時計の式を逆にたどる。基準のタイムで80）
  const tiK = TIME_FIT.slope[sf] * km;
  // 時計の傾きを tk 倍にした場（南関東の地元のレース）は、同じ式を逆にたどって能力点の尺度に戻す
  runners.forEach(r => { const d = (r.time - T0 - adj * km) / tiK; r.ti = Math.round(tk === 1 ? 80 - d : (80 + (tk - 1) * LOC_TK0 - d) / tk); });
  // 中止した馬: 止まったところ stopAt（スタートからのm）。映像のために、大きく遅れて入線した形の時計を持たせる（表には出さない）
  stops.forEach((r, k) => {
    r.time = runners[runners.length - 1].time + 8 + 3 * k; r.margin = ''; r.fin = runners.length + k;
    r.stopAt = Math.max(100, Math.round(rc.dist * (0.15 + 0.8 * hashU(...stopKey, r.nm0 || r.nm, 'at')) / 100) * 100);
  });
  // 通過順（最後の cn 個のコーナー。中止した馬も含めて 1〜N）: 序盤の位置 qi から直線の不利の前の着順へ、レースの進み f の PASS_FIT.p 乗だけ寄せ、
  // 馬ごとの揺れ（走った km の平方根に比例して広がる酔歩）を足して並べる。終盤ほど大きく動き、勝ち馬が4コーナーで中団や後方にいることもある。
  // 中止した馬は、止まったところ（stopAt）より後のコーナーでは最後方（中止した馬どうしは序盤の位置の順）。
  // 乱数は前と同じくコーナーごとに馬1頭1回（出走表の順。中止した馬も引く）なので、ほかの乱数の流れは変わらない
  const fc = cornerAt(rc, cn), n1 = Math.max(1, N - 1), walk = new Map();
  F.forEach(r => { if (fc.length) r.pass = []; else delete r.pass; });
  for (let c = 0, m0 = 0; c < fc.length; c++) {
    const m = fc[c] * rc.dist, dk = Math.sqrt(Math.max(0, m - m0) / 1000), pull = fc[c] ** PS.p; m0 = m;
    F.map(r => {
      const w = (walk.get(r) || 0) + gauss() * dk, q = r.qi / n1; walk.set(r, w);
      return [r, r.stop && m >= r.stopAt ? 10 + q : q + pull * ((pre.has(r) ? pre.get(r) : r.fin) / n1 - q) + PS.sig * w];
    }).sort((a, b) => a[1] - b[1]).forEach(([r], i) => { r.pass.push(i + 1); });
  }
  F.forEach(r => {
    const u4 = r.pass ? (r.pass[r.pass.length - 1] - 1) / n1 : r.fin / n1;
    r.up = Math.max(30, r.time - tw + l3 - u4 * spread);
    r.passTxt = r.pass ? r.pass.join('-') : '';
    // 映像: 序盤の位置で前後の振れ幅、枠と位置で内外の進路
    const u = r.qi / Math.max(1, N - 1);
    r.A = (24 - 45 * u) * (1 - 0.3 * x) + (rnd() * 6 - 3);
    r.lane = clamp(STYLE_LANE[r.style] + r.rel * 0.25 + rnd() * 0.1, 0, 1);
  });
  return { rc, venue: rc.venue, going, weather, runners: [...runners, ...stops], fouls, pace: paceLabel(sf, dF3 - paceMean(rc, N)), f3, l3, x, spread, y: S.year, m: S.month, wk: S.week };
}

// 故障のしやすさ（1走あたり）。疲労が45を超えるほど上がり、体質（hl。両親から遺伝する）の倍率と、厩舎ごとの倍率（trFx の inj）を掛ける。
// 重い故障（屈腱炎のような）のあとは INJ.again 倍。
// 体質の倍率は e^((75 − 体質) ÷ hlK)（体質55で約2倍・90で約0.6倍）。前は体質が70を下回る1点ごとに0.1%を足すだけで（体質55で +1.5%）、体質の高い馬との差がなかった。
// 平均が前と同じになるように基準を 1.2% → 1.28% にした（体質の平均75・SD 8 で、前の足し分の平均は約0.13%）
const INJ_BASE = 0.0128;
// 故障の重さ（レースのあと）。retire: 競走能力を失って引退。severe: 屈腱炎のような重い故障（sevWk 週休み、力が loss 点落ち（ability.js の fatPen）、そのあと again 倍故障しやすい）。
// ほかは骨折などの13〜26週の休み（元の力で戻る）。重い故障をした馬がまた故障すると、引退と重い故障の割合が again の欄になる（再発が多い）。
// 実際の目安: 3か月以上休む骨折は1走あたり1.2〜1.8%、屈腱炎は登録馬の16〜19%が抱え、再発が多い（J-STAGE 2002）、中25週以上の休みは1走あたり1.2%（docs/design/people.md）。
// 前は故障の15%が引退、残りはみな13〜26週で元の力で戻り、力が落ちる故障・1年級の離脱・再発がなかった
const INJ = { hlK: 29, retire: 0.15, severe: 0.3, sevWk: [40, 64], loss: [1, 4], again: 2.5, reRetire: 0.35, reSevere: 0.4 };
const hlMul = h => Math.exp((75 - (h.hl ?? 75)) / INJ.hlK);
const injP = h => trFxOf(h).inj * (INJ_BASE + Math.max(0, h.fat - 45) * 0.0025) * hlMul(h) * (h.tdn ? INJ.again : 1);
// 故障したときの重さ（h は故障した馬。重い故障を前にしたか h.tdn で割合が変わる）。{ kind: 'retire' | 'severe' | 'minor', wks, loss }
function injDraw(h) {
  const u = rnd(), re = !!h.tdn, pr = re ? INJ.reRetire : INJ.retire, ps = re ? INJ.reSevere : INJ.severe;
  if (u < pr) return { kind: 'retire' };
  if (u < pr + ps) return { kind: 'severe', wks: INJ.sevWk[0] + Math.floor(rnd() * (INJ.sevWk[1] - INJ.sevWk[0] + 1)), loss: r1(INJ.loss[0] + rnd() * (INJ.loss[1] - INJ.loss[0])) };
  return { kind: 'minor', wks: 13 + Math.floor(rnd() * 14) };
}
// 故障を馬に付ける（引退でないとき）。重い故障は力が落ち（ijl。素質 g は変えないので遺伝しない）、そのあと故障しやすくなる（tdn: 重い故障の回数）
function injApply(h, o) {
  h.injW = absWeek() + o.wks; delete h.inj;
  if (o.kind === 'severe') { h.ijl = r1((h.ijl || 0) + o.loss); h.tdn = (h.tdn || 0) + 1; }
}
// 競走中止の起こりやすさ。2026年の実際は出走の0.27%で、距離が長いほど多い（1400m以下0.16%・1500〜1800m 0.27%・1900〜2200m 0.46%・2300m以上0.54%。
// 馬場・年齢・クラスでははっきりした差がない）。risk: 馬の故障のしやすさの、ふつうの馬との比（名前のない馬は1）
const STOP_P = 0.0026;
const stopP = (rc, risk = 1) => Math.min(1, STOP_P * (rc.dist / 1600) ** 2 * risk);
// 中止のあと。2026年の実際は、中止した馬のうち半年以内にまた走ったのは46%（完走した馬は90%）で、間隔は中央値8週（4〜12週）。
// 残りの54%は、引退35%・長い休養（27〜52週）19%に分けた（どちらかは結果の頁から分からない）。戻る馬の間隔は実際の間隔から選ぶ
const STOP_BACK = [0, 0, 1, 1, 2, 3, 3, 3, 4, 4, 4, 6, 6, 7, 7, 8, 8, 9, 10, 10, 11, 11, 11, 11, 12, 12, 12, 16, 18, 19, 20, 20, 27];
function stopAfter() {
  const u = rnd();
  if (u < 0.35) return { kind: 'retire' };
  if (u < 0.54) return { kind: 'long', wks: 27 + Math.floor(rnd() * 26) };
  return { kind: 'back', wks: Math.max(1, pick(STOP_BACK)) };
}
// 中止したところの言い方（残りの距離から）
const stopWhere = (r, rc) => { const rem = rc.dist - r.stopAt; return r.stopAt <= 200 ? '発走直後' : rem <= 350 ? '直線' : rem <= 700 ? '4コーナー付近' : rem <= 1100 ? '3コーナー付近' : '道中'; };
// 中止を前走の着順として持つ値（前走の成績による優先には入らない）
const STOP_POS = 99;
// 自分の馬が中止したあと: 引退か、休養（週のレポートに書く）
function stopNote(h, rc, rn, rep) {
  const at = `${esc(h.nm)}は${esc(rc.nm)}の${stopWhere(rn, rc)}で競走を中止しました`, o = stopAfter();
  if (o.kind === 'retire') { rep.notes.push(`${at}。${retire(h, '競走中の故障で')}`); return; }
  h.injW = absWeek() + o.wks; delete h.inj;
  rep.notes.push(o.wks <= 2 ? `${at}。大事には至らず、${o.wks}週ほど休ませます` : `${at}。故障が分かり、全治約${Math.max(1, Math.round(o.wks / 4.3))}か月（${o.wks}週）の見込みです`);
}

// ---- 不利（騎手の制裁のつく斜行など） ----
// 2026年の実際（docs/design/events.md）: 1レースあたり0.22件。頭数が多いほど、芝ほど多い。場所は直線が4割。
// 寄るのはその場所で伸びている馬（上位の騎手ほど少ない）、被害を受けるのはそのとき近くにいた馬（1件に1〜5頭）。被害馬の出来から引く
const FOUL_N = [[10, 0.14], [14, 0.205], [Infinity, 0.29]];   // 頭数ごとの1レースあたりの件数（実際 0.13・0.20・0.29。芝・ダートを掛けたあとで合わせた）
const FOUL_SF = { 芝: 1.15, ダ: 0.85 };                         // 芝・ダート（実際 0.27・0.20件。頭数の差を除いた分）
// 場所・その場所の位置（序盤の位置0〜着順1のどこか）・割合（%）。1・2コーナーは2周り以上のコースだけなので多めにした（全体で実際の8%）
const FOUL_ZONE = [['発走', 0, 15], ['1・2コーナー', 0.1, 16], ['向正面', 0.25, 6], ['3コーナー', 0.45, 11], ['4コーナー', 0.6, 17], ['直線', 0.7, 42]];
const FOUL_VIC = [0.61, 0.86, 0.94, 0.98, 1];                // 被害馬の数1〜5頭（累積）
const FOUL_JK = [[10, 0.65], [40, 0.87], [110, 1], [Infinity, 0.7]];   // 騎手のリーディングの順位ごとの寄りやすさ（41〜110位との比）。見習は1.15倍
// move: 伸びている馬ほど寄りやすい（その場所までに上げた順位の、頭数に対する割合1あたり）。near: 被害馬はそのとき近くにいた馬（離れた順位1つごとに e^(−1/near)）
const FOUL_PICK = { move: 16, near: 1.2 };
// 被害馬の失う出来（能力点）。場所ごとのワイブル分布 [尺度, 形]（形が1より小さいほど、多くは小さく、ときどき大きい）。最大15。
// 発走直後は押されて位置を下げる分なので、ばらつきの小さい形にした。
// 被害馬の勝ち・3着以内・下位3分の1が、同じ人気の馬の約0.3倍・0.6倍・1.3倍、着順が頭数の約8%下がるように合わせた（tools/test-people.js）。
// 直線は 2026-12-06 に [2.86, 0.7] → [1.2, 0.4]: 通過順を直線の不利の前の着順から作るようにして、実際と同じ測り方（不利の前の4コーナーの位置をそろえる）になった。
// 前の値は、4コーナーの位置に不利の結果が混じって効き目が小さく測れていたのに合わせてあり、重すぎた（勝ち0.08〜0.18倍・下位3分の1 1.5倍・着順の位置+0.13〜0.14）。
// 直線の被害馬は、不利がなくても勝ちが0.29倍（寄るのは伸びている馬で、勝ち馬のことが多い）なので、多くは小さく、ときどき大きい形（0.4）にした
const FOUL_LOSS = { 発走: [2.0, 1.5], 直線: [1.2, 0.4], ほか: [1.3, 0.7] };
const FOUL_WHERE = { 発走: '発走直後に', 向正面: '向正面で', '3コーナー': '3コーナーで', '4コーナー': '4コーナーで', 直線: '最後の直線コースで' };
const pickU = (ws, x) => { let s = ws.reduce((a, b) => a + b, 0) * x; for (let i = 0; i < ws.length; i++) if ((s -= ws[i]) < 0) return i; return ws.length - 1; };
function runFouls(rc, F, cn) {
  const N = F.length; if (N < 2) return [];
  const key = [S.seed || 1, 'foul', S.year, S.week, rc.id], u = (...k) => hashU(...key, ...k);
  const lam = FOUL_N.find(([n]) => N <= n)[1] * (FOUL_SF[rc.sf] ?? 1);
  let n = 0;
  for (let p = Math.exp(-lam), c = p, x = u('n'); x > c && n < 6; ) { n++; p *= lam / n; c += p; }
  if (!n) return [];
  // 序盤の位置と、不利のない場合の着順（どちらも0から）
  const q0 = new Map([...F].sort((a, b) => a.qi - b.qi).map((r, i) => [r, i])), k0 = new Map([...F].sort((a, b) => b.perf - a.perf).map((r, i) => [r, i]));
  const zones = FOUL_ZONE.filter(([z]) => cn === 0 ? z === '発走' || z === '直線' : cn <= 2 ? z !== '1・2コーナー' : true);
  const jkW = r => { const j = r.jid && jkGet(r.jid), b = j ? FOUL_JK.find(([k]) => jkLead(j) <= k)[1] : 1; return b * (r.mk ? 1.15 : 1); };
  const out = [];
  for (let i = 0; i < n; i++) {
    const [zone, t] = zones[pickU(zones.map(z => z[2]), u(i, 'z'))], at = r => (1 - t) * q0.get(r) + t * k0.get(r);
    const o = F[pickU(F.map(r => jkW(r) * Math.exp(FOUL_PICK.move * t * (q0.get(r) - k0.get(r)) / (N - 1))), u(i, 'o'))];
    const kind = u(i, 'kind') < 0.03 ? '追い抜き' : '斜行';
    // 発走直後は寄った側の隣の馬番、ほかはそのとき近くにいた馬
    let dir = kind === '斜行' ? (u(i, 'd') < 0.56 ? '外' : '内') : '', cand;
    if (zone === '発走') {
      const side = d => F.filter(r => r !== o && (d === '外' ? r.no > o.no : r.no < o.no));
      if (!side(dir || '外').length) dir = dir && (dir === '外' ? '内' : '外');
      cand = side(dir || '外').map(r => [r, Math.exp(-(Math.abs(r.no - o.no) - 1) / 0.8)]);
    } else cand = F.filter(r => r !== o).map(r => [r, Math.exp(-Math.abs(at(r) - at(o)) / FOUL_PICK.near)]);
    const kv = Math.min(cand.length, 1 + FOUL_VIC.findIndex(c => u(i, 'k') < c)), vic = [];
    for (let v = 0; v < kv; v++) { const j = pickU(cand.map(c => c[1]), u(i, 'v', v)); vic.push(cand[j][0]); cand.splice(j, 1); }
    if (!vic.length) continue;
    for (const r of vic) {
      const [ls, lk] = FOUL_LOSS[zone] || FOUL_LOSS.ほか, L = Math.min(15, ls * (-Math.log(u(i, 'l', r.no))) ** (1 / lk));
      r.perf -= LUCK.k * L; r.fuL = (r.fuL || 0) + L; r.fuV = true;   // 当日の要素と同じく LUCK.k 倍（fuL は前の尺度の点）
      if (zone === '直線') r.fuS = (r.fuS || 0) + L;                 // 直線の分（4コーナーの通過順には出さない）
    }
    // 制裁: 被害馬が多いほど、直線ほど重い（実際は戒告56%・過怠金42%・騎乗停止2%。3頭以上は過怠金53%・騎乗停止6%）
    const x = u(i, 'pen'), many = vic.length >= 3, pStop = (many ? 0.06 : 0.015) * (zone === '直線' ? 1.6 : 0.6);
    const pen = x < pStop ? '騎乗停止' : x < pStop + (many ? 0.53 : 0.41) ? '過怠金' : '戒告';
    const where = zone === '1・2コーナー' ? (u(i, 'c') < 0.5 ? '1コーナーで' : '2コーナーで') : FOUL_WHERE[zone];
    o.fuO = true;
    out.push({ zone, where, kind, dir, no: o.no, nm: o.nm, jk: jkLabel(o), jid: o.jid || null, mine: !!o.mine, hid: o.hid || null, vic: vic.map(r => r.no).sort((a, b) => a - b), pen, wks: pen === '騎乗停止' ? (u(i, 'w') < 0.8 ? 1 : 2) : 0 });
  }
  return out;
}
// 結果の表の下に出す1行（JRAの「競走中の出来事」の書き方）
const foulText = f => `${f.no}番 ${esc(f.nm)}の騎手 ${esc(f.jk)}は、${f.where}${f.kind === '斜行' ? `${f.dir}側に斜行した` : '十分な間隔がないのに他の馬を追い抜いた'}ことについて${f.pen}${f.wks ? `（${f.wks}週間）` : ''}。（被害馬：${f.vic.map(v => v + '番').join('・')}）`;
// 自分の馬が被害を受けた・自分の馬の騎手が制裁を受けたときの週のレポートと、騎乗停止
function foulNotes(res, rep) {
  if (S.jkBan) for (const id in S.jkBan) if (S.jkBan[id] <= absWeek()) delete S.jkBan[id];
  for (const f of res.fouls || []) {
    if (f.wks && f.jid) { S.jkBan ||= {}; S.jkBan[f.jid] = Math.max(S.jkBan[f.jid] || 0, absWeek() + 1 + f.wks); }
    const by = res.runners.find(r => r.no === f.no);
    for (const r of res.runners) if (r.mine && f.vic.includes(r.no)) rep.notes.push(`${esc(r.nm)}は、${esc(res.rc.nm)}の${f.where.replace(/[にで]$/, '')}で${f.no}番 ${esc(f.nm)}の${f.kind === '斜行' ? '斜行' : '追い抜き'}を受け、不利がありました`);
    if (by && by.mine) rep.notes.push(`${esc(by.nm)}の${esc(f.jk)}騎手は、${esc(res.rc.nm)}の${f.where}${f.kind === '斜行' ? `${f.dir}側に斜行した` : '十分な間隔がないのに他の馬を追い抜いた'}ことについて${f.pen}${f.wks ? `。${f.wks}週間、騎乗できません` : ''}`);
  }
}
// 騎乗停止中か（停止は制裁の翌週から）
const jkBanned = j => !!(S && S.jkBan && (S.jkBan[j.id] || 0) > absWeek());

// 賞金は1〜5着に本賞金の 100・40・25・15・10%。馬主に入るのはその8割（残りは調教師・騎手・厩務員への進上金）
const OWNER_SHARE = 0.8;

// ---- 地方・海外のレースの、着順ごとの賞金・馬主の取り分・手当・遠征の費用（万円）----
// 海外のレースの区分（配分・取り分・費用の表を引く）
function ovsKind(rc) {
  const v = rc.venue, n = rc.nm;
  if (v === 'キングアブドゥルアジーズ') return n === 'サウジカップ' ? 'saudiCup' : 'saudi';
  const byVenue = { 'メイダン': 'dubai', 'シャティン': 'hk', 'ソウル': 'korea', 'フレミントン': 'au', 'パリロンシャン': 'fr', 'アスコット': 'uk', 'ヨーク': 'uk', 'レパーズタウン': 'ie' };
  if (byVenue[v]) return byVenue[v];
  return n === 'ケンタッキーダービー' ? 'kyd' : n === 'ベルモントステークス' ? 'belmont' : n === 'ペガサスワールドカップ' ? 'pegasus' : 'bc';
}
const ownerGroup = k => k === 'saudiCup' ? 'saudi' : ['bc', 'kyd', 'belmont', 'pegasus'].includes(k) ? 'us' : k;
// 総賞金（万円）。番組の1着賞金を配分で割り戻す（豪州は現金の表から）
const ovsTotal = rc => OVS_CASH[rc.nm] ? OVS_CASH[rc.nm].reduce((a, b) => a + b, 0) * FX.AUD / 10000 : rc.prize / (OVS_SPLIT[ovsKind(rc)][0] / 100);
// 地方の6着以下の着外賞金（確かめられなかった南関東・門別は1着の1%、最低20万）
function narOutPrize(rc, pos) {
  const p = rc.prize, v = rc.venue;
  if (v === '盛岡') return (rc.g === 'Jpn1' ? [120, 80, 40] : rc.g === 'Jpn2' ? [60, 40, 20] : [45, 30, 15])[Math.min(2, pos - 6)];
  if (v === '佐賀') return pos === 6 ? p * 0.03 : pos === 7 ? p * 0.02 : pos === 8 ? p * 0.01 : 20;
  if (v === '名古屋') return p * 0.01;
  if (v === '高知') return 70;
  if (v === '金沢') return /^JBC/.test(rc.nm) ? 50 : 25;
  if (v === '園田') return 20;
  return Math.max(20, p * 0.01);
}
// 着順の賞金（取り分を引く前）。JRAは 100・40・25・15・10%、地方は開催場の方式、海外は開催ごとの配分
function placeGross(rc, pos) {
  if (rc.loc) return locGross(rc, pos);   // 南関東の地元のレース（local.js）
  if (!rc.extra) return Math.round(rc.prize * ([1, 0.4, 0.25, 0.15, 0.1][pos - 1] || 0));
  if (rc.nar) return Math.round(pos <= 5 ? rc.prize * NAR_SPLIT[NAR_TRACK[rc.venue] || 170][pos - 1] : rc.trip ? 0 : narOutPrize(rc, pos));   // 地方の全国交流の重賞（遠征。expedition.js）は着外の賞金なし
  if (OVS_CASH[rc.nm]) return Math.round((OVS_CASH[rc.nm][pos - 1] || 0) * FX.AUD / 10000);
  return Math.round(ovsTotal(rc) * (OVS_SPLIT[ovsKind(rc)][pos - 1] || 0) / 100);
}
// 馬主の取り分（JRAと地方は進上金2割を引いた8割。海外は国ごと）
function ownerRate(rc, pos) {
  if (!rc.abroad) return OWNER_SHARE;
  const o = OVS_OWNER[ownerGroup(ovsKind(rc))];
  return pos === 1 ? o[0] : o.length > 2 && pos >= 5 ? o[2] : o[1];
}
// 地方の出走手当（満額）
const narStart = rc => { const s = NAR_START[rc.venue]; return Array.isArray(s) ? (/^JBC/.test(rc.nm) ? s[0] : s[1]) : s ?? NAR_START_DEFAULT[rc.g] ?? 13; };
// 海外遠征の費用 ＝ 登録料 ＋ 雑費（招待で主催者が持つ輸送費などは除く）− 輸送補助。地方への遠征はJRAが持つので0
function expeditionCost(rc) {
  if (!rc.abroad) return 0;
  const k = ovsKind(rc), g = ownerGroup(k), total = ovsTotal(rc);
  const fee = OVS_FEE[rc.nm] ? OVS_FEE[rc.nm][1] * FX[OVS_FEE[rc.nm][0]] / 10000
    : k === 'bc' ? (total >= 2000000 * FX.USD / 10000 ? 60000 : 30000) * FX.USD / 10000 : (OVS_FEE_RATE[g] || 0) * total;
  const travel = OVS_TRAVEL[k === 'bc' || k === 'kyd' ? 'kentucky' : k === 'belmont' ? 'ny' : k === 'pegasus' ? 'florida' : g];
  return Math.round(fee + travel - (k === 'bc' ? BC_TRAVEL_AWARD * FX.USD / 10000 : 0));
}
PROGRAM.forEach(p => { if (p.abroad) p.cost = expeditionCost(p); });

// 本賞金のほかに馬主（と自家生産なら生産者）に入るお金（万円）。JRAのレースだけ。勝ち数などはこのレースの前の値で見る
const isGeneralRace = rc => /^\d歳(以上)?(新馬|未勝利|\d勝クラス)$/.test(rc.nm);
// stop: 競走中止。特別出走手当は全出走馬に出て、競走中の故障ならタイム差の減額もない。着順で出るもの（奨励金・奨励賞・生産者賞）は出ない
function ownerExtras(h, rc, pos, gap, stop = false) {
  // 地方は出走手当（満額）。海外はJRAのG1馬が凱旋門賞に出たときの海外遠征協力金
  // 南関東の所属の馬は、地元のレースは出走奨励金と手当（local.js）、交流重賞は出走手当にダートグレードの付加（在厩の場の額）
  if (rc.loc) return locExtras(h, rc, pos, stop);
  if (rc.nar && rc.extra) return h.loc ? locDgPay(h, rc) : narStart(rc);
  if (rc.abroad) return rc.nm === '凱旋門賞' && h.r.g1 >= 1 && !h.loc && !stop ? JRA_ARC_SUPPORT : 0;   // 協力金は JRA の馬だけ（地方の馬の遠征は expedition.js）
  const a = ageOf(h), mo = mdMonth(rc.md), turfLong = rc.sf === '芝' && rc.dist >= 1800, older = rc.age === '3+' || rc.age === '4+';
  // 1着との差が大きすぎる（大差負け）か。オープンは対象外
  const lim = (rc.dist <= 1400 ? 3 : rc.dist < 2000 ? 4 : 5) + (rc.sf === 'ダ' ? 1 : 0) + (rc.cls === 'shinba' && rc.age === '2' ? 1 : 0);
  const over = !stop && pos >= 9 && rc.cls !== 'op' && gap > lim;
  // 特別出走手当（全出走馬・満額）
  let allow = ALLOW.base + (older && turfLong ? ALLOW.oldTurfLong : 0) + (rc.age === '3' && turfLong ? ALLOW.turf3Long : 0) + (rc.age === '2' ? ALLOW.two : 0);
  if (over || (h.r.w === 0 && (a >= 4 || (a === 3 && mo >= 9))) || (a >= 5 && (h.r.sk || 0) < 200)) allow /= 2;
  if (stop) return Math.round(allow);
  let other = 0;
  // 出走奨励金（6〜9着、重賞とオープンは10着まで）
  if (pos >= 6 && pos <= (rc.cls === 'op' ? 10 : 9) && !over) other += rc.prize * ENCOURAGE[pos - 6];
  // 距離別出走奨励賞
  if (older && turfLong && !isGraded(rc) && pos <= 10) {
    const tab = ['op', 'c3', 'c2'].includes(rc.cls) ? DIST_AWARD.upper : rc.cls === 'c1' && !isGeneralRace(rc) ? DIST_AWARD.c1 : null;
    if (tab) other += tab[rc.dist === 1800 ? 0 : rc.dist <= 2000 ? 1 : 2] * DIST_AWARD_PCT[pos - 1];
  }
  // 内国産馬奨励賞（1〜8着）と、牝馬の上乗せ（牝馬限定でない新馬・未勝利）
  if (pos <= 8) {
    const spring = mo <= 5, top = isG1(rc) ? 160 : isGraded(rc) ? 150 : ['op', 'c3', 'c2'].includes(rc.cls) ? 140 : rc.cls === 'c1' ? (rc.age === '2' || rc.age === '3' ? 120 : 90)
      : rc.cls === 'shinba' ? (a === 2 ? 200 : 170) : (a === 2 ? 200 : spring ? 170 : 160);
    const filly = h.sx === 'F' && !rc.sex ? (rc.cls === 'shinba' ? (a === 2 ? 160 : 100) : rc.cls === 'mishori' ? (a === 2 ? 100 : spring ? 50 : 0) : 0) : 0;
    other += (top + filly) * DOMESTIC_PCT[pos - 1];
  }
  // G1・G2（3歳以上・芝1800m以上）の11着以下
  if (pos >= 11 && older) {
    if (isG1(rc)) other += LATE_G1.big.includes(rc.nm) ? LATE_G1.bigAmt : LATE_G1.amt;
    else if (rc.g === 'G2' && turfLong) other += horseLevel(h) >= 4 ? LATE_G1.g2 : LATE_G1.g2c3;
  }
  // 自家生産馬の1〜5着: 生産牧場賞と繁殖牝馬所有者賞（両方とも自分の牧場に入る。進上金はかからない）
  let breed = 0;
  if (h.home && pos <= 5) {
    const k = isG1(rc) ? 'G1' : isGraded(rc) ? 'graded' : rc.g === 'L' ? 'L' : rc.cls === 'shinba' || rc.cls === 'mishori' ? 'maiden' : isGeneralRace(rc) ? 'general' : 'special';
    breed = BREEDER_AWARD[k][0][pos - 1] + BREEDER_AWARD[k][1][pos - 1];
  }
  return Math.round(allow + other * OWNER_SHARE + breed);
}

// タイム指数の判定: そのクラスの勝ち馬の水準（相手の基準値＋頭数ごとの上積み。std）との差。優秀 +6以上・速い +2以上・平凡 −4以上・遅い それ未満。
// 指数は馬場・季節の分を引いてあるので、道悪の遅い時計は遅いとは見ない
const tiStd = rc => Math.round(rc.str + fieldMax(rc.field));
const TI_JUDGE = [[6, '優秀'], [2, '速い'], [-4, '平凡'], [-Infinity, '遅い']];
const tiJudge = (ti, std) => ti == null || std == null ? '' : TI_JUDGE.find(([d]) => ti - std >= d)[1];

// 戦績の1行（自分の馬とライバル）。0〜9: 年・月・レース名・格・着順（中止）・頭数・人気・斤量・馬番・馬場、
// 10〜13: 走破タイム・上がり3F・コース・着差、14〜17: 騎手・馬体重・増減・不利（中止はタイム・上がり・着差なし）、
// 18: レース後のコメント（自分の馬だけ。comments.js）、19: 競馬場、20・21: タイム指数とそのクラスの勝ち馬の水準（中止は指数なし）、
// 22: そのレースのレーティング（ポンド。オープン・重賞の4着まで、GⅠは全着順。rating.js）。18〜22 のない古い行もそのまま読める
const histRow = (rc, pos, rn, res) => [S.year, S.month, rc.nm, rc.g ? gradeText(rc) : rc.sg || '', pos ?? '中止', res.runners.length, rn.pop, rn.w, rn.no, GOING[res.going], pos ? Math.round(rn.time * 10) / 10 : null, pos && rn.up ? Math.round(rn.up * 10) / 10 : null, `${rc.sf}${rc.dist}`, pos === 1 || !pos ? '' : rn.margin,
  jkLabel(rn), rn.bw, rn.bwd, rn.fuV ? '不利' : '', null, rc.venue, pos && rn.ti != null ? rn.ti : null, tiStd(rc), raceRating(rc, rn, pos)];
// 自分の馬の戦績の数（引退までの全部。JRA の馬はふつう40戦もしないが、地方の馬は年に10〜12戦を10歳まで走れるので、その分も入る数に）
const HIST_OWN = 200;

// ---- 自分の馬が走ったレースの条件と記録（ユーザー「走ったレースは格を表示するのも必要」「レースの結果やレースの出走条件とかもみたい」「ほかの馬の結果も観れると」「レース映像も見直せると」） ----
// 自分の馬の戦績の行の24番目にレースの条件（raceCond）、25番目に記録の鍵（rresKey）を足す（ライバルの行には足さない。数が多くセーブが重くなる）。
// 記録（S.rres。[鍵, 中身] の並びで古い順）は結果の表と映像に要る項目だけを、新しい RRES_MAX レースまで残す（1レース 約2〜3KB）。
// 映像は同じ記録から同じ動きになる（fxMotion はレースの id と各馬の時計・通過順で決まる）。勝負服の色は書いたときの番号のまま（表が変わると色がずれる）
const RRES_MAX = 60;
const RRES_RN = ['no', 'waku', 'nm', 'nm0', 'mine', 'hid', 'rid', 'sx', 'gel', 'age', 'w', 'inc', 'mk', 'jkNm', 'time', 'ti', 'margin', 'passTxt', 'style', 'up', 'pop', 'odds',
  'bw', 'bwd', 'tr', 'blk', 'local', 'trNm', 'owNm', 'take', 'stop', 'stopAt', 'silk', 'coat', 'qi', 'grp', 'kk', 'dk', 'pass', 'rel'];
const AGE_COND = { 2: '2歳', 3: '3歳', '3+': '3歳以上', '4+': '4歳以上' };
// レースの条件の文: 格（地方の地元のレースは出られる格と選抜・組。local.js の locCondName）・年齢と性・斤量・1着賞金
function raceCond(rc) {
  const c = rc.sg ? rc.sg : rc.loc || rc.mon ? locCondName(rc) : rc.g ? gradeText(rc) : (CLS[rc.cls] || {}).nm || '';
  return [c, (AGE_COND[rc.age] || '') + (rc.sex === 'F' ? '牝馬' : ''), rc.wt || '', rc.prize ? `1着${yen(rc.prize)}` : ''].filter(Boolean).join('・');
}
const rresKey = res => `${res.y}|${res.rc.id}`;
// 自分の馬の出たレースを記録する（applyResult の終わり。取り分 take が付いたあと）
function rresSave(res) {
  const rc = {};
  for (const [k, v] of Object.entries(res.rc)) if (v == null || typeof v !== 'object') rc[k] = v;   // 文字・数・真偽の項目だけ（番組の配列などは持たない）
  const num = v => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v;   // 時計などは1000分の1秒まで（映像の動きは時計の小数3桁で決まる）
  const R = res.runners.map(r => { const a = RRES_RN.map(k => num(r[k] ?? null)); while (a.length && a[a.length - 1] == null) a.pop(); return a; });
  const key = rresKey(res), x = { rc, v: res.venue, go: res.going, wx: res.weather, pc: res.pace, f3: res.f3, l3: res.l3, x: res.x, sp: res.spread, fo: res.fouls || [], y: res.y, m: res.m, wk: res.wk, R };
  S.rres = (S.rres || []).filter(e => e[0] !== key); S.rres.push([key, x]);
  if (S.rres.length > RRES_MAX) S.rres.splice(0, S.rres.length - RRES_MAX);
}
// 記録をレースの結果の形に戻す（showReplay にそのまま渡せる）。なければ null
function rresLoad(key) {
  const e = (S.rres || []).find(e => e[0] === key); if (!e) return null;
  const x = e[1];
  return { rc: { ...x.rc }, venue: x.v, going: x.go, weather: x.wx, pace: x.pc, f3: x.f3, l3: x.l3, x: x.x, spread: x.sp, fouls: x.fo, y: x.y, m: x.m, wk: x.wk, seen: true,
    runners: x.R.map(a => { const r = {}; RRES_RN.forEach((k, i) => { if (a[i] != null) r[k] = a[i]; }); return r; }) };
}
const rresHas = key => !!key && (S.rres || []).some(e => e[0] === key);

function applyResult(res, rep) {
  const rc = res.rc, y = ys(); let tot = 0;
  rvPromote(res);   // 名前のある馬の水準のレースを勝った・重賞で2着の名前のない馬は、ライバルになる（rivals.js。このレースから戦績・リーディング・重賞の記録に入る）
  ldRace(res);   // 騎手・調教師・馬主・生産者のリーディング（全出走馬）
  foulNotes(res, rep);
  res.runners.forEach((rn, i) => {
    if (rn.rid) { const rv = rvGet(rn.rid); if (rv) rvRecord(rv, rc, rn.stop ? null : i + 1, rn, res); return; }   // 名前のあるライバル
    if (!rn.mine) return;
    const h = S.horses[rn.hid]; if (!h) return;
    // pos: 着順（競走中止は null。着順のないものとして、賞金・収得賞金・連対は数えない）
    const pos = rn.stop ? null : i + 1, wasMaiden = h.r.w === 0;
    // 本賞金のほかのお金（出走手当・奨励金・生産者賞）。勝ち数はこのレースの前の値で見る
    const extra = ownerExtras(h, rc, pos, pos ? rn.time - res.runners[0].time : 0, rn.stop);
    if (extra) { rn.allow = extra; S.money += extra; y.allow = (y.allow || 0) + extra; rep.allow = (rep.allow || 0) + extra; }
    h.r.n++; y.n++;
    if (pos === 1) {
      h.r.w++; y.w++;
      if (rc.cls === 'op') h.r.ow = (h.r.ow || 0) + 1;   // オープン・リステッド・重賞の勝ち（オープン入りに使う）
      if (isGraded(rc)) { h.r.gw++; y.gw++; (h.gwH ||= []).push([absWeek(), rc.g, rc.sex === 'F', ageOf(h)]); }   // 重賞勝ちはG1〜G3・JpnI〜III・海外の格付けレース（リステッドは除く）。別定の加増に使う
      if (isG1(rc)) { h.r.g1++; y.g1++; h.titles.push(`${S.year} ${rc.nm}`); y.titles.push(`${h.nm}｜${rc.nm}`); log(`${h.nm}が${rc.nm}を制覇`, 'g1'); g1Hooks(h, rep); }
    } else if (pos === 2) h.r.p2++; else if (pos === 3) h.r.p3++;
    const prize = pos ? placeGross(rc, pos) : 0;
    rn.prize = prize; rn.take = Math.round(prize * ownerRate(rc, pos));   // 成績とリーディングは本賞金、所持金には取り分
    if (prize) { h.r.e += prize; y.e += prize; S.money += rn.take; tot += rn.take; }
    const narRun = rc.loc || rc.trip;   // 地方の競走（地元のレースと、番組にない地方全国交流の重賞 rc.trip。遠征 expedition.js）
    if (!narRun) leadAdd(h, rc, pos, prize);   // 父の種牡馬リーディング（地方の地元のレースと番組にない全国交流の重賞は入れない）
    h.xp = (h.xp || 0) + xpGain(rc);   // 経験（走るほど少し強くなる。遺伝しない）
    // 収得賞金（クラス分け・別定・出走馬の決め方に使う）と、前走・優先出走権の記録
    // 地方の地元のレースは、JRA の数え方（1着と、2着本賞金100万以上の2着だけ）で足す。認定馬の印も（locjra.js）。
    // 番組にない地方全国交流の重賞（rc.trip。遠征 expedition.js）も地方の競走の数え方
    const gain = pos ? (narRun ? narSkGain(rc, pos) : skGain(rc, pos, h)) : 0; h.r.sk = (h.r.sk || 0) + gain;
    if (narRun) locJraRun(h, rc, pos, rep);
    for (const r of noteRun(h, rc, pos ?? STOP_POS, { gain, wasMaiden })) rep.notes.push(`${esc(h.nm)}が${esc(r.to)}の優先出走権を獲得（${esc(r.from)}${r.pos}着）`);
    if (pos) h.hr = Math.round((0.6 * rn.PF + 0.4 * (h.hr ?? rn.PF)) * 10) / 10;   // ハンデキャッパーの見立て（中止は見ない）
    if (!narRun) rtNote(h, rc, rn, pos);   // レーティング（rating.js。オープン・重賞の4着まで、GⅠは全着順）
    if (res.going >= 1) { h.mudN = (h.mudN || 0) + 1; if (h.mudN >= 2) h.mudSeen = true; }   // 道悪を2回走ると適性が見える
    caCount(h, rc);   // コース適性は、向きの両側（左回りと右回りなど）を2回ずつ走ると見える
    h.bwL = rn.bw; h.bwV = rn.bwV;   // 馬体重（次の増減のもと）
    if (rn.jkMiss) rep.notes.push(`${esc(h.nm)}：${rn.jkMiss.want ? `${esc(rn.jkMiss.want)}騎手は${esc(rn.jkMiss.why)}のため、` : ''}${esc(rn.jkNm)}騎手が騎乗しました`);
    h.hist.unshift(histRow(rc, pos, rn, res));
    h.hist[0][23] = raceCond(rc); h.hist[0][24] = rresKey(res);   // レースの条件と記録の鍵（自分の馬の行だけ。記録は下の rresSave）
    if (h.hist.length > HIST_OWN) h.hist.length = HIST_OWN;
    // 週単位: 1走で疲労が溜まり、走らない週に8ずつ抜ける
    h.fat = clamp(fatAfter(h.fat, rc, h), 0, 100);
    if (rc.cost) { S.money -= rc.cost; y.cost += rc.cost; rep.notes.push(`${esc(h.nm)}の${esc(rc.abroad)}遠征費 ${yen(rc.cost)}`); }
    if (rn.stop) { stopNote(h, rc, rn, rep); return; }
    // レースのあとの故障（競走中止になった分を引く）
    if (rnd() < Math.max(0, injP(h) - stopP(rc, rn.risk ?? 1))) {
      const o = injDraw(h), again = (h.tdn || 0) > 0;
      if (o.kind === 'retire') rep.notes.push(retire(h, again ? '故障の再発で' : '故障で'));
      else {
        injApply(h, o);
        const back = `全治約${Math.round(o.wks / 4.3)}か月（${o.wks}週）の見込みです`, when = WEEKS[h.injW % WEEKS.length].m, yr = Math.floor(h.injW / WEEKS.length);
        rep.notes.push(o.kind === 'severe'
          ? `${esc(h.nm)}が${esc(rc.nm)}のあと${again ? '屈腱炎を再発' : '屈腱炎を発症'}。${back}（${yr}年${when}月ごろ）。復帰しても前の力に少し届かず（約${o.loss}点）、脚元に不安が残ります（故障しやすくなります）`
          : `${esc(h.nm)}が${esc(rc.nm)}のあと故障。${back}（${yr}年${when}月ごろ。元の力で戻れる見込み）`);
      }
    }
  });
  if (res.runners.some(r => r.mine)) rresSave(res);   // 戦績の表から結果と映像を見直す記録（上の rresSave）
  return tot;
}

function g1Hooks(h, rep) {
  if ((h.r.g1 === 2 || h.r.g1 === 4) && h.f.length < 2) {
    const k = STATS.map((k, i) => [k, h.g[i]]).sort((a, b) => b[1] - a[1]).map(x => x[0]).find(k => !h.f.includes(k));
    if (k) { h.f.push(k); rep.notes.push(`${esc(h.nm)}が<b>${FACT_JP[k]}因子</b>を獲得。この馬をインブリードすると仔に伝わりやすくなります`); }
  }
  if (!h.nickC) {
    h.nickC = true;
    const dam = H(h.da), a = lineOf(h.si), b = dam ? lineOf(dam.si) : 'other', key = a + '>' + b;
    S.nicks[key] = (S.nicks[key] || 0) + 1;
    if (S.nicks[key] === 2) rep.notes.push(`${esc(lineName(a))}×母父${esc(lineName(b))}が<b>自家ニックス</b>になりました（G1馬2頭）`);
  }
}
