// 地方・海外のライバル: JRA のライバル（rivals.js）と同じく名前があり、育って引退し、種牡馬・繁殖牝馬になる馬。
// 地域（h.rg）ごとの組で、S.rv.list に JRA のライバル（rg のない馬）と一緒に持つ。所属（地方の競馬場・海外の国）は h.blk。
// 1走ずつ計算するのは地方の交流重賞と海外の大レース（js/data/extra.js）、JRA の国際 G1 の外国馬の枠（ジャパンC など）だけで、JRA の馬と同じ計算で走る
// （JRA から申し込んだ馬の残りの枠を、地元の馬の中から選んで埋める。rgPickWeek）。地元のふだんのレースは週ごとに軽く決めて戦績にする（rgHome）。
// 最初の世代は2026年の実際の馬が型（地方 js/data/narseed.js、海外 js/data/ovsseed.js。名前は付け直し、系譜タブの「実名で表示」で実名）。設計は docs/design/world.md
'use strict';

// 地域の決まり。nm: 表に出す名前、perCrop: 1世代の頭数、retire: この歳で引退、studs: 世界に残す種牡馬の上限、mares: 繁殖牝馬の群れの上限（herd.js。新しい世代の母）、hist: 残す戦績の数、
// keep: 種牡馬・繁殖牝馬になったときに残す戦績の数（格の高いレースから）、homeP: 走れる状態の週に地元のレースに出る割合（上位の地方馬は年に7〜9戦、欧米の一線級は年に5〜6戦）、
// debut: 走り始める歳（香港は豪州・欧州から3歳で入る）、sires: 新しい世代の父の地域の重み（js/data/ovsseed.js の OVS_SIRES の地域）、gel: 牡馬は去勢（香港）
// 海外の世代は、その地域の上の方（大レースに出てくる馬）だけ。米国と欧州は1世代40頭（実際の生産は米国 約17,300頭・英愛仏 約18,400頭。日本の生産の G1 級の割合 0.18% を当てると
// どちらも1世代に30頭あまりの G1 級がいるので、その G1 級と重賞の上の方）。豪州・香港・中東・韓国も同じく前の2.5倍（前は米国・欧州16頭で、海外の大レースの多くの枠をその場の馬で埋めていた。
// ユーザー「海外馬…の数少なくない？」）。群れは1世代の頭数を受胎させられる頭数（herd.js の herdNeed ＝ 1.52 × 1世代）より多めに（地方70）。
// 海外の群れと種牡馬の上限は2026年12月に倍に（ユーザー「海外の繁殖牝馬と種牡馬をもっと増やしたい」。前は群れ 米国・欧州76・豪州48・韓国29・中東19頭、種牡馬 25・25・12・6・3頭）。
// 群れの仔は世代の約2.5倍（米国・欧州・豪州）で、世代に入らない分は海外のセリの1歳に出る（ovssale.js の ovsStock。中東・韓国はセリがなく、多い仔は世代に入らない）
// 地方の種牡馬の上限は20頭から40頭に（毎年種牡馬になる頭数と、年齢と種付け料でやめる分は rivals.js の RV_STUD。上限は保存の大きさの守り）
// 米国・欧州の種牡馬は日本から付けられる海外の種牡馬になり、入り（1勝以上の牡馬から）と出と上限（230頭）は rivals.js の RV_STUD.ovs（前は上限50頭で、25歳を超えたらやめた）
const RG = {
  nar: { nm: '地方', perCrop: 40, retire: 10, studs: 40, mares: 70, hist: 24, keep: 8, homeP: 0.2 },
  us: { nm: '米国', perCrop: 40, retire: 6, studs: RV_STUD.ovs.studs, mares: 152, hist: 16, keep: 6, homeP: 0.13, sires: { us: 1 } },
  eu: { nm: '欧州', perCrop: 40, retire: 6, studs: RV_STUD.ovs.studs, mares: 152, hist: 16, keep: 6, homeP: 0.12, sires: { eu: 1 } },
  hk: { nm: '香港', perCrop: 20, retire: 9, studs: 0, mares: 0, hist: 16, keep: 6, homeP: 0.16, debut: 3, gel: 1, sires: { au: 1, eu: 0.7, us: 0.2 } },
  au: { nm: '豪州', perCrop: 25, retire: 8, studs: 24, mares: 96, hist: 16, keep: 6, homeP: 0.15, sires: { au: 1, eu: 0.3 } },
  me: { nm: '中東', perCrop: 10, retire: 8, studs: 6, mares: 38, hist: 16, keep: 6, homeP: 0.1, sires: { eu: 0.6, us: 0.6, me: 1 } },
  kr: { nm: '韓国', perCrop: 15, retire: 8, studs: 12, mares: 58, hist: 16, keep: 6, homeP: 0.18, sires: { us: 1, kr: 1 } },
};
// 前の版（2026年12月まで）の地域の1世代の頭数。前のセーブの世界の地域の世代を、いまの頭数まで足す（rgTopUp）ときと、とても古いセーブの世代の並べ直し（rgResex）に使う
const RG_PC0 = { nar: 40, us: 16, eu: 16, hk: 8, au: 10, me: 4, kr: 6 };
// 国 → 地域。地域の国の割合（新しい世代の所属）は型の馬の数から（rgCtryW）
const RG_OF = { 英国: 'eu', アイルランド: 'eu', フランス: 'eu', 米国: 'us', 香港: 'hk', 豪州: 'au', ニュージーランド: 'au', UAE: 'me', サウジ: 'me', 韓国: 'kr' };   // ニュージーランド: カラカのセリだけ（豪州の地域の群れと種牡馬。ニュージーランドの種牡馬は表にない）
const rgOn = () => typeof NAR_SEED === 'object';
const rgOvsOn = () => typeof OVS_SEED === 'object';
const rgUsed = rg => rg === 'nar' ? rgOn() : rgOvsOn();
const rgAll = rg => rvAll().filter(h => h.rg === rg);
const rgActive = (rg = null) => rvAll().filter(h => h.rg && h.st === 'train' && (!rg || h.rg === rg));
// JRA のライバル（地方・海外の馬を除く）
const rvJra = () => rvAll().filter(h => !h.rg);
// 日本で種付けできる馬か（JRA と地方の種牡馬。海外の種牡馬は海外での種付けから。米国・欧州の種牡馬は牝馬を送って付ける海外の種牡馬: rgOvsStud）
const rgHomeJP = h => !h.rg || h.rg === 'nar';
// 地方の所属 → 地元の競馬場（地元のレースの場）。海外の国 → 地元のレースの場（表に出す）
const NAR_TRACK_OF = { 大井: '大井', 船橋: '船橋', 川崎: '川崎', 浦和: '浦和', 兵庫: '園田', 名古屋: '名古屋', 笠松: '笠松', 金沢: '金沢', 岩手: '盛岡', 北海道: '門別', 佐賀: '佐賀', 高知: '高知' };
const OVS_TRACK_OF = { 米国: 'サンタアニタパーク', 英国: 'ニューマーケット', アイルランド: 'カラ', フランス: 'パリロンシャン', 香港: 'シャティン', 豪州: 'ランドウィック', UAE: 'メイダン', サウジ: 'キングアブドゥルアジーズ', 韓国: 'ソウル' };
const trackOf = h => h.rg === 'nar' ? NAR_TRACK_OF[h.blk] || h.blk : OVS_TRACK_OF[h.blk] || h.blk;

