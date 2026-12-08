// 地方の自分の馬の遠征: ほかの地区の交流重賞・地方全国交流の重賞・海外の大レース（docs/design/nar/expedition.md）。
// 選び（出走タブの「地方」）は地元のレースと同じ locOptions に入れ、走らせ方はレースの種類で分ける:
// - ほかの地区の交流重賞と海外の大レース: 番組（PROGRAM）のレース。南関東の交流重賞と同じく weekGroups の地方の枠（g.loc）で、JRA の馬・名前のあるライバルと走る
//   （地方の名前のあるライバルは、残りの地方の枠を rgPickWeek が埋める。前と同じ流れ）
// - ほかの地区の地方全国交流の重賞（js/data/expedition.js の TRIP_SRC）: 番組にないレース。tripWeek が週ごとの種の別の乱数の流れで、名前のない馬と走らせる
// - 南関東と門別の地方重賞のうち全国交流のもの（TRIP_OPEN）: その場の地元の番組のレースのまま、locWeek で
// 地方の馬がいなければ何もしない（乱数も引かない）
'use strict';

// ---- 地区 ----
// 競馬場の地区: 南関東4場 → 南関東、門別 → 北海道、ほかは所属の名前（盛岡・水沢 → 岩手、園田・姫路 → 兵庫。people.js の NAR_HOME）
const narCircOf = v => LOC_SOUTH.includes(v) ? '南関東' : v === '門別' ? '北海道' : NAR_HOME[v] || v;
// 遠征の種類: 'abroad'（海外）・'dg'（ほかの地区の交流重賞）・'zen'（ほかの地区の地方の重賞）。地区の中のレースは null。
// at は在厩の場（自分の馬は h.loc.at、名前のある地元の馬は narrival.js の nrAt）
function tripKindAt(at, rc) {
  if (!at || !rc) return null;
  if (rc.abroad) return 'abroad';
  if (!rc.nar || narCircOf(rc.venue) === locCircOf(at)) return null;
  return rc.g ? 'dg' : 'zen';
}
const tripKind = (h, rc) => h && h.loc ? tripKindAt(h.loc.at, rc) : null;
const TRIP_NAME = { abroad: '海外遠征', dg: '他地区の交流重賞', zen: '他地区の地方重賞' };

// ---- 全国交流の重賞（南関東・門別のほかの場。js/data/expedition.js の TRIP_SRC） ----
// 週は交流重賞と同じく、開催日の直前の JRA の週末からの1週（WEEKS は書き換えない。JRA の天気の輪の日を増やさない）
const TRIP = TRIP_SRC.trim().split('\n').filter(Boolean).map(line => {
  const [md, venue, nm, sg, dist, lay, dir, age, sex, prize, scope, heads] = line.split('|');
  const w = [...WEEKS].reverse().find(x => x.dates[0] <= md) || WEEKS[0];
  if (dir === 'L') LEFT_TURN.add(venue);
  return { id: 't:' + md + nm, md, venue, nm, sg, dist: +dist, lay, dir, age, sex, prize: +prize, scope: scope || '全国', heads: +heads || 12, wk: w.wk, m: w.m };
});
const TRIP_BY_ID = new Map(TRIP.map(t => [t.id, t]));
const TRIP_WEEK = WEEKS.map(w => TRIP.filter(t => t.wk === w.wk));
// レースの形（番組の交流重賞と同じ形: extra・nar。地元の番組ではない。trip の印）。1つずつ作って使い回す
const TRIP_RC = new Map();
function tripRc(t) {
  if (!t) return null;
  let rc = TRIP_RC.get(t.id);
  if (!rc) {
    rc = { ...t, sf: 'ダ', g: null, r: 0, cls: 'loc', wt: '定量', extra: true, nar: true, trip: true, field: t.heads, str: tripStr(t), cost: 0 };
    TRIP_RC.set(t.id, rc);
  }
  return rc;
}
const tripRace = id => tripRc(TRIP_BY_ID.get(id));
// 相手の強さ: 南関東の S重賞の強さ（年齢と格。LOC_SG_STR）に、開く場の地方の水準の大井との差（NAR_LOCAL の勝ち馬の水準）と、全国から来る分（TRIP_LIFT）。
// 格は地区ごとに呼び名が違うので、1着賞金が開く場の重賞の1着（NAR_LOCAL の3つ目）の何倍かで当てる（TRIP_STR_G）
const tripStr = t => {
  const blk = NAR_HOME[t.venue] || t.venue, L = NAR_LOCAL[blk] || NAR_LOCAL['大井'], g = TRIP_STR_G.find(([k]) => t.prize >= k * L[2])[1];
  return LOC_SG_STR[t.age === '2' ? 2 : t.age === '3' ? 3 : 'u'] + LOC_SG_STR.g[g] + L[0] - NAR_LOCAL['大井'][0] + TRIP_LIFT;
};
// 出られる地区（全国・北日本など）に馬の地区が入るか
const tripScopeOk = (h, scope) => !scope || scope === '全国' || (TRIP_SCOPE[scope] || []).includes(locCircOf(h.loc.at));

