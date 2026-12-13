// 成績・リーディング: 騎手・調教師・馬主・生産者・種牡馬の1年の成績と、過去の年の上位（成績タブ。js/ui/records.js）。
// 数えるのは、ゲームで走らせたJRAのレース（番組の全部。名前のない馬だけのレースも走らせる）の全出走馬（その場の馬も）。
// 名前のある馬の出ないレースは走らせていないので数に入らない（勝ち数は実際のJRAより少ない）。地方・海外のレースも数えない。
// 種牡馬は種付け料の見直しと同じ S.lead（season.js の leadAdd。ライバルと自分の馬の、地方・海外を含む全部のレース）。
// 乱数はレースと馬から引く（hashU）。Math.random は使わないので、レースの結果は数える前と同じ
'use strict';

// 1行: [出走, 1着, 2着, 3着, 本賞金（万円）, 重賞勝ち, G1勝ち]
// 今年: S.ld = { y, n: 数えたレース, j・t・o・b: { id: 行 }, mj・mt: 自分の馬に乗った騎手・自分の馬の調教師の id → 出走 }。馬主・生産者の自分の牧場は 'me'
// 過去: S.ldH = [{ y, n, N: { 種類: 数に入った人数 }, j・t・o・b: [[id, 順位, ...行]], s: [[id, 順位, 名前, 出走頭数, ...行]], mj・mt: 自分の馬の出走（今年と同じ形） }]。
//   上位 LD_TOP と、自分の牧場・自分の馬に乗った騎手・預けた調教師・自家の種牡馬だけ残す（1年 約4KB）
const LD_TOP = 20;
const LD_KINDS = [['j', '騎手'], ['t', '調教師'], ['o', '馬主'], ['b', '生産者'], ['s', '種牡馬']];
// 順位: 騎手・調教師は勝ち数、馬主・生産者・種牡馬は本賞金（JRAのリーディングと同じ）
const ldCmp = k => k === 'j' || k === 't' ? (a, b) => b[1] - a[1] || b[4] - a[4] || a[0] - b[0] : (a, b) => b[4] - a[4] || b[1] - a[1] || b[6] - a[6];
const ldNew = () => ({ y: S.year, n: 0, j: {}, t: {}, o: {}, b: {}, mj: {}, mt: {} });

// レース1つを数える（applyResult から。走らせた全部のレース）
function ldRace(res) {
  const rc = res.rc;
  rrNote(res);   // 重賞の勝ち馬の記録
  if (typeof nlRace === 'function') nlRace(res);   // 地方のリーディングと表彰の成績（narleading.js。地方のレースと、地方の馬の重賞）
  if (rc.extra) return;
  if (S.ld && S.ld.y !== S.year) ldClose();   // 年の替わり目を通らなかった（テストで年を進めたなど）
  const L = S.ld ||= ldNew(), gr = isGraded(rc), g1 = isG1(rc);
  L.n++;
  res.runners.forEach((rn, i) => {
    const pos = rn.stop ? 0 : i + 1, e = pos ? placeGross(rc, pos) : 0;
    const add = (k, id) => {
      if (!id) return;
      const a = L[k][id] ||= [0, 0, 0, 0, 0, 0, 0];
      a[0]++; a[4] += e;
      if (pos === 1) { a[1]++; if (gr) a[5]++; if (g1) a[6]++; } else if (pos === 2) a[2]++; else if (pos === 3) a[3]++;
    };
    add('j', rn.jid); add('t', rn.tr); add('o', rn.mine ? 'me' : rn.owId); add('b', bdOfRunner(rn, rc));
    if (rn.mine) { if (rn.jid) L.mj[rn.jid] = (L.mj[rn.jid] || 0) + 1; if (rn.tr) L.mt[rn.tr] = (L.mt[rn.tr] || 0) + 1; }
  });
}