// ---- 人: 厩舎・馬主・主戦騎手は、名簿（people.js の locBuild。種から毎回同じに作る）から馬ごとに決まった人 ----
// taken: そのレースで乗っている騎手（主戦が乗れなければ同じ所属のほかの騎手）
function rgPeople(h, taken = null) {
  const L = ppWorld().loc, k = (S.seed || 1) + '|rg|' + h.id, at = (a, key, n = a.length) => a[Math.floor(hashU(k, key) * Math.min(n, a.length))];
  const nar = h.rg === 'nar', P = nar ? L.nar[h.blk] || L.nar[NAR_BLOCKS[0]] : L.abroad[h.blk] || L.abroad['英国'], nameOf = p => p.ab || p.nm, ow = at(nar ? L.narOw : P.ow, 'ow');
  // 強い馬ほど所属の上位の騎手（名簿の前の方）に乗ってもらう
  let jk = nameOf(at(P.jk, 'jk', overall(h) >= (nar ? 70 : 80) ? 3 : P.jk.length));
  // 主戦が乗れなければ同じ所属のほかの騎手。所属の騎手（海外は国ごとに14人）がみな乗っていれば、ほかの所属の騎手（遠征の騎手）。
  // 海外の世代を増やしてから、ケンタッキーダービー（18頭）やメルボルンカップ（23頭）で同じ国の名前のある馬が14頭を超えることがあり、前は先頭の騎手が2頭に乗っていた
  if (taken && taken.has(jk)) { const free = p => !taken.has(nameOf(p)), q = P.jk.find(free) || Object.values(nar ? L.nar : L.abroad).flatMap(x => x.jk).find(free); jk = nameOf(q || P.jk[0]); }
  if (taken) taken.add(jk);
  return { lab: h.blk, tr: nameOf(at(P.tr, 'tr')), jk, ow: { nm: ow.nm, silk: ow.silk, id: null } };
}

// ---- 最初の世界: 型から（ゲームを始めたとき・地方や海外の馬のいない前のセーブを読み込んだとき） ----
// 型の行（地方）: [実名, 性 M/F/G, 生年, 所属, 父, 能力6, 適距離, 芝適性, 気性, 脚質, 経験, [出走, 勝, 2着, 3着, 重賞勝ち, G1勝ち, 獲得賞金], 地元の重賞勝ち, 勝ち鞍, 母系]
// 型の行（海外）: 地元の重賞勝ちのない同じ形で、所属は国
function rgFromSeed(t, rg, used, shift, now) {
  const nar = rg === 'nar', [rn, sx, by0, blk, si, g, d, tt, tm, sty, xp, rec] = t, lg = nar ? t[12] : 0, titles = nar ? t[13] : t[12], line = nar ? t[14] : t[13], by = by0 + shift;
  if (S.year - by > RG[rg].retire || !REAL[si]) return null;
  const [n, w, p2, p3, gw, g1, e] = rec, h = {
    id: 'r' + (S.rv.nid++), rg, blk, nm: '', sx: sx === 'G' ? 'M' : sx, gel: sx === 'G' || (sx === 'M' && RG[rg].gel) ? 1 : undefined, by, gy: by, si, da: null,
    g: [...g], d, t: tt, gr: 0, tm, hl: 75, mud: +(gauss() * 0.35).toFixed(2), ca: CA_KIND.map(() => +(gauss() * 0.35).toFixed(2)), plan: sty, xp,
    st: 'train', fat: Math.round(rnd() * 30), r: { ...emptyRec(), n, w, p2, p3, gw, g1, e }, hist: [], gwH: [], titles: [...titles], coat: coatOf(H(si) || {}, {}),
  };
  if (lg) h.lg = lg;
  for (let i = 0; i < gw; i++) h.gwH.push([now - 20 - i * 8, i < g1 ? (nar ? 'Jpn1' : 'G1') : (nar ? 'Jpn3' : 'G3'), false, ageOf(h) - 1]);   // 別定の加増に使う
  h.rn = rn; h.nm0 = h.nm = npcName(used); setRealName(h);
  ensureDam(h, used, line && line.length ? line.map(([y, s, nm]) => [y ? y + shift : null, REAL[s] ? s : null, nm]) : null);
  h.bv = rvBv(h);
  return (S.rv.list[h.id] = h);
}
function rgInit(rgs = Object.keys(RG)) {
  if (!S.rv) return;
  const now = absWeek(), shift = S.year > 2026 ? S.year - 2027 : 0;   // 型は2026年の馬。2026年に始めるときと2027年に始めるときはそのまま（rivals.js の rvInit と同じ）
  const todo = rgs.filter(rgUsed);
  // 型の馬を先に全部の地域で作る。まだ走っている型の馬は種付けしない（ovsTwinBusy）が、前は地域ごとに型・世代・群れを順に作っていて、
  // 米国の群れの種付けのときに、あとの地域（中東）の型の馬 Hit Show がまだいないので父に選ばれることがあった（群れを倍にして当たりやすくなった）
  for (const rg of todo) {
    const used = rvNames();   // 前の地域で作った世代の名前も（地域ごとに引き直す）
    const seeds = rg === 'nar' ? NAR_SEED : OVS_SEED.filter(t => RG_OF[t[3]] === rg);
    for (const t of seeds) rgFromSeed(t, rg, used, shift, now);
  }
  for (const rg of todo) {
    // 型の少ない世代（若い世代と、型にいない下の順位）を作る。型は大レースを走った馬なので、2・3歳は少ない
    const R = RG[rg];
    for (let a = 2; a <= Math.min(R.retire - 1, rg === 'nar' ? 3 : R.retire - 1); a++) {
      const have = rgAll(rg).filter(h => h.by === S.year - a).length, want = Math.round(R.perCrop * (a <= 3 ? 1 : 0.6));
      if (have < want) for (const h of rgMakeCrop(rg, S.year - a, (want - have) / R.perCrop, have)) if (rg !== 'nar') rgSynthRec(h);
    }
    herdInit(rg);   // 繁殖牝馬の群れ（いまいる馬の母から。herd.js）
  }
  if (todo.includes('nar')) nrInit();   // 南関東と門別の名前のある地元の馬の厚みと格付け（narrival.js）
}
// 読み込んだ世界に、ある地域の馬がいなければ（この仕組みの前のセーブ）、型から足す
function rgEnsure() {
  if (!S.rv) return;
  const miss = Object.keys(RG).filter(rg => rgUsed(rg) && !rvAll().some(h => h.rg === rg));
  if (!miss.length) return;
  rgInit(miss);
  // いまの頭数で作った地域だと印を付ける（印のない地域は前の版の頭数 RG_PC0 として扱い、rgResex がいまの頭数で作ったばかりの世代を狭い幅に詰めないように。rgTopUp もこの地域を飛ばす）
  S.rv.rpc = { ...(S.rv.rpc || RG_PC0), ...Object.fromEntries(miss.map(rg => [rg, RG[rg].perCrop])) };
}
// 地域の国の割合（新しい世代の所属）: 型の馬の数（香港・豪州・韓国は1か国）
let RG_CTRY = null;
function rgCtryW(rg) {
  if (rg === 'nar') return Object.entries(NAR_BLOCK_W);
  if (!RG_CTRY) { RG_CTRY = {}; for (const t of OVS_SEED) { const r = RG_OF[t[3]]; (RG_CTRY[r] ||= {})[t[3]] = (RG_CTRY[r][t[3]] || 0) + 1; } }
  const w = { ...(RG_CTRY[rg] || {}) };
  if (rg === 'eu') w.アイルランド = Math.max(w.アイルランド || 0, (w.英国 || 1) * 0.6);   // アイルランドの厩舎の馬は英仏で走ることが多く、型では英国に数えられやすい
  return Object.keys(w).length ? Object.entries(w) : [[Object.keys(RG_OF).find(c => RG_OF[c] === rg), 1]];
}