// ---- 出られるか ----
// 地方の重賞（全国交流）: 自分の地区の重賞と同じ物差し。2歳は1勝以上、3歳は南関東 B3 の下限以上・門別 勝ち馬、古馬は南関東 A級・門別 A級と B級
function tripZenCan(h, rc, a = ageOf(h)) {
  if (rc.sex === 'F' && h.sx !== 'F') return false;
  if (!ageFits(rc.age, a)) return false;
  if (!tripScopeOk(h, rc.scope)) return false;
  if (a === 2) return h.r.w >= 1;
  const L = h.loc;
  if (isMon(L.at)) return a === 3 && rc.age === '3' ? h.r.w >= 1 : /^[AB]/.test(L.g || '');
  if (a === 3 && rc.age === '3') return L.pts >= LOC_GRADE_THR[locHalf(mdMonth(rc.md))][3][4];
  return L.g === 'A1' || L.g === 'A2';
}
// ほかの地区の交流重賞: 地区の交流重賞と同じ物差し（locExtraCan の年齢・格。tripDgClass）に、他地区の枠の選定（tripPicked）
function tripDgClass(h, p, a = ageOf(h)) {
  if (!p || !p.nar || !p.extra || p.abroad || (p.sex === 'F' && h.sx !== 'F')) return false;
  if (narCircOf(p.venue) === locCircOf(h.loc.at)) return false;
  if (!ageFits(p.age, a)) return false;
  if (a === 2) return h.r.w >= 1;
  if (isMon(h.loc.at)) return a === 3 && p.age === '3' ? h.loc.pts > MON_THR[4] : /^A/.test(h.loc.g || '');
  if (a === 3 && p.age === '3') return h.loc.pts >= LOC_GRADE_THR[locHalf(mdMonth(p.md))][3][2];
  return h.loc.g === 'A1' || h.loc.g === 'A2';
}
const tripDgCan = (h, p, a = ageOf(h)) => tripDgClass(h, p, a) && tripPicked(h, p).ok;
// 格は届くが、他地区の枠に選ばれない見込みの今週の交流重賞（画面の知らせ）: [{ p, n, rank }]
function tripMissed(h, wk = S.week) {
  if (!locReady(h)) return [];
  const a = ageOf(h), out = [];
  for (const p of WEEK_RACES[wk]) if (p.extra && (tripDgClass(h, p, a) || (tripHomeRace(h, p) && locExtraCan(h, p, a)))) { const s = tripPicked(h, p); if (!s.ok) out.push({ p, ...s }); }   // 他地区の枠と、地元の JpnI の地方の枠
  return out;
}
// 海外の大レース: G1 は JRA の馬と同じく G1（JpnI）の勝ちか重賞2勝（実際の招待は東京大賞典・JBC・川崎記念の勝ち馬など）。
// G2・G3 は重賞（ダートグレード）の勝ちか、地区の重賞の TRIP_ABROAD_SW 勝ち（コリアカップのライトウォーリア・ディクテオン、YTN杯のユメノホノオ）
function tripAbroadCan(h, p, a = ageOf(h)) {
  if (!p || !p.abroad || (p.sex === 'F' && h.sx !== 'F') || !ageFits(p.age, a)) return false;
  if (p.g === 'G1') return h.r.g1 >= 1 || h.r.gw >= 2;
  return h.r.gw >= 1 || (h.loc.sw || 0) >= TRIP_ABROAD_SW;
}
// NAR の海外競走出走奨励金（遠征費を上限に、馬ごとに1年に1回）。対象はダートグレード・JRA 重賞の勝ち馬か、レーティング100以上
function tripNarAid(h, rc, rep) {
  const L = h.loc; if (!rc.abroad || L.aidY === S.year) return 0;
  if (!(h.r.gw >= 1 || (ratingOf(h) ?? 0) >= TRIP_NAR_AID.rt)) return 0;
  const v = Math.min(TRIP_NAR_AID.amt, rc.cost || 0); if (!v) return 0;
  L.aidY = S.year; S.money += v; ys().cost -= v;
  if (rep) rep.notes.push(`${esc(h.nm)}に地方競馬全国協会の海外競走出走奨励金 ${yen(v)}`);
  return v;
}
// ---- 海外の招待競走: 調教師の相談（ユーザー「海外は招待競走なら登録しますかと調教師から相談みたいな形にできるのが理想」「JRA の馬も招待の相談に」2026-12-07） ----
// 招待競走（TRIP_INVITE の地域: サウジ・ドバイ・香港・韓国）は、自分の馬（JRA・地方）のうち、招待される成績（tripInvCan）で、そのレースで勝ち負けに近い（TRIP_INV.floor）馬に、
// レースの TRIP_INV.lead 週前から招待の話が来て、調教師が「登録しますか」と相談する（週のレポートと出走タブ）。答えは h.tinv['年|レースの id'] に
// 'ask'（まだ）・'yes'（登録する）・'no'（見送る）で持つ（転厩しても残る）。招待競走は登録したときだけ出られる（自分では申し込めない。races.js の canEnter が tripEnterGate を見る）。
// 登録すると、JRA の馬はローテーションのその週に入れ（rotation.js の pins）、地方の馬はその週の選び（locChoice）になる（その週に自分で別のレースか休みを選ばなければ）。
// ケンタッキーダービーは、Japan Road と Euro/Mideast の道の点の招待（下の kyd…）で、同じ相談の形。招待でない海外の大レース（米国・欧州・豪州）は、前と同じく自分で選ぶ
const tripInviteRace = p => !!(p && p.abroad && TRIP_INVITE.includes(p.abroad));
const tripNeedInvite = p => tripInviteRace(p) || !!(p && p.nm === KYD.nm);
const tripInvKey = (y, p) => `${y}|${p.id}`;
// 自分の馬（id で引く）。ローテーションの先の週の候補は rotation.js の rotAs の写し（{ ...h, r }）なので、同じ物かでは見ない（写しでも招待の決まりを通し、答えは本物の馬から読む）
const tripOwn = h => (h && S && S.horses[h.id]) || null;
const tripMine = h => { const o = tripOwn(h); return !!(o && o.st === 'train'); };
// レース p の次の回の年（今週より前の週のレースは来年）
const tripRaceYear = (p, wk = S.week) => S.year + (p.wk < wk ? 1 : 0);
const tripAns = (h, key) => { const o = tripOwn(h) || h; return (o.tinv && o.tinv[key]) || null; };
// 招待される成績: 地方の馬は tripAbroadCan。JRA の馬は、G1 は G1 の勝ちか重賞2勝かレーティング TRIP_JRA_INV.rt 以上、G2・G3 は1勝以上
function tripInvCan(h, p, a = ageOf(h)) {
  if (h.loc) return tripAbroadCan(h, p, a);
  if (!p || !p.abroad || (p.sex === 'F' && h.sx !== 'F') || !ageFits(p.age, a)) return false;
  return p.g === 'G1' ? h.r.g1 >= 1 || h.r.gw >= 2 || (ratingOf(h) ?? 0) >= TRIP_JRA_INV.rt : h.r.w >= 1;
}
// 招待の強さ: そのレースでの強さ − 相手の水準 − 遠征の不利（天気は見ない。前もって見るので乱数を引かない）
const tripInvMargin = (h, p) => { const rc = raceOf(p); return effRating(h, rc) - rc.str - fieldMax(rc.field) - ovsAway(rc); };
// 相談の窓（TRIP_INV.last〜lead 週後）の招待: [{ p, y, d: 何週後, key, ans, why }]。一度相談した招待は、強さが下がっても窓の中は残す。
// 同じ日（ドバイワールドカップデーなど）の招待は1つだけ（いちばん合うレース。相談したものがあればそれ）。ケンタッキーダービーは点の招待（kydOffer）
function tripInvites(h, wk = S.week) {
  if (!tripMine(h) || isInj(h)) return [];
  const W = WEEKS.length, day = new Map();
  for (let d = TRIP_INV.last; d <= TRIP_INV.lead; d++) {
    const w = (wk + d) % W, y = S.year + Math.floor((wk + d) / W), a = ageOf(h) + (y - S.year);
    for (const p of WEEK_RACES[w]) {
      if (!tripInviteRace(p) || !tripInvCan(h, p, a)) continue;
      const key = tripInvKey(y, p), ans = tripAns(h, key), m = tripInvMargin(h, p);
      if (!ans && m < TRIP_INV.floor) continue;
      const k = y + p.md, o = day.get(k), v = (ans ? 1000 : 0) + m;
      if (!o || v > o.v) day.set(k, { p, y, d, key, ans, v, why: '' });
    }
  }
  const out = [...day.values()].map(({ v, ...x }) => x), kd = kydOffer(h, wk);
  if (kd) out.push(kd);
  return out;
}
// 相談に答える（ui の「登録する」「見送る」）。JRA の馬はローテーションのその週に入れる（見送ればその週の予定から外す）。前の年より古い答えは消す
function tripAnswer(h, key, v) {
  if (!h) return;
  const ans = v === 'yes' ? 'yes' : 'no';
  h.tinv ||= {}; h.tinv[key] = ans;
  for (const k of Object.keys(h.tinv)) if (+k.split('|')[0] < S.year - 1) delete h.tinv[k];
  const [y, id] = [+key.split('|')[0], key.slice(key.indexOf('|') + 1)], p = PROGRAM_BY_ID.get(id);
  if (!p || h.loc || typeof rotOf !== 'function') return;
  const w = raceAbsWeek(p, y), rot = rotOf(h);
  if (ans === 'yes') rot.pins[w] = p.id; else if (rot.pins[w] === p.id) delete rot.pins[w];
  if (w === absWeek() && !cardNow()) { if (ans === 'yes') S.entries[h.id] = p.id; else if (S.entries[h.id] === p.id) delete S.entries[h.id]; }
  if (typeof rotRefresh === 'function') rotRefresh(h);
}
// 画面の「登録する」「見送る」（main.js の ACT.tripinv。JRA の馬は出走タブの「出走登録」、地方の馬は「地方」）: 自分の現役馬なら答える。答えた馬か null
function tripInvPress(id, key, v) {
  const h = S && S.horses[id]; if (!h || !tripMine(h) || !key) return null;
  tripAnswer(h, key, v);
  return h;
}
// 登録した招待競走か（レースの次の回）
const tripAccepted = (h, p) => tripAns(h, tripInvKey(tripRaceYear(p), p)) === 'yes';
// canEnter（races.js）から: 招待のいる海外の大レースに出られるか。null は招待の決まりのないレース（前の決まりのまま）
function tripEnterGate(h, p, a = ageOf(h)) {
  if (!p || !p.abroad) return null;
  if (p.nm === KYD.nm) return kydCan(h, tripRaceYear(p));
  if (tripMine(h) && tripInviteRace(p)) return tripAccepted(h, p) && tripInvCan(h, p, a);
  return null;
}
// 今週の、登録した招待競走（地方の馬の locChoice。なければ null）
function tripInvited(h, wk = S.week) {
  if (!h.tinv) return null;
  for (const p of WEEK_RACES[wk]) if (tripNeedInvite(p) && h.tinv[tripInvKey(S.year, p)] === 'yes' && tripEnterGate(h, p)) return raceOf(p);
  return null;
}
// 週の終わり（nextWeek。週を進めたあと）: 新しく届いた招待を、調教師の相談として週のレポートに（自分の現役馬。自分の馬がいなければ何もしない）
function tripConsult(rep) {
  for (const h of mine()) {
    if (h.st !== 'train') continue;
    for (const x of tripInvites(h)) {
      if (x.ans) continue;
      (h.tinv ||= {})[x.key] = 'ask';
      const tr = h.loc ? `${h.loc.tr}調教師（${h.loc.at}）` : `${(ensureTrainer(h) || {}).ab || ''}調教師`;
      rep.notes.push(`${esc(tr)}から相談: 「${esc(h.nm)}に${esc(x.p.nm)}（${mdLabel(x.p.md)}・${esc(x.p.venue)}・海外${gradeLabel(x.p.g)}）の招待が届きました${x.why ? `（${esc(x.why)}）` : ''}。登録しますか？」 出走タブの${h.loc ? '「地方」' : '「出走登録」'}で答えられます（遠征費 ${yen(x.p.cost || 0)}）`);
    }
  }
}
// 自動プレイ（tools/sim/balance.js）の答え: 勝ち負けの見込みが TRIP_INV.auto 以上で、遠征費を払えるなら登録する
function tripAutoAnswer(h) {
  for (const x of tripInvites(h)) if (x.ans === 'ask' || !x.ans) tripAnswer(h, x.key, tripInvMargin(h, x.p) >= TRIP_INV.auto && S.money > (x.p.cost || 0) * 2 ? 'yes' : 'no');
}