// 種牡馬の行（S.lead の [出走頭数, 勝利, 本賞金, 重賞, G1, 出走回数, 2着, 3着] から）。出走回数を数える前の行は出走頭数で
// ---- 重賞の勝ち馬の記録（S.rr。成績の画面の「重賞の勝ち馬」。records.js の rrView） ----
// 番組のレースは、名前のある馬が出なくても名前のない馬で走らせる（season.js の weekGroups）ので、どの重賞にも勝ち馬が残る。
// 鍵はレースの名前、値は「年,勝ち馬,id,騎手,調教師,タイム（秒）,実名,自分の馬,場と距離」の行を新しい年から ; でつないだ文字。
// 勝ち馬はゲームの名前（実名で表示していても nm0）、実名は型の馬だけ。id は自分の馬・名前のあるライバルだけ（世界を作り直すと別の馬を指すので、画面では名前も合うときだけ使う）。
// 自分の馬は勝ったときの持ち主で印を付ける。場と距離はその年のもの（JBC のように年ごとに場が替わる）。
// GⅠ（JpnI・海外のG1）はずっと、ほかの重賞は RR_KEEP 年だけ残す（セーブを大きくしない）。地方の地元のレース・番組にない遠征の重賞は入れない
const RR_KEEP = 5;
const rrClean = s => String(s ?? '').replace(/[;,]/g, '');
function rrNote(res) {
  const rc = res.rc, w = res.runners[0];
  if (!w || w.stop || rc.loc || rc.trip || !isGraded(rc)) return;
  const R = S.rr ||= {}, y = S.year, keep = isG1(rc) ? Infinity : RR_KEEP;
  const rows = (R[rc.nm] || '').split(';').filter(s => { const v = +s.split(',')[0]; return s && v !== y && y - v < keep; });
  const course = rc.venue && rc.dist ? `${rc.venue}${rc.sf || ''}${rc.dist}` : '';
  R[rc.nm] = [[y, w.nm0 || w.nm, w.hid || w.rid || '', w.jkNm, w.trNm, w.time ? w.time.toFixed(1) : '', w.rn || '', w.mine ? 1 : '', course].map(rrClean).join(','), ...rows].join(';');
}
const rrRows = nm => (S.rr && S.rr[nm] || '').split(';').filter(Boolean).map(s => {
  const [y, hn, id, jk, tr, tm, rn, me, course] = s.split(',');
  return { y: +y, hn, id, jk, tr, tm: tm ? +tm : null, rn: rn || null, me: me === '1', course: course || null };
});

const ldSire = a =>[a[5] ?? a[0], a[1], a[6] || 0, a[7] || 0, a[2], a[3], a[4]];
// その年の全部の行を順位の順に: [[id, 順位, ...行]]（種牡馬は [id, 順位, 名前, 出走頭数, ...行]）。今年（S.ld）か過去の年（S.ldH）
function ldTable(k, y = S.year) {
  if (y !== S.year) { const r = (S.ldH || []).find(x => x.y === y); return r ? r[k] || [] : []; }
  if (k === 's') {
    const L = S.lead && S.lead.y === y ? S.lead.t : {};
    return Object.entries(L).map(([id, a]) => [id, ldSire(a), a[0]]).filter(([id, r]) => r[0] > 0 && H(id)).sort((a, b) => ldCmp('s')(a[1], b[1])).map(([id, r, n], i) => [id, i + 1, H(id).nm, n, ...r]);
  }
  const L = S.ld && S.ld.y === y ? S.ld[k] : {};
  return Object.entries(L).sort((a, b) => ldCmp(k)(a[1], b[1])).map(([id, r], i) => [id, i + 1, ...r]);
}
// 行の中の数の位置（種牡馬は名前と出走頭数のぶん後ろ）
const ldOff = k => k === 's' ? 4 : 2;

