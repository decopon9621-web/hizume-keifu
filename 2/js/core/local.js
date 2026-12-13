// 地方（南関東4場）の自分の馬: 開催日の暦・日ごとの番組・格付け・転厩・週ごとのレース（docs/design/nar/step1.md）
// ゲームの1週（JRA の土日）に、その週の南関東の開催日（JRA の週末から次の週末の前の日まで）をまとめて入れる（交流重賞の入れ方と同じ）。
// 週送りでは JRA と交流重賞を走らせたあとに、南関東の開催日を日付の順に走らせる。南関東に自分の馬がいなければ何もしない（乱数も引かない）。
// いれば、週ごとの種の別の乱数の流れ（subRng）で走らせるので、JRA と交流重賞の結果は南関東の馬が走っても休んでも変わらない
'use strict';

// ---- 開催日 ----
// { md, venue, kai（年度と回 R8-4）, n（日目）, last（開催の最終日）, night, rn（地元の番組のR数）, dx（その日の交流重賞の id）, wk（ゲームの週） }
// ---- 地区: 南関東（4場。格付けはポイント）と北海道（門別。格付けは番組賞金。js/data/monbetsu.js。docs/design/nar/monbetsu.md） ----
// h.loc.pts は、南関東の馬は格付ポイント、門別の馬は番組賞金（万円）。格の名前（A1・C3 など）は地区ごとの意味（同じ名前でも強さは違う）
const LOC_ALL = [...LOC_SOUTH, '門別'];
const isMon = at => at === '門別';
const locCircOf = at => isMon(at) ? '北海道' : '南関東';
const locBlock = at => isMon(at) ? '北海道' : at;   // 騎手・調教師の名簿（ppWorld().loc.nar）の鍵
const locKind = k => (k && (LOC_KIND[k] || MON_KIND[k])) || null;
const locCircName = h => h && h.loc ? locCircOf(h.loc.at) : '南関東';
const LOC_DAYS = (() => {
  const next = md => { const d = new Date(PROGRAM_YEAR, +md.slice(0, 2) - 1, +md.slice(2) + 1); return String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
  const out = [];
  for (const line of (LOC_DAYS_SRC.trim() + '\n' + MON_DAYS_SRC.trim()).split('\n')) {
    const [venue, kai, ds, nd, ex] = line.split('|');
    const mds = ds.split(',').flatMap(s => { const [a, b] = s.split('-'); const r = [a]; for (let i = 0; b && r[r.length - 1] !== b && i < 14; i++) r.push(next(r[r.length - 1])); return r; });
    const rx = Object.fromEntries((ex || '').split(',').filter(Boolean).map(s => s.split(':')));
    mds.forEach((md, i) => {
      const w = [...WEEKS].reverse().find(w => w.dates[0] <= md) || WEEKS[0], dx = PROGRAM.filter(p => p.extra && p.nar && p.venue === venue && p.md === md).map(p => p.id);
      out.push({ md, venue, kai, n: i + 1, last: i === mds.length - 1, night: (nd.length === 1 ? nd : nd[i]) === 'N', rn: (+rx[md] || 12) - dx.length, dx, wk: w.wk });
    });
  }
  return out.sort((a, b) => a.md.localeCompare(b.md) || LOC_ALL.indexOf(a.venue) - LOC_ALL.indexOf(b.venue));
})();
const LOC_WEEK = WEEKS.map(w => LOC_DAYS.filter(d => d.wk === w.wk));
const LOC_DAY = new Map(LOC_DAYS.map(d => [d.venue + d.md, d]));
// 地方の重賞（南関東の S重賞と門別の H重賞）。門別は番組賞金の1着 bp・相手の強さ str・2〜5着の割合 split（g は 35・20・10・5%）も持つ
const LOC_SG = (LOC_SG_SRC.trim() + '\n' + MON_SG_SRC.trim()).split('\n').map(line => { const [md, venue, nm, sg, dist, lay, age, sex, prize, bp, str, split] = line.split('|'); return { md, venue, nm, sg, dist: +dist, lay, age, sex, prize: +prize, bp: bp ? +bp : null, str: str ? +str : null, split: split || '' }; });
const locKai = d => +d.kai.split('-')[1];
const locDayText = d => `${locKai(d)}回${d.n}日目`;
// 南関東と門別で開く交流重賞（地方の枠で出られる。出られるのは同じ地区の馬）
const isLocExtra = p => !!p && p.extra && p.nar && LOC_ALL.includes(p.venue);

// ---- 日ごとの番組（全部 hashU だけで作る。開くたびに同じ。作り直しても同じ） ----
// 特別戦の名前: 大井は星座（実際の大井の特別戦に多い）、ほかの場は花と木
const LOC_STAR = ['おひつじ座', 'おうし座', 'ふたご座', 'かに座', 'しし座', 'おとめ座', 'てんびん座', 'さそり座', 'いて座', 'やぎ座', 'みずがめ座', 'うお座', 'へび座', 'わし座', 'こと座', 'はくちょう座', 'ペガスス座', 'オリオン座', 'カシオペヤ座', 'いるか座', 'こぐま座', 'りゅう座', 'ケフェウス座', 'ぎょしゃ座'];
const LOC_FLOWER = ['さくら', 'つつじ', 'あじさい', 'ひまわり', 'コスモス', 'すずらん', 'ききょう', 'りんどう', 'すみれ', 'なでしこ', 'もみじ', 'いちょう', 'ふじ', 'はなみずき', 'あやめ', 'さつき', 'やまゆり', 'つばき', 'しらうめ', 'すいせん', 'かえで', 'くすのき'];
const LOC_KUMI_NM = ['五六', '三四', '一二'];
// 格の並び（番組の早いRほど下の格）
const LOC_ORDER = ['2n', '2', '3', 'C3', 'C2', 'C1', '2s', '3s', 'C2s', 'C1s', 'B3', 'B2', 'B1', 'B3s', 'B2s', 'B1s', 'A2', 'A1'];
const locKindNm = k => k === '2n' ? '2歳新馬' : k === '2' ? '2歳' : k === '3' ? '3歳' : k === 'A1' ? 'オープン' : k.replace(/s$/, '');
// 戦績の行に残す地元のレースの格（races.js の raceCond）: 出られる格（選抜特別・組も）。2・3歳戦は新馬・選抜・一般、門別は番組の名前（アタックチャレンジなど）
function locCondName(rc) {
  const kind = locKind(rc.lk); if (!kind) return '';
  const k = (rc.lk || '').replace(/^m(?=[23ABC])/, ''), sel = kind.sel ? '選抜' : '';
  if (kind.nm) return kind.nm;
  if (/^[23]/.test(k)) return k === '2n' ? '新馬' : sel || '一般';
  if (rc.lk === 'A1') return 'オープン';
  if (rc.mon && kind.kumi && rc.kumi != null) return MON_KUMI.C4.nm[rc.kumi];   // 門別の C4 の組（C4-1 がいちばん上）
  const g = (rc.gs || kind.g || []).join('・') + sel;
  return kind.kumi && rc.kumi != null ? `${g}（${LOC_KUMI.nm[rc.kumi]}の組）` : g;
}
// 1日の約束: どの格の馬にも開催ごとに出られるレースがあるように、日ごとに必ず置く格（B2 と B1 は日目で入れ替え、A1・A2 は3日に2日）。
// 3歳戦は1〜6月は1日2つ、7〜10月は1つ。2歳戦は5月から（新馬は10月まで）
function locDayPlan(d, m) {
  const k = ['C3', 'C2', 'C1', 'B3', d.n % 2 ? 'B2' : 'B1'];
  if (d.n % 3 === 1) k.push('A1'); else if (d.n % 3 === 2) k.push('A2');
  if (m <= 10) k.push('3');
  if (m <= 6) k.push('3');
  if (m >= 5 && m <= 10) k.push('2n');
  if (m >= 6) k.push('2');
  return k;
}
const LOC_PROG = new Map();   // ゲームを替えたら clearGameCaches で消す。鍵にも種を入れる
function locProgram(d, y = S.year) {
  const key = (S.seed || 1) + '|' + y + '|' + d.venue + d.md;
  let a = LOC_PROG.get(key);
  if (!a) { if (LOC_PROG.size > 600) LOC_PROG.clear(); a = locCertFix(locBuildDay(d, y), d); LOC_PROG.set(key, a); }   // 実際の JRA 認定競走・指定競走（locjra.js）
  return a;
}
// 出走できる頭数（docs/design/nar/fullgate-research.md）。T: LOC_TRACK の場か MON_TRACK、k: 番組の種類、sg: 重賞か、md: 月日。
// 返す full はふだんの上限。2歳戦と重賞のほかで fx の決まりに当たれば、p の割合で上限を超えて組む（頭数は w の重み）
function locGate(T, dist, k, sg, md) {
  const F = sg && T.fullG ? T.fullG : T.full, full = F[dist] || F.def;
  if (sg || !k || /^m?2/.test(k)) return { full, p: 0 };
  const sel = !!(locKind(k) || {}).sel, f = (T.fx || []).find(x => x.d.includes(dist) && (sel ? x.s : x.n) && (!x.md || (md >= x.md[0] && md <= x.md[1])));
  return f ? { full, p: sel ? f.s : f.n, w: f.w } : { full, p: 0 };
}
// 頭数（新馬と門別の重賞のほか）: 上限を超えて組む回はその頭数（乱数は hx・hy で、ほかのくじを動かさない）。ふだんは上限から少ないほうへ細く延ばす
const locHeads = (T, G, U, r, u) => G.p && U('hx', r) < G.p ? G.w[pickU(G.w.map(z => z[1]), U('hy', r))][0] : Math.max(5, G.full - Math.floor(u * u * (T.hk || 0.7) * (G.full - 4)));
// ---- 実際の番組（js/data/locprog.js。tools/program/locprog.pl が南関東の番組表と門別の1日の番組から作る） ----
// 1行: 月日|場|R|名前|距離|種類|出られる格|年齢|性|1着|印（S 地方の重賞・J JRA 交流・C JRA 認定・p 前の年度の番組）。場+月日 → その日の行
const LOC_REAL = (() => {
  const m = new Map(); if (typeof LOC_PROG_SRC !== 'string') return m;
  for (const l of LOC_PROG_SRC.trim().split('\n')) {
    const [md, venue, r, nm, dist, lk, gs, age, sex, prize, fl] = l.split('|'), k = venue + md;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push({ r: +r, nm, dist: +dist, lk, gs: gs ? gs.split(',') : null, age, sex, prize: prize === '' ? null : +prize, fl: fl || '' });
  }
  return m;
})();
// 距離の内外: 場の距離の表、なければコースの表。大井の1650m（コースの表にない）は外回り
const LOC_LAY = { 大井1650: '外' };
function locLay(v, dist) {
  const s = ((isMon(v) ? MON_TRACK : LOC_TRACK[v]).dist.find(([x]) => parseInt(x, 10) === dist) || [])[0];
  if (s) return s.replace(/^\d+/, '');
  const cd = COURSE_DATA[v] && COURSE_DATA[v].d['ダ' + dist];
  return cd && /[内外]$/.test(cd.lp) ? cd.lp.slice(-1) : LOC_LAY[v + dist] || '';
}
// 実際の番組の日: レースの条件（種類・出られる格 gs・年齢・性・距離・1着）はその行のまま。相手の強さ・格付ポイント・門別の番組賞金は種類の値、
// 頭数は作った番組と同じ決まり（hashU。出馬表の頭数は使わない）。地方の重賞の行は LOC_SG の行（番組にその行のない日は11R に）。
// 名前のある行は rnm（組の名前を足さない）。JRA 交流は exchDay が同じ名前の行を置き換える
function locRealDay(d, y, rows) {
  const mon = isMon(d.venue), T = mon ? MON_TRACK : LOC_TRACK[d.venue], md = d.md, m = +md.slice(0, 2);
  const U = (...k) => hashU(S.seed || 1, mon ? 'locm' : 'locp', y, d.venue, md, ...k);
  const left = new Set(LOC_SG.filter(x => x.venue === d.venue && x.md === md));
  const sgOf = x => { if (!x.fl.includes('S')) return null; const s = [...left].find(z => x.nm.includes(z.nm)) || [...left][0]; if (s) left.delete(s); return s || null; };
  const list = rows.map(x => ({ x, sg: sgOf(x) }));
  for (const s of left) { const i = list.findIndex(z => !z.sg && z.x.r === 11), j = i >= 0 ? i : list.length - 1; if (j >= 0 && !list[j].sg) list[j].sg = s; }
  return exchDay(d, list.map(({ x, sg }) => {
    const r = x.r, k = x.lk, kind = locKind(k), dist = sg ? sg.dist : x.dist, lay = sg ? sg.lay : locLay(d.venue, dist);
    const G = locGate(T, dist, k, sg, md), u = U('h', r);
    const heads = mon ? (sg ? Math.min(G.full, 7 + Math.floor(u * 8)) : k === 'm2n' ? 6 + Math.floor(u * 7) : locHeads(T, G, U, r, u)) : k === '2n' ? 5 + Math.floor(u * 6) : locHeads(T, G, U, r, u);
    const nm = sg ? sg.nm : x.nm || (mon ? (kind.nm ? monAt(kind.nm, md) : k.slice(1)) : locKindNm(k));
    const age = sg ? sg.age : x.age, sex = sg ? sg.sex : x.sex;
    let prize, str;
    if (mon) { prize = sg ? sg.prize : monAt(kind.p1, md); str = sg ? sg.str : monAt(kind.str, md); }
    else {
      const pv = T.p1 && T.p1[k] != null ? T.p1[k] : kind.p1;
      // 番組の1着があればそれ（重賞の行も。黒潮盃は番組の1,700万）。地方の重賞が別の行に入ったとき（番組にその重賞の行がない日）と前の年度で埋めた日は表の額
      const own = x.prize != null && (!sg || x.fl.includes('S'));
      prize = own ? x.prize : sg ? sg.prize : Array.isArray(pv) ? (m <= (pv[2] || 6) ? pv[0] : pv[1]) : pv;
      str = sg ? LOC_SG_STR[age === '2' ? 2 : age === '3' ? 3 : 'u'] + LOC_SG_STR.g[sg.sg] : kind.str;
    }
    const rc = { id: `l:${md}${d.venue}${r}`, md, venue: d.venue, r, nm, lk: k, sg: sg ? sg.sg : null, g: null, sf: 'ダ', dist, lay, age, sex, wt: '定量', cls: k === '2n' || k === 'm2n' ? 'shinba' : 'loc',
      extra: true, nar: true, loc: true, night: d.night, prize, heads, field: heads, str, m, wk: d.wk, kai: d.kai, day: d.n };
    if (!sg && x.gs) rc.gs = x.gs;
    if (!sg && x.nm) rc.rnm = true;
    // 南関東の JRA 認定競走・JRA 指定競走は、番組の名前（「JRA認定」「JRA指定競走」）で印を付ける（locjra.js の locCertOf。前の年度で埋めた日も、表 LOC_CERT にない日も）
    if (!mon && /JRA指定/.test(x.nm)) rc.lcert = 'd'; else if (!mon && /JRA認定/.test(x.nm)) rc.lcert = 'n';
    if (mon) Object.assign(rc, { mon: true, bp: sg ? MON_GBP.map(f => Math.round(sg.bp * f)) : monAt(kind.bp, md), cert: !sg && x.fl.includes('C'), gsplit: !!(sg && sg.split === 'g') });
    return rc;
  }));
}
function locBuildDay(d, y) {
  const real = LOC_REAL.get(d.venue + d.md); if (real) return locRealDay(d, y, real);   // 番組のない日（2026年12月の浦和の初日 12/21）だけ下の作り方
  if (isMon(d.venue)) return monBuildDay(d, y);
  const U = (...k) => hashU(S.seed || 1, 'locp', y, d.venue, d.md, ...k), m = +d.md.slice(0, 2), T = LOC_TRACK[d.venue];
  const sg = LOC_SG.find(x => x.venue === d.venue && x.md === d.md), n = d.rn - (sg ? 1 : 0);
  const kinds = locDayPlan(d, m).slice(0, n);
  const mix = Object.entries(LOC_MIX).map(([k, w]) => [k, w * (k === '3' ? (m <= 10 ? 1 : 0.6) : k === '2' ? (m < 6 ? 0 : m >= 9 ? 3 : 1) : k === 'C3' && m <= 6 ? 1.2 : k === 'C2' && m >= 7 ? 1.2 : 1)]);
  for (let i = 0; kinds.length < n; i++) kinds.push(mix[pickU(mix.map(x => x[1]), U('k', i))][0]);
  // 普通戦の一部を選抜特別に（C2・C1・B3・B2・B1・2歳・3歳）
  const kk = kinds.map((k, i) => LOC_KIND[k + 's'] && U('s', i) < LOC_SEL ? k + 's' : k);
  kk.sort((a, b) => LOC_ORDER.indexOf(a) - LOC_ORDER.indexOf(b));
  if (kk.length >= 11) kk.push(kk.splice(Math.min(5, kk.length - 1), 1)[0]);   // 最終レースは下の格（メインは11R）
  // Rの番号: 交流重賞の日は11Rを空ける（交流重賞の番組の R は 0）。S重賞は11R
  const nums = [], skip = d.dx.length ? 11 : 0;
  for (let r = 1; nums.length < d.rn; r++) if (r !== skip) nums.push(r);
  const list = kk.map(k => ({ k })); if (sg) list.splice(Math.min(10, list.length), 0, { sg });
  const used = new Set();
  return exchDay(d, list.map((x, i) => {   // exchDay: JRA 交流（exchange.js）
    const r = nums[i] ?? i + 1, k = x.k, kind = k && LOC_KIND[k], young = k && /^2/.test(k);
    let dist, lay;
    if (x.sg) { dist = x.sg.dist; lay = x.sg.lay; }
    else {
      // 2歳は1600mまで（新馬は1500mまで）、3歳戦は1800mまで、2400m より長いのは A・B級だけ。浦和の1300m は C3 と2・3歳だけ（2026年の番組）
      const three = k === '3' || k === '3s';
      // 大井の2400外は C2〜B級（ooi-research.md の表7）。2600m は A・B級だけ
      const ds = T.dist.filter(([s]) => { const v = parseInt(s, 10); return (young ? v <= (k === '2n' ? 1500 : 1600) : three ? v <= 1800 : v < 2400 || (v === 2400 && k !== 'C3') || /^[AB]/.test(k)) && (v !== 1300 || young || three || k === 'C3'); });
      const s = ds[pickU(ds.map(x => x[1]), U('d', r))][0]; dist = parseInt(s, 10); lay = s.replace(/^\d+/, '');
    }
    // 頭数: 新馬は5〜10頭。ほかは出走できる頭数（場・距離・種類・時期。locGate）から
    const u = U('h', r), heads = k === '2n' ? 5 + Math.floor(u * 6) : locHeads(T, locGate(T, dist, k, x.sg, d.md), U, r, u);
    let nm;
    if (x.sg) nm = x.sg.nm;
    else if (kind.sel) {
      const pool = d.venue === '大井' ? LOC_STAR : LOC_FLOWER;
      let j = Math.floor(U('n', r) * pool.length); while (used.has(j)) j = (j + 1) % pool.length; used.add(j);
      nm = pool[j] + (k === 'A1' ? '賞' : '特別');
    } else nm = locKindNm(k);
    const age = x.sg ? x.sg.age : young ? '2' : k === '3' || k === '3s' ? '3' : '3+';
    const pv = T.p1 && T.p1[k] != null ? T.p1[k] : kind && kind.p1;   // 場ごとの1着の表（なければ大井の額）。[前, 後, 前の終わりの月] は月で変わる
    const prize = x.sg ? x.sg.prize : Array.isArray(pv) ? (m <= (pv[2] || 6) ? pv[0] : pv[1]) : pv;
    const str = x.sg ? LOC_SG_STR[age === '2' ? 2 : age === '3' ? 3 : 'u'] + LOC_SG_STR.g[x.sg.sg] : kind.str;
    return { id: `l:${d.md}${d.venue}${r}`, md: d.md, venue: d.venue, r, nm, lk: k || null, sg: x.sg ? x.sg.sg : null, g: null, sf: 'ダ', dist, lay, age, sex: x.sg ? x.sg.sex : '',
      wt: '定量', cls: k === '2n' ? 'shinba' : 'loc', extra: true, nar: true, loc: true, night: d.night, prize, heads, field: heads, str, m, wk: d.wk, kai: d.kai, day: d.n };
  }));
}
// ---- 門別の日ごとの番組（南関東と同じく hashU だけで作る） ----
// 時期で変わる値（[[その日まで, 値], ...]）の、月日 md の値
const monAt = (v, md) => Array.isArray(v) && Array.isArray(v[0]) && typeof v[0][0] === 'string' ? (v.find(([e]) => md <= e) || v[v.length - 1])[1] : v;
const monOn = (k, md) => { const w = MON_KIND[k].mon; return !w || (md >= w[0] && md <= w[1]); };
// 特別戦の名前（北海道の花と土地。実際の門別の特別戦の協賛の名前は使わない）
const MON_NAME = ['すずらん', 'はまなす', 'ラベンダー', 'えぞまつ', 'ななかまど', 'ライラック', 'こぶし', 'えぞりんどう', '日高', '襟裳', '沙流川', '富川', '鵡川', '静内', '浦河', '新冠', '平取', '様似', 'アポイ', '幌尻', 'ポロシリ', 'オーロラ', '北斗', '昴', '天の川', 'シリウス'];
// 1日の約束: どの格の馬にも開催ごとに出られるレースがあるように、日ごとに必ず置く種類（2歳・3歳条件は時期のあるものだけ）
// 並びが大事（n を超えた分は後ろから落ちる）: 一般 → 2歳の1つ目 → 3歳条件 → 2歳の残り。3歳条件の時期（6/4 まで）は C4 の約束を2つに
function monDayPlan(d, md) {
  const y3 = monOn('m3m', md), m = +md.slice(0, 2);
  const k = [...(y3 ? ['mC4', 'mC4'] : ['mC4', 'mC4', 'mC4']), 'mC3', d.n % 2 ? 'mC2' : 'mC1', d.n % 2 ? 'mB4' : 'mB3', ['mA3', 'mA1', 'mA4', 'mA2'][d.n % 4]];
  if (monOn('m2n', md)) k.push('m2n');
  if (y3) { k.push('m3m', 'm3c'); if (monOn('m3s', md) && d.n % 2 === 1) k.push('m3s'); }
  if (monOn('m2a', md)) k.push('m2a');
  if (monOn('m2m', md)) k.push('m2m');
  if (monOn('m2c3', md)) k.push('m2c3');
  if (monOn('m2w', md) && d.n === 3) k.push('m2w');
  if (monOn('m2o', md) && d.n % 3 === 0) k.push('m2o');
  if (monOn('m2n', md) && m <= 5) k.push('m2n');
  if (monOn('m2m', md) && m >= 10) k.push('m2m');
  return k;
}
// 種類ごとに置ける距離（2歳は 1000・1100・1200 が多い。1800m は B級より上の特別、1100m は2歳だけ。monbetsu-research.md の「コース」）
const monDists = k => k === 'm2n' ? ['1000外', '1100外', '1200外'] : k === 'm2a' ? ['1000外', '1100外', '1200外', '1600内'] : k === 'm2m' ? ['1000外', '1100外', '1200外', '1500内', '1700外']
  : k === 'm2c3' ? ['1000外', '1200外'] : k === 'm2w' || k === 'm2o' ? ['1000外', '1200外', '1700外'] : /^m3/.test(k) ? ['1000外', '1200外', '1700外']
  : /^m[AB]/.test(k) ? ['1000外', '1200外', '1700外', '1800外', '1600内', '1500内'] : k === 'mC1' || k === 'mC2' || k === 'mC3s' || k === 'mC4s' ? ['1000外', '1200外', '1700外', '1600内', '1500内'] : ['1000外', '1200外', '1700外'];
function monBuildDay(d, y) {
  const U = (...k) => hashU(S.seed || 1, 'locm', y, d.venue, d.md, ...k), md = d.md, m = +md.slice(0, 2), T = MON_TRACK;
  const sgs = LOC_SG.filter(x => x.venue === d.venue && x.md === md), n = d.rn - sgs.length;
  const kinds = monDayPlan(d, md).slice(0, n);
  const mix = Object.entries(MON_MIX).filter(([k]) => monOn(k, md));
  for (let i = 0; kinds.length < n; i++) kinds.push(mix[pickU(mix.map(x => x[1]), U('k', i))][0]);
  kinds.sort((a, b) => MON_ORDER.indexOf(a) - MON_ORDER.indexOf(b));
  if (kinds.length >= 11) kinds.push(kinds.splice(Math.min(4, kinds.length - 1), 1)[0]);   // 最終レースは下の格（メインは11・12R）
  const nums = [], skip = d.dx.length ? 11 : 0;
  for (let r = 1; nums.length < d.rn; r++) if (r !== skip) nums.push(r);
  const list = kinds.map(k => ({ k })); for (const sg of sgs) list.splice(Math.min(11, list.length), 0, { sg });
  const used = new Set();
  return exchDay(d, list.map((x, i) => {   // exchDay: JRA 交流（exchange.js）
    const r = nums[i] ?? i + 1, k = x.k, kind = k && MON_KIND[k];
    let dist, lay;
    if (x.sg) { dist = x.sg.dist; lay = x.sg.lay; }
    else { const W = /^m2/.test(k) ? MON_DIST_Y2 : MON_DIST_UP, ds = monDists(k).map(s => [s, W[s] || 1]), s = ds[pickU(ds.map(z => z[1]), U('d', r))][0]; dist = parseInt(s, 10); lay = s.replace(/^\d+/, ''); }
    // 頭数: 重賞は7〜14頭を距離の上限で頭打ち（2025年の重賞の中央値9頭）、新馬は6〜12頭、ほかは12頭から（1200m の春と最終の開催は13〜16頭の回がある。locGate）
    const G = locGate(T, dist, k, x.sg, md), u = U('h', r);
    const heads = x.sg ? Math.min(G.full, 7 + Math.floor(u * 8)) : k === 'm2n' ? 6 + Math.floor(u * 7) : locHeads(T, G, U, r, u);
    let nm;
    if (x.sg) nm = x.sg.nm;
    else if (kind.nm) nm = monAt(kind.nm, md);
    else if (kind.sel) { let j = Math.floor(U('n', r) * MON_NAME.length); while (used.has(j)) j = (j + 1) % MON_NAME.length; used.add(j); nm = MON_NAME[j] + (k === 'mA1' ? '賞' : '特別'); }
    else nm = k.slice(1);   // C4・C3 の普通戦（組は走らせるときに。locRaceFor）
    const age = x.sg ? x.sg.age : kind.age || '3+';
    const prize = x.sg ? x.sg.prize : monAt(kind.p1, md), str = x.sg ? x.sg.str : monAt(kind.str, md);
    const bp = x.sg ? MON_GBP.map(f => Math.round(x.sg.bp * f)) : monAt(kind.bp, md);
    return { id: `l:${md}${d.venue}${r}`, md, venue: d.venue, r, nm, lk: k || null, sg: x.sg ? x.sg.sg : null, g: null, sf: 'ダ', dist, lay, age, sex: x.sg ? x.sg.sex : '',
      wt: '定量', cls: k === 'm2n' ? 'shinba' : 'loc', extra: true, nar: true, loc: true, mon: true, night: d.night, prize, heads, field: heads, str, m, wk: d.wk, kai: d.kai, day: d.n,
      bp, cert: !!(kind && kind.cert && md <= kind.cert), gsplit: !!(x.sg && x.sg.split === 'g') };
  }));
}
// レースの id から（今年の番組）
function locRace(id) {
  const mt = /^l:(\d{4})(.+?)(\d+)$/.exec(id || ''); if (!mt) return null;
  const d = LOC_DAY.get(mt[2] + mt[1]); if (!d) return null;
  return locProgram(d).find(rc => rc.r === +mt[3]) || null;
}
// 走らせるときのレース: 普通戦の組は、出る自分の馬の組（いちばん上の組）。強さと名前に入れる
function locRaceFor(rc, hs) {
  const kind = locKind(rc.lk);
  if (!kind || !kind.kumi || rc.jx) return rc;   // JRA 交流（exchange.js）は組を当てない（名前と強さは置き換えた番組のまま）
  if (rc.mon) {   // 門別の C4 の普通戦: 出る自分の馬の組（C4-1 がいちばん上）。強さと名前に入れる
    const ku = Math.min(...hs.map(h => (h.loc && h.loc.kumi) || 0)), K = MON_KUMI.C4;
    return { ...rc, nm: rc.rnm ? rc.nm : K.nm[ku], str: rc.str + K.adj[ku], kumi: ku };   // rnm: 実際の番組の名前のまま
  }
  const ku = Math.max(...hs.map(h => (h.loc && h.loc.kumi) || 0));
  return { ...rc, nm: rc.rnm ? rc.nm : rc.nm + LOC_KUMI_NM[ku], str: rc.str + LOC_KUMI.adj[ku], kumi: ku };
}
// 斤量（定量）: 3歳以上 牡56・牝54。2歳は9月まで牡牝54、10月から牡55・牝54。
// 門別の2歳は 9/10 まで 55（牝も）、9/15 から牡56・牝55（令和8年度の番組編成要領）
// 門別の3歳以上は牡57・牝55（南関東より1kg重い）
const locWeight = (sx, age, p) => p && isMon(p.venue) ? (age <= 2 ? (p.md <= '0910' ? 55 : sx === 'F' ? 55 : 56) : sx === 'F' ? 55 : 57)
  : age <= 2 ? (sx === 'F' || mdMonth(p.md) <= 9 ? 54 : 55) : sx === 'F' ? 54 : 56;

// ---- 格付け ----
const locHalf = (m = S.month) => m <= 6 ? 0 : 1;
// ポイント pts・年齢 a・月 m の格。2歳は '2'（まだ走っていなければ '2n'）、3歳の格付け前は '3'、C3 の下限に届かなければ null（走れない）
function locGradeOf(pts, a, m = S.month, starts = 1) {
  if (a <= 2) return starts ? '2' : '2n';
  const T = LOC_GRADE_THR[locHalf(m)][Math.min(8, a)];
  for (let i = 0; i < LOC_GRADES.length; i++) {
    let t = T[i]; if (t == null || (a === 3 && m < LOC_GRADE_OPEN3[i])) continue;
    if (a === 4 && i === 7 && m >= 4 && m <= 6) t = 20;
    if (pts >= t) return LOC_GRADES[i];
  }
  return a === 3 ? '3' : null;
}
// 格の中の組（下・中・上）: その格の下限から上の格の下限までのどこにいるか
function locKumiOf(pts, g, a, m = S.month) {
  const i = LOC_GRADES.indexOf(g); if (i < 0) return pts >= 300 ? 2 : pts >= 100 ? 1 : 0;
  const T = LOC_GRADE_THR[locHalf(m)][Math.min(8, a)], lo = T[i] ?? 0, hi = i > 0 && T[i - 1] != null ? T[i - 1] : lo + 1500;
  const f = (pts - lo) / Math.max(1, hi - lo);
  return f < 1 / 3 ? 0 : f < 2 / 3 ? 1 : 2;
}
const locGradeText = h => {
  const L = h.loc; if (!L) return ''; const g = L.g;
  if (isMon(L.at)) return monGradeName(g, L.kumi);
  return g === '2n' ? '2歳（未出走）' : g === '2' ? '2歳' : g === '3' ? '3歳（格付け前）' : g ? `${g}・${LOC_KUMI.nm[L.kumi || 0]}の組` : '格付けなし';
};
// ---- 門別の格付け（番組賞金。js/data/monbetsu.js の MON_THR・MON_Y2・MON_Y3） ----
// 今週の月日（JRA の週の初めの日）
const locMdNow = () => WEEKS[S.week].dates[0];
// 番組賞金 pts・年齢 a・戦数 n・勝ち数 w の格。2歳は 新馬 2n・未勝利 2m・1〜3組 2-1〜2-3。3歳は4回（6/4）まで 未勝利 3m・3歳条件 3-1〜3-4（300超は一般）。ほかは A1〜C4
// gen: 3歳条件でなく一般に入る3歳（中央で賞金のあった馬・ほかの地区から来た馬。3歳条件は門別の経歴馬・未出走馬・中央で賞金のない馬）
function monGradeOf(pts, a, n, w, md = locMdNow(), gen = false) {
  if (a <= 2) return !n ? '2n' : !w ? '2m' : MON_Y2.find(([t]) => pts > t)[1];
  if (a === 3 && !gen && md <= MON_Y3_END && pts <= MON_Y3_UP) return !w ? '3m' : MON_Y3.find(([t]) => pts > t)[1];
  return MON_GRADES[MON_THR.findIndex(t => pts > t)];
}
// 格の中の組（0 がいちばん上）。C4 は4組（番組賞金 80 を4つの帯に分けたとみる）、ほかは上と下の2組
// 番組賞金の一般の格（A1〜C4）
const monGen = pts => MON_GRADES[MON_THR.findIndex(t => pts > t)];
// 3歳条件の馬（'3-1'〜'3-4'）の組は、番組賞金の一般の格の組（2026年の実際の番組では一般の番組に出る。locCan。C4 の普通戦の強さと名前は locRaceFor がこの組で付ける）
function monSub(pts, g) {
  if (/^3-/.test(g || '')) g = monGen(pts);
  const i = MON_GRADES.indexOf(g); if (i < 0) return 0;
  const lo = Math.max(0, MON_THR[i]), hi = i > 0 ? MON_THR[i - 1] : lo + 400, f = (pts - lo) / Math.max(1, hi - lo);
  return g === 'C4' ? (f >= 0.75 ? 0 : f >= 0.5 ? 1 : f >= 0.25 ? 2 : 3) : f >= 0.5 ? 0 : 1;
}
const monGradeName = (g, ku = 0) => g === '2n' ? '2歳（新馬）' : g === '2m' ? '2歳（未勝利）' : /^2-/.test(g || '') ? `2歳${g.slice(2)}組` : g === '3m' ? '3歳（未勝利）'
  : /^3-/.test(g || '') ? `3歳条件${g.slice(2)}組` : g === 'C4' ? MON_KUMI.C4.nm[ku || 0] : g ? `${g}${MON_KUMI.def.nm[ku ? 1 : 0]}` : '格付けなし';
// 番組の「出られる格」（'C3-1' はその格の上の組だけ）に、格 g・組 ku の馬が入るか
const monGOk = (tokens, g, ku) => tokens.some(t => t === g || t === `${g}-${(ku || 0) + 1}`);
// 一般の格の並び（昇級・降級の知らせ）
const monRank = g => MON_GRADES.indexOf(g);
// 中央の本賞金（万円）から転入のポイント
const locPtsFromJra = e => Math.round(Math.min(e, LOC_MOVE.cap) + LOC_MOVE.k * Math.max(0, e - LOC_MOVE.cap));
// レースの格付ポイント（1〜5着）。重賞は年齢と格の表、交流重賞は Jpn の格
function locPts(rc, pos, a) {
  if (!pos || pos > 5) return 0;
  if (isMon(rc.venue)) {   // 門別の番組賞金（地元の番組は rc.bp、交流重賞は表2の1着に 28・21・14・7%）
    if (rc.bp) return rc.bp[pos - 1] || 0;
    const b = MON_JPN_BP[rc.nm]; return b ? Math.round(b * MON_GBP[pos - 1]) : 0;
  }
  if (rc.sg || (rc.g && rc.extra)) {
    const grp = rc.age === '2' ? 2 : rc.age === '3' ? 3 : 'u', key = rc.sg ? (rc.sex === 'F' ? { SI: 'SII', SII: 'SIII', SIII: 'fSIII' }[rc.sg] : rc.sg) : rc.g;
    const tab = LOC_GPTS[grp], v = tab[key] ?? tab[key === 'G1' ? 'Jpn1' : 'Jpn3'] ?? 0;
    return Math.round(v * LOC_GSPLIT[pos - 1]);
  }
  const k = LOC_KIND[rc.lk]; if (!k) return 0;
  const p1 = Array.isArray(k.pt) ? k.pt[mdMonth(rc.md) <= 6 ? 0 : 1] : k.pt;
  return Math.round(p1 * [1, 0.4, 0.25, 0.15, 0.1][pos - 1]);
}
// 格と組を付け直す（週の終わり。1月と7月は基準が上がるので降級もある）。変わった馬は週のレポートに
function locRegrade(rep) {
  for (const h of locHorses()) {
    const L = h.loc, a = ageOf(h);
    if (isMon(L.at)) {   // 門別（番組賞金）
      const g = monGradeOf(L.pts, a, h.r.n, h.r.w, undefined, !!L.gen), ku = monSub(L.pts, g);
      if (g !== L.g && rep && monRank(g) >= 0 && monRank(L.g) >= 0) rep.notes.push(`${esc(h.nm)}が${monRank(g) < monRank(L.g) ? '昇級' : '降級'}しました（${L.g} → ${g}・番組賞金 ${L.pts}万円）`);
      else if (g !== L.g && rep && monRank(g) >= 0) rep.notes.push(`${esc(h.nm)}が門別の一般の${g}に格付けされました（番組賞金 ${L.pts}万円）`);
      L.g = g; L.kumi = ku;
      continue;
    }
    const g = locGradeOf(L.pts, a, S.month, h.r.n), ku = locKumiOf(L.pts, g, a);
    if (g !== L.g && rep && LOC_GRADES.includes(g) && LOC_GRADES.includes(L.g)) {
      const up = LOC_GRADES.indexOf(g) < LOC_GRADES.indexOf(L.g);
      rep.notes.push(`${esc(h.nm)}が${up ? '昇級' : '降級'}しました（${L.g} → ${g}・ポイント ${L.pts}）`);
    } else if (g !== L.g && rep && LOC_GRADES.includes(g)) rep.notes.push(`${esc(h.nm)}が${g}に格付けされました（ポイント ${L.pts}）`);
    else if (g !== L.g && rep && !g) rep.notes.push(`${esc(h.nm)}は格付ポイント${L.pts}で C3 の下限に届かず、格付けされません（南関東のレースに出られません）`);
    L.g = g; L.kumi = ku;
  }
}

// ---- 転厩（JRA → 南関東。1歩目は片道） ----
const locHorses = () => mine().filter(h => h.st === 'train' && h.loc);
const isLocal = h => !!(h && h.loc && h.st === 'train');
// 転入できるか: { ok, why, pts, g, debut }。2〜6歳は中央の本賞金の下限（足りなければ4〜6歳は勝ち数）。7・8歳は A級に入る馬だけ。まだ走っていない2・3歳は南関東でデビュー
// at: 移る場（ないときは南関東）。南関東 → 門別・門別 → 南関東の移籍もここで（同じ地区の中は移れない）
function locMoveCheck(h, at = '大井') {
  if (!h || h.st !== 'train') return { ok: false, why: '現役の競走馬だけが移れます' };
  if (h.loc && locCircOf(h.loc.at) === locCircOf(at)) return { ok: false, why: `${h.loc.at}所属です` };
  if (cardNow() && cardNow().races.some(c => c.F.some(r => r.hid === h.id))) return { ok: false, why: '今週の出馬投票を済ませています' };
  if (h.loc && locCardRid(h)) return { ok: false, why: '今週の出馬投票を済ませています' };
  if (isMon(at)) return monMoveCheck(h);
  const a = ageOf(h), e = h.r.e, m = S.month;
  if (h.loc) return locFromMon(h, a, e, m);
  if (!h.r.n) return a <= 3 ? { ok: true, debut: true, pts: 0, g: locGradeOf(0, a, m, 0), why: '' } : { ok: false, why: '4歳からは、まだ走っていない馬は移れません' };
  let pts = locPtsFromJra(e);
  if (a === 4 && m >= 7) pts = Math.max(pts, LOC_MOVE.late4);   // 600万に届かない馬は600（本賞金が多い馬が下の格に入らないように、多いほうをとる）
  const g = locGradeOf(pts, a, m, h.r.n);
  if (a >= 7) return a <= 8 && (g === 'A1' || g === 'A2') ? { ok: true, pts, g } : { ok: false, why: '7歳からは A級に格付けされる馬だけが移れます', pts, g };
  const minE = LOC_MOVE.minE[a], minW = LOC_MOVE.minW[a];
  if (e < minE && !(minW && h.r.w >= minW)) return { ok: false, why: `${a}歳は中央の本賞金${yen(minE)}以上${minW ? `か${minW}勝以上` : ''}が要ります（いま${yen(e)}）`, pts, g };
  if (!g) return { ok: false, why: 'C3 の下限に届かないので格付けされません', pts, g };
  return { ok: true, pts, g };
}
// 門別から南関東へ（他地区からの転入）: 2〜6歳は 1〜5着の本賞金（地方の賞金は全額）の下限、足りなければ4〜6歳は勝ち数。ポイントは本賞金（万円）のまま
function locFromMon(h, a, e, m) {
  const le = (h.loc && h.loc.r[4]) || 0, pts = locPtsFromJra(Math.max(0, e - le)) + Math.round(le), g = locGradeOf(pts, a, m, h.r.n);   // 中央の分は中央からの転入と同じ式、地方の分はそのまま
  if (a >= 7) return a <= 8 && (g === 'A1' || g === 'A2') ? { ok: true, pts, g } : { ok: false, why: '7歳からは A級に格付けされる馬だけが南関東へ移れます', pts, g };
  const minE = LOC_MOVE.minE[a], minW = LOC_MOVE.minW[a];
  if (e < minE && !(minW && h.r.w >= minW)) return { ok: false, why: `${a}歳は1〜5着の本賞金${yen(minE)}以上${minW ? `か${minW}勝以上` : ''}が要ります（いま${yen(Math.round(e))}）`, pts, g };
  if (!g) return { ok: false, why: 'C3 の下限に届かないので格付けされません', pts, g };
  return { ok: true, pts, g };
}
// 門別へ: 中央からは表C（JRA の収得賞金と総賞金）、南関東からは表B（1走ごとの賞金の割合。前に門別にいた馬は、出たときの番組賞金に戻る）。まだ走っていない2・3歳は門別でデビュー
function monMoveCheck(h) {
  const a = ageOf(h);
  if (a >= 10) return { ok: false, why: '10歳からは移れません' };
  if (!h.r.n) return a <= 3 ? { ok: true, debut: true, pts: 0, g: monGradeOf(0, a, 0, 0) } : { ok: false, why: '4歳からは、まだ走っていない馬は移れません' };
  const pts = h.loc ? monFromNar(h) : monFromJra(h), gen = !!h.loc || h.r.e > 0;
  return { ok: true, pts, gen, g: monGradeOf(pts, a, h.r.n, h.r.w, undefined, gen) };
}
// 直近5走がすべて6着以下（取消・中止を含む）
const locBad5 = h => (h.hist || []).length >= 5 && h.hist.slice(0, 5).every(x => !(x[4] >= 1 && x[4] <= 5));
function monFromJra(h) {
  const a = ageOf(h), sk = h.r.sk || 0, e = h.r.e || 0, T = MON_FROM_JRA, band = tab => tab.find(([mx]) => e <= mx)[1];
  if (a <= 2) return sk > 0 ? band(T.y2) : 0;
  let v = band(sk <= 0 ? T.m0 : sk <= 500 ? T.m1 : sk <= 1000 ? T.m2 : T.m3);
  if (a >= 6) v = Math.round(v * T.old);
  if (h.r.n >= 5 && locBad5(h)) v = Math.round(v * T.bad[a >= 6 ? 1 : 0]);
  return Math.min(Math.max(v, h.r.w ? T.minW : T.minR), Math.round(e));   // 別表④: 総収得賞金を超えない
}
function monFromNar(h) {
  const L = h.loc, a = ageOf(h);
  // 前に門別にいた馬が同じ年か次の年に戻る（再転入馬）: 出たときの番組賞金（年が替わっていれば年の切り替えの割合）。それより後は表B
  if (L.mb != null && L.mbY >= S.year - 1) return L.mbY === S.year || a <= 3 ? L.mb : Math.round(L.mb * (MON_YEAR[Math.min(7, a)] || 0.6));
  // 南関東で走った分（移ってからの賞金）。1走の賞金の平均で表Bの割合を当てる（1走ごとの賞金は残していないので）
  const e = Math.max(0, (L.r[4] || 0) - (L.e0 || 0)), k = Math.max(1, L.r[1] + L.r[2] + L.r[3] + 0.4 * (L.r[0] - L.r[1] - L.r[2] - L.r[3]));
  const avg = e / k, t = MON_FROM_NAR.rate.find(([lo]) => avg >= lo), per = Math.min(avg * t[1], t[2]), C = MON_FROM_NAR.cap;
  const cap = !h.r.w ? (a <= 3 ? C.m3 : C.m45) : a >= 6 ? C.old : C.y35;
  return Math.min(cap, Math.floor(per * k));
}
// 最初に走れる週: 最後のレースから半年（26週）以内なら来週から。半年より前か、まだ走っていなければ試験（能力試験・調教試験）を受けて再来週から
const locNeedTest = h => !(h.r.n && h.lastW != null && absWeek() - h.lastW <= 26);   // 試験がいる（まだ走っていないか、半年より前）
const locReadyWeek = h => absWeek() + (locNeedTest(h) ? 2 : 1);
// 最初に走れる週の説明（転厩の画面と所属馬の行）。2歳の新馬戦は5月の開催から
// at: 移る先（ないときは所属の場）。門別の2歳は4月15日の開幕から、南関東は5月の開催から。門別の冬（11/13〜4/14）は開幕から
function locReadyText(h, ready = h.loc ? h.loc.ready : locReadyWeek(h), test = h.loc ? h.loc.test : locNeedTest(h) ? (h.r.n ? '調教試験' : '能力試験') : '', at = h.loc ? h.loc.at : '大井') {
  const n = ready - absWeek(), md = locMdNow(), mon = isMon(at);
  // 門別: 開幕の前か、走れる週より後に今年の門別の開催日がないとき（最後の週に移った馬も）は開幕から
  const may = mon ? md < '0415' || !LOC_DAYS.some(d => isMon(d.venue) && d.wk >= S.week + Math.max(0, n)) : ageOf(h) === 2 && S.month < 5;
  return may ? `${test ? test + 'のあと、' : ''}${mon ? (ageOf(h) <= 2 && !h.r.n ? '4月半ばの開幕からデビュー' : '4月半ばの開幕から走れます') : '5月の開催からデビュー'}` : n > 0 ? `${test ? test + 'のあと、' : ''}${n}週後から走れます` : '';
}
// 厩舎と主戦騎手（その場の名簿から。馬の id で決まる）
// おまかせの厩舎: 名簿（locTrainers。昨年の勝ち数の順）から馬の id で選び、主戦はその厩舎の騎手（選べる一覧と同じ組み合わせ）
function locStaff(h, at) {
  const L = locTrainers(at), t = L[Math.floor(hashU(S.seed || 1, 'locst', h.id, at, 't') * L.length)];
  return { tr: t.nm, jk: t.jk };
}
// 南関東の場の厩舎（調教師）の一覧: 昨年の勝ち数の多い順。名簿の順を厩舎の力の順とし、その場の1年の地元のレースの数を、順位が下がるほど減る重みで分ける
// （年ごとに揺れる）。上位の数厩舎が年60〜80勝、半ばは15勝ほどになる。主戦騎手は、上の厩舎ほど上の騎手（名簿の順）から。
// 預ける厩舎は馬主が選ぶ（ユーザー「地元の厩舎の調教師は選ぶ必要があるんじゃないの？」2026-12-06）。いまはレースの出来には効かない（名前と勝ち数の目安だけ）
const LOC_TRC = new Map();
function locTrainers(at) {
  const P = ppWorld().loc.nar[locBlock(at)]; if (!P) return [];
  const key = `${at}|${S.seed || 1}|${S.year}|${P.tr.length}`;
  if (LOC_TRC.has(key)) return LOC_TRC.get(key);
  const n = P.tr.length, nj = P.jk.length, nameOf = p => p.ab || p.nm, races = LOC_DAYS.filter(d => d.venue === at).reduce((a, d) => a + d.rn, 0);
  const wt = P.tr.map((_, i) => Math.exp(-i / (n / 3)) * (0.75 + 0.5 * hashU(S.seed || 1, 'loctrw', at, i, S.year))), sum = wt.reduce((a, b) => a + b, 0);
  const out = P.tr.map((t, i) => ({ nm: nameOf(t), w: Math.round(races * wt[i] / sum), jk: nameOf(P.jk[Math.min(nj - 1, Math.floor(hashU(S.seed || 1, 'loctrj', at, i) * Math.max(3, nj * (0.15 + 0.85 * i / n))))]) }))
    .sort((a, b) => b.w - a.w).map((t, i) => ({ ...t, rank: i + 1 }));
  if (LOC_TRC.size > 40) LOC_TRC.clear();
  LOC_TRC.set(key, out);
  return out;
}
// 選んだ厩舎（名前）。その場の名簿にない名前は null（おまかせ）
const locTrainerOf = (at, nm) => (nm && locTrainers(at).find(t => t.nm === nm)) || null;
// 厩舎を替える（自分の南関東の所属の馬は替える。地方の始め方の育成馬は入厩の前の選び。中央のゲームの転厩の前は画面の選び）。知らせの文を返す
function locTrainerSet(h, v) {
  if (h.st === 'train' && h.loc) {
    const t = locTrainerOf(h.loc.at, v); if (!t || t.nm === h.loc.tr) return null;
    h.loc.tr = t.nm; h.loc.jk = t.jk; log(`${h.nm}が${h.loc.at}の${t.nm}厩舎へ`);
    return `${h.nm}を${t.nm}厩舎に預けました（主戦 ${t.jk}騎手）`;
  }
  if (h.st === 'young' && narMode()) {
    const t = locTrainerOf(locWantAt(h), v); if (t) h.ltr = t.nm; else delete h.ltr;
    return t ? `${h.nm}は2歳の1月に${t.nm}厩舎に入ります` : `${h.nm}の厩舎は入厩のときに牧場が選びます`;
  }
  (S.ui.locTr ||= {})[h.id] = v === 'auto' ? null : v;   // 中央のゲームの転厩の前（locmove で使う）
  return null;
}
// opt.enter: 地方の始め方で、自分の2歳（入厩・2歳のセールで買った馬）が地元の厩舎に入る（転厩の知らせでなく入厩）。opt.tr: 選んだ厩舎（名前）
function locMove(h, at, opt = {}) {
  if (!LOC_ALL.includes(at)) return null;
  const c = locMoveCheck(h, at); if (!c.ok) return null;
  const pick = locTrainerOf(at, opt.tr || h.ltr), st = pick ? { tr: pick.nm, jk: pick.jk } : locStaff(h, at), a = ageOf(h);
  const ku = isMon(at) ? monSub(c.pts, c.g) : locKumiOf(c.pts, c.g, a);
  delete h.ltr;
  if (h.loc) {   // 地区を移る（門別 ⇄ 南関東）。地方の成績（L.r・S重賞の勝ち）はそのまま。門別を出る馬は番組賞金を覚えておく（春に戻ったとき）
    const L = h.loc, from = L.at;
    if (isMon(from)) { L.mb = L.pts; L.mbY = S.year; }
    Object.assign(L, { at, w0: absWeek(), ready: locReadyWeek(h), test: locNeedTest(h) ? '調教試験' : '', pts: c.pts, g: c.g, kumi: ku, tr: st.tr, jk: st.jk, e0: L.r[4] || 0 });
    delete L.kai; delete L.yr; delete L.gen; delete L.pins;   // 先の目標は地区の番組のものなので消す
    if (isMon(at) && c.gen) L.gen = true;
    if (S.loc && S.loc.e && S.loc.e.m) delete S.loc.e.m[h.id];
    S.money -= LOC_MOVE.cost; ys().cost += LOC_MOVE.cost;
    log(`${h.nm}が${from}から${at}へ移籍`);
    return L;
  }
  h.loc = { at, w0: absWeek(), y0: S.year, ready: locReadyWeek(h), test: locNeedTest(h) ? (h.r.n ? '調教試験' : '能力試験') : '', pts: c.pts, g: c.g, kumi: ku, tr: st.tr, jk: st.jk, r: [0, 0, 0, 0, 0], sw: 0, ti: [], jtr: h.tr || null, jjk: h.jk || null, e0: 0,
    jr: opt.enter ? null : { n: h.r.n, a: ageOf(h), sk: h.r.sk || 0 } };   // jr: JRA から移ったときの戦数と年齢（JRA へ戻るときの決まり。locjra.js）。地方の始め方の入厩は JRA に登録されていない
  if (isMon(at) && c.gen) h.loc.gen = true;   // 中央で賞金のあった3歳は3歳条件でなく一般（monGradeOf）
  delete h.tr; delete h.jk; delete S.entries[h.id]; delete h.rot; delete h.plan;
  S.money -= LOC_MOVE.cost; ys().cost += LOC_MOVE.cost;
  log(opt.enter ? `${h.nm}が${at}に入厩` : `${h.nm}が${at}へ転厩`);
  return h.loc;
}
// 南関東の厩舎の人（makeField の自分の馬）。主戦がほかの自分の馬に乗っていれば同じ場のほかの騎手
function locPeople(h, taken) {
  const P = ppWorld().loc.nar[locBlock(h.loc.at)], nameOf = p => p.ab || p.nm;
  let jk = h.loc.jk;
  if (taken && taken.has(jk)) { const q = P.jk.map(nameOf).find(n => !taken.has(n)); if (q) jk = q; }
  if (taken) taken.add(jk);
  return { lab: locBlock(h.loc.at), tr: h.loc.tr, jk };   // 所属の札は名簿の地区（門別は「北海道」。名前のない馬の札と同じ）
}
// 出馬表の前のコメント（交流重賞の出馬表。comments.js の preComment）: 南関東の厩舎の短い一言
function locPreComment(h, p) {
  const P = (tag, list) => cmtPick([S.year, S.week, p.id, h.id, 'lpre'], tag, list);
  return h.fat > 30 ? P('lpt', ['疲れは少し残っていますが、ここを目標にしてきました。', '使い詰めですが、状態は保てています。'])
    : P('lpg', [`${h.loc.at}の代表として、JRA の馬に負けないように仕上げました。`, '地元の大きなレースです。いい状態で出せます。', 'ここまで順調です。どこまでやれるか楽しみです。']);
}
// 調教師の見かけ（コメントなど。厩舎の持ち味はない）
const locTrainer = h => ({ id: null, nm: h.loc.tr, ab: h.loc.tr, blk: h.loc.at, loc: true });

// ---- 今週のレース ----
// 選び: S.loc.e = { w: 通しの週, m: { 馬の id: 'rest' か レースの id } }（ない馬はおまかせ。週が変わればおまかせに戻る）
const locSel = h => { const e = S.loc && S.loc.e; return e && e.w === absWeek() ? e.m[h.id] : undefined; };
function locSet(id, v) {
  if (locCardRid(S.horses[id] || {})) return false;   // 出馬表に入った馬は変えられない
  const e = (S.loc ||= {}).e && S.loc.e.w === absWeek() ? S.loc.e : (S.loc.e = { w: absWeek(), m: {} });
  if (!v || v === 'auto') delete e.m[id]; else e.m[id] = v;
  return true;
}
// 出られるか（地元のレース）。選抜特別は中・上の組（2・3歳は1勝以上）。S重賞は 古馬 A級・3歳 B3 の下限以上・2歳 1勝以上
function locCan(h, rc, a = ageOf(h)) {
  const L = h.loc, g = L.g;
  if (rc.sex === 'F' && h.sx !== 'F') return false;
  if (rc.age === '2' ? a !== 2 : rc.age === '3' ? a !== 3 : a < (rc.age === '4+' ? 4 : 3)) return false;
  if (!locOpen(rc, L.at)) return false;
  if (rc.jx) return exchCan(h, rc, a);   // JRA 交流（exchange.js）: 地方の条件の年齢・格・番組賞金
  if (rc.mon) {   // 門別: 重賞は 2歳 1勝以上・3歳 勝ち馬・古馬 A級と B級。ほかは番組の「出られる格」（作った番組の日は、3歳以上の一般の番組に3歳条件の馬は出られない）
    if (rc.sg) return a === 2 || a === 3 ? h.r.w >= 1 : /^[AB]/.test(g || '');
    const k = MON_KIND[rc.lk]; if (!k) return false;
    if (monGOk(rc.gs || k.g, g, L.kumi)) return true;   // gs: 実際の番組の条件の格（組まで）
    // 2026年の実際の番組には3歳条件の1〜4組の戦がほとんどない（monbetsu-research.md）。勝ち上がった3歳条件の馬は、番組賞金の一般の格で一般の番組に出る
    if (!rc.gs || !/^3-/.test(g || '') || rc.age !== '3+' && rc.age !== '3') return false;
    return monGOk(rc.gs, monGen(L.pts || 0), monSub(L.pts || 0, g));
  }
  if (rc.sg) {
    if (a === 2) return h.r.w >= 1;
    const T = LOC_GRADE_THR[locHalf(mdMonth(rc.md))];
    return a === 3 ? L.pts >= T[3][4] : g === 'A1' || g === 'A2';
  }
  const k = LOC_KIND[rc.lk]; if (!k || !(rc.gs || k.g).includes(g)) return false;   // gs: 実際の番組の条件の格
  if (k.sel) return /^[23]/.test(rc.lk) ? h.r.w >= 1 : (L.kumi || 0) >= 1 || rc.lk === 'A1' || rc.lk === 'A2';
  return true;
}
// 南関東の交流重賞に地方の枠で出られるか: 古馬は A級、3歳は B1 の下限以上、2歳は1勝以上
function locExtraCan(h, p, a = ageOf(h)) {
  if (!isLocExtra(p) || (p.sex === 'F' && h.sx !== 'F')) return false;
  if (locCircOf(p.venue) !== locCircOf(h.loc.at)) return false;   // 同じ地区の交流重賞だけ
  if (p.age === '2' ? a !== 2 : p.age === '3' ? a !== 3 : a < (p.age === '4+' ? 4 : 3)) return false;
  if (a === 2) return h.r.w >= 1;
  if (isMon(h.loc.at)) return a === 3 && p.age === '3' ? h.loc.pts > MON_THR[4] : /^A/.test(h.loc.g || '');   // 門別: 3歳は番組賞金 350超（B1 の上）、古馬は A級
  if (a === 3 && p.age === '3') return h.loc.pts >= LOC_GRADE_THR[locHalf(mdMonth(p.md))][3][2];
  return h.loc.g === 'A1' || h.loc.g === 'A2';
}
const locReady = h => isLocal(h) && !isInj(h) && absWeek() >= h.loc.ready && !!h.loc.g;
// 出馬投票の出馬表に入っている南関東の馬（交流重賞。出馬表のとおりに走り、今週の選びは変えられない）: レースの id か null
const locCardRid = h => { const c = cardNow(); const x = c && c.races.find(r => r.F.some(f => f.hid === h.id)); return x ? x.rid : null; };
// 今週出られるレース（日付とRの順）。交流重賞（番組のレース）も入る。出馬投票のあとは、出馬表のレースには入れない（出走馬が決まっている）
function locOptions(h, wk = S.week) {
  if (!locReady(h)) return [];
  const a = ageOf(h), out = [], card = cardNow(), shut = card ? new Set(card.races.map(c => c.rid)) : null;
  for (const d of LOC_WEEK[wk]) {
    for (const id of d.dx) { const p = PROGRAM_BY_ID.get(id); if (locExtraCan(h, p, a) && !(shut && shut.has(id)) && (!tripHomeRace(h, p) || tripPicked(h, p).ok)) out.push(raceOf(p)); }   // 地元の JpnI は地方の枠の選定（expedition.js）
    if (h.loc.kai !== `${S.year}|${d.venue}${d.kai}`) for (const rc of locProgram(d)) if (locCan(h, rc, a)) out.push(rc);   // 1つの開催に1回（年ごとに同じ回の名前なので年を入れる）
  }
  out.push(...locJraOptions(h, wk, shut));   // 地方の所属のまま出られる JRA のレース（locjra.js）
  out.push(...tripOptions(h, wk));   // 遠征（ほかの地区の交流重賞・全国交流の重賞・海外。expedition.js）
  return out;
}
// おまかせ: 疲れが残っていれば休み。出られるレースから、勝ち負けの見込みと賞金・手当の期待値の高いもの（在厩の場の手当が厚い）
function locScore(h, rc) {
  if (!rc.loc && !rc.extra) return locJraScore(h, rc);   // JRA のレース（locjra.js）
  if (tripKind(h, rc)) return tripScore(h, rc);   // 遠征（輸送費の負担を引く。expedition.js）
  if (!rc.loc) return evOf(h, rc).ev + narStart(rc);   // 交流重賞（申し込む予定の JRA のライバルも見る）
  const x = locRaceFor(rc, [h]), margin = effRating(h, x) + dayAdj(h, x) - x.str - fieldMax(x.field);
  return evAt(x, margin) + locStartPay(h, x);
}
// ok: 先の目標を守るレースか（locKeepFn。目標がなければ渡さない。そのときは前と同じ選び）
function locPick(h, ok = null) {
  if (!locReady(h) || h.fat > REST_FAT) return null;
  let best = null, bv = -Infinity;
  for (const rc of locOptions(h)) { if (!tripAuto(h, rc) || (ok && !ok(rc))) continue; const v = locScore(h, rc); if (v > bv) { bv = v; best = rc; } }   // 海外はおまかせで選ばない
  return best;
}
// 今週走るレース（選んだレースが出られなければおまかせ）。出馬表に入っていればそのレース
function locChoice(h) {
  const cr = locCardRid(h); if (cr) return raceFromId(cr);
  if (LOC_FIX && LOC_FIX.w === absWeek() && LOC_FIX.m.has(h.id)) return LOC_FIX.m.get(h.id);
  const v = locSel(h);
  if (v === 'rest') return null;
  if (v) { const rc = locOptions(h).find(r => r.id === v); if (rc) return rc; }
  return locAuto(h);
}
// おまかせのときの今週の選び: 今週の目標（レースか休み）、相談で登録した海外の招待競走、おまかせ（先の目標があれば、それを守るレースだけ）。
// 目標のない馬は前と同じ（招待か locPick）
function locAuto(h) {
  const pv = locPinNow(h);
  if (pv === 'rest') return null;
  if (pv) { const rc = locOptions(h).find(r => r.id === pv); if (rc) return rc; }   // 目標のレースは疲れていても出る（出られなければおまかせ）
  const inv = tripInvited(h); if (inv && locOptions(h).some(r => r.id === inv.id)) return inv;   // 相談で登録した海外の招待競走（expedition.js）
  return locPick(h, locKeepFn(h));
}
// 週送りの間は、週の初め（どのレースも走らせる前）に決めた選びを使う（nextWeek の locFixChoices）。
// 交流重賞を走らせたあとにライバルの疲れや故障が変わり、おまかせの選びが変わって走れなくなるのを防ぐ
let LOC_FIX = null;
// ゲームを替えたとき（save.js の clearGameCaches）: 番組の覚えと週の選びを消す
function locClear() { LOC_PROG.clear(); LOC_FIX = null; }
function locFixChoices() {
  LOC_FIX = null;
  const m = new Map(); for (const h of locHorses()) m.set(h.id, locChoice(h));
  LOC_FIX = { w: absWeek(), m };
}
// 今週南関東で走る自分の馬の数（「出走する週まで進める」を止める）
const locWeekCount = () => locHorses().filter(h => locChoice(h)).length;
// weekGroups: 南関東の交流重賞に地方の枠で出る自分の馬（rid → 馬の配列）
function locExtraEntries() {
  const out = new Map();
  for (const h of locHorses()) {
    if (locCardRid(h)) continue;   // 出馬表のとおりに走る
    const rc = locChoice(h); if (rc && !rc.loc && rc.extra && !rc.trip) { if (!out.has(rc.id)) out.set(rc.id, []); out.get(rc.id).push(h); }   // JRA のレースは locjra.js の locJraEntries（JRA の出走馬の決め方に入る）、番組にない全国交流の重賞は tripWeek
  }
  return out;
}

// ---- 先の予定と目標（地方のローテーション。docs/mechanics.md「地方の先の予定と目標」） ----
// ユーザー「地方のほうはローテーションがないのかな？次どこに出すつもりなのか見えないからあるといいし組めるといいんだけどね。」
// h.loc.pins = { 通しの週: レースの id（地元の番組 l:月日場R か、同じ地区で開く交流重賞の番組の id）か 'rest' }（プレイヤーの目標と休みの週）。
// 目標のない馬の今週の選びは前と同じ。目標があれば、その週はそのレース（疲れていても出る）か休み。その前の週は、目標に疲れ（REST_FAT まで）を残さず
// 同じ開催にかからないレースだけから選び、なければ休ませる。先の週の予定は見込み: 今の点のままのその週の格と年齢で、その日の馬場・休み明け・
// 申込のライバル・交流重賞の地方の枠の選定は入れない。乱数は引かない（番組の覚え LOC_PROG は hashU だけで作るので、先の日を作っておいても結果は変わらない）
const locWk = w => ({ y: Math.floor(w / WEEKS.length), wk: w % WEEKS.length });
const locMeet = (rc, y) => `${y}|${rc.venue}${rc.kai}`;   // 1つの開催に1回（h.loc.kai と同じ形）
const locPinNow = h => h.loc && h.loc.pins ? h.loc.pins[absWeek()] : undefined;
// 通しの週 w のレース（その年の番組）。地元のレースは l:月日場R、交流重賞は番組の id（同じ地区で開くもの）
function locRaceAt(id, w) {
  const { y, wk } = locWk(w);
  if (/^l:/.test(id)) {
    const mt = /^l:(\d{4})(.+?)(\d+)$/.exec(id), d = mt && LOC_DAY.get(mt[2] + mt[1]);
    return d && d.wk === wk ? locProgram(d, y).find(rc => rc.r === +mt[3]) || null : null;
  }
  const p = PROGRAM_BY_ID.get(id);
  return p && p.wk === wk && isLocExtra(p) ? raceOf(p) : null;
}
// 通しの週 w の馬の見込み: 年齢と、今の点のままのその週の格（週の終わりの付け直しと同じ決まり。1月と7月は基準が上がる）。dn: それまでに走る予定の数（2歳の新馬）。
// { h（格を入れ替えた写し。変わらなければ馬そのもの）, a, y, wk, ok（走れる週か: 入厩・試験のあと・故障の療養のあと・格がある・10歳まで） }
function locAt(h, w, dn = 0) {
  const { y, wk } = locWk(w), a = ageOf(h) + (y - S.year), L = h.loc, W = WEEKS[wk];
  let g = L.g, ku = L.kumi;
  if (w !== absWeek()) {
    if (isMon(L.at)) { g = monGradeOf(L.pts, a, h.r.n + dn, h.r.w, W.dates[0], !!L.gen); ku = monSub(L.pts, g); }
    else { g = locGradeOf(L.pts, a, W.m, h.r.n + dn); ku = locKumiOf(L.pts, g, a, W.m); }
  }
  const hv = g === L.g && ku === L.kumi ? h : { ...h, loc: { ...L, g, kumi: ku } };
  return { h: hv, a, y, wk, ok: h.st === 'train' && !!g && w >= L.ready && !(h.injW && h.injW > w) && a < 10 };
}
// その週に出られる見込みのレース（同じ地区で開く交流重賞と地元の番組。日付とRの順）。kai: その前に走る開催（1つの開催に1回）
function locCandsAt(A, kai) {
  const out = []; if (!A.ok) return out;
  for (const d of LOC_WEEK[A.wk]) {
    for (const id of d.dx) { const p = PROGRAM_BY_ID.get(id); if (p && locExtraCan(A.h, p, A.a)) out.push(raceOf(p)); }
    if (kai !== `${A.y}|${d.venue}${d.kai}`) for (const rc of locProgram(d, A.y)) if (locCan(A.h, rc, A.a)) out.push(rc);
  }
  return out;
}
// 目標のレース rc に、通しの週 w に出られる見込みか（dn・kai: その前に走る予定の数と開催。A: 引いてあればその週の馬の見込み locAt。地方の番組表が週ごとに1回だけ引く）
function locPinCan(h, rc, w, dn = 0, kai = h.loc.kai, A = locAt(h, w, dn)) {
  if (!rc || !A.ok) return false;
  if (!rc.loc) return locExtraCan(A.h, rc, A.a);
  return kai !== locMeet(rc, A.y) && locCan(A.h, rc, A.a);
}
// 通しの週 w より後の、いちばん近い目標のレース { w, rc }（出られる見込みのものだけ。休みの目標は数えない）
function locNextPin(h, w, dn = 0, kai = h.loc.kai) {
  const P = h.loc.pins; if (!P) return null;
  for (const x of Object.keys(P).map(Number).filter(x => x > w && P[x] !== 'rest').sort((a, b) => a - b)) {
    const rc = locRaceAt(P[x], x); if (rc && locPinCan(h, rc, x, dn, kai)) return { w: x, rc };
  }
  return null;
}
// 週 w に疲労 f の馬がレース rc を走っても、次の目標 nx に出られるか: 疲れ（REST_FAT まで）を残さず（あいだの週は休むとみる）、
// 走ったあとも目標に出られる見込み（locPinCan に走る数 dn + 1 と rc の開催を渡す: 同じ開催にかからない・2歳の新馬戦の目標の前に走って新馬でなくならない
// （南関東 2n → 2、門別 2n → 2m））。dn・kai: rc の前に走る予定の数と開催。勝って点や勝ち数が増えて格が変わることは見ない（結果しだいなので）
function locKeepOk(h, w, f, rc, nx, dn, kai) {
  if (Math.max(0, fatAfter(f, rc, h) - 8 * (nx.w - w - 1)) > REST_FAT) return false;
  return locPinCan(h, nx.rc, nx.w, dn + 1, rc.loc ? locMeet(rc, locWk(w).y) : kai);
}
// 今週のおまかせに当てる、先の目標を守る決まり（目標がなければ null。そのときは前と同じ選び）
function locKeepFn(h) {
  if (!h.loc || !h.loc.pins) return null;
  const now = absWeek(), nx = locNextPin(h, now); if (!nx) return null;
  return rc => locKeepOk(h, now, h.fat, rc, nx, 0, h.loc.kai);
}
// 先の週の値打ち（locScore と同じ尺度。その日の馬場と休み明けは入れない。交流重賞は申込のライバルを見ない）
function locScoreAt(h, rc) {
  const x = rc.loc ? locRaceFor(rc, [h]) : rc, m = effRating(h, x) + dayAdj(h, x, false) - x.str - fieldMax(x.field);
  return evAt(x, m) + (rc.loc ? locStartPay(h, x) : narStart(rc));
}
// 今週の選び ch が、先の目標に合わせて変わるおまかせ（locPick）か（出馬表・自分で選んだレース・今週の目標・相談で登録した招待競走でない）
const locChFree = (h, ch) => !!ch && !locCardRid(h) && locSel(h) !== ch.id && locPinNow(h) !== ch.id && (tripInvited(h) || {}).id !== ch.id;
// 先の予定: { key, runs, kai0, dn0, ahead }。runs は [{ w, rc, pin（目標）, f（その週の初めの疲労の見込み）, maybe（地元の JpnI の地方の枠の選定。選ばれないことも） }
// か { w, rest: true, pin: true }（休みの目標）]。今週は今週の選び（locChoice）のまま。kai0・dn0 は目標を選ぶ一覧と目標の確かめに使う今週のあとの開催と走る数
// （今週がおまかせなら走らないとみる。目標を置けば今週のおまかせはそれを守るレースか休みに変わるので。2歳の新馬戦や今週と同じ開催のレースも目標に選べる）。
// 先の週は、目標の週はそのレース、ほかは疲れが抜けていれば目標を守るレースの値打ちのいちばん高いもの（おまかせと同じ決め方）。
// 地方の画面は毎週全部の馬を描くので、週と馬の状態ごとに覚える（rotation.js の ROT_CACHE と同じ）
const LOC_PLAN = new WeakMap();
function locPlan(h, ch) {
  if (!isLocal(h)) return { runs: [], kai0: null, dn0: 0 };
  if (ch === undefined) ch = locChoice(h);   // 今週の選び（画面でもう引いてあれば渡す）
  const now = absWeek(), L = h.loc, P = L.pins || {}, free = locChFree(h, ch);
  const key = [S.seed, now, ch ? ch.id : '', free ? 1 : 0, h.fat, h.r.n, h.r.w, h.xp || 0, h.injW || 0, L.at, L.pts, L.g, L.kumi, L.kai || '', L.ready, L.gen ? 1 : 0, JSON.stringify(P)].join('|');
  const c = LOC_PLAN.get(h); if (c && c.key === key) return c;
  const runs = [];
  if (ch) runs.push({ w: now, rc: ch, pin: P[now] === ch.id, f: h.fat, maybe: false });
  else if (P[now] === 'rest') runs.push({ w: now, rest: true, pin: true });
  let f = ch ? fatAfter(h.fat, ch, h) : Math.max(0, h.fat - 8), kai = ch && ch.loc ? locMeet(ch, S.year) : L.kai, dn = ch ? 1 : 0;
  const kai0 = free ? L.kai : kai, dn0 = free ? 0 : dn, end = now + Math.min(LOC_ROT.far, Math.max(LOC_ROT.weeks, ...Object.keys(P).map(k => +k - now)));
  for (let w = now + 1; w <= end; w++) {
    const pv = P[w];
    if (pv === 'rest') { runs.push({ w, rest: true, pin: true }); f = Math.max(0, f - 8); continue; }
    let rc = null, pin = false;
    if (pv) { const x = locRaceAt(pv, w); if (x && locPinCan(h, x, w, dn, kai)) { rc = x; pin = true; } }
    if (!rc && f <= REST_FAT) {
      const A = locAt(h, w, dn), nx = locNextPin(h, w, dn, kai);
      let bv = -Infinity;
      for (const x of locCandsAt(A, kai)) { if (nx && !locKeepOk(h, w, f, x, nx, dn, kai)) continue; const v = locScoreAt(A.h, x); if (v > bv) { bv = v; rc = x; } }
    }
    if (!rc) { f = Math.max(0, f - 8); continue; }
    runs.push({ w, rc, pin, f, maybe: tripHomeRace(h, rc) });
    f = fatAfter(f, rc, h); dn++;
    if (rc.loc) kai = locMeet(rc, locWk(w).y);
  }
  const out = { key, runs, kai0, dn0, ahead: null };
  LOC_PLAN.set(h, out);
  return out;
}
// 目標を選ぶ一覧: 来週から LOC_ROT.weeks 週の、出られる見込みのレース [{ w, list }]（予定といっしょに覚える）
function locAhead(h) {
  const pl = locPlan(h); if (pl.ahead) return pl.ahead;
  const now = absWeek(), out = [];
  if (isLocal(h)) for (let w = now + 1; w <= now + LOC_ROT.weeks; w++) out.push({ w, list: locCandsAt(locAt(h, w, pl.dn0), pl.kai0) });
  return (pl.ahead = out);
}
// 目標を決める・外す（v: レースの id か 'rest'。null か、いまと同じものなら外す）。返り値は知らせの文（変えられなければ null）
function locPinSet(h, w, v) {
  const now = absWeek();
  if (!isLocal(h) || !(w >= now) || w > now + LOC_ROT.far || (w === now && locCardRid(h))) return null;
  const P = h.loc.pins || {}, lab = w === now ? '今週' : weekLabel(locWk(w).wk);
  if (!v || P[w] === v) {
    const was = P[w], rc = was && was !== 'rest' ? locRaceAt(was, w) : null;
    delete P[w]; if (!Object.keys(P).length) delete h.loc.pins;
    return rc ? `${h.nm}の目標（${rc.nm}）を外しました。その週はおまかせに戻します` : `${h.nm}の${lab}の休みを外しました`;
  }
  let rc = null, held = [];
  if (v !== 'rest') {
    const pl = locPlan(h); rc = locRaceAt(v, w);
    if (!rc || !locPinCan(h, rc, w, w > now ? pl.dn0 : 0, w > now ? pl.kai0 : h.loc.kai)) return null;
    held = pl.runs.filter(x => x.pin && x.rc && x.w !== w).map(x => x.w);   // いま予定に入っているほかの目標
  }
  const was = P[w];
  (h.loc.pins = P)[w] = v;
  // 今週の目標（地方の番組表から置ける）: 地方の画面で自分で選んだレースや休み（locSel）は locChoice で目標より先に使うので、やめておまかせ（目標を走る）に戻す
  if (w === now && locSel(h) !== undefined) locSet(h.id, 'auto');
  if (!rc) return `${h.nm}は${lab}を休ませます`;
  const runs = locPlan(h).runs, r = runs.find(x => x.w === w && x.pin);
  // ほかの目標と合わないものは目標にしない（前の目標と同じ開催・前の目標を走って新馬でなくなる、か、これを走ると後の目標に出られなくなる）
  if (w > now && (!r || held.some(x => !runs.some(y => y.w === x && y.pin)))) {
    if (was === undefined) delete P[w]; else P[w] = was;
    if (!Object.keys(P).length) delete h.loc.pins;
    return null;
  }
  return `${h.nm}の目標を${rc.nm}（${mdLabel(rc.md)} ${rc.venue}）にしました${r && r.f > REST_FAT ? '。疲れが残ったまま走る見込みです' : ''}${tripHomeRace(h, rc) ? '。地元の地方の枠に選ばれないこともあります' : ''}`;
}
// 週の終わり（nextWeek。格を付け直したあと）: 過ぎた目標と、出られなくなった目標を外す（外したものは週のレポートに）。目標のない馬は何もしない
function locPinTidy(rep) {
  const now = absWeek();
  for (const h of locHorses()) {
    const P = h.loc.pins; if (!P) continue;
    for (const k of Object.keys(P)) {
      const w = +k, id = P[k];
      if (w < now) { delete P[k]; continue; }
      if (id === 'rest') continue;
      const rc = locRaceAt(id, w); if (rc && locPinCan(h, rc, w)) continue;
      delete P[k];
      if (!rep) continue;
      if (!rc) { rep.notes.push(`${esc(h.nm)}の目標にしていたレースが番組から外れたので、目標を外しました`); continue; }
      const A = locAt(h, w), why = h.injW && h.injW > w ? '故障の療養が続くので' : rc.loc && h.loc.kai === locMeet(rc, A.y) ? '同じ開催をもう走ったので' : !A.h.loc.g ? '格付けがなくなったので'
        : !A.ok ? 'その週は走れないので' : `その週の格（${locGradeText(A.h)}）では出られないので`;
      rep.notes.push(`${esc(h.nm)}は${why}、目標にしていた${esc(rc.nm)}（${mdLabel(rc.md)} ${esc(rc.venue)}）を外しました。その週はおまかせに戻します`);
    }
    if (!Object.keys(P).length) delete h.loc.pins;
  }
}

// ---- お金 ----
// 着順の賞金（重賞は 100・35・20・10・5%、ほかは 100・40・25・15・10%）。門別は 100・28・21・14・7%（北海道2歳スプリントは 100・35・20・10・5%）
const locGross = (rc, pos) => rc.mon ? Math.round(rc.prize * (((rc.gsplit ? MON_TRACK.gsplit : MON_TRACK.split)[pos - 1]) || 0) * 10) / 10   // 門別は10万円の単位まで（C4 の2着 11.2万）
  : Math.round(rc.prize * ((rc.sg ? LOC_GSPLIT : [1, 0.4, 0.25, 0.15, 0.1])[pos - 1] || 0));
const locEncCls = rc => rc.sg || rc.lk === 'A1' || rc.lk === 'A2' ? 'A' : /^B/.test(rc.lk) ? 'B' : rc.lk === 'C3' ? 'C3' : 'C';
// ほかの場の在厩の馬が出られるか（LOC_OPEN）: A1〜B2 と S重賞は4場から。B3 より下と2・3歳は、大井は大井の馬だけ、ほかの3場はこの3場の馬
const locOpen = (rc, at) => locCircOf(rc.venue) === locCircOf(at) && (rc.venue === at || !!rc.sg || LOC_OPEN.includes(rc.lk) || (at !== '大井' && rc.venue !== '大井'));
// 出走奨励金（在厩の場とほかの南関東の場で違う）。門別は出走手当 10万（重賞と A1 は15万）
function locStartPay(h, rc) {
  if (rc.mon) return rc.sg || rc.lk === 'mA1' ? MON_TRACK.encA : MON_TRACK.enc;
  const T = LOC_TRACK[rc.venue], home = h.loc && h.loc.at === rc.venue;
  return home ? T.enc[locEncCls(rc)] : T.away[rc.lk === 'C3' ? 0 : 1];
}
// 入着付加奨励金の格（A・B・C1〜C3・2・3）
const locAddCls = rc => rc.lk === 'A1' || rc.lk === 'A2' ? 'A' : /^B/.test(rc.lk) ? 'B' : /^2/.test(rc.lk) ? '2' : /^3/.test(rc.lk) ? '3' : rc.lk.replace(/s$/, '');
// 本賞金のほかのお金（出走奨励金・着外手当・入着付加奨励金・6〜8着手当・長距離手当・重賞の付加）。付加と手当は在厩の馬だけ
function locExtras(h, rc, pos, stop) {
  if (rc.mon) return locStartPay(h, rc);   // 門別は出走手当だけ（着外手当・入着付加はない）
  const T = LOC_TRACK[rc.venue], home = h.loc && h.loc.at === rc.venue, k = LOC_KIND[rc.lk];
  let v = locStartPay(h, rc);
  if (home && rc.sg && T.sgAdd) v += rc.age === '2' || rc.age === '3' ? T.sgAdd.y : T.sgAdd.u;
  if (stop) return Math.round(v * 10) / 10;
  // 着外手当: 普通・特別戦は在厩とほかの場で、S重賞は格ごと（C級に格付けされた馬には出ない）
  if (!pos || pos >= 6) v += rc.sg ? (/^C/.test(h.loc && h.loc.g || '') ? 0 : T.outG[rc.sg]) : T.out[home ? 0 : 1];
  if (home && pos && pos <= 5 && !rc.sg && rc.lk !== '2n') {
    const add = T.add && (T.all || (rc.lk === 'C3')) ? T.add[locAddCls(rc)] : null;
    if (add) v += add[pos - 1];
    if (T.pct && /^[23]/.test(rc.lk)) v += locGross(rc, pos) * T.pct;
    const y3 = T.add3y && T.add3y[rc.lk], b = y3 && y3.find(([mx]) => rc.prize <= mx);   // 大井の3歳戦の付加（1着賞金の帯ごと）
    if (b) v += b[1] * [1, 0.4, 0.25, 0.15, 0.1][pos - 1];
  }
  if (home && T.c68 && pos >= 6 && pos <= 8 && k && !/^[23]/.test(rc.lk) && (k.sel || rc.lk === 'C1' || rc.lk === 'C2')) v += rc.prize * [0.03, 0.02, 0.01][pos - 6] * OWNER_SHARE;   // オープン〜B3 の特別と C1・C2（2・3歳戦は入らない）
  if (home && T.long && rc.dist >= (rc.age === '2' ? T.long[1] : T.long[0])) v += T.long[2];
  return Math.round(v * 10) / 10;
}
// 南関東の所属の馬が交流重賞に出たときの手当（races.js の ownerExtras）: 開く場の重賞の出走奨励金（在厩の場は A級の額、ほかの場は在厩以外の額）と、
// ダートグレードの付加（大井は大井の交流重賞だけ、川崎はどこの交流重賞でも。在厩の場の額）
function locDgPay(h, rc) {
  if (tripKind(h, rc)) return tripStartPay(h, rc);   // ほかの地区の交流重賞・全国交流の重賞（主催の場の他地区の馬への額。expedition.js）
  if (isMon(h.loc.at)) return MON_TRACK.encA;   // 門別の馬が門別の交流重賞に出たとき（出走手当 15万）
  const at = h.loc.at, T = LOC_TRACK[at], V = LOC_TRACK[rc.venue], home = rc.venue === at;
  return (V ? (home ? V.enc.A : V.away[1]) : narStart(rc)) + (T.dg && (home || at !== '大井') ? T.dg : 0);
}
// 預託料（万円/週）。門別は冬（開催のない 11/20〜3/10）は牧場で休ませる（週2万）
const monWinter = (md = locMdNow()) => md >= '1120' || md < '0310';
const locFee = h => isMon(h.loc.at) ? (monWinter() ? MON_TRACK.winter : MON_TRACK.fee) : LOC_TRACK[h.loc.at].fee;

// ---- 天気（南関東の日。JRA の天気の輪 ensureWeather には触らない。交流重賞の日は JRA の表のまま） ----
function locWeather(days) {
  const moist = ((S.loc ||= {}).moist ||= {}), wx = (S.loc.wx = {});
  for (const d of days) {
    const k = d.venue + '|' + d.md; if (S.wx && S.wx.days[k]) continue;
    const st = moist[d.venue] || (moist[d.venue] = { T: 0, D: 0, d: null }), mo = mdMonth(d.md), pr = RAIN_P[mo - 1] * RAIN_SCALE;
    const ta = dayAbs(d.md);   // 年をまたいでも続く日の数
    if (st.d === null || ta - st.d > 14 || ta < st.d) { st.T = 0; st.D = 0; st.d = ta - 8; }
    for (let x = st.d + 1; x < ta; x++) stepMoist(st, d.venue, mo, rainDraw(pr));
    const rain = rainDraw(pr), r0 = rain ? (rnd() < 0.5 ? 1 : 2 + Math.floor(rnd() * 11)) : 0;
    const sky = rain ? (mo <= 2 && rnd() < 0.1 ? '雪' : RAIN_KIND[rain - 1][0]) : rnd() < 0.71 ? '晴' : '曇';
    wx[k] = { rain, r0, sky, prob: 0, T: st.T, D: st.D };
    stepMoist(st, d.venue, mo, rain); st.d = ta;
  }
}

// ---- 週ごとのレース（nextWeek。JRA と交流重賞のあと、疲れが抜ける前） ----
// 乱数を一時的に種つきの流れに差し替える（テストの withSeed と同じ作り）
function subRng(key, fn) {
  const keep = Math.random; let s = Math.floor(hashU(key) * 4294967296) | 0;
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = keep; }
}
function locWeek(rep, raced) {
  const hs = locHorses(); if (!hs.length) return;
  const plan = new Map();
  for (const h of hs) {
    if (raced.has(h.id)) continue;   // 交流重賞を走った馬
    const rc = locChoice(h); if (!rc || !rc.loc) continue;
    if (!plan.has(rc.id)) plan.set(rc.id, { rc, hs: [] });
    plan.get(rc.id).hs.push(h);
  }
  if (!plan.size) { LOC_FIX = null; return; }
  const days = [...new Set([...plan.values()].map(x => LOC_DAY.get(x.rc.venue + x.rc.md)))].sort((a, b) => a.md.localeCompare(b.md));   // 含水は日付の順に進める
  subRng(`${S.seed || 1}|loc|${S.year}|${S.week}`, () => {
    locWeather(days);
    for (const { rc, hs: g } of [...plan.values()].sort((a, b) => a.rc.md.localeCompare(b.rc.md) || a.rc.r - b.rc.r)) {
      const res = simulate(locRaceFor(rc, g), g, nrField(rc, g));   // 名前のある地元の馬も出る（narrival.js）
      rep.prize += applyResult(res, rep);
      locAfter(res, rep);
      nrAfter(res);
      rep.races.push(res);
      for (const h of g) { raced.add(h.id); if (h.loc) h.loc.kai = `${S.year}|${rc.venue}${rc.kai}`; }
    }
  });
  LOC_FIX = null;
}
// 走ったあと（地元のレースと交流重賞）: 格付ポイント・南関東での成績・S重賞の勝ち
function locAfter(res, rep) {
  const rc = res.rc;
  res.runners.forEach((rn, i) => {
    const h = rn.mine && S.horses[rn.hid]; if (!h || !h.loc) return;
    // 地区の外のレース（遠征。expedition.js）は、点の決まりが別で、輸送費を払う。海外は地方の成績（L.r）に入れない
    const pos = rn.stop ? null : i + 1, L = h.loc, a = ageOf(h), tk = tripKind(h, rc), add = tk ? tripPts(h, rc, pos, a, rn.prize || 0) : locPts(rc, pos, a);
    L.pts += add;
    if (tk && tk !== 'abroad') tripCharge(h, rc, rep);
    tripPriNote(res, h, pos, rep); gdjNote(res, h, pos);   // 前哨戦の着順で交流重賞の優先出走権・グランダム・ジャパンの最終戦の地方の順位（expedition.js）
    if (isMon(L.at)) {   // 門別: 番組賞金の上限と、年の切り替えの減額（前の年の門別の戦数と収得賞金）に使う年ごとの数（門別で走った分だけ）
      L.pts = Math.min(MON_YEAR.cap, L.pts);
      if (!tk) {
        if (!L.yr || L.yr.y !== S.year) L.yr = { y: S.year, n: 0, e: 0 };
        L.yr.n++; L.yr.e += pos && pos <= 5 ? rn.prize || 0 : 0;
      }
    }
    if (tk === 'abroad') { tripNarAid(h, rc, rep); if (add) rn.lpt = add; return; }   // NAR の海外競走出走奨励金（expedition.js）
    L.r[0]++;
    if (pos === 1) L.r[1]++; else if (pos === 2) L.r[2]++; else if (pos === 3) L.r[3]++;
    L.r[4] += rn.prize || 0;
    if (pos === 1 && rc.sg) { L.sw++; L.ti.push(`${S.year} ${rc.nm}`); log(`${h.nm}が${rc.nm}（${rc.sg}）を制覇`); }
    if (add) rn.lpt = add;
  });
}
// 南関東の調教師のコメント（comments.js の trainerComment。1〜2文）: 結果と、次の開催
function locTrainerComment(res, r, h, fin, P) {
  const rc = res.rc, g = h.loc.g, out = [];
  if (fin === 1) out.push(rc.sg || (rc.g && rc.extra) ? P('lsw', ['大きいところを勝てて、厩舎みんなで喜んでいます。', '重賞を勝てたのは本当に大きいです。']) : P('lw', ['よく勝ってくれました。', '狙いどおりの競馬でした。', '力どおりの内容です。']));
  else if (h.fat > 50) out.push(P('ltired', ['疲れが出ているので、しっかり休ませます。', 'レースの疲れが見えるので、無理はさせません。']));
  else out.push(fin <= 3 ? P('lgood', ['いい内容でした。', '状態は上向いています。', '力をつけてきました。']) : P('lok', ['使ったことで良くなってくると思います。', 'レース後も脚元は大丈夫です。', '次はもっとやれるはずです。']));
  out.push((isMon(h.loc.at) ? MON_GRADES : LOC_GRADES).includes(g) ? P('lnext', [`次も${g}で、合うレースを探します。`, `疲れを抜いて、${g}で次の開催に向かいます。`]) : P('lnext0', ['疲れを抜いて、次の開催に向かいます。', '次も合うレースを探します。']));
  return out.join('');
}