// ---- ケンタッキーダービーへの道（調べ C の1章。ユーザーの決め「自分の馬もライバルも点で」） ----
// 点は戦績の行（h.hist）から数える（自分の馬・JRA と地方のライバル・海外のライバル。どれも同じ形の行）。年 y のダービーの点は、y−1 年のカトレアS・全日本2歳優駿と、y 年のほかのレース
function kydPts(h, y, tab) {
  let s = 0;
  for (const r of h.hist || []) {
    const t = tab[r[2]]; if (!t || r[0] !== (KYD.prev[r[2]] ? y - 1 : y)) continue;
    const pos = +r[4]; if (pos >= 1 && pos <= 5) s += t[pos - 1];
  }
  return s;
}
// 年 y の道ごとの順位表: [{ h, pts }]（点の多い順、同じなら生涯獲得賞金の多い順）。Japan Road は日本の馬（自分の馬・JRA と地方のライバル）、Euro/Mideast は米国の馬を除くみな
const KYD_LIST = new Map();
function kydList(y, road) {
  const key = `${S.seed || 1}|${absWeek()}|${y}|${road}`;
  if (KYD_LIST.has(key)) return KYD_LIST.get(key);
  const tab = road === 'japan' ? KYD_JAPAN : KYD_EM, out = [];
  const pool = [...mine().filter(h => h.st === 'train'), ...(S.rv ? rgActive().concat(rvJra().filter(h => h.st === 'train')) : [])];
  for (const h of pool) {
    if (h.by !== y - 3 || (road === 'japan' ? h.rg && h.rg !== 'nar' : h.rg === 'us')) continue;
    const pts = kydPts(h, y, tab); if (pts > 0) out.push({ h, pts });
  }
  out.sort((a, b) => b.pts - a.pts || (b.h.r.e || 0) - (a.h.r.e || 0) || (a.h.id < b.h.id ? -1 : 1));
  if (KYD_LIST.size > 40) KYD_LIST.clear();
  KYD_LIST.set(key, out);
  return out;
}
// 招待を受けるか: 自分の馬は相談の答え（'yes' で受ける。'ask'・答えなしは pend。final（ダービーの週の決め）では pend は見送り）、ライバルは故障していなければ受ける。
// 登録した自分の馬も、ダービーの週まで故障が続くなら見送りとして下の馬に回す（いつの週に見ても同じ。ダービーの前に治る短い休み〈競走中止のあとなど〉は枠と登録を残す。
// 前は故障中ならダービーの週でなくても外したので、週替わりの rotTidy がローテーションの登録を消し、治っても戻らなかった）
function kydTakes(h, key, final) {
  const o = tripOwn(h);
  if (o) {
    const a = tripAns(o, key), p = kydP(), out = !!o.injW && !!p && o.injW > raceAbsWeek(p, +key.split('|')[0]);
    return a === 'yes' && o.st === 'train' && !out ? 'yes' : a === 'no' || final || o.st !== 'train' || isInj(o) ? 'no' : 'pend';
  }
  // 名前のある地方のライバルは行かない（地方所属のまま Japan Road の招待で行った例はない。ライバルの地方の馬は海外へ申し込む仕組みもない）
  return h.st === 'train' && !isInj(h) && h.rg !== 'nar' ? 'yes' : 'no';
}
// 道ごとに上から KYD.down 位まで繰り下げて、招待の数まで受ける馬: { take: 受けた馬, pend: 答えを待つ自分の馬（招待の枠を取っておく） }。
// final: ダービーに出る馬の決め（答えのない自分の馬は見送りとして、下の馬に回る）
function kydRoad(y, road, final = true) {
  const n = road === 'japan' ? KYD.japan : KYD.em, key = tripInvKey(y, { id: kydP().id }), take = [], pend = [];
  for (const { h } of kydList(y, road).slice(0, KYD.down)) {
    if (take.length + pend.length >= n) break;
    const t = kydTakes(h, key, final);
    if (t === 'yes') take.push(h); else if (t === 'pend') pend.push(h);
  }
  return { take, pend };
}
const kydP = () => PROGRAM.find(p => p.nm === KYD.nm);
// 年 y のダービーに出られるか（招待を受けた馬）
const kydCan = (h, y) => !!h && ['japan', 'em'].some(r => kydRoad(y, r).take.some(x => x.id === h.id));   // id で比べる（ローテーションの写しでも）
// 自分の馬への招待の相談（点が出そろった週から、ダービーの前の週まで）: { p, y, d, key, ans, why } か null
function kydOffer(h, wk = S.week) {
  const p = kydP(); if (!p) return null;
  const last = Math.max(...PROGRAM.filter(q => KYD_JAPAN[q.nm] && !KYD.prev[q.nm] || KYD_EM[q.nm]).map(q => q.wk));
  if (wk <= last || wk >= p.wk) return null;
  const y = S.year, key = tripInvKey(y, p);
  for (const road of ['japan', 'em']) {
    const R = kydRoad(y, road, false);
    if (R.take.some(x => x.id === h.id) || R.pend.some(x => x.id === h.id)) {
      const e = kydList(y, road).find(x => x.h.id === h.id);
      return { p, y, d: p.wk - wk, key, ans: tripAns(h, key), why: `${road === 'japan' ? 'Japan Road' : 'Euro/Mideast の道'} ${kydList(y, road).indexOf(e) + 1}位・${e.pts}点` };
    }
  }
  return null;
}