// 年を閉じる（12月の最後の週のあと。nextWeek から）。上位と自分の分を S.ldH に残し、自分の牧場の順位を S.ys に書く。返り値は年間総括に出す順位
function ldClose() {
  const L = S.ld, nar = typeof nlClose === 'function' ? nlClose(L ? L.y : S.year) : null;   // 地方のリーディングと表彰（narleading.js）も同じ年を閉じる
  if (!L) return nar ? { nar } : null;
  const y = L.y, rec = { y, n: L.n, N: {}, mj: L.mj || {}, mt: L.mt || {} };
  const keep = { j: new Set(Object.keys(L.mj || {})), t: new Set(Object.keys(L.mt || {})), o: new Set(['me']), b: new Set(['me']), s: new Set(byStatus('stud').map(h => h.id).concat(mine().filter(h => h.wasStud).map(h => h.id))) };
  for (const [k] of LD_KINDS) {
    const all = ldTable(k, y);
    rec.N[k] = all.length;
    rec[k] = all.filter(x => x[1] <= LD_TOP || keep[k].has(x[0]));
  }
  delete S.ld;
  S.ldH ||= [];
  S.ldH = S.ldH.filter(x => x.y !== y); S.ldH.push(rec); S.ldH.sort((a, b) => a.y - b.y);
  const me = k => { const x = rec[k].find(r => r[0] === 'me'); return x ? [x[1], rec.N[k]] : null; };
  const out = { b: me('b'), o: me('o'), N: rec.N.b, nar };
  const ysy = ys(y); ysy.lb = out.b; ysy.lo = out.o;
  return out;
}
// 自分の牧場のいまの順位（今年の途中）: { b: [順位, 数], o: [...] }
function ldMeNow() {
  const r = k => { const t = ldTable(k), x = t.find(a => a[0] === 'me'); return x ? [x[1], t.length] : null; };
  return { b: r('b'), o: r('o') };
}

// ---- セーブの形 ----
// 騎手・調教師・馬主・生産者の行は、種類ごとに1つの文字列 "id:数,数,…;"（id の頭の種類の文字と、後ろに続く0を除く）。今年の行（約1,000〜2,500人）が
// JSON の配列の半分ほどになる。過去の年の行は [id, 順位, ...行] を同じように。種牡馬は名前を持つので配列のまま
const LD_PK = ['j', 't', 'o', 'b'];
const ldRowStr = (k, id, a) => { let n = a.length; while (n > 1 && !a[n - 1]) n--; return (id === 'me' ? id : id.slice(1)) + ':' + a.slice(0, n).join(','); };
function ldRowsOf(k, s, w) {
  const out = [];
  for (const x of (s || '').split(';')) { if (!x) continue; const i = x.indexOf(':'), id = x.slice(0, i), a = x.slice(i + 1).split(',').map(Number); while (a.length < w) a.push(0); out.push([id === 'me' ? id : k + id, a]); }
  return out;
}
function ldPack(S0) {
  const out = {};
  if (S0.ld) { out.ld = { ...S0.ld, p: 1 }; for (const k of LD_PK) out.ld[k] = Object.entries(S0.ld[k] || {}).map(([id, a]) => ldRowStr(k, id, a)).join(';'); }
  if (S0.ldH) out.ldH = S0.ldH.map(r => r.p ? r : { ...r, p: 1, ...Object.fromEntries(LD_PK.map(k => [k, (r[k] || []).map(x => ldRowStr(k, x[0], x.slice(1))).join(';')])) });
  if (typeof nlPack === 'function') Object.assign(out, nlPack(S0));   // 地方のリーディング（narleading.js）
  return out;
}
// 読み込んだセーブ（migrate から）。詰めていない形（詰める前のセーブ）はそのまま
function ldUnpack() {
  if (S.ld && S.ld.p) { const L = { ...S.ld }; delete L.p; for (const k of LD_PK) L[k] = Object.fromEntries(ldRowsOf(k, S.ld[k], 7)); S.ld = L; }
  if (S.ldH) S.ldH = S.ldH.map(r => { if (!r.p) return r; const o = { ...r }; delete o.p; for (const k of LD_PK) o[k] = ldRowsOf(k, r[k], 8).map(([id, a]) => [id, ...a]); return o; });
  if (typeof nlUnpack === 'function') nlUnpack();   // 地方のリーディング（narleading.js）
}

// ---- 名前 ----
// 騎手・調教師はその年の名簿（引退した人も、その年の名簿にはいる）、馬主は馬主の名簿、生産者は生産者の名簿、種牡馬は名前を持っている
function ldWho(k, id, y = S.year) {
  if (id === 'me') return { nm: S.farm, me: true };
  if (k === 'j' || k === 't') { const Y = ppYear(Math.min(y, S.year)), p = (k === 'j' ? Y.jkById : Y.trById).get(id) || (k === 'j' ? jkGet(id) : trGet(id)); return p ? { nm: p.nm, ab: p.ab, blk: p.blk, p } : { nm: '—' }; }
  if (k === 'o') { const o = owWorld().byId.get(id); return o ? { nm: o.nm, kind: o.kind, silk: o.silk } : { nm: '—' }; }
  if (k === 'b') { const b = bdWorld().byId.get(id); return b ? { nm: b.nm, kind: b.kind } : { nm: '—' }; }
  const h = H(id); return { nm: h ? h.nm : '—', h };
}