// ---- 海外の新しい世代の父 ----
// 海外で供用されている種牡馬（OVS_STUD）と、型の父のうちそこにいない馬（OVS_SIRES。地域ごとの仔の数が重み）と、その地域の引退したライバルの種牡馬（種付け料の平方根が重み）。
// 型の父は能力を持たない血統表の馬なので、仮の能力（型の仔の強さから推した水準と、仔の距離・芝ダート）を付けた写しを使う（REAL は書き換えない）
const OVS_SIRE_OBJ = new Map();
function ovsSireObj(row) {
  const [id, , lv, d, t] = row; let s = OVS_SIRE_OBJ.get(id);
  if (s) return s;
  const r = REAL[id], sh = d <= 1400 ? [4, -8, 2, 2, 0, 0] : d >= 2400 ? [-4, 6, -2, 2, 2, 0] : [0, 0, 0, 1, 0, 0];
  if (t < 0) { sh[2] += 4; sh[3] -= 3; }
  if (r && r.g) { OVS_SIRE_OBJ.set(id, r); return r; }   // 能力のある名馬（Frankel など）はそのまま（伝える力は realGen。REAL を書き換えると、読み込み直したときに値が変わる）
  s = { ...r, g: sh.map(x => Math.round(lv + x)), d, t, gr: 0, tm: 55, hl: 75, fee: 300, stock: 'sire' };   // gr などもそろえる（自分の牧場で生まれる仔の makeFoal が両親の値の平均を取る）
  s.bv = breedBv(s, 'sire', 300); s.dg = distType(d); s.bvd = Math.round(0.4 * (d - GEN.dBase[s.dg])); s.ebv = { v: s.bv, rel: 0.95 };   // ebv: 仔の値段の伝える力（名簿の行は能力を持たない）
  OVS_SIRE_OBJ.set(id, s);
  return s;
}
// 種牡馬の id → 種付けと遺伝に使う馬。海外のライバルの型の父（能力を持たない血統表の馬）は、仮の能力の写し（ovsSireObj）。ほかは H と同じ。
// 受胎（preg.si）や群れの仔（S.rv.pend）は id だけを持つので、仔を作るとき（群れの仔・自分の牧場の出産）はこれで引く
function studOf(id) {
  const h = H(id);
  if (h && !h.g && typeof OVS_SIRES === 'object') { const c = OVS_SIRE_OBJ.get(id), row = c ? null : OVS_SIRES.find(r => r[0] === id); if (c || row) return c || ovsSireObj(row); }
  return h;
}
// 型の馬（2026年の実在の馬）で、まだライバルとして走っている馬の、海外の種牡馬としての id（ovsTwin）。引退するまでは種付けしない
const ovsTwinBusy = () => new Set(rgActive().map(ovsTwin).filter(Boolean));
function ovsPool(rg, by) {
  const W = RG[rg].sires || {}, out = [], seen = new Set(), busy = ovsTwinBusy();
  // 海外で供用されている種牡馬（js/data/ovsstud.js）: 地域の重み × √種付け料（万円）÷ 3。豪州の地域には、豪州へシャトルする馬も。まだライバルとして走っている型の馬は付けない（busy）
  for (const s of SIRES) if (s.ovs && !busy.has(s.id) && realStands(s, by - 1)) { const w = (W[RG_OF[s.ovs.ctry]] || 0) + (s.ovs.au && RG_OF[s.ovs.ctry] !== 'au' ? W.au || 0 : 0); if (w > 0) { out.push({ s, w: w * Math.sqrt(Math.max(10, feeNow(s))) / 3 }); seen.add(s.id); } }
  for (const row of OVS_SIRES) {
    if (seen.has(row[0])) continue;
    const w = Object.entries(row[1]).reduce((a, [r, n]) => a + (W[r] || 0) * n, 0), s = REAL[row[0]];
    if (w > 0 && s && !playerOnly(s) && (!s.by || (by - 1 - s.by >= 3 && by - 1 - s.by <= 24))) out.push({ s: ovsSireObj(row), w });   // 時代を越えた名馬はプレイヤーだけ（breeding.js）
  }
  for (const h of rvAll()) if (h.st === 'stud' && h.rg && h.rg !== 'nar' && (W[h.rg] || 0) > 0 && (h.retY ?? 0) <= by - 1) out.push({ s: h, w: W[h.rg] * Math.sqrt(Math.max(10, h.fee || 100)) / 4 });
  return out;
}
// 母の父: 型の父のうち、母が生まれたころに種牡馬だった馬（いなければ名前のない母系の作り方に任せる）
function ovsDamSire(rg, dby) {
  const W = RG[rg].sires || {}, c = OVS_SIRES.filter(r => Object.keys(r[1]).some(k => W[k]) && REAL[r[0]] && REAL[r[0]].by && dby - REAL[r[0]].by >= 4 && dby - REAL[r[0]].by <= 20);
  return c.length ? pick(c)[0] : null;
}

