// 実際の番組（js/data/program.js）を週ごとに引けるようにする。ゲームの1ターンは1週（土日の開催）
'use strict';

// レースの id は「月日・競馬場・R」から作る（番組を作り直しても、同じレースは同じ id のまま）
const PROGRAM = PROGRAM_SRC.trim().split('\n').map(line => {
  const [wk, md, venue, r, nm, g, sf, dist, lay, age, cls, sex, wt, heads, prize, sub, kai, day, rail, hp] = line.split('|');
  return { id: `p:${md}${venue}${r}`, wk: +wk, md, venue, r: +r, nm, g: g || null, sf, dist: +dist, lay, age, cls, sex, wt, heads: +heads || 12, prize: +prize, sub: sub === '1', kai: +kai || 0, day: +day || 0, rail: rail || '', hp: hp === '1' };
});

// 週の一覧: 開催日（月日）、競馬場、その週の月（季節の行事はこの月で決める）
// sub: 前年の番組で埋めた週／hp: 頭数を前年の同じレースで仮置きしたレースがある週
const WEEKS = (() => {
  const w = [];
  for (const p of PROGRAM) {
    const x = w[p.wk] || (w[p.wk] = { wk: p.wk, dates: new Set(), venues: new Set(), sub: false, hp: false });
    x.dates.add(p.md); x.venues.add(p.venue); x.sub = x.sub || p.sub; x.hp = x.hp || p.hp;
  }
  return w.map(x => { const dates = [...x.dates].sort(); return { wk: x.wk, dates, venues: [...x.venues], m: +dates[0].slice(0, 2), sub: x.sub, hp: x.hp }; });
})();
// その月の何週目か（1から）
WEEKS.forEach(w => { w.n = WEEKS.filter(x => x.m === w.m && x.wk <= w.wk).length; });

// 地方の交流重賞と海外の大レース（js/data/extra.js）を、開催日の直前の週末からの1週に組み込む
// nar: 地方の交流重賞（JRAの出走枠 slots つき）／ abroad: 海外の遠征先の地域（遠征費 cost がかかる）
const EXTRA = EXTRA_SRC.trim().split('\n').map(line => {
  const [md, venue, region, nm, g, sf, dist, lay, dir, age, sex, wt, heads, prize, slots] = line.split('|');
  return { md, venue, nm, g, sf, dist: +dist, lay, dir, age, sex, wt, heads: +heads || 14, prize: +prize, nar: !region, abroad: region || null, slots: region ? 0 : +slots || NAR_SLOTS, cost: region ? TRAVEL[region] : 0 };
});
EXTRA.forEach(x => {
  const w = [...WEEKS].reverse().find(w => w.dates[0] <= x.md) || WEEKS[0];
  PROGRAM.push({ ...x, id: 'p:x' + x.md + x.nm, wk: w.wk, r: 0, cls: 'op', sub: false, extra: true });
  if (!w.venues.includes(x.venue)) w.venues.push(x.venue);
  if (x.dir === 'L') LEFT_TURN.add(x.venue);
});
WEEKS.forEach(w => { w.dates = [...new Set([...w.dates, ...PROGRAM.filter(p => p.extra && p.wk === w.wk).map(p => p.md)])].sort(); });

PROGRAM.forEach(p => { p.m = WEEKS[p.wk].m; });

// 元の頁は外回りにだけ「外」と書く。内外の両方がある距離では、印のないものを内回りとする
PROGRAM.forEach(p => {
  const d = COURSE_DATA[p.venue] && COURSE_DATA[p.venue].d, k = p.sf + p.dist;
  if (!p.lay && d && (d[k + '内'] || d[k + '外'])) p.lay = '内';
});
const PROGRAM_BY_ID = new Map(PROGRAM.map(p => [p.id, p]));
const WEEK_RACES = WEEKS.map(w => PROGRAM.filter(p => p.wk === w.wk));
// 重賞（G1〜G3、JpnI〜III、海外の格付けレース）。リステッドは含めない
const isGraded = p => !!p.g && p.g !== 'L';
// G1級（G1・JpnI・海外G1）。勝つとG1勝ちに数える
const isG1 = p => p.g === 'G1' || p.g === 'Jpn1';
const GRADED = PROGRAM.filter(isGraded);

const weekLabel = (wk = S.week) => `${WEEKS[wk].m}月第${WEEKS[wk].n}週`;
const DOW = ['日', '月', '火', '水', '木', '金', '土'];
// 番組の年（PROGRAM_YEAR）の曜日つきの日付
const mdLabel = md => { const m = +md.slice(0, 2), d = +md.slice(2); return `${m}/${d}(${DOW[new Date(PROGRAM_YEAR, m - 1, d).getDay()]})`; };
const ageLabel = a => ({ '2': '2歳', '3': '3歳', '3+': '3歳以上', '4+': '4歳以上' }[a] || a);
const gradeLabel = g => ({ Jpn1: 'JpnI', Jpn2: 'JpnII', Jpn3: 'JpnIII' }[g] || g);
// 「海外G1」「JpnI」のように、海外かどうかも含めた格の表示
const gradeText = p => (p.abroad ? '海外' : '') + gradeLabel(p.g);

// レースの強さ: 格（重賞・リステッド）か、クラスの基準値に、年齢限定戦の補正を足す
const ageGroup = a => a === '2' ? '2' : a === '3' ? '3' : 'u';
const gradeStr = p => p.abroad ? OVS_STR[p.g] + (OVS_TOP.has(p.nm) ? OVS_TOP_ADJ : 0) + (p.abroad === '韓国' ? KOREA_ADJ : 0)
  : p.nar && p.g === 'G1' ? NAR_G1_STR : GSTR[p.g];
// 番組のレースごとに1つだけ作って使い回す（ライバルのレース選びで毎週何百万回も引く。番組は読み込んだあと変わらない。受け取った側は書き換えない）
const RACE_OF = new WeakMap();
const raceOf = p => {
  if (!p) return null;
  let rc = RACE_OF.get(p);
  if (!rc) { rc = { ...p, field: Math.min(18, Math.max(5, p.heads)), str: (p.g ? gradeStr(p) : CLS[p.cls].str) + ageAdj(ageGroup(p.age), p.m, p) }; RACE_OF.set(p, rc); }
  return rc;
};