// ---- 地方の枠の選定（他地区の枠と、地元の JpnI・GI の地方の枠） ----
// 交流重賞の地方の枠は主催者の選定委員会が、優先出走権 → 賞金の順で選ぶ（調べ A の1-3、C の2章）。
// 他地区の枠（TRIP_DG_SLOTS）: 申し込んだ他地区の馬と比べる（ユーザーの決め「選定を入れる」）。
// 地元の地方の枠（地元の JpnI・GI。三冠を含む。TRIP_HOME_G）: 頭数 − JRA の枠 − 他地区の枠を、地元の馬と比べる（ユーザーの決め「地元にも地方の枠の選定を」）。
// ほかに申し込むのは名前のある地方のライバル（他地区の枠は主催の地区の外、地元の枠は主催の地区の馬）で、そのレースに出られる馬（年齢・牝馬限定・故障していない・走り始めている）。
// 申し込むかは、そのレースでの強さが相手の水準（基準値 ＋ 頭数ごとの上積み）に近いほど多く（TRIP_APPLY・TRIP_APPLY_HOME）、年・レース・馬で決まる（hashU。乱数を引かない）。
// 実績は本賞金（3歳のレースは地方の本賞金。三冠の地方の馬は「地方所属時の総収得賞金の順」で、JRA の賞金は数えない）。週の中は同じ（週ごとに数え直す）
const TRIP_PICK = new Map();
const tripClear = () => { TRIP_PICK.clear(); TRIP_RC.clear(); KYD_LIST.clear(); if (typeof GDJ_RV === 'object') GDJ_RV.clear(); if (S) jbcApply(S.year); };   // jbcApply: その年の JBC の開催地（下）
// 実績（万円）: 3歳のレースは地方の本賞金（自分の地方の馬は h.loc.r[4]。ライバルはみな地方の馬なので h.r.e）、ほかは本賞金
const tripMerit = (h, p) => Math.round(p.age === '3' && h.loc ? h.loc.r[4] || 0 : h.r.e || 0);
function tripApplicants(p, home = false) {
  const key = `${S.seed || 1}|${absWeek()}|${p.id}|${home ? 'h' : 'a'}`;
  let list = TRIP_PICK.get(key);
  if (list) return list;
  const host = narCircOf(p.venue), rc = raceOf(p), bar = rc.str + fieldMax(rc.field), A = home ? TRIP_APPLY_HOME : TRIP_APPLY, y = S.year;
  list = [];
  if (S.rv) for (const r of rgActive('nar')) {
    const a = ageOf(r);
    if ((narCircOf(trackOf(r)) === host) !== home || isInj(r) || (p.sex === 'F' && r.sx !== 'F') || !ageFits(p.age, a) || (a === 2 && S.month < 6)) continue;
    if (nrCirc(r) && !nrExtraOk(r, p, a)) continue;   // 南関東と門別の名前のある地元の馬は、地元の格の決まり（古馬は A級など。narrival.js。world.js の rgRank と同じ）
    const pr = Math.min(A.max, A.top * Math.exp((effRating(r, rc) - bar - A.at) / A.w));
    if (hashU(S.seed || 1, home ? 'triphm' : 'tripap', y, p.id, r.id) < pr) list.push({ pri: tripRivalPri(r, p, y) ? 1 : 0, e: tripMerit(r, p) });
  }
  if (home) {   // 地元の枠の残りは名前のない地元の馬（TRIP_HOME_FILL）。前哨戦の優先出走権のうち、自分の馬と名前のあるライバルの持たない分を持つ
    const F = TRIP_HOME_FILL, n = Math.round(tripHomeSlots(p) * F.over) - list.length, med = p.prize * F.k[p.age === '2' ? 2 : p.age === '3' ? 3 : 'u'];
    const rights = TRIP_PRI.filter(r => r[1] === p.nm).reduce((s, r) => s + r[2], 0), held = list.filter(x => x.pri).length + locHorses().filter(h => tripHasPri(h, p)).length;
    let pri = Math.max(0, Math.round(rights * F.take) - held);
    for (let i = 0; i < n; i++) {
      const u1 = Math.max(1e-9, hashU(S.seed || 1, 'triphf', y, p.id, i, 1)), u2 = hashU(S.seed || 1, 'triphf', y, p.id, i, 2), z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      list.push({ pri: pri-- > 0 ? 1 : 0, e: Math.round(med * Math.exp(F.sd * z)), fill: true });
    }
  }
  list.sort((a, b) => b.pri - a.pri || b.e - a.e);
  if (TRIP_PICK.size > 400) TRIP_PICK.clear();
  TRIP_PICK.set(key, list);
  return list;
}
// よその地区の名前のある地方馬が、南関東・門別の全国交流の重賞（TRIP_OPEN）に来る（narrival.js の nrWeek から。地元の名前のある馬より先に、他地区の枠 TRIP_OPEN_SLOTS まで）。
// 申し込みは他地区の交流重賞と同じ式（TRIP_APPLY。強さが相手の水準に近いほど申し込みやすい）で、馬・レース・年から決まるくじ（hashU。本の乱数を引かない）。並びは実績（本賞金）の順。
// 南関東と門別の名前のある馬どうし（門別の馬が南関東の重賞へ）もここ（地元の番組の決まり locCan は地区の中だけ）
function tripInbound(x, used, raced) {
  const rc = x.rc, scope = rc.sg && TRIP_OPEN[rc.nm]; if (!scope || !S.rv) return;
  // 他地区の枠の数は、自分の地方の馬がこのレースへ遠征するかによらない（遠征する回は、その分だけ枠を越える）。前は自分の馬の分だけ減らしたので、外れた馬が
  // world.js の rgWeek で本の乱数を引き、遠征する・休むで JRA の結果まで変わった
  const host = narCircOf(rc.venue);
  const n = Math.min(rc.heads - x.hs.length, TRIP_OPEN_SLOTS[host] ?? TRIP_OPEN_SLOTS.def); if (n <= 0) return;
  for (const r of tripInboundApps(rc, used, raced).slice(0, n)) { x.hs.push(r); used.add(r); }
}
// 南関東・門別の全国交流の重賞 rc に申し込むよその地区の名前のある地方馬（実績の順）
function tripInboundApps(rc, used = new Set(), raced = new Set()) {
  const scope = rc.sg && TRIP_OPEN[rc.nm]; if (!scope || !S.rv) return [];
  const host = narCircOf(rc.venue);
  const bar = rc.str + fieldMax(rc.field), A = TRIP_APPLY, apps = [];
  for (const r of rgActive('nar')) {
    const c = narCircOf(trackOf(r)); if (c === host || used.has(r) || raced.has(r.id) || isInj(r) || r.fat > REST_FAT) continue;
    if (scope !== '全国' && !(TRIP_SCOPE[scope] || []).includes(c)) continue;
    const a = ageOf(r); if ((rc.sex === 'F' && r.sx !== 'F') || !ageFits(rc.age, a) || (a === 2 && S.month < 6) || (nrCirc(r) && !nrExtraOk(r, rc, a))) continue;
    if (hashU(S.seed || 1, 'tripin', S.year, rc.id, r.id) < Math.min(A.max, A.top * Math.exp((effRating(r, rc) - bar - A.at) / A.w))) apps.push(r);
  }
  apps.sort((p, q) => (q.r.e || 0) - (p.r.e || 0) || (p.id < q.id ? -1 : 1));
  return apps;
}
const tripSlots = p =>(/^JBC(クラシック|スプリント|レディスクラシック)$/.test(p.nm) ? TRIP_DG_SLOTS.JBC[p.venue] : null) ?? TRIP_DG_SLOTS[narCircOf(p.venue)] ?? TRIP_DG_SLOTS.def;   // JBC は開催地ごと（金沢の年は地方の7頭がみな他地区）
// 地元の地方の枠の数: 頭数 − JRA の枠 − 他地区の枠（他地区から申し込む名前のある馬が少なければ、余った分は地元へ）
const tripHomeSlots = p => Math.max(1, raceOf(p).field - (p.slots || NAR_SLOTS) - Math.min(tripSlots(p), tripApplicants(p, false).length));
// 地元の地方の枠の選定をするレースか（自分の地区の JpnI・GI）
const tripHomeRace = (h, p) => !!(p && p.nar && p.extra && !p.abroad && TRIP_HOME_G.includes(p.g) && h.loc && narCircOf(p.venue) === locCircOf(h.loc.at));
// { ok, n: 枠, rank: 並び（1から）, apps: ほかの申し込み, pri: 優先出走権があるか, home: 地元の枠か }
// おまかせの自分の馬 o が今週 p を走るか（locChoice。招待・出馬表・おまかせの選び）。その中の枠の選定（tripPicked）は、自分で選んだ馬と出馬表の馬だけを数える
// （おまかせの馬どうしで locChoice を呼び合って回り込まないように。おまかせの馬の選びは、ほかのおまかせの馬を数えずに決まる）
let TRIP_AUTO_IN = 0;
function tripAutoGoes(o, p) {
  if (TRIP_AUTO_IN) return false;
  TRIP_AUTO_IN++;
  try { const c = locChoice(o); return !!c && c.id === p.id; } finally { TRIP_AUTO_IN--; }
}
function tripPicked(h, p) {
  const home = tripHomeRace(h, p), apps = tripApplicants(p, home), n = home ? tripHomeSlots(p) : tripSlots(p), pri = tripHasPri(h, p) ? 1 : 0, e = tripMerit(h, p);
  const above = x => x.pri > pri || (x.pri === pri && x.e > e);
  // 自分のほかの地方の馬も同じ枠に申し込む（同じ枠に枠より多く入らないように）: 同じ枠のレースに出られて、今週このレースを自分で選んだ馬・出馬表に入った馬と、
  // おまかせの選びがこのレースになる馬（tripAutoGoes）。並びが同じなら id の順。おまかせで別のレースへ行く馬は数えない（前は数えて、下の馬を締め出し枠が空いた）
  const own = locHorses().filter(o => o.id !== h.id && locReady(o) && (home ? tripHomeRace(o, p) && locExtraCan(o, p) : tripDgClass(o, p)) && (locSel(o) === p.id || locCardRid(o) === p.id || (!locSel(o) && tripAutoGoes(o, p))))
    .map(o => ({ pri: tripHasPri(o, p) ? 1 : 0, e: tripMerit(o, p), id: o.id })).filter(x => above(x) || (x.pri === pri && x.e === e && x.id < h.id));
  const rank = apps.filter(above).length + own.length + 1;
  return { ok: rank <= n, n, rank, apps: apps.length, pri: !!pri, home };
}