// ---- 新しい世代（生年 by） ----
// 海外の新しい世代の強さの上げ下げ（点）: 型の世代の上位からの水準（OVS_TARGET）に足す。日本馬の海外の大レースでの1走あたりの勝ち（2025・26年の型のレースで94走10勝）に合うように。
// 型の馬は経験と得意な距離・馬場がそろっていて、後の世代はそれより弱く出るため。
// JRA のライバルの遠征を実際の頭数（ABROAD_JP）までにしてから、1つのレースの日本馬が減って1走あたりの勝ちが上がったので、2.5 から 3.5 に（docs/mechanics.md「海外のライバル」）
const OVS_LIFT = 3.5;
// 地方の世代の父の候補: 日本でその年に供用されていた種牡馬（rivals.js の sirePool）から、ダートの種牡馬と手ごろな種付け料、地方の種牡馬ほど選ばれやすく
const narPool = by => sirePool(by).map(x => ({ s: x.s, w: x.w * Math.exp(-1.2 * Math.max(0, x.s.t || 0)) / (1 + feeNow(x.s) / 300) * (x.s.rg === 'nar' ? 3 : 1) }));
// 新しい世代: foals は地域の繁殖牝馬の群れの仔（herd.js の rgHerdCrop。所属は母と同じ場・国が多い）。足りない分（群れができるまでと、群れのない香港）は名前のない母の仔で、
// 地方は父を narPool、海外は父を ovsPool・母の父を ovsDamSire から。
// 強さは世代の中の順位で決めた水準（NAR_TARGET・OVS_TARGET。型の世代の上位から）に合わせる。share: 作る割合（若い世代の足りない分）、above: その世代にもういる馬の数（順位をその下から）
function rgMakeCrop(rg, by, share = 1, above = 0, foals = []) {
  const R = RG[rg], used = rvNames(), crop = [], n = Math.round(R.perCrop * share);
  if (!n || !rgUsed(rg)) return crop;
  const nar = rg === 'nar', blocks = rgCtryW(rg), blkOf = m => m && m.blk && rnd() < 0.7 ? m.blk : blocks[pickU(blocks.map(b => b[1]), rnd())][0];
  for (const h of foals.slice(0, n)) {
    if (nar) h.t = +clamp(h.t - 0.3, -1, 1).toFixed(2);   // 地方はダート。群れの仔は母もダートなので半分だけ（親の平均 − 0.3 を代々くり返すと、母は父の平均 − 0.6 に落ち着き、名前のない母の仔と同じ。−0.6 では −1 に張り付く）
    crop.push(Object.assign(h, { blk: blkOf(H(h.da)), gel: h.sx === 'M' && (R.gel || rnd() < 0.15) ? 1 : undefined, st: 'train' }));
  }
  const pool = crop.length < n ? (nar ? narPool(by) : ovsPool(rg, by)) : [];
  if (crop.length < n && !pool.length) return crop;
  for (let i = crop.length; i < n; i++) {
    const id = 'r' + (S.rv.nid++), s0 = drawSire(pool), ds = nar ? null : ovsDamSire(rg, by - 8);
    const { s, rec, gn } = unnamedFoal(by, nar ? -1 : 0, id, used, { s: s0, ds }, pool);
    const sx = rnd() < 0.45 ? 'F' : 'M', body = unnamedBody(s, gn);
    if (nar) body.t = +clamp(body.t - 0.6, -1, 1).toFixed(2);   // 地方はダート
    crop.push({
      id, rg, blk: blkOf(null), nm: '', sx, gel: sx === 'M' && (R.gel || rnd() < 0.15) ? 1 : undefined, by, gy: by, si: s.id, da: rec.id, dam: rec,
      ...body, xp: 0, st: 'train', fat: 0, r: emptyRec(), hist: [], gwH: [], coat: coatOf(s, {}),
    });
  }
  // 強さは牡牝それぞれの順位で（JRA の世代と同じ。rivals.js の sexRanker）。目安の値は型の馬の当日の強さなので、牝馬の素質は当日に弱く走る分 sexTyp を足す
  // （前は牡牝をまとめて並べ、牝馬は sexAdj の分だけ型の水準より弱かった）
  crop.sort((a, b) => overall(b) - overall(a));
  const T = rgTable(rg), rk = sexRanker(above + 1, R.perCrop, n);
  crop.forEach(h => {
    const d = rgTargetAt(T, rk(h)) + sexTyp(h) - overall(h);
    h.g = h.g.map(v => abAdd(v, d));
    for (const x of ['gbv', 'dg', 'bvd', 'xb', 'mat', 'block', 'ls']) delete h[x];   // 群れの仔の、買われたときのための値（herd.js）。ls: セリに出た仔の印
    h.bv = rvBv(h); h.nm = npcName(used);
    S.rv.list[h.id] = h;
  });
  return crop;
}

// 地域の世代の強さの目安（地方 NAR_TARGET、海外 OVS_TARGET ＋ OVS_LIFT）と、順位 rank の強さ（いちばん下の順位より下は、順位が倍になるごとに2.2点下げる）。
// 海外の表の8位より下は、順位が倍になるごとに2.2点より速く下げない（型は日本の馬と同じレースを走った馬だけで、下の順位は前座の重賞などの馬になり、その地域の世代の
// その順位の強さより弱い。米国の表は12位79.7 → 20位70.6 と急に落ちていて、世代を40頭にすると米国の下の半分が G3 の基準より弱くなった。ほかの地域の表は8位から下を
// もともとこの延ばし方で作ってある（tools/world/ovsbuild.pl）ので、変わるのは米国の12位から下だけ）
const OVS_TAIL = 2.2;
const RG_TABLE = {};
function rgTable(rg) {
  if (rg === 'nar') return NAR_TARGET;
  if (RG_TABLE[rg]) return RG_TABLE[rg];
  const T = (OVS_TARGET[rg] || OVS_TARGET.us).map(([r, v]) => [r, v + OVS_LIFT]);
  for (let i = 1; i < T.length; i++) if (T[i][0] > 8) T[i][1] = Math.max(T[i][1], +(T[i - 1][1] - OVS_TAIL * Math.log2(T[i][0] / T[i - 1][0])).toFixed(2));
  return (RG_TABLE[rg] = T);
}
function rgTargetAt(T, rank) {
  const i = T.findIndex(([r]) => r >= rank), [ra, va] = T[Math.max(0, i - 1)], [rb, vb] = T[i < 0 ? T.length - 1 : i];
  return i < 0 ? vb - 2.2 * Math.log2(rank / rb) : rb === ra ? vb : va + (vb - va) * clamp((rank - ra) / (rb - ra), 0, 1);
}
// 前の版のセーブ（牡牝をまとめて並べていた）の地方・海外の世代を、牡牝それぞれの順位に合わせ直す（rivals.js の rvResex から1回だけ）。型の馬（実名）は動かさず、その下から。
// 地方・海外の引退は強さの順でないので、残った馬を世代の頭数の順位の幅いっぱいに置く
function rgResex() {
  for (const [rg, R] of Object.entries(RG)) {
    // 順位の幅はそのセーブの世代の頭数（このとても古いセーブは前の版の頭数 RG_PC0。いまの頭数にすると、少ない世代を広い幅に並べて下の方を弱くしてしまう。足すのは rgTopUp）
    const pc = (S.rv.rpc || RG_PC0)[rg] ?? R.perCrop;
    for (const by of new Set(rgActive(rg).map(h => h.by))) rgRerank(rg, by, pc);
  }
}
// 地域 rg の世代 by の現役を、牡牝それぞれの順位で目安の強さ（rgTable）に並べ直す。型の馬（実名）は動かさず、その下から。世代の中の強さの順はそのまま、
// 順位の幅は1世代 pc 頭（引退した馬がいれば、残った馬をその幅いっぱいに置く）
function rgRerank(rg, by, pc) {
  const eff = h => overall(h) - sexTyp(h), T = rgTable(rg), all = rgActive(rg).filter(h => h.by === by), crop = all.filter(h => !sexReal(h)).sort((x, y) => eff(y) - eff(x));
  if (!crop.length) return;
  const from = all.length - crop.length + 1, rk = sexRanker(from, Math.max(from + crop.length - 1, pc), crop.length);
  for (const h of crop) { const d = rgTargetAt(T, rk(h)) + sexTyp(h) - overall(h); h.g = h.g.map(v => abAdd(v, d)); h.bv = rvBv(h); }
}
// 前の版のセーブ（地域の1世代が RG_PC0 の頭数）の世界に、いまの1世代の頭数まで現役を足す（読み込みで1回だけ。S.rv.rpc に足したときの頭数を残す）。
// 足す数: 3歳以下は1世代の頭数。4歳以上は、前の頭数の世代の残り具合をそのまま広げる（16頭そろっていた世代なら約40頭、型の時代の約9頭の世代なら約23頭。少なくとも6割）。
// 足したあと、前からいる馬と足した馬を、いまの頭数の幅と表（米国は12位から下を直した）で並べ直す（rgRerank。前からいる馬は前の頭数の幅に並んでいるので、
// 足した馬を下に置くだけでは前からいる弱い方の馬より強くなり、米国は表の裾も前と違う）。
// 群れ（RG.mares）は引退した牝馬で少しずつ増え、そのあいだの新しい世代の足りない分は名前のない母の仔
function rgTopUp() {
  if (!S.rv) return;
  const pc = S.rv.rpc || RG_PC0;
  for (const [rg, R] of Object.entries(RG)) {
    const old = pc[rg] ?? R.perCrop;
    if (old >= R.perCrop || !rgUsed(rg)) continue;
    for (let a = 2; a <= R.retire - 1; a++) {
      const by = S.year - a, have = rgActive(rg).filter(h => h.by === by).length; if (!have) continue;
      const want = a <= 3 ? R.perCrop : Math.min(R.perCrop, Math.max(Math.round(R.perCrop * 0.6), Math.round(have * R.perCrop / old)));
      if (have < want) for (const h of rgMakeCrop(rg, by, (want - have) / R.perCrop, have)) rgSynthRec(h);
      rgRerank(rg, by, R.perCrop);
    }
  }
  S.rv.rpc = rgPcNow();
}
// 最初の世界と足した世界の、3歳以上の海外の馬の今までの成績（型の馬の作り方 tools/world/ovsbuild.pl と同じ式）。前は0戦・経験0で、運の幅がいちばん大きく、
// 経験の上積み（最大3点）もなく目安より弱く走り、ライバルのタブに0戦の5歳が並んでいた（1世代を2.5倍にして目立つ）。出走は3歳から年4走ほど、勝ちの割合は強さから
function rgSynthRec(h) {
  const a = S.year - h.by; if (a < 3) return;
  // 出走は ovsbuild.pl の「前の走り」と同じく 4 ×（歳 − 3）＋ 2 を中心に、重賞勝ちは出走 × 勝ちの割合 × 0.4（勝ちの約4割）
  const n = Math.max(1, Math.round(4 * (a - 3) + 2 + gauss() * 1.5)), wr = clamp(0.15 + (overall(h) - sexTyp(h) - 75) * 0.02, 0.05, 0.5);
  const w = clamp(Math.round(n * wr + gauss() * 0.5), 0, n), gw = Math.min(w, Math.round(n * wr * 0.4)), p2 = Math.round((n - w) * 0.17), p3 = Math.round((n - w) * 0.15), now = absWeek();
  h.r = { ...emptyRec(), n, w, p2, p3, gw, e: w * 1500 + gw * 4000 + n * 100 }; h.xp = +Math.min(40, n * 1.3).toFixed(1);
  for (let i = 0; i < gw; i++) h.gwH.push([now - 20 - i * 8, 'G3', false, a - 1]);   // 別定の加増に使う（型の馬と同じ）
}
const rgPcNow = () => Object.fromEntries(Object.entries(RG).map(([rg, R]) => [rg, R.perCrop]));