// ---- 生産者 ----
// 名簿はゲームの種ごとに1つ（馬主と同じく、セーブに持たない）。名前は架空。形は2025年のJRAの生産者リーディング（JRAの生産牧場ランキングと netkeiba。
//   出走のあった生産者 973・出走 約47,100・勝利 約3,460・本賞金 約820億円。上位10が出走の34%・勝利の43%・賞金の47%、11〜30位が14%・15%・14%）:
//   大きな牧場 BD_BIG（上位12の出走の割合と格）、馬主の持つ牧場（「〇〇牧場」「〇〇ファーム」の名の法人。自分の馬の多くを自分で生産する）、
//   ほかの牧場 BD.nSmall（大きさは順位のべき（i ＋ 13）^−0.8 に、先を細らせる e^(−i÷900)。下の牧場ほど格が低い）。
//   出走の割合を全部の出走（強さ z が平均0・SD1）で確かめると、上位10 33.7%・11〜30位 13.5%・31〜100位 17.4%・101位から 35.3%（実際 33.7・14.1・17.7・34.6%）。
//   ゲームで走らせるレースは名前のあるライバル（各世代の上位）の出るレースなので、表では大きな牧場の割合が実際より高く出る
// 馬の生産者: 馬主に結びついた牧場（クラブは大きな牧場、牧場の名の馬主は自分の牧場）から p の割合、ほかは生産者全体から、
//   大きさ g × e^(格 t × 強さ z − t²÷2) の重みで（どの牧場も、全体では大きさの割合になる。強い馬ほど格の高い牧場から。強さ z が2.4より上では
//   1位の牧場が4割、2位が2割近くになる。実際は2025年のG1 24のうち12と5）。
// g は出走の割合。大きな牧場の g は、馬主に結びついた分を引いて、全体で表の割合になるように決める
const BD = { ownP: 0.75, ownG: 0.0002, nSmall: 830, alpha: 0.8, k0: 13, tail: 900, smallT: [-0.05, -0.4, 0.15], z0: 55, zs: 9.5, wIn: 0.8 };
// [名前, 出走の割合, 格 t]。割合は実際の上位12（ノーザンファーム 13.0%・社台ファーム 7.7%・…）、格は1出走あたりの賞金と重賞・G1の勝ち方から
const BD_BIG = [
  ['ホクセイファーム', 0.13, 0.95], ['シラユリファーム', 0.077, 0.65], ['タイセツスタッド', 0.024, 0.35], ['カムイファーム', 0.018, 0.4],
  ['ノースゲートファーム', 0.017, 0.45], ['アサヒガハラ牧場', 0.0235, -0.2], ['ミルキーウェイファーム', 0.015, 0.25], ['エゾマツファーム', 0.0096, 0.55],
  ['リラヒルズ', 0.012, 0.3], ['ハマナス牧場', 0.0115, 0.35], ['セキレイファーム', 0.012, 0.35], ['ユキワリ牧場', 0.013, 0.2],
];
// クラブ（出走の多い順）と結びつく大きな牧場の番号と割合。それより下のクラブは大きな牧場の4番目から順に、割合 BD_CLUB_REST
const BD_CLUB = [[0, 0.85], [0, 0.85], [0, 0.75], [0, 0.7], [1, 0.7], [1, 0.6], [2, 0.5], [1, 0.5], [0, 0.4]];
const BD_CLUB_REST = 0.45;
// ほかの牧場の名前の部品（実在の大きな牧場の名前は使わない）。地名は日高の町名など
const BD_AREA = ['静内', '浦河', '新冠', '門別', '三石', '様似', '平取', '鵡川', '早来', '千歳', '日高', 'えりも', '厚賀', '荻伏', '富川', '本桐', '春別', '豊郷'];
const BD_PLACE = ['朝霧', '白樺', '青葉', '若葉', '緑風', '春風', '日の出', '高原', '清流', '桜丘', '光ヶ丘', '豊原', '松風', '紅葉', '鈴蘭', '雪原', '晴海', '北斗', '星影', '月見',
  '銀河', '虹ヶ丘', '夕凪', '朝凪', '潮見', '大地', '風見', '岬', '丘の上', '泉', '野ばら', '木もれ日', '牧ノ原', '駒ヶ岳', '鶴見', '白鳥', '千鳥', '若駒', '大空', '暁'];