// ---- 地方の優先出走権（TRIP_PRI） ----
// 本番の年: 本番の日付が前哨戦より前なら次の年
const tripPriYear = (from, to, y) => { const a = PROGRAM.find(p => p.nm === to), f = PROGRAM.find(p => p.nm === from) || LOC_SG.find(s => s.nm === from); return a && f && a.md < f.md ? y + 1 : y; };
// 出走馬 r（res.runners の1頭）が数え方 how の馬か: nar ＝ 地方所属（自分の地方の馬・名前のある地方のライバル・地元のその場の馬）、south ＝ 南関東の馬
function tripPriCounts(r, how) {
  const h = r.hid ? S.horses[r.hid] : r.rid ? rvGet(r.rid) : null;
  if (how === 'south') return h ? (h.loc ? LOC_SOUTH.includes(h.loc.at) : h.rg === 'nar' && NAR_SOUTH.has(h.blk)) : !!r.local && LOC_SOUTH.includes(r.blk);
  return h ? !!h.loc || h.rg === 'nar' : !!r.local;
}
// 自分の地方の馬が走ったあと（locAfter から）: 前哨戦の着順で本番への権利を h.loc.pri に（[本番の名前, 年]。年の古いものは消す）
function tripPriNote(res, h, pos, rep) {
  const rc = res.rc, L = h.loc; if (!pos || !L) return;
  for (const [from, to, k, how, cap] of TRIP_PRI) {
    if (from !== rc.nm || (how === 'south' && !LOC_SOUTH.includes(L.at)) || (how === 'away' && narCircOf(rc.venue) === locCircOf(L.at))) continue;
    if (cap && pos > cap) continue;   // 着順の上限（浦和記念は5着以内の南関東の馬の上位2頭）
    let rank = pos;
    if (how === 'nar' || how === 'south') { rank = 1; for (let j = 0; j < pos - 1; j++) if (tripPriCounts(res.runners[j], how)) rank++; }
    if (rank > k) continue;
    const y = tripPriYear(from, to, S.year);
    L.pri = (L.pri || []).filter(([, yy]) => yy >= S.year);
    if (!L.pri.some(([t, yy]) => t === to && yy === y)) { L.pri.push([to, y]); if (rep) rep.notes.push(`${esc(h.nm)}が${esc(to)}の優先出走権を獲得（${esc(from)}${how === 'nar' ? `・地方の馬の${rank}番目` : how === 'south' ? `・南関東の馬の${rank}番目` : how === 'away' ? '・他地区の地方の馬' : ''}${pos}着）`); }
  }
}
const tripHasPri = (h, p) => !!(h.loc && h.loc.pri && h.loc.pri.some(([t, y]) => t === p.nm && y === S.year));
// 名前のある地方のライバルの権利（戦績の行から。地方の馬の中の順位は分からないので、着順で見る）
function tripRivalPri(r, p, y) {
  for (const [from, to, k, how] of TRIP_PRI) {
    if (to !== p.nm || (how === 'south' && !NAR_SOUTH.has(r.blk))) continue;
    if (how === 'away' && narCircOf(trackOf(r)) === narCircOf((PROGRAM.find(q => q.nm === from) || {}).venue)) continue;
    const fy = tripPriYear(from, to, y) === y ? y : y - 1;
    if ((r.hist || []).some(row => row[2] === from && row[0] === fy && +row[4] >= 1 && +row[4] <= k)) return true;
  }
  return false;
}