// ---- 交流重賞・海外の大レースに出る地元の馬 ----
// レース p の地元の枠に出られる地域の現役馬を、選ぶ順に並べる。所属の重み（地方: 地元の場ほど多く、南関東は互いに行き来する。海外: people.js の ABROAD_FROM の国の重み）と、
// そのレースでの強さに運を混ぜた順。出られる: 年齢・牝馬限定・走り始める歳と2歳の6月・故障していない・疲れが抜けている・その週にまだ走っていない（taken）
// 海外の G2・G3 は、そのレースの格の水準（勝ち負けの水準 rc.str ＋ 頭数ごとの上積み、に RG_LEVEL.slack）を超える分の RG_LEVEL.k 倍を順から引く
// （一線級は G1 を走り、G2・G3 には来ない。引かないと、サウジダービー・UAE ダービー・1351ターフスプリント・コリアスプリントなどの前座の地元の枠が、
// 同じ日の G1 と同じ米欧の一線級で埋まり、日本馬の勝ちが実際の10分の1ほどになった）。G1 は引かない（頭数の少ないドバイシーマクラシックなどで、地域の一番の馬が外れないように）
const RG_LEVEL = { slack: 4, k: 3 };
function rgRank(p, taken) {
  let wOf;
  // 南関東と門別の名前のある地元の馬は、地元の格の決まり（narrival.js の nrExtraOk。古馬は A級など）に合う馬だけ
  if (p.nar) { const home = NAR_HOME[p.venue] || p.venue, south = NAR_SOUTH.has(home); wOf = h => h.rg !== 'nar' || (nrCirc(h) && !nrExtraOk(h, p)) ? 0 : h.blk === home ? 6 : south && NAR_SOUTH.has(h.blk) ? 1 : 0.25; }
  else { const from = new Map(ABROAD_FROM[p.venue] || [['英国', 1]]); wOf = h => h.rg === 'nar' ? 0 : from.get(h.blk) || 0; }
  const rc = raceOf(p);
  return rgOrder(rgActive(), rc, p, taken, wOf, undefined, undefined, p.nar || p.g === 'G1' ? null : rc.str + fieldMax(rc.field) + RG_LEVEL.slack);
}
// 同じ週の交流重賞・海外の大レース（want: { p, g, n }）の地元の馬を、レースごとに1頭ずつ順に選んで g.rgs に足す。
// 1つのレースが地域の馬を先に使い切らないように（BC の日の14レース、凱旋門賞とアベイ・ド・ロンシャン賞）。
// 各回は牝馬限定のレースから（牡馬混合のレースが名前のある牝馬を先に取ると、BC の牝馬の G1 に地元の馬が残らない）。
// 海外は、1つの国から選ぶのは地元の枠のうち国の重みの割合の RG_VISIT 倍まで（地元の国の馬が足りないとき、強い国の馬で埋めてしまわないように。
// 韓国の馬が足りずにコリアスプリントの地元の枠の7割が米国の一線級になっていた）。残りはその場の地元の馬
const RG_VISIT = 3;
function rgPickWeek(want, taken) {
  if (!S.rv) return;
  const L = want.filter(x => x.n > 0 && (x.p.nar ? rgOn() : rgOvsOn())).sort((a, b) => (b.p.sex === 'F') - (a.p.sex === 'F')).map(x => {
    const W = x.p.nar ? null : ABROAD_FROM[x.p.venue] || [['英国', 1]], sum = W && W.reduce((a, [, w]) => a + w, 0);
    return { x, c: rgRank(x.p, taken), i: 0, cap: W && new Map(W.map(([c, w]) => [c, Math.ceil(x.n * w / sum * RG_VISIT)])), cnt: new Map() };
  });
  for (let more = true; more;) {
    more = false;
    for (const l of L) {
      if (l.x.g.rgs.length >= l.x.n) continue;
      while (l.i < l.c.length && (taken.has(l.c[l.i].id) || (l.cap && (l.cnt.get(l.c[l.i].blk) || 0) >= l.cap.get(l.c[l.i].blk)))) l.i++;
      if (l.i < l.c.length) { const h = l.c[l.i++]; taken.add(h.id); l.x.g.rgs.push(h); if (l.cap) l.cnt.set(h.blk, (l.cnt.get(h.blk) || 0) + 1); more = true; }
    }
  }
}
// 選ぶ順: そのレースでの強さ ＋ bias × log(所属の重み) ＋ noise × 運。lv: 格の水準（これを超える分は RG_LEVEL.k 倍を引く。null なら引かない）
function rgOrder(list, rc, p, taken, wOf, bias = 2.5, noise = 3, lv = null) {
  const out = [];
  for (const h of list) {
    const a = ageOf(h), w = wOf(h);
    if (!w || taken.has(h.id) || isInj(h) || h.fat > REST_FAT || (p.sex === 'F' && h.sx !== 'F') || !ageFits(p.age, a) || a < (RG[h.rg].debut || 2) || (a === 2 && S.month < 6)) continue;
    // 運: 名前のある地元の馬（南関東・門別）は馬とレースから決まる値（出られる馬の数が地元のレースの結果で変わっても、本の乱数の数を変えない。narrival.js）
    const e = effRating(h, rc), z = nrCirc(h) ? hashN(S.seed || 1, 'rgo', p.id, S.year, h.id) : gauss();
    out.push({ h, k: e - (lv != null ? RG_LEVEL.k * Math.max(0, e - lv) : 0) + bias * Math.log(w) + noise * z });
  }
  return out.sort((a, b) => b.k - a.k).map(x => x.h);
}
const rgTake = (hs, n, taken) => hs.slice(0, n).map(h => { taken.add(h.id); return h; });
const rgChoose = (list, rc, p, n, taken, wOf, bias, noise) => rgTake(rgOrder(list, rc, p, taken, wOf, bias, noise), n, taken);
// JRA の国際 G1 の外国馬（出走馬の決め方で選ばれた「外国馬」の枠。js/data/entry.js の FILL.foreign）: 海外の重賞馬から、そのレースでの強さに大きな運を混ぜて。
// 実際も、海外の一線級の多くは日本に来ない（ジャパンC の外国馬の勝ちは2006年から2025年のカランダガンの1回）。遠征してくる国の重み（ジャパンC は欧州、短距離は香港・豪州）
const INTL_FROM = { 芝: { 英国: 1, アイルランド: 1, フランス: 1, 米国: 0.4, 香港: 0.6, 豪州: 0.4, UAE: 0.2 }, ダ: { 米国: 1, UAE: 0.5, サウジ: 0.5, 韓国: 0.3 } };
// 日本への遠征の不利（輸送・検疫・速い馬場への不慣れ。点）。JRA の国際 G1 を走る海外の馬の、そのレースでの強さから引く（races.js の makeField）。
// OVS_LIFT を 2.5 から 3.5 に上げた分だけ 6 から 7 に（後の世代の外国馬の日本での強さは前と同じ）
const RG_AWAY = 7;
// 遠征の不利（点）。JRA の国際 G1 の海外の馬は RG_AWAY ＋ レースごとの上乗せ（js/data/races.js の INTL_AWAY）、
// 海外の大レースの日本の馬（JRA・地方。自分の馬も）はレースごとの値（OVS_AWAY。表にないレースは地域の値）。makeField が強さから引き、自分の馬の見込み（evOf）にも入る
const ovsAway = rc => OVS_AWAY[rc.nm] ?? OVS_AWAY[rc.abroad] ?? 0;
const rgAway = (h, rc) => rc.abroad ? (!h.rg || h.rg === 'nar' ? ovsAway(rc) : 0) : !rc.extra && h.rg && h.rg !== 'nar' ? RG_AWAY + (INTL_AWAY[rc.nm] || 0) : 0;
function rgIntl(p, n, taken = new Set()) {
  if (n <= 0 || !S.rv || !rgOvsOn()) return [];
  const rc = raceOf(p), from = { ...INTL_FROM[p.sf === 'ダ' ? 'ダ' : '芝'] };
  if (p.dist <= 1600) { from.香港 = 1.2; from.豪州 = 0.8; }
  return rgChoose(rgActive().filter(h => h.rg !== 'nar' && h.r.gw >= 1), rc, p, n, taken, h => from[h.blk] || 0, 1.5, 6);
}
// 今週、地元の馬だけでも走らせるレース（地方の交流重賞・海外の大レース。JRA から申し込みがなくても走る）
const rgRuns = p => !!S.rv && !!p.extra && (p.nar ? rgOn() : rgOvsOn());