// 年の初め（newYear。年齢が上がったあと）: 10歳で引退。前の年の末に C3 の下限（4歳 80・5歳 160・6歳以上 240）に届かなかった馬は南関東で走れない
function locNewYear(rep) {
  for (const h of locHorses()) {
    const a = ageOf(h), fl = LOC_FLOOR[Math.min(6, a - 1)];
    if (a >= 10) { rep.notes.push(retire(h, `${h.loc.at}で`)); continue; }
    if (isMon(h.loc.at)) {   // 門別: 番組賞金を年齢の割合に（3歳は2歳の番組賞金のまま。前の年の門別の収得賞金が50万未満で6走以上なら 0.3 を引く）
      // 掛けるのは前の年に門別で走った馬（経歴馬）だけ。冬に門別へ来た馬は、来たときの番組賞金（表B・表C）のまま
      const L = h.loc, ran = L.yr && L.yr.y === S.year - 1, r = MON_YEAR[Math.min(7, a)], al = ran && L.yr.e < MON_YEAR.alphaE && L.yr.n >= MON_YEAR.alphaN ? MON_YEAR.alpha : 0;
      if (r && ran) { const p0 = L.pts; L.pts = Math.round(L.pts * (r - al)); if (p0 !== L.pts) rep.notes.push(`${esc(h.nm)}の門別の番組賞金が、年の切り替えで${p0}万円から${L.pts}万円になりました（${Math.round((r - al) * 100)}%）`); }
      continue;
    }
    else if (fl != null && h.loc.pts < fl) rep.notes.push(`${esc(h.nm)}は格付ポイント${h.loc.pts}で C3 の下限（${fl}）に届かず、南関東で走れなくなりました。` + retire(h, ''));
  }
}