// ---- 今週出られる遠征のレース（locOptions が地元のレースのあとに足す） ----
// 出馬投票のあとは、出馬表のレースには入れない（出走馬が決まっている）
function tripOptions(h, wk = S.week) {
  const a = ageOf(h), out = [], card = cardNow(), shut = card ? new Set(card.races.map(c => c.rid)) : null, home = locCircOf(h.loc.at);
  for (const p of WEEK_RACES[wk]) {
    if (!p.extra || (shut && shut.has(p.id))) continue;
    // 海外の招待競走は、相談で登録したものだけ
    const ok = !p.abroad ? tripDgCan(h, p, a) || tripHomeLoose(h, p, a) : tripEnterGate(h, p, a) ?? tripAbroadCan(h, p, a);   // 招待のいるレースは登録したときだけ（tripEnterGate）
    if (ok) out.push(raceOf(p));
  }
  // 南関東・門別の地方重賞のうち全国交流のもの（ほかの地区の馬として。その場の地元の番組のレース）
  for (const d of LOC_WEEK[wk]) {
    if (locCircOf(d.venue) === home) continue;
    for (const rc of locProgram(d)) if (rc.sg && TRIP_OPEN[rc.nm] && tripZenCan(h, { ...rc, scope: TRIP_OPEN[rc.nm] }, a)) out.push(rc);
  }
  for (const t of TRIP_WEEK[wk]) { const rc = tripRc(t); if (narCircOf(t.venue) !== home && tripZenCan(h, rc, a)) out.push(rc); }
  return out;
}
// 地元の地区の交流重賞のうち、地元の開催日に入っていないもの（年替わりの JBC が地元の開催のない日に来たとき。locOptions は開催日の dx から選ぶので）
function tripHomeLoose(h, p, a = ageOf(h)) {
  if (!p.nar || !p.extra || p.abroad || narCircOf(p.venue) !== locCircOf(h.loc.at)) return false;
  const d = LOC_DAY.get(p.venue + p.md); if (d && d.dx.includes(p.id)) return false;
  return locExtraCan(h, p, a) && (!tripHomeRace(h, p) || tripPicked(h, p).ok);
}
// おまかせで選ぶか（海外は自分で選んだときだけ）
const tripAuto = (h, rc) => tripKind(h, rc) !== 'abroad';

// ---- お金 ----
// 輸送費（往復の目安）と主催者の補助（他地区の馬への上限）: { haul, aid, net }。海外は遠征費（races.js の expeditionCost）で別
function tripHaul(h, rc) {
  const from = locCircOf(h.loc.at), to = narCircOf(rc.venue), haul = (TRIP_HAUL[from] && TRIP_HAUL[from][to]) ?? TRIP_HAUL.def;
  const A = TRIP_AID[rc.venue] || TRIP_AID.def, aid = Math.min(haul, A[from] ?? A.def ?? 0);
  return { haul, aid, net: Math.max(0, haul - aid) };
}
// 他地区の馬の出走手当（主催の場の額）と、交流重賞の他地区の馬への特別の奨励金（TRIP_DG_ADD）。
// 川崎在厩の馬は、どこの交流重賞でもダートグレードの付加（local.js の locDgPay と同じ）
function tripStartPay(h, rc) {
  const S0 = TRIP_START[rc.g ? 'dg' : 'zen'], base = S0[rc.venue] ?? (rc.g ? narStart(rc) : TRIP_START_DEF);
  const T = !isMon(h.loc.at) && LOC_TRACK[h.loc.at], X = rc.g && TRIP_DG_ADD[rc.venue];
  const add = X && !(X.not || []).includes(rc.nm) && (!X.rt || (ratingOf(h) ?? 0) >= X.rt) ? (isG1(rc) && X.g1 != null ? X.g1 : X.def) : 0;
  return base + add + (rc.g && T && T.dg && h.loc.at !== '大井' ? T.dg : 0);
}
// 輸送費を払う（走ったあと。locAfter から）。補助を引いて残る分だけ所持金から
function tripCharge(h, rc, rep) {
  const t = tripHaul(h, rc); if (!t.haul) return;
  if (t.net) { S.money -= t.net; ys().cost += t.net; }
  if (rep) rep.notes.push(`${esc(h.nm)}の${esc(rc.venue)}への輸送費 ${yen(t.haul)}（主催者の補助 ${yen(t.aid)}${t.net ? `・負担 ${yen(t.net)}` : '・負担なし'}）`);
}