const BD_WORD = ['グリーン', 'ブルーム', 'ウィンディ', 'メドウ', 'リバーサイド', 'ヒルトップ', 'サニー', 'スプリング', 'フォレスト', 'レイク', 'クローバー', 'ステラ', 'オーロラ', 'ハーベスト',
  'ブライト', 'ミント', 'ポプラ', 'シーサイド', 'エルム', 'アカシア', 'ラベンダー', 'ブリーズ', 'コスモス', 'マリーゴールド'];

const BD_CACHE = new Map();
function bdWorld() {
  const key = S ? S.seed || 1 : 1;
  let W = BD_CACHE.get(key);
  if (!W) { if (BD_CACHE.size > 4) BD_CACHE.clear(); W = bdBuild(); BD_CACHE.set(key, W); }
  return W;
}
function bdBuild() {
  const OW = owWorld(), seed = S ? S.seed || 1 : 1, U = (...k) => hashU(seed, 'bdw', ...k), N = (...k) => hashN(seed, 'bdw', ...k);
  const list = [], used = new Set(OW.list.map(o => o.nm)), home = new Map();
  const add = (nm, kind, g, t) => { const b = { id: 'b' + (list.length + 1), nm, kind, g, t }; list.push(b); used.add(nm); return b; };
  BD_BIG.forEach(([nm, g, t]) => add(nm, 'big', g, t));
  // 馬主の持つ牧場（名前は馬主の名前から会社の種類を除いたもの。格は馬主の格）。馬主の名前は used に入れてあるので、牧場の名前は先に外す
  const nOw = OW.list.reduce((a, o) => a + o.n, 0);
  for (const o of OW.list) {
    if (o.kind !== '法人') continue;
    const m = /^(?:有限会社|株式会社)?(.+(?:牧場|ファーム))$/.exec(o.nm); if (!m) continue;
    used.delete(m[1]); const b = add(m[1], 'own', BD.ownG, OW_FIT.q * o.q);
    home.set(o.id, { b, p: BD.ownP });
  }
  // クラブ: 出走の多いクラブは大きな牧場の生産馬が多い
  OW.list.filter(o => o.kind === 'クラブ').sort((a, b) => b.n - a.n).forEach((o, i) => {
    const [bi, p] = BD_CLUB[i] || [3 + (i - BD_CLUB.length) % (BD_BIG.length - 3), BD_CLUB_REST];
    home.set(o.id, { b: list[bi], p });
  });
  // 大きな牧場の、全体から引く分（結びついた馬主の分を引いた残り。少なくとも表の1割）
  const hp = new Map(); let hSum = 0;
  for (const o of OW.list) { const t = home.get(o.id); if (!t) continue; const v = o.n / nOw * t.p; hp.set(t.b, (hp.get(t.b) || 0) + v); hSum += v; }
  const G = 1 - hSum;
  for (const b of list) if (b.kind === 'big') b.g = Math.max(0.1 * b.g, b.g - (hp.get(b) || 0)) / G;
  // ほかの牧場: 残りを順位で分ける。名前は「名字＋牧場」「地名＋名字＋牧場」が多い
  const n = BD.nSmall, rest = Math.max(0.05, 1 - list.reduce((a, b) => a + b.g, 0)), zs = Array.from({ length: n }, (_, i) => (i + BD.k0) ** -BD.alpha * Math.exp(-i / BD.tail)), zt = zs.reduce((a, b) => a + b, 0);
  const at = (a, ...k) => a[Math.floor(U(...k) * a.length)], [t0, t1, ts] = BD.smallT;
  for (let i = 0; i < n; i++) {
    let nm = '';
    for (let k = 0; !nm || used.has(nm); k++) {
      if (k > 40) { nm = at(BD_AREA, i, 'xa') + at(PP_SUR, i, 'xs') + '第' + (i + 1) + '牧場'; break; }
      const u = U(i, 'f', k), sur = () => at(PP_SUR, i, 's', k);
      nm = u < 0.4 ? sur() + '牧場' : u < 0.6 ? at(BD_AREA, i, 'a', k) + sur() + '牧場' : u < 0.72 ? sur() + 'ファーム' : u < 0.81 ? at(BD_PLACE, i, 'p', k) + '牧場'
        : u < 0.9 ? at(BD_WORD, i, 'w', k) + 'ファーム' : u < 0.95 ? sur() + 'スタッド' : at(BD_AREA, i, 'a', k) + at(BD_PLACE, i, 'p', k) + 'ファーム';
    }
    add(nm, 'small', rest * zs[i] / zt, t0 + t1 * Math.sqrt(i / n) + ts * N(i, 't'));
  }
  return { list, byId: new Map(list.map(b => [b.id, b])), home, cum: new Map(), horse: new WeakMap() };   // horse: 馬 → 生産者（同じ id でも別のゲームの馬は別に）
}
// 馬主 o（null は結びつきなし）と強さ z（bdZ）から生産者を引く。key は乱数の鍵（同じ馬・同じ出走なら同じ牧場）
function bdDraw(o, z, key) {
  const W = bdWorld(), seed = S ? S.seed || 1 : 1, t = o && o.id ? W.home.get(o.id) : null;
  let u = hashU(seed, 'bd', ...key);
  if (t) { if (u < t.p) return t.b; u = (u - t.p) / (1 - t.p); }
  const zb = Math.round(clamp(z, -3, 3.5) * 4) / 4;
  let cum = W.cum.get(zb);
  if (!cum) { let s = 0; cum = W.list.map(b => (s += b.g * Math.exp(b.t * zb - b.t ** 2 / 2))); W.cum.set(zb, cum); }
  const x = u * cum[cum.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
  return W.list[lo];
}
// 名前のある馬の生産者（自家生産は自分の牧場。ライバルは馬主と素質から、買った馬などは素質から、馬ごとに決まる。覚えておくだけでセーブには持たない）
function bdOf(h) {
  if (S && ((S.horses[h.id] === h && h.home) || h.pb)) return { id: 'me', nm: S.farm, kind: 'me' };   // pb: セールで売った自家生産の馬（consign.js）
  const W = bdWorld();
  let b = W.horse.get(h);
  if (!b) { const o = rvGet(h.id) === h ? ownerOf(h) : null; b = bdDraw(o, bdZ(overall(h)), ['h', h.id]); W.horse.set(h, b); }
  return b;
}
// 出走馬の生産者の id（地元の地方・海外の馬は null）。その場の馬は馬主と強さから、その出走ごとに
function bdOfRunner(rn, rc) {
  if (rn.mine) { const h = S.horses[rn.hid]; return h ? bdOf(h).id : null; }
  if (rn.local) return null;
  // 海外の馬（ジャパンC などに来た名前のある外国馬）は日本の生産者に数えない。JRA のレースに来た地方の馬は日本の牧場の生まれなので数える
  if (rn.rid) { const h = rvGet(rn.rid); return h && rgHomeJP(h) ? bdOf(h).id : null; }
  return bdDraw(rn.owId ? owWorld().byId.get(rn.owId) : null, bdZin(rn.R, rc), [rn.nm0 || rn.nm, rc.id, S.year, S.week]).id;
}
// 生産者を引くときの強さ（全部のレースの出走で平均0・SD1ほど。レースの強さは新馬43〜G1 81、レースの中の散らばりは3）。名前のある馬は素質から
const bdZ = v => (v - BD.z0) / BD.zs;
// その場の馬は、同じレースの中の強さ（SD 3）も wIn だけ足して、全体の SD が1に戻るように割る（同じレースの中でも強い馬ほど大きな牧場の馬に）。
// 走らせたレースの1位の牧場の勝率は全体の1.25倍ほど（足さないと1.2倍。実際のノーザンファームは1.5倍だが、ゲームで走らせるレースは名前のあるライバル同士が多い）
const bdZin = (R, rc) => (bdZ(R) + BD.wIn * (R - rc.str) / fillOf(rc)) / Math.sqrt(1 + BD.wIn ** 2 + 2 * BD.wIn * fillOf(rc) / BD.zs);