// ---- 現役馬の市場（中央を出た馬と南関東の馬。docs/design/nar/start.md） ----
// S.act = { w: 通しの週, lots: [...] }。市場を見たときに、その週の種の別の乱数の流れで作る（本の乱数・S.nid・S.rv.nid を動かさない。見ても見なくても同じ週は同じ上場）。
// 週が替われば作り直す（売れ残りは次の週には出ない）。中央を出た馬は、南関東の転入の決まり（locMoveCheck）に合う馬だけを出す
// 入る格の相手の強さ（3歳の格付け前は、3歳戦のあとに入る C2 で見る）。at が門別なら門別の格（MON_OPP）
const actOpp = (g, at) => at && isMon(at) ? MON_OPP[g] ?? MON_OPP.C4 : (LOC_KIND[g === '3' ? 'C2' : g] || LOC_KIND.C3).str;
const actBase = (a, nar) => { const B = LOC_ACT.base[nar ? 'nar' : 'jra']; return B[Math.min(8, Math.max(2, a))]; };
// 値段（万円）: 基準 × 性 × 見立ての当てはまり × 休み明け × 揺れ。牝馬は繁殖牝馬の値打ちの半分を下限に
function actPrice(h, o) {
  const a = ageOf(h), sex = h.sx === 'F' ? LOC_ACT.sexF[Math.min(4, Math.max(2, a))] : 1;
  const fit = clamp(Math.exp(LOC_ACT.fitK * (o.seen - actOpp(o.g))), LOC_ACT.fit[0], LOC_ACT.fit[1]), lay = o.lastW != null && absWeek() - o.lastW > 26 ? LOC_ACT.lay : 1;
  let v = actBase(a, o.nar) * sex * fit * lay * Math.exp(LOC_ACT.sd * (o.z || 0));
  if (h.sx === 'F') v = Math.max(v, 0.5 * valueOf({ ...h, st: 'mare', preg: null, loc: undefined }));
  return clamp(Math.round(v / 10) * 10, LOC_ACT.min, LOC_ACT.max);
}
// 南関東の所属の自分の馬の値打ち（season.js の valueOf）: 地方の現役馬の相場。物差しは C2 の相手の強さ（格が上がると値打ちも上がる）で、
// 南関東で稼いだ本賞金の4分の1を足し、売るときの手数料を引く。上の端は市場の上場馬（LOC_ACT.max）より高くてよい（A級・S重賞の馬）
function actValue(h) {
  const a = ageOf(h), sex = h.sx === 'F' ? LOC_ACT.sexF[Math.min(4, Math.max(2, a))] : 1, lay = h.lastW != null && absWeek() - h.lastW > 26 ? LOC_ACT.lay : 1;
  const v = actBase(a, true) * sex * clamp(Math.exp(LOC_ACT.fitK * (overall(h) - sexTyp(h) - LOC_KIND.C2.str)), LOC_ACT.fit[0], 40) * lay + 0.25 * ((h.loc && h.loc.r[4]) || 0);
  return Math.max(10, Math.round((v * LOC_ACT.fee[0] - LOC_ACT.fee[1]) / 10) * 10);
}
const poissonR = lam => { let k = 0, p = Math.exp(-lam), s = p; const u = rnd(); while (u > s && k < 40) { k++; p *= lam / k; s += p; } return k; };
// 強さを合わせる（素の総合を、当日の強さ eff ＋ 性の差に。rivals.js の rvMakeCrop と同じ）
function actFit(h, eff) { for (let i = 0; i < 2; i++) { const d = eff + sexTyp(h) - overall(h); h.g = h.g.map(v => abAdd(v, d)); } }
function actLots() {
  if (!S) return [];
  const w = absWeek();
  if (!S.act || S.act.w !== w) S.act = { w, lots: subRng(`${S.seed || 1}|act|${S.year}|${S.week}`, actMake).filter(h => !S.horses[h.id]) };   // 買った馬は作り直しても出さない
  return S.act.lots;
}
function actMake() {
  const used = rvNames(), out = [], w = absWeek(), mo = S.month, pools = {}, monHome = narMode() && isMon(S.home);
  // 地方の始め方の始めの週だけ、上場をいつもの2.5倍に（始めた人がすぐ選べるように。出どころはない。docs/design/nar/start.md）
  const first = narMode() && S.start && S.year === S.start.y && S.week === S.start.wk ? 2.5 : 1;
  const nJ = poissonR(LOC_ACT.jra * LOC_ACT.mon[mo - 1] * first), nN = poissonR(LOC_ACT.nar * first);
  for (let i = 0; i < nJ + nN; i++) {
    const nar = i >= nJ, id = `k${w}-${i}`;
    let a = nar ? 3 + pickU([2, 5, 5, 4, 2], rnd()) : LOC_ACT.age[pickU(LOC_ACT.age.map(x => x[1]), rnd())][0];
    if (a === 2 && mo < 7) a = 3;   // 中央の2歳は6月にデビュー
    if (nar && a === 3 && mo < 7 && !monHome) a = 4;   // 南関東の3歳は7月から格付け
    const by = S.year - a, { s, rec, gn } = unnamedFoal(by, 0, id, used, null, pools[by] ||= sirePool(by)), sx = rnd() < 0.45 ? 'F' : 'M';
    const h = { id, nm: '', sx, gel: sx === 'M' && rnd() < 0.15 ? 1 : undefined, by, gy: by, si: s.id, da: rec.id, dam: rec, ...unnamedBody(s, gn), xp: 0, st: 'train', fat: 0, r: emptyRec(), hist: [], gwH: [], coat: coatOf(s, {}) };
    h.lastW = rnd() < 0.15 ? w - 27 - Math.floor(rnd() * 20) : w - 1 - Math.floor(rnd() * 6);   // 15%は半年より前が最後のレース（調教試験がいる）
    let eff, g, o;
    if (!nar) {
      // 中央を出た馬: 2・3歳は未勝利、4歳からは 未勝利10%・1勝55%・2勝25%・3勝10%。強さは JRA の未勝利の下のほうから
      const wins = a <= 3 ? 0 : pickU([10, 55, 25, 10], rnd());
      eff = (a <= 2 ? 40 : a === 3 ? 44 : [44, 53, 60, 65][wins]) + gauss() * (a <= 3 ? 4.5 : 3);
      actFit(h, eff);
      const n = wins ? Math.max(wins + 2, Math.round(3 + 6 * (a - 3) + gauss() * 2)) : a <= 2 ? 1 + Math.floor(rnd() * 4) : 2 + Math.floor(rnd() * 9);
      const q = clamp((eff - 36) / 30, 0.02, 0.4), bin = (k, p) => { let c = 0; for (let j = 0; j < k; j++) if (rnd() < p) c++; return c; };
      const p2 = bin(n - wins, q * 0.35), p3 = bin(n - wins - p2, q * 0.35), p45 = bin(n - wins - p2 - p3, q * 0.5);
      const e = [560, 780, 1060].slice(0, wins).reduce((x, y) => x + y, 0) + p2 * 224 + p3 * 140 + p45 * 70;
      h.r = { ...emptyRec(), n, w: wins, p2, p3, e, sk: [400, 500, 600].slice(0, wins).reduce((x, y) => x + y, 0) }; h.xp = n;
      // 南関東に入れない馬は出さない。門別を地元にした地方の始め方では、門別に入れる馬（中央の馬はほぼみな）を出す（南関東に入れない馬は値段を6割に。楽天の「不可」の札）
      const c = locMoveCheck(h), cm = monHome ? locMoveCheck(h, '門別') : null;
      if (monHome ? !cm.ok : !c.ok || !c.g) continue;
      g = c.ok && c.g ? c.g : 'C3'; o = ownerPick((eff - 70) / 8); h.ow = o.id; h.nm = npcName(used, o); h.block = rnd() < 0.5 ? '美浦' : '栗東';
      h.act = monHome ? { src: 'jra', g: cm.g, pts: cm.pts, south: !!(c.ok && c.g) } : { src: 'jra', g, pts: c.pts };
    } else if (monHome) {
      // 門別の C4・C3 の馬（北海道の所属。成績は門別のもの）。番組賞金は C4・C3 の1着 40万ずつ
      eff = 31 + gauss() * 5; actFit(h, eff);
      const pts = clamp(Math.round(eff < 31 ? rnd() * 80 : 80 + rnd() * 40), 0, 120), wins = Math.round(pts / 40), p2 = Math.floor(rnd() * 3), p3 = Math.floor(rnd() * 3);
      const n = Math.max(wins + p2 + p3 + 2, Math.round(5 + 7 * (a - 3) + gauss() * 3)), e = Math.round((wins * 40 + p2 * 11.2 + p3 * 8.4) * 10) / 10;
      h.r = { ...emptyRec(), n, w: wins, p2, p3, e }; h.xp = n; h.nm = npcName(used, null);
      g = monGradeOf(pts, a, n, wins);
      const st = locStaff(h, '門別');
      h.loc = { at: '門別', w0: w - 52, y0: S.year - 1, ready: w, test: '', pts, g, kumi: monSub(pts, g), tr: st.tr, jk: st.jk, r: [n, wins, p2, p3, e], sw: 0, ti: [], jtr: null, jjk: null, e0: 0,
        yr: { y: locMdNow() >= '0415' ? S.year : S.year - 1, n: Math.min(n, 8), e } };   // いちばん近い開催の年に門別で走った（年の切り替えの減額に使う）
      h.act = { src: 'nar', g, pts };
    } else {
      // 南関東の C級の馬（ほかの南関東の場の所属。成績は南関東のもの）
      eff = 41 + gauss() * 4; actFit(h, eff);
      g = eff > 43 ? 'C2' : 'C3';
      const T = LOC_GRADE_THR[locHalf()][Math.min(8, a)], gi = LOC_GRADES.indexOf(g), lo = T[gi] ?? 0, hi = gi > 0 && T[gi - 1] != null ? T[gi - 1] : lo + 300;
      // 成績は格付ポイントから逆にたどる（1着 C級の普通戦で約100〜150・2着 40〜60・3着 25〜38）
      const pts = Math.round(lo + rnd() * (hi - lo) * 0.9), wins = Math.round(pts * (0.4 + 0.3 * rnd()) / 120), p2 = Math.round((pts - wins * 120) * 0.5 / 50), p3 = Math.max(0, Math.round((pts - wins * 120 - p2 * 50) / 30));
      const n = Math.max(wins + p2 + p3 + 2, Math.round(6 + 7 * (a - 3) + gauss() * 3)), e = wins * 90 + p2 * 36 + p3 * 22;
      h.r = { ...emptyRec(), n, w: wins, p2, p3, e }; h.xp = n; h.nm = npcName(used, null);
      const at = LOC_SOUTH[Math.floor(rnd() * 4)], st = locStaff(h, at);
      h.loc = { at, w0: w - 52, y0: S.year - 1, ready: w, test: '', pts, g, kumi: locKumiOf(pts, g, a), tr: st.tr, jk: st.jk, r: [n, wins, p2, p3, e], sw: 0, ti: [], jtr: null, jjk: null };
      h.act = { src: 'nar', g, pts };
    }
    h.bv = rvBv(h);   // 繁殖の伝える力（rivals.js の rvMakeCrop と同じ。強さを合わせたあと）
    const seen = eff + gauss() * LOC_ACT.seen;
    h.act.seen = Math.round(seen * 10) / 10;
    h.price = actPrice(h, { nar, g: monHome ? 'C3' : g, seen, z: gauss(), lastW: h.lastW });   // 値段は南関東の物差し（市場は同じ）
    if (monHome && !nar && !h.act.south) h.price = Math.max(LOC_ACT.min, Math.round(h.price * 0.6 / 10) * 10);
    out.push(h);
  }
  return out;
}
// 地方の始め方で、馬が入る競馬場: 馬の頁で選んだ場（h.lat）、選んでいなければ預け先の既定（S.home。市場の行き先で替わる）。南関東4場か門別
const locWantAt = h => LOC_ALL.includes(h && h.lat) ? h.lat : LOC_ALL.includes(S.home) ? S.home : '大井';
// 買う: 選んだ場へ（輸送費 LOC_MOVE.cost。地方の始め方も中央のゲームも、市場の行き先の欄で選ぶ）。名前はそのまま（実際も変えないことが多い）
function actBuy(id, at) {
  const lots = actLots(), h = lots.find(x => x.id === id); if (!h || S.horses[h.id]) return null;
  if (S.money < h.price + LOC_MOVE.cost) return 'money';   // 輸送費も払えること
  at = LOC_ALL.includes(at) ? at : narMode() ? locWantAt(null) : '大井';
  if (h.act.src === 'nar' && locCircOf(at) !== locCircOf(h.loc.at)) at = h.loc.at;   // 地方の馬は同じ地区の中で（地区が違えば、いまの場のまま）
  if (h.act.src === 'jra' && !locMoveCheck(h, at).ok) return null;
  const paid = h.price, src = h.act.src;
  S.money -= paid; ys().buy += paid;
  S.act.lots = lots.filter(x => x !== h);
  delete h.price; delete h.act; delete h.ow; h.paid = paid; h.bought = S.year; h.actW = absWeek();   // actW: 買った週（26週は払った額の9割までの値打ち。season.js の valueOf）
  Object.assign(h, { dg: distType(h.d), bvd: bvdOf(h), mat: r1(hashN('rvmat', h.id) * GEN.sM), devDone: true, f: [], titles: [], home: false });   // 自分の馬に要る欄（actions.js の buySaleMare と同じ）
  S.horses[h.id] = h;
  if (src === 'nar') {   // 南関東の所属のまま移る（成績とポイントはそのまま）
    const st = locStaff(h, at);
    Object.assign(h.loc, { at, w0: absWeek(), y0: S.year, ready: absWeek() + 1, test: '', tr: st.tr, jk: st.jk, kai: undefined });
    S.money -= LOC_MOVE.cost; ys().cost += LOC_MOVE.cost;
  } else locMove(h, at);
  keepLine(h);
  log(`${h.nm}を${yen(paid)}で購入（${at}）`);
  return h;
}