// ---- 格付けの点（1〜5着） ----
// 南関東（ポイント）: 地方主催のダートグレードは表のポイント（LOC_GPTS）、ほかの地区の地方の競走は1〜5着の本賞金を1万で割った値（公式 Q&A）、海外は TRIP_ABROAD_PT の割合。
// 門別（番組賞金）: 他場で得た本賞金を表3の割合で（JRA・海外と地方で別の表。帯ごとに上限）。
// 名前のある地元の馬（narrival.js の nrPts）も、ほかの地区のレースはこの決まりで（tripPtsAt。場で決める locPts だと、門別の馬が大井の交流重賞で南関東のポイントを番組賞金に足していた）
function tripPtsAt(at, rc, pos, gross) {
  if (!pos || pos > 5) return 0;
  const k = tripKindAt(at, rc);
  if (isMon(at)) {
    const T = k === 'abroad' ? MON_AWAY.jra : MON_AWAY.nar, b = T.find(([lo]) => gross >= lo) || T[T.length - 1];
    return Math.round(Math.min(gross * b[1], b[2] ?? Infinity));
  }
  if (k === 'dg') {
    const tab = LOC_GPTS[rc.age === '2' ? 2 : rc.age === '3' ? 3 : 'u'];
    return Math.round((tab[rc.g] ?? tab[rc.g === 'G1' ? 'Jpn1' : 'Jpn3'] ?? 0) * LOC_GSPLIT[pos - 1]);
  }
  if (k === 'abroad') return Math.round(gross * TRIP_ABROAD_PT);
  return Math.round(gross);
}
const tripPts = (h, rc, pos, a, gross) => tripPtsAt(h.loc.at, rc, pos, gross);

// ---- おまかせの見込み（local.js の locScore から） ----
// 勝ち負けの見込みの期待値 ＋ 出走手当 − 輸送費の負担。番組のレース（交流重賞・海外）は申し込む予定の JRA のライバルも見る（海外は遠征費も引く）
function tripScore(h, rc, k = tripKind(h, rc)) {
  const x = rc.loc ? locRaceFor(rc, [h]) : rc;
  const ev = rc.trip || rc.loc ? evAt(x, effRating(h, x) + dayAdj(h, x) - x.str - fieldMax(x.field)) : evOf(h, rc).ev;
  if (k === 'abroad') return ev;
  return ev + (rc.loc ? locStartPay(h, rc) : tripStartPay(h, rc)) - tripHaul(h, rc).net;
}

// ---- 週ごと（nextWeek。locWeek の前）: 番組にない全国交流の重賞を走らせる ----
// 週の種の別の乱数の流れ（subRng）で走らせるので、JRA・交流重賞・ライバルの結果は、地方の馬が遠征しても休んでも変わらない
function tripWeek(rep, raced) {
  const hs = locHorses(); if (!hs.length) return;
  const plan = new Map();
  for (const h of hs) {
    if (raced.has(h.id)) continue;
    const rc = locChoice(h); if (!rc || !rc.trip) continue;
    if (!plan.has(rc.id)) plan.set(rc.id, { rc, hs: [] });
    plan.get(rc.id).hs.push(h);
  }
  if (!plan.size) return;
  const list = [...plan.values()].sort((a, b) => a.rc.md.localeCompare(b.rc.md) || a.rc.nm.localeCompare(b.rc.nm));
  subRng(`${S.seed || 1}|trip|${S.year}|${S.week}`, () => {
    locWeather([...new Map(list.map(x => [x.rc.venue + x.rc.md, { venue: x.rc.venue, md: x.rc.md }])).values()]);
    for (const { rc, hs: g } of list) {
      const res = simulate(rc, g);
      rep.prize += applyResult(res, rep);
      locAfter(res, rep);
      rep.races.push(res);
      for (const h of g) raced.add(h.id);
    }
  });
}

// ---- 画面の1行の説明（ui/local.js のレースの選び） ----
function tripNote(h, rc) {
  const k = tripKind(h, rc); if (!k) return '';
  if (k === 'abroad') return `${TRIP_NAME[k]}（遠征費 ${yen(rc.cost || 0)}）`;
  const t = tripHaul(h, rc);
  return `${TRIP_NAME[k]}（輸送費 ${yen(t.haul)}・補助 ${yen(t.aid)}）`;
}

// ---- JBC の開催地の年替わり（もとのセッションの調べ・調べ D） ----
// JBC クラシック・スプリント・レディスクラシックは毎年開催地が変わり、距離も場で変わる（JBC2歳優駿は毎年門別で変えない）。番組（PROGRAM）の3つのレースの場・距離を
// その年の開催地にする（年が替わったとき season.js と、ゲームを読み込んだとき・始めたとき tripClear から）。レースの id は月日と名前なので変わらない。
// 地元の開催日にその日があれば、交流重賞の印（dx）を移す（R の数も）。地元の開催のない日なら、地元の馬は tripHomeLoose で選べる
const JBC_RACES = [['JBCクラシック', 'c'], ['JBCスプリント', 's'], ['JBCレディスクラシック', 'l']];
const jbcHost = y => JBC_HOST[y] || JBC_CYCLE[(((y - JBC_CYCLE_FROM) % JBC_CYCLE.length) + JBC_CYCLE.length) % JBC_CYCLE.length];
function jbcApply(y = S && S.year) {
  if (!y || typeof JBC_HOST !== 'object') return;
  const host = jbcHost(y), C = JBC_COURSE[host]; if (!C) return;
  let moved = false;
  for (const [nm, k] of JBC_RACES) {
    const p = PROGRAM.find(q => q.extra && q.nm === nm); if (!p || !C[k]) continue;
    const [dist, lay, dir] = C[k], cd = COURSE_DATA[host] && COURSE_DATA[host].d;
    const L = lay || (cd && (cd['ダ' + dist + '内'] || cd['ダ' + dist + '外']) ? '内' : '');
    const heads = C.n || p.heads;   // 頭数はその場のフルゲート（地元の地方の枠のもと）
    if (p.venue === host && p.dist === dist && p.lay === L && p.heads === heads) continue;
    const old = p.venue, d0 = old !== host && LOC_DAY.get(old + p.md);
    if (d0 && d0.dx.includes(p.id)) { d0.dx = d0.dx.filter(id => id !== p.id); d0.rn++; }
    Object.assign(p, { venue: host, dist, lay: L, dir, heads }); RACE_OF.delete(p);
    if (dir === 'L') LEFT_TURN.add(host);
    const d1 = LOC_DAY.get(host + p.md); if (d1 && !d1.dx.includes(p.id)) { d1.dx.push(p.id); d1.rn = Math.max(1, d1.rn - 1); }
    const w = WEEKS[p.wk];
    if (w) { if (!WEEK_RACES[p.wk].some(q => q.venue === old)) w.venues = w.venues.filter(v => v !== old); if (!w.venues.includes(host)) w.venues.push(host); }
    moved = true;
  }
  if (moved) { TRIP_PICK.clear(); LOC_PROG.clear(); }
}