// ---- 地元のふだんのレース（週ごと。重賞・上位のクラスのレース） ----
// 地元の水準と賞金: 地方 NAR_LOCAL[所属] = [勝ち馬の水準, 一般戦の1着, 重賞の1着, 最大の重賞の1着]（型の馬の2025・26年の地元の勝ち方と賞金から）、
// 海外 OVS_LOCAL[地域]（js/data/ovshome.js）。出来 ＝ そのレースでの強さ ＋ 運、相手は水準のまわりの10頭（運も足す）。
// 地元の重賞（地方 NAR_RACES[所属]、海外 OVS_RACES[国] の今月のレース）になることがあり、勝てば地元の重賞の勝ち（h.lg）
const HOME_N = 10, HOME_SD = 3.5;
function rgHome(h) {
  const nar = h.rg === 'nar', loc = nar ? NAR_LOCAL[h.blk] || NAR_LOCAL['大井'] : OVS_LOCAL[h.rg], venue = trackOf(h), a = ageOf(h);
  // 地方の行: [名前, 格, 月, 距離, 年齢, 牝馬限定]、海外の行: [名前, 格, 月, 芝ダ, 距離, 年齢, 牝馬限定] → [名前, 格, 芝ダ, 距離]
  const races = (nar ? (NAR_RACES[h.blk] || []).map(r => [r[0], r[1], 'ダ', r[3], r[2], r[4], r[5]]) : (OVS_RACES[h.blk] || []).map(r => [r[0], r[1], r[3], r[4], r[2], r[5], r[6]]))
    .filter(r => r[4] === S.month && ageFits(r[5], a) && (!r[6] || h.sx === 'F'));
  const big = races.length && overall(h) - sexTyp(h) + xpBonus(h) >= loc[0] - 2 && rnd() < 0.5 ? pick(races) : null;   // 牝馬は当日の強さで（ability.js の sexTyp）
  const top = big && (big[1] === 'S1' || big[1] === 'G1'), mid = big && (big[1] === 'S2' || big[1] === 'G2');
  // レースの形には年齢と月も持たせる（牝馬の減量: 2歳は9月まで0・10月から1kg、3歳からは2kg。ability.js の fAllowKg）
  const sf = big ? big[2] : h.t >= -0.15 ? '芝' : 'ダ', dist = big ? big[3] : clamp(Math.round((h.d || 1600) / 100) * 100, 1000, 2800);
  const rc = { sf, dist, nm: big ? big[0] : '', g: '', cls: 'op', venue, md: String(S.month).padStart(2, '0') + '01', ...(a === 2 ? { age: '2' } : {}) };
  const lv = loc[0] + (top ? 2 : mid ? 1 : big ? 0 : -2);
  const me = effRating(h, rc) + gauss() * sigmaOf(h);
  let pos = 1; for (let i = 0; i < HOME_N; i++) if (lv - 6 + gauss() * HOME_SD + gauss() * 3.4 > me) pos++;
  const N = HOME_N + 1, split = nar ? NAR_SPLIT[NAR_TRACK[venue] || 170] || NAR_SPLIT[170] : [1, 0.38, 0.2, 0.1, 0.05];
  const prize = nar ? Math.round(loc[1] * (big ? (big[1] === 'S1' ? 2.5 : 1.5) : 1)) : loc[top ? 3 : big ? 2 : 1];
  h.r.n++; h.xp = (h.xp || 0) + 1;
  if (pos === 1) { h.r.w++; if (big) { h.lg = (h.lg || 0) + 1; if (top) (h.titles ||= []).push(`${S.year} ${big[0]}`); } }
  else if (pos === 2) h.r.p2++; else if (pos === 3) h.r.p3++;
  if (pos <= 5) h.r.e += Math.round(prize * split[pos - 1]);
  if (nar && typeof nlHome === 'function') nlHome(h, { ...rc, extra: true, nar: true, sg: big ? big[1] : null }, pos, pos <= 5 ? Math.round(prize * split[pos - 1]) : 0);   // 地方のリーディング（narleading.js。乱数は使わない）
  // 戦績の表に残すのは地元の重賞だけ（ふだんのレースは数だけ。保存を軽くする）
  if (big) {
    h.hist.unshift([S.year, S.month, big[0], big[1], pos, N, Math.max(1, Math.min(N, pos + Math.round(gauss() * 1.5))), h.sx === 'F' ? 54 : 56, 1 + Math.floor(rnd() * N), '良', null, null, `${sf}${dist}`, '', rgPeople(h).jk, h.bwL || null, 0, '', null, venue, null, null]);
    if (h.hist.length > RG[h.rg].hist) h.hist.length = RG[h.rg].hist;
  }
  h.fat = clamp(h.fat + (big ? 38 : 34), 0, 100);
  if (rnd() < injP(h) * 0.8) { const o = injDraw(h); if (o.kind === 'retire') rvRetire(h); else injApply(h, o); }
}
// 週の終わり: 走らなかった地方・海外の現役馬は、出られる状態なら地元のレースに出る（出なければ疲れが抜ける）
function rgWeek(raced) {
  if (!S.rv) return;
  for (const h of rgActive()) {
    if (raced.has(h.id)) continue;
    if (nrCirc(h)) { h.fat = Math.max(0, h.fat - NRV.rec[nrCirc(h)]); continue; }   // 南関東と門別の地元の馬は地元の番組を走る（narrival.js の nrWeek）。疲れの抜け方は NRV.rec（実際の年の走る数に合わせる）
    const a = ageOf(h), R = RG[h.rg];
    if (!isInj(h) && h.fat <= REST_FAT && a >= (R.debut || 2) && !(a === 2 && S.month < 6) && rnd() < R.homeP) rgHome(h);
    else h.fat = Math.max(0, h.fat - 8);
  }
}