// ---- 地方の始め方のお金: 銀行の融資（1度だけ）と、資金がマイナスのまま1年たったら牧場をたたむ（ユーザーの決め 2026-12-06） ----
// 融資は1,000万円・年2%・5年（260週）で、元金を毎週同じだけと利息を返す。所持金が100万円を切ったら受けられる
const LOC_LOAN = { amt: 1000, rate: 0.02, weeks: 260, over: 52, when: 100 };
const locLoanCan = () => narMode() && !S.loanUsed && !S.over && S.money < LOC_LOAN.when;
function locLoan() {
  if (!locLoanCan()) return false;
  S.loanUsed = true; S.loan = { amt: LOC_LOAN.amt, left: LOC_LOAN.amt, w0: absWeek() }; S.money += LOC_LOAN.amt;
  log(`銀行から${yen(LOC_LOAN.amt)}の融資（年${LOC_LOAN.rate * 100}%・5年で返す）`);
  return true;
}
// 週ごと（nextWeek。週を進めたあと）: 融資の返済と、マイナスの週の数。中央のゲームでは何もしない
function locMoney(rep) {
  if (!narMode()) return;
  const L = S.loan;
  if (L && L.left > 0) {
    const prin = (L.n || 0) + 1 >= LOC_LOAN.weeks ? L.left : Math.min(L.left, L.amt / LOC_LOAN.weeks), pay = Math.round((prin + L.left * LOC_LOAN.rate / 52) * 10) / 10;
    L.n = (L.n || 0) + 1; L.left = Math.max(0, Math.round((L.left - prin) * 100) / 100); S.money -= pay; ys().cost += pay; rep.cost = (rep.cost || 0) + pay;
    if (!L.left) rep.notes.push('銀行の融資を返し終えました');
  }
  S.negW = S.money < 0 ? (S.negW || 0) + 1 : 0;
  if (S.negW === 1) rep.notes.push(`<b class="neg">資金がマイナスになりました。</b>マイナスのまま1年（52週）たつと、牧場をたたむことになります。${S.loanUsed ? '' : `銀行の融資（1度だけ・${yen(LOC_LOAN.amt)}）を牧場のタブで受けられます。`}`);
  else if (S.negW === 39) rep.notes.push('<b class="neg">資金がマイナスのまま9か月たちました。</b>あと13週で牧場をたたむことになります。馬を売って立て直しましょう');
  else if (S.negW >= LOC_LOAN.over && !S.over) {
    S.over = { y: S.year, w: S.week };
    rep.notes.push('<b class="neg">資金がマイナスのまま1年たち、牧場をたたみました。</b>');
    log('牧場をたたむ');
    if (typeof showOver === 'function') queueModal(showOver);
  }
}