// ---- グランダム・ジャパン（地方の牝馬のシリーズ。調べ D の1章。もとのセッションから「足して」） ----
// 自分の馬と名前のある地方のライバルの牝馬の点を、戦績の行（名前・着順・場）から数える。最終戦の地方の上位3頭の上乗せ（3歳と古馬）は、
// 自分の地方の馬は走ったときに地方の馬の中の順位を覚え（h.loc.gdj）、ライバルは着順で見る。最終戦の週の終わりに、資格のある馬（そのシーズンに2戦以上・
// 3着以内1回以上・最後に出たとき地方所属）で順位を付け、自分の馬が3位以内ならボーナスの馬主の分（9割）。同点は 最終戦に出た馬 → 最終戦の着順 → ほかの競走の最上位、
// それでも並べばその順位までのボーナスを頭数で分ける。自分の地方の馬がいなければ何もしない（乱数も引かない）
const GDJ_BY = (() => { const m = new Map(); for (const [k, s] of Object.entries(GDJ)) for (const [nm, st] of s.races) m.set(nm, { k, st }); return m; })();
const gdjArea = c => GDJ_AREA[c] || c;
// 戦績の行の対象競走: 名前（ライバルの略した名前は GDJ_ALIAS で正式な名前に）と、地方の場の行だけ（JRA の桜花賞〈阪神〉は浦和の桜花賞と同じ名前）。{ nm, k, st } か null
const gdjNarVenue = v => !v || NAR_HOME[v] != null || Object.values(NAR_TRACK_OF).includes(v);
function gdjRow(row) {
  const nm = GDJ_ALIAS[row[2]] || row[2], r = GDJ_BY.get(nm);
  return r && gdjNarVenue(row[19]) ? { nm, ...r } : null;
}
// 行の点（中止・取消は0）。星2 の全国交流は、走った場の地区が馬の地区と同じなら自地区の表
function gdjRowPts(row, circ) {
  const r = gdjRow(row); if (!r) return 0;
  const T = r.st === 3 ? GDJ_PTS.s3 : r.st === 1 ? GDJ_PTS.s1 : circ && gdjArea(narCircOf(row[19] || '')) === gdjArea(circ) ? GDJ_PTS.home : GDJ_PTS.away;
  const pos = typeof row[4] === 'number' ? row[4] : NaN;
  return pos >= 1 ? T[Math.min(pos, 6) - 1] : 0;
}
// シーズン k・年 y の順位表: [{ h, mine, pts, n, ok: 資格, fin: 最終戦の着順, best: ほかの最上位, rank }]（資格のある馬を先に、点の多い順）
// 名前のあるライバルの分は週ごとに覚える（画面で何度も引くので。名前のある地方の馬が多い世界でも軽く）。fresh: 覚えを使わない（最終戦の週の決め。その週のレースのあと）
const GDJ_RV = new Map();
function gdjTable(k, y, fresh = false) {
  const G = GDJ[k], out = [];
  const add = (h, own, circ, local) => {
    let pts = 0, n = 0, t3 = false, fin = null, best = 99;
    for (const row of h.hist || []) {
      if (row[0] !== y) continue;
      const r = gdjRow(row); if (!r || r.k !== k) continue;
      const pos = typeof row[4] === 'number' ? row[4] : 99;
      n++; pts += gdjRowPts(row, circ); if (pos <= 3) t3 = true;
      if (r.nm === G.fin) fin = pos; else best = Math.min(best, pos);
    }
    if (!n) return;
    if (G.finAdd && fin != null) { const lr = own ? h.loc && h.loc.gdj && h.loc.gdj[`${y}|${k}`] : fin; if (lr >= 1 && lr <= 3) pts += GDJ_PTS.fin[lr - 1]; }
    out.push({ h, mine: own, pts, n, ok: n >= 2 && t3 && local, fin, best });
  };
  for (const h of mine()) if (h.sx === 'F' && h.hist && h.hist.length) add(h, true, h.loc ? locCircOf(h.loc.at) : null, !!h.loc);
  const rk = `${S.seed || 1}|${absWeek()}|${k}|${y}`;
  if (!fresh && GDJ_RV.has(rk)) out.push(...GDJ_RV.get(rk));
  else if (S.rv) {
    const n0 = out.length;
    for (const r of rgActive('nar')) if (r.sx === 'F') add(r, false, narCircOf(trackOf(r)), true);
    if (GDJ_RV.size > 20) GDJ_RV.clear();
    GDJ_RV.set(rk, out.slice(n0));
  }
  const key = x => [x.ok ? 0 : 1, -x.pts, x.fin == null ? 1 : 0, x.fin ?? 99, x.best];
  out.sort((a, b) => { const A = key(a), B = key(b); for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return A[i] - B[i]; return 0; });
  out.forEach((x, i) => { const p = out[i - 1]; x.rank = p && key(p).join() === key(x).join() ? p.rank : i + 1; });
  return out;
}
// 自分の地方の馬が最終戦を走ったあと（locAfter から）: 地方の馬の中の順位を覚える（上乗せ）
function gdjNote(res, h, pos) {
  const r = GDJ_BY.get(res.rc.nm); if (!r || !h.loc || !pos || GDJ[r.k].fin !== res.rc.nm) return;
  let rank = 1; for (let j = 0; j < pos - 1; j++) if (tripPriCounts(res.runners[j], 'nar')) rank++;
  (h.loc.gdj ||= {})[`${S.year}|${r.k}`] = rank;
}
// 最終戦の週（シーズン k の最終戦の、ゲームの週）
const gdjFinWeek = k => { const nm = GDJ[k].fin, p = PROGRAM.find(q => q.extra && q.nm === nm); if (p) return p.wk; const s = LOC_SG.find(x => x.nm === nm), d = s && LOC_DAY.get(s.venue + s.md); return d ? d.wk : -1; };
// 週の終わり（nextWeek。その週のレースのあと）: 最終戦の週なら、自分の馬の順位とボーナス
function gdjWeek(rep) {
  if (!mine().some(h => h.loc && h.sx === 'F')) return;
  for (const k of Object.keys(GDJ)) {
    if (gdjFinWeek(k) !== S.week) continue;
    const T = gdjTable(k, S.year, true), G = GDJ[k];
    for (const x of T.filter(t => t.mine && t.ok && t.rank <= 3)) {
      const tie = T.filter(t => t.ok && t.rank === x.rank), v = Math.round(G.bonus.slice(x.rank - 1, x.rank - 1 + tie.length).reduce((a, b) => a + b, 0) / tie.length * GDJ_PTS.share * 10) / 10;
      if (!v) continue;
      S.money += v; ys().allow = (ys().allow || 0) + v; rep.allow = (rep.allow || 0) + v;
      if (x.rank === 1 && x.h.loc) x.h.loc.ti.push(`${S.year} グランダム・ジャパン${G.nm}`);
      rep.notes.push(`${esc(x.h.nm)}がグランダム・ジャパン${G.nm}の${x.rank}位（${x.pts}点）。ボーナス ${yen(v)}（馬主の分）`);
      log(`${x.h.nm}がグランダム・ジャパン${G.nm}${x.rank}位`);
    }
  }
}
// 画面の1行（ui/local.js）: 今年出たシーズンの点と順位
function gdjLine(h) {
  if (h.sx !== 'F') return '';
  const out = [];
  for (const k of Object.keys(GDJ)) {
    const T = gdjTable(k, S.year), x = T.find(t => t.h === h); if (!x) continue;
    out.push(`${GDJ[k].nm} ${x.pts}点（${x.n}戦・${x.ok ? `${x.rank}位` : '資格はまだ'}${gdjFinWeek(k) < S.week ? '・確定' : ''}）`);
  }
  return out.length ? `グランダム・ジャパン: ${out.join('、')}` : '';
}