// 型の馬（2026年の実在の馬）のうち、2027年から海外の種牡馬（ovsstud.js の OVS_TWIN）になる馬。同じ馬が走りながら実在の種牡馬としても付けられないように、2026年の暮れに引退させる
const ovsTwin = h => typeof OVS_TWIN === 'object' && h.rn && REAL[OVS_TWIN[`${h.rn}|${h.by}`]] ? OVS_TWIN[`${h.rn}|${h.by}`] : null;
// ---- 年が替わったとき（rvNewYear から）: 引退と、新しい世代 ----
// 引退: 決まった歳になった馬と、7歳から勝てなくなった馬（地方・香港・豪州は長く走る。欧米の牡馬は勝てば早く種牡馬に）。種牡馬になる条件は rgStudOK（牝馬は群れのある地域なら繁殖に。rivals.js の rvRetire）
function rgNewYear() {
  if (typeof OVS_STUD === 'object') fxYear();   // 為替（海外の種付け料と費用）
  for (const [rg, R] of Object.entries(RG)) {
    if (!rgUsed(rg)) continue;
    for (const h of rgActive(rg)) {
      if (nrCirc(h)) continue;   // 南関東と門別の地元の馬は地元の決まりで（narrival.js の nrNewYear）
      const a = ageOf(h), early = (rg === 'us' || rg === 'eu') && h.sx === 'M' && !h.gel && h.r.g1 >= 1 && a >= 4 && rnd() < 0.6;   // 欧米の G1 を勝った牡馬は4・5歳で種牡馬に
      const tw = ovsTwin(h);
      if (tw || a >= R.retire || early || (a >= 7 && rnd() < (h.r.w < 3 ? 0.35 : 0.12))) rvRetire(h);   // 型の馬は実在の種牡馬のほうで付ける（種牡馬にも年明けに足す候補にもしない。rivals.js の rvRetire）
    }
    rgHerdCrop(rg, S.year - 2);   // 群れの牝馬の仔から（herd.js）
  }
  nrNewYear();   // 南関東と門別の地元の馬の引退・門別の番組賞金の切り替え・厚みの新しい2歳（narrival.js）
}
// 種牡馬・繁殖牝馬になったときの戦績: 格の高い順（G1・JpnI、重賞、地元の S1 …）、同じ格なら着順の良い順に n 走（並びは新しい順に戻す。JRA の群れの牝馬も herd.js の HERD.keep 走）
// 戦績の格は 'G1'・'海外G1'・'JpnI'（races.js の gradeText）と、地方の重賞の 'S1'（地元の重賞の表 NAR_RACES）・'SI'（南関東の番組）・'H1'（門別の番組）。
// 前は H1 が G1 と同じ順、JpnI が G2 と同じ順になっていた
const HIST_RANK = g => { if (!g) return 9; const x = g.replace(/^海外/, ''); return x === 'G1' || x === 'JpnI' ? 0 : /^(G|Jpn)/.test(x) ? 1 : x === 'S1' || x === 'SI' || x === 'H1' ? 2 : 3; };
function rgKeepHist(h, n = RG[h.rg].keep) {
  const keep = h.hist.map((e, i) => ({ e, i })).sort((a, b) => HIST_RANK(a.e[3]) - HIST_RANK(b.e[3]) || (+a.e[4] || 99) - (+b.e[4] || 99) || a.i - b.i).slice(0, n);
  return keep.sort((a, b) => a.i - b.i).map(x => x.e);
}
// 種牡馬になる: 地方は JpnI 勝ち・重賞（交流）2勝・地元の重賞4勝、海外は G1 勝ち・重賞3勝・地元の重賞（G）4勝（香港は種牡馬・繁殖にならない）
const rgStudOK = h => RG[h.rg].studs > 0 && (h.rg === 'nar' ? h.r.g1 >= 1 || h.r.gw >= 2 || (h.lg || 0) >= 4 : h.r.g1 >= 1 || h.r.gw >= 3 || (h.lg || 0) >= 4);

// ---- 海外の種牡馬（js/data/ovsstud.js）と、海外での種付け ----
// 実在の種牡馬の名簿（REAL・SIRES）に、国と現地の通貨の種付け料（h.ovs）を持たせて足す。年を取ると2026年の種牡馬と同じ規則で種付けをやめる（breeding.js の studOut）。
// JRA と地方のライバル・セールの馬の父には選ばれない（日本の生産ではまれ）。海外のライバルの新しい世代の父には選ばれる（ovsPool）。
// プレイヤーは北半球（米国・欧州）の種牡馬に、牝馬を送って付けられる（種付け料と輸送・預け料・検疫。生まれる仔は持込馬）。豪州だけの種牡馬は南半球の時期なので付けられない
function applyOvsStud() {
  if (typeof OVS_STUD !== 'object') return;
  for (const [id, a] of Object.entries(OVS_STUD)) {
    const h = REAL[id]; if (!h || (h.stock && !h.ovs && !h.fdOvs && (h.era || h.stock !== 'sire'))) continue;   // 2026年の国内の種牡馬（豪州へシャトルするモーリスなど）はそのまま
    // 名馬（FD）でいまも海外で供用されている馬（Frankel・Sea The Stars・Tapit）は、能力・因子・紹介は名馬のまま、国と種付け料だけ現役のものにする
    h.fdOvs ??= h.stock === 'sire' && !h.era && !h.ovs;
    if (h.fdOvs) h.note = `${FD[id] ? FD[id][13] : h.note}。${a[10]}`;
    else { h.g = a[0].slice(); [h.d, h.t, h.gr, h.tm, h.hl] = a.slice(1, 6); h.note = a[10]; }
    h.ovs = { fee: a[6], cur: a[7], ctry: a[8], au: a[9] }; h.stock = 'sire'; h.era = 2026; h.f ||= [];
    h.fee = h.fee0 = ovsYen(a[6], a[7], true);   // 伝える力を決める最初の額（為替は表の値）
    if (!SIRES.includes(h)) SIRES.push(h);
    STUD_FEE26.set(id, h.fee);
  }
}
// 為替（円）: js/data/races.js の FX から、毎年1月に少し動く（S.fx。上下は表の値の0.75〜1.3倍）
const FX_DRIFT = { sd: 0.05, lo: 0.75, hi: 1.3, keys: ['USD', 'EUR', 'GBP', 'AUD'] };
// NZドル（カラカのセリ）は豪ドルと同じ割合で動かす（表の値の比のまま。毎年引く乱数を増やさないので、世界の乱数の流れは前と同じ）
const FX_TIED = { NZD: 'AUD' };
const fxNow = cur => FX_TIED[cur] ? Math.round(FX[cur] * fxNow(FX_TIED[cur]) / FX[FX_TIED[cur]] * 10) / 10 : (S && S.fx && S.fx[cur]) || FX[cur] || 100;
function fxYear() {
  S.fx ||= {};
  for (const c of FX_DRIFT.keys) S.fx[c] = Math.round(clamp(fxNow(c) * Math.exp(FX_DRIFT.sd * gauss()), FX[c] * FX_DRIFT.lo, FX[c] * FX_DRIFT.hi) * 10) / 10;
}
// 現地の通貨の額 → 万円（base: 表の為替で）
const ovsYen = (v, cur, base = false) => feeRound(v * (base ? FX[cur] : fxNow(cur)) / 10000);
const ovsFeeNow = s => { const o = ovsOf(s); return ovsYen(o.fee, o.cur); };
const CUR_SIGN = { USD: '$', EUR: '€', GBP: '£', AUD: 'A$', NZD: 'NZ$' };
const ovsFeeText = s => { const o = ovsOf(s); return `${CUR_SIGN[o.cur] || ''}${o.fee.toLocaleString()}`; };
// 海外の世界の種牡馬（米国・欧州で種牡馬になったライバル。rivals.js の RV_STUD.ovs）も、データの海外の種牡馬と同じく、牝馬を送って付けられる
// （種付けの一覧 stallionList・出どころ sireKind の 'ovs'・種付け料と送る費用・生まれる仔は持込馬）。データの海外の種牡馬（OVS_TWIN）になる型の馬は除く
// （2026年の暮れに世界を去る。rgNewYear。二重に出さない）。国と現地の通貨の種付け料は持たず、そのつど決める（ovsOf）:
// 国は所属（h.blk）、通貨はデータの海外の種牡馬の多い通貨（OVS_CUR。英国はポンド、アイルランドとフランスはユーロ）、種付け料は種付け料（万円。獲得賞金からの rvFirstFee と
// 毎年の見直し。ほかのライバルと同じ）を表の為替（FX。データの馬の最初の額 ovsYen(…, true) の逆）で現地の通貨に直し、きりのいい額に丸めたもの（OVS_STEP。実際の額の刻み
// $5,000・$7,500・$10,000・$12,500 … $50,000・$60,000・$75,000・$100,000 に合わせた）。払う額はデータの馬と同じく、その額をいまの為替で円にしたもの（breeding.js の feeOf）。
// 世界の中（群れの父の重み・やめる年）は前のまま万円の種付け料（feeNow）
const rgOvsStud = s => !!s && !s.real && !!s.rg && RV_STUD.ovs.rgs.includes(s.rg) && !ovsTwin(s);
const rgOvsStuds = () => rvAll().filter(h => h.st === 'stud' && rgOvsStud(h));
const OVS_CUR = { 米国: 'USD', 英国: 'GBP', アイルランド: 'EUR', フランス: 'EUR' };
const OVS_STEP = [[10000, 500], [50000, 2500], [100000, 5000], [Infinity, 25000]];
const curRound = v => { const u = OVS_STEP.find(([x]) => v < x)[1]; return Math.max(u, Math.round(v / u) * u); };
// 海外の種牡馬の国と現地の通貨の種付け料 { fee, cur, ctry }（データの馬は h.ovs、海外の世界の種牡馬はその場で）。海外の種牡馬でなければ null
const ovsOf = s => !s ? null : s.real ? s.ovs || null : rgOvsStud(s) ? (cur => ({ fee: curRound((s.fee || RV_FEE.min) * 10000 / FX[cur]), cur, ctry: s.blk }))(OVS_CUR[s.blk] || 'USD') : null;
// 海外での種付けの費用（万円の目安）: 牝馬の輸送（往復）・現地の預け料（約4か月。欧州 1日40ユーロ、米国 1日35ドル）・輸出と輸入の検疫
const OVS_TRIP = { 米国: { ship: 600, days: 120, day: ['USD', 35] }, 英国: { ship: 700, days: 120, day: ['EUR', 40] }, アイルランド: { ship: 700, days: 120, day: ['EUR', 40] }, フランス: { ship: 700, days: 120, day: ['EUR', 40] }, quar: 40 };
function ovsTrip(s) {
  const o = ovsOf(s), t = o && OVS_TRIP[o.ctry]; if (!t) return 0;
  return Math.round(t.ship + t.days * t.day[1] * fxNow(t.day[0]) / 10000 + OVS_TRIP.quar);
}
// プレイヤーが付けられる海外の種牡馬か（北半球の国）
const ovsBreedable = s => { const o = ovsOf(s); return !o || !!OVS_TRIP[o.ctry]; };
// 海外の繁殖牝馬を輸入する費用（万円の目安。片道の輸送と検疫）。ニュージーランドは公表の額が見つからない（NZB の空輸の表も日本行きは問い合わせ）ので豪州と同じ
const OVS_IMPORT = { 米国: 330, 英国: 380, アイルランド: 380, フランス: 380, 豪州: 280, ニュージーランド: 280, 香港: 250, UAE: 350, サウジ: 350, 韓国: 150 };
const importCost = h => h && h.rg && !rgHomeJP(h) ? OVS_IMPORT[h.blk] || 350 : 0;
applyOvsStud();
