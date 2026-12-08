// 地方のリーディングと地方の年度表彰（成績タブの「地方」は js/ui/narrecords.js）。実際の形の調べは docs/design/nar/leading-research.md。
// 数えるのは、ゲームで走らせた地方のレース（地方の競馬場のレース。海外は入れない）の全出走馬:
//   ・自分の馬か名前のある馬の出るレース（本の計算。applyResult の頭の ldRace から nlRace）: 南関東・門別の地元のレース、交流重賞、遠征の全国交流
//   ・名前のある地元の馬だけのレース（narrival.js の nrLight の終わりから nlLight）: 名前のない馬は、レースと着順から決まる地元の人（hashU）
//   ・ほかの地区の名前のある馬の地元のレース（world.js の rgHome から nlHome）: その馬の分だけ（ほかの出走馬は走らせていない。レースの数にも入れない）
// 乱数は hashU だけ（Math.random は使わない）。数えてもレースの結果と乱数の流れは同じ。
// 表彰（NAR グランプリ・南関東・ホッカイドウ）は、年の締めに、その年の重賞の着順の点（nlAwRun）とリーディングの表から選ぶ
'use strict';

// 1行: [出走, 1着, 2着, 3着, 本賞金（万円）, 重賞勝ち, JpnI・G1勝ち]（中央の leading.js と同じ形）。種牡馬は後ろに出走頭数
// 今年: S.nl = { y, n: 数えたレース, ns・nh: そのうち南関東・門別, j・t・o・b・s: { 鍵: 行 }, mj・mt: 自分の馬に乗った騎手・預けた調教師 → 出走, h: { 馬の id: 表彰の成績 } }
//   鍵: 地方の騎手・調教師は名簿のフルネーム（nlKey。略名は2人が同じになることがある）、地方の馬主は名簿の名前、JRA の人は id（j12・t3・o5）、自分の牧場は 'me'、
//   生産者は bdWorld の id、種牡馬は馬の id
// 過去: S.nlH = [{ y, n, ns, nh, N: { 種類: 数に入った数 }, j・t・o・b: [[鍵, 順位, ...行]], s: [[id, 順位, 名前, 頭数, ...行]], mj, mt, aw: 表彰 }]
//   上位 NL_TOP（騎手・調教師は地区ごとの上位も）と、自分の牧場・自分の馬に乗った騎手・預けた調教師・自家の種牡馬だけ残す
const NL_TOP = 20;
const NL_KINDS = [['j', '騎手'], ['t', '調教師'], ['o', '馬主'], ['b', '生産者'], ['s', '種牡馬']];
// 地区（騎手・調教師の所属で分ける表）。鍵は narrival.js の地区の名前と同じ
const NL_CIRCS = [['all', '全国'], ['南関東', '南関東'], ['北海道', 'ホッカイドウ']];
// 順位: 騎手・調教師は勝利数、馬主・生産者・種牡馬は賞金（NAR の全国リーディングの既定の並びと同じ。調べ leading-research.md）
const nlCmp = k => k === 'j' || k === 't' ? (a, b) => b[1] - a[1] || b[4] - a[4] || a[0] - b[0] : (a, b) => b[4] - a[4] || b[1] - a[1] || b[6] - a[6];
const nlIs = rc => !!(rc && rc.extra && rc.nar && !rc.abroad);
const nlCircOf = venue => LOC_SOUTH.includes(venue) ? '南関東' : venue === '門別' ? '北海道' : 'ほか';
const nlNew = () => ({ y: S.year, n: 0, ns: 0, nh: 0, j: {}, t: {}, o: {}, b: {}, s: {}, mj: {}, mt: {}, h: {} });
// JRA の騎手・調教師・馬主の id（j12・t3・o5）。生産者（b12）は JRA と地方の両方の牧場で、地方の人の鍵は名前
const nlJraId = id => /^[jto]\d+$/.test(id || '');
// 地方の人の名前でない値（名簿の人がいないときの「地方」「海外」）は数えない
const nlPerson = v => v && v !== LOCAL_PEOPLE.nar && v !== LOCAL_PEOPLE.abroad ? v : null;

// 今年の表（年が替わっていれば閉じてから）
function nlCur() {
  if (S.nl && S.nl.y !== S.year) nlClose(S.nl.y);
  return S.nl ||= nlNew();
}
function nlAdd(L, k, id, pos, e, gr, g1) {
  if (!id) return;
  const a = L[k][id] ||= [0, 0, 0, 0, 0, 0, 0];
  a[0]++; if (e) a[4] = Math.round((a[4] + e) * 10) / 10;   // 門別の賞金は10万円の単位（0.1万円の小数。足すたびに丸め、セーブで詰めても同じ値に）
  if (pos === 1) { a[1]++; if (gr) a[5]++; if (g1) a[6]++; } else if (pos === 2) a[2]++; else if (pos === 3) a[3]++;
}
// 重賞（JRA の格のある交流重賞・地元の重賞）と、JpnI・G1
const nlGraded = rc => isGraded(rc) || !!rc.sg;
// 1頭の分を数える: 人 p = { j, t, o, b, s }（鍵）、mine は自分の馬
function nlRow(L, rc, p, pos, mine) {
  const e = pos ? placeGross(rc, pos) : 0, gr = nlGraded(rc), g1 = isG1(rc);
  for (const k of ['j', 't', 'o', 'b', 's']) nlAdd(L, k, p[k], pos, e, gr, g1);
  if (mine) { if (p.j) L.mj[p.j] = (L.mj[p.j] || 0) + 1; if (p.t) L.mt[p.t] = (L.mt[p.t] || 0) + 1; }
}
function nlRace0(L, rc) { L.n++; const c = nlCircOf(rc.venue); if (c === '南関東') L.ns++; else if (c === '北海道') L.nh++; }

// ---- 出走馬の人 ----
// 名前のある馬（自分の馬・ライバル）の生産者。名前のある地方の馬は、強さだけから（馬主の結びつきを使わない。leading.js の bdOf は JRA の馬主
// ownerOf から引き、クラブの馬主に当たった地方の馬が大きな牧場の生産になっていた。地方の馬主は牧場と結びつかない）。馬ごとに決まる（覚えておくだけ）
const NL_BD = new WeakMap();
function nlBdOf(h) {
  if (!h || S.horses[h.id] === h || h.rg !== 'nar') return bdOf(h);
  let b = NL_BD.get(h);
  if (!b) { b = bdDraw(null, bdZ(overall(h)), ['nl', h.id]); NL_BD.set(h, b); }
  return b;
}
const nlBd = h => h && (S.horses[h.id] === h || rgHomeJP(h)) ? nlBdOf(h).id : null;
// 本の計算のレースの出走馬（makeField の行）: 騎手は rn.jid（JRA）か rn.lj（地元）、調教師は rn.tr（JRA）か rn.trNm（地元）、馬主は rn.owId（JRA）か rn.owNm（地元）
function nlRunner(rn, rc) {
  const h = rn.mine ? S.horses[rn.hid] : rn.rid ? rvGet(rn.rid) : null;
  let b = null;
  if (h) b = nlBd(h);
  else if (!rn.local) b = bdDraw(rn.owId ? owWorld().byId.get(rn.owId) : null, bdZin(rn.R, rc), [rn.nm0 || rn.nm, rc.id, S.year, S.week]).id;   // 交流重賞の JRA のその場の馬（leading.js の bdOfRunner と同じ）
  else b = bdDraw(null, bdZin(rn.R, rc), ['nl', rn.nm, rc.id, S.year, S.week]).id;   // 地元のその場の馬（日高の小さな牧場が多い）
  // 地方の騎手・調教師は略名とその馬の所属（rn.blk）から名簿の人を引き、フルネームを鍵に（nlKey）
  return { j: rn.jid || nlKey('j', rn.lj, rn.blk), t: rn.tr || nlKey('t', rn.trNm, rn.blk), o: rn.mine ? 'me' : rn.owId || nlPerson(rn.owNm), b, s: h ? h.si || null : null };
}
// 名前のある馬の人（軽いレース・ほかの地区の地元のレース）: 地方の馬は所属の名簿の人（world.js の rgPeople）、JRA 交流に来た JRA のライバルは JRA の人（騎手は分からないので数えない）
function nlNamed(h, taken) {
  if (h.rg === 'nar') { const P = rgPeople(h, taken); return { j: nlKey('j', P.jk, h.blk), t: nlKey('t', P.tr, h.blk), o: P.ow.nm, b: nlBd(h), s: h.si || null }; }
  const t = rvTrainer(h), o = ownerOf(h);
  return { j: null, t: t ? t.id : null, o: o && o.id ? o.id : null, b: nlBd(h), s: h.si || null };
}
// 軽いレースの名前のない馬の人: レースと着順から（hashU）。所属は開催場の地元が多く、南関東のほかの場からも来る（people.js の localPeople と同じ重み）
function nlFill(rc, pos, taken, R) {
  const L = ppWorld().loc, home = NAR_HOME[rc.venue] || rc.venue, U = k => hashU(S.seed || 1, 'nlf', S.year, rc.id, pos, k), nameOf = p => p.ab || p.nm;
  const bl = NAR_BLOCKS.filter(b => L.nar[b]), w = bl.map(b => b === home ? 6 : rc.loc ? (NAR_SOUTH.has(b) && locOpen(rc, b) ? 1 : 0) : NAR_SOUTH.has(b) && NAR_SOUTH.has(home) ? 1 : 0.25);
  const P = L.nar[bl[pickU(w, U('b'))]], free = P.jk.filter(p => !taken.has(nameOf(p))), js = free.length ? free : P.jk, jk = js[Math.floor(U('j') * js.length)];
  taken.add(nameOf(jk));   // 重なりの印は略名（rgPeople と同じ）、数える鍵はフルネーム
  return { j: jk.nm, t: P.tr[Math.floor(U('t') * P.tr.length)].nm, o: L.narOw[Math.floor(U('o') * L.narOw.length)].nm, b: bdDraw(null, bdZin(R, rc), ['nl', rc.id, S.year, pos]).id, s: null };
}

// ---- 数える ----
// 本の計算のレース（applyResult の頭。leading.js の ldRace から。どのレースも呼ぶ）
function nlRace(res) {
  if (!S) return;
  const rc = res.rc, L = nlIs(rc) ? nlCur() : null;
  if (L) nlRace0(L, rc);
  res.runners.forEach((rn, i) => {
    const pos = rn.stop ? 0 : i + 1;
    if (L) nlRow(L, rc, nlRunner(rn, rc), pos, rn.mine);
    const h = rn.mine ? S.horses[rn.hid] : rn.rid ? rvGet(rn.rid) : null;
    if (h) nlAwRun(h, rc, pos, !!rn.mine);
  });
}
// 名前のある地元の馬だけのレース（nrLight。着順を軽く決めたあと）: list は [馬, 着順, 騎手]（騎手は nrLight が決めた名前）、N は頭数
function nlLight(rc, list, N) {
  if (!S || !nlIs(rc)) return;
  const L = nlCur(), taken = new Set(list.map(x => x[2]).filter(Boolean)), at = new Set(list.map(x => x[1]));
  nlRace0(L, rc);
  for (const [h, pos, jk] of list) {
    const p = nlNamed(h, null); if (h.rg === 'nar' && jk) p.j = nlKey('j', jk, h.blk);
    nlRow(L, rc, p, pos, false);
    nlAwRun(h, rc, pos, false);
  }
  // 名前のない馬（強さはレースの相手の強さとして生産者を引く）
  for (let pos = 1; pos <= N; pos++) if (!at.has(pos)) nlRow(L, rc, nlFill(rc, pos, taken, rc.str), pos, false);
}
// 名前のある馬の騎手（軽いレース。同じレースで重ならないように。narrival.js の nrLight から、戦績の表の騎手にも使う）
function nlJockeys(hs) {
  const taken = new Set();
  return hs.map(h => h.rg === 'nar' ? rgPeople(h, taken).jk : null);
}
// ほかの地区の名前のある馬の地元のレース（world.js の rgHome）: その馬の1走だけ。rc は rgHome のレースの形（重賞なら sg に格）
function nlHome(h, rc, pos, e) {
  if (!S || h.rg !== 'nar') return;
  const L = nlCur(), p = nlNamed(h, null);
  for (const k of ['j', 't', 'o', 'b', 's']) nlAdd(L, k, p[k], pos, e, !!rc.sg, false);
  nlAwRun(h, rc, pos, false);
}

// ---- 表彰の成績（馬ごと。その年の重賞の3着まで） ----
// 点: JpnI・G1（JRA・海外の G1 も）100・40・25、JpnII 60・24・15、JpnIII 40・16・10、地元の重賞の最上位（SI・H1・S1 など）45・18・11、2番目 30・12・7、ほか 20・8・5
const NL_PTS = { top: [100, 40, 25], g2: [60, 24, 15], g3: [40, 16, 10], s1: [45, 18, 11], s2: [30, 12, 7], s3: [20, 8, 5] };
// 最優秀短距離馬は 1,600m 未満の成績（NAR グランプリの「原則として1,600m未満」）
const NL_SPRINT = 1600;
function nlGradeKey(rc) {
  if (rc.g) return isGraded(rc) ? nlGK(rc.g) : null;   // リステッドは重賞でない
  return rc.sg ? nlGK(rc.sg) : null;
}
const nlGradeName = rc => rc.g ? gradeText(rc) : rc.sg || '';
// 馬の行: [名前, 生年, 性（M・F・G）, 地区（南関東・北海道・ほかの所属・JRA）, 点, 短距離の点, 芝の点, 重賞の勝ち, 短距離の重賞の勝ち, 芝の重賞の勝ち, JpnI・G1 の勝ち,
//   おもな成績 "月|レース|格|着|場|印;…", 交流重賞・JRA・海外の重賞の勝ち, ダートグレード（地方の競馬場の JpnI〜III・G1）の点,
//   所属を問わない 点の合計, 重賞の勝ちの合計, JpnI・G1 の勝ちの合計]（4〜10 は地方の所属のときだけ。14〜16 は成績タブ・理由の文・特別表彰の並びに。前の版の行になければ 4・7・10 で見る）
// 地方の所属の馬（名前のある地方の馬と、地方の所属の自分の馬）はどのレースも。JRA の馬は地方の競馬場の JpnI〜III・G1（ダートグレード競走特別賞）と、
// 海外の G1 の勝ち（特別表彰馬）。
// 点は、そのレースのときの所属で分ける（調べ 5-1「年の途中で移籍した馬は、受賞の決め手のレースに出たときの所属で表彰する」）: 地方の所属のときの点と勝ちだけを
// 馬の部門の点（4〜10）に入れ、地区（3）も地方の所属のときの地区を残す（JRA へ移ったあとの交流重賞で 'JRA' に変えない）。JRA の馬のときの点は、ダートグレードの点（13）と
// JRA・海外の勝ち（12）にだけ入れ、成績の文字列に印 j を付ける
function nlAwRun(h, rc, pos, mine) {
  if (!pos || pos > 3) return;
  const gk = nlGradeKey(rc); if (!gk) return;
  const nar = mine ? !!h.loc : h.rg === 'nar', dg = nlIs(rc) && !!rc.g;
  if (!nar && !((dg || (rc.abroad && gk === 'top' && pos === 1)) && (mine || !h.rg))) return;
  const L = nlCur(), circ = nar ? (mine ? locCircOf(h.loc.at) : nrCirc(h) || h.blk) : 'JRA', p = NL_PTS[gk][pos - 1], sp = rc.dist < NL_SPRINT, tf = rc.sf === '芝';
  const a = L.h[h.id] ||= [h.nm, h.by, h.sx === 'F' ? 'F' : h.gel ? 'G' : 'M', circ, 0, 0, 0, 0, 0, 0, 0, '', 0, 0, 0, 0, 0];
  a[0] = h.nm; if (nar) a[3] = circ;
  if (dg) a[13] = (a[13] || 0) + p;
  if (pos === 1 && (rc.g || !nlIs(rc))) a[12] = (a[12] || 0) + 1;
  a[14] = nlTot(a, 0) + p; if (pos === 1) { a[15] = nlTot(a, 1) + 1; if (gk === 'top') a[16] = nlTot(a, 2) + 1; }   // 所属を問わない合計（前の版の行は、地方の欄を足す前に読む）
  if (nar) { a[4] += p; if (sp) a[5] += p; if (tf) a[6] += p; if (pos === 1) { a[7]++; if (sp) a[8]++; if (tf) a[9]++; if (gk === 'top') a[10]++; } }
  // 1つの成績: "月|レース|格|着|場（JRA・海外。地方は空）|印（s 短距離・t 芝・j JRA の馬のとき）"
  const list = a[11] ? a[11].split(';') : [];
  list.push(`${S.month}|${rc.nm}|${nlGradeName(rc)}|${pos}|${!nlIs(rc) ? (rc.abroad ? '海外' : 'JRA') : ''}|${sp ? 's' : ''}${tf ? 't' : ''}${nar ? '' : 'j'}`);
  // 点の高い順に8つまで（同じ点なら新しいもの）
  const pt = s => { const [, , g, q] = s.split('|'); return (NL_PTS[nlGK(g)] || NL_PTS.s3)[(+q || 3) - 1]; };
  a[11] = list.map((s, i) => [s, i]).sort((x, y) => pt(y[0]) - pt(x[0]) || y[1] - x[1]).slice(0, 8).map(x => x[0]).join(';');
}
// 所属を問わない合計（i: 0 点・1 重賞の勝ち・2 JpnI・G1 の勝ち）。前の版の行（欄がない）は地方の所属のときの欄で
const nlTot = (v, i) => v[14 + i] ?? v[[4, 7, 10][i]] ?? 0;
// 格の名前（成績の文字列の）→ 点の種類
function nlGK(g0) {
  const g = (g0 || '').replace(/^海外/, '');
  return !g ? 's3' : /^(G1|JpnI|Jpn1)$/.test(g) ? 'top' : /^(G2|JpnII|Jpn2)$/.test(g) ? 'g2' : /^(G3|JpnIII|Jpn3)$/.test(g) ? 'g3' : /^(SI|H1|S1|SPI|重賞I)$/.test(g) ? 's1' : /^(SII|H2|S2|SPII|重賞II)$/.test(g) ? 's2' : 's3';
}

// ---- 表 ----
// その年の全部の行を順位の順に: [[鍵, 順位, ...行]]（種牡馬は [id, 順位, 名前, 頭数, ...行]）。今年（S.nl）か過去の年（S.nlH）。
// c: 地区（騎手・調教師の所属。'all' は全国）
function nlTable(k, y = S.year, c = 'all') {
  let rows;
  if (y !== S.year) { const r = (S.nlH || []).find(x => x.y === y); rows = r ? r[k] || [] : []; }
  else {
    const L = S.nl && S.nl.y === y ? S.nl[k] : {};
    if (k === 's') {
      const n = nlSireHeads(y);
      rows = Object.entries(L).filter(([id]) => H(id)).sort((a, b) => nlCmp('s')(a[1], b[1])).map(([id, r], i) => [id, i + 1, H(id).nm, n.get(id) || 0, ...r]);
    } else rows = Object.entries(L).sort((a, b) => nlCmp(k)(a[1], b[1])).map(([id, r], i) => [id, i + 1, ...r]);
  }
  if (c === 'all' || (k !== 'j' && k !== 't')) return rows;
  return rows.filter(r => nlBlkCirc(k, r[0]) === c).map((r, i) => [r[0], i + 1, ...r.slice(2)]);
}
const nlOff = k => k === 's' ? 4 : 2;
// 種牡馬の出走頭数: その年に地方のレースを走った、いる馬（年の途中で引退して世界を去った馬は数えない）。名前のある地方の馬と自分の地方の所属の馬は、その年に
// 走ったか（地方の所属の馬は地方を走る）。JRA の馬（ライバルと自分の馬）は、その年の戦績に地方の競馬場の行があるか（交流重賞。行の場は histRow の20番目）
function nlSireHeads(y) {
  const out = new Map(), y0 = absWeek() - S.week - (S.year - y) * WEEKS.length;   // その年の最初の週（通しの週）
  for (const h of [...rvAll(), ...mine()]) {
    if (!h.si || (h.rg && h.rg !== 'nar')) continue;
    const ran = h.rg === 'nar' || h.loc ? (h.lastW != null && h.lastW >= y0 && h.lastW < y0 + WEEKS.length) || (h.hist || []).some(e => e[0] === y)
      : (h.hist || []).some(e => e[0] === y && nlNarVenue(e[19]));
    if (ran) out.set(h.si, (out.get(h.si) || 0) + 1);
  }
  return out;
}
// 地方の競馬場（番組の交流重賞・地元の番組・遠征の場）
let NL_NV = null;
function nlNarVenue(v) {
  if (!v) return false;
  NL_NV ||= new Set([...Object.keys(NAR_TRACK), ...LOC_ALL, ...Object.keys(NAR_HOME), ...Object.values(NAR_TRACK_OF), ...PROGRAM.filter(p => p.extra && p.nar).map(p => p.venue), ...(typeof TRIP === 'object' ? TRIP.map(t => t.venue) : [])]);
  return NL_NV.has(v);
}

// ---- 人の所属と名前 ----
// 地方の騎手・調教師の名簿（ppWorld().loc.nar）の引き方。数える鍵はフルネーム（ppName で地方の中で重ならない）。
// 略名（レースの行・rgPeople・h.loc.jk の名前）は、同じ名字で名の1字目も同じ2人が同じになることがある（people.js の ppAbbrev。「山口健人」と「山口健司」がどちらも「山口健」）ので、
// 略名からはその馬の所属の人を先に引く（nlKey）。同じ所属の中で略名が同じ2人だけは見分けられない（1つの世界に0〜1組ほど）
const NL_BLK = new WeakMap();
function nlBlkMap() {
  const L = ppWorld().loc; let m = NL_BLK.get(L);
  if (!m) {
    m = {};
    for (const k of ['j', 't']) {
      const M = m[k] = { nm: new Map(), ab: new Map(), any: new Map(), n: new Map() };
      for (const b of NAR_BLOCKS) for (const p of (L.nar[b] || {})[k === 'j' ? 'jk' : 'tr'] || []) {
        const ab = p.ab || p.nm;
        M.nm.set(p.nm, [b, p]); if (!M.ab.has(b + '|' + ab)) M.ab.set(b + '|' + ab, p); if (!M.any.has(ab)) M.any.set(ab, p); M.n.set(ab, (M.n.get(ab) || 0) + 1);
      }
    }
    NL_BLK.set(L, m);
  }
  return m;
}
// 略名 ab と、その人のいそうな所属 blk（馬の所属。主戦が乗れなかったときなどはほかの所属の人）→ 数える鍵（フルネーム）。名簿にない名前はそのまま
function nlKey(k, ab, blk) {
  const v = nlPerson(ab); if (!v) return null;
  const M = nlBlkMap()[k], p = M.ab.get(blk + '|' + v) || M.any.get(v);
  return p ? p.nm : v;
}
// 鍵（フルネーム。前の版の鍵の略名も）→ [所属, 名簿の人]
const nlFind = (k, id) => { const M = nlBlkMap()[k]; if (!M) return null; const x = M.nm.get(id); if (x) return x; const p = M.any.get(id); return p ? M.nm.get(p.nm) : null; };
// 騎手・調教師の所属（地方の所属の名前、JRA の人は 'JRA'）と地区
function nlBlk(k, id) {
  if (nlJraId(id)) return 'JRA';
  const x = (k === 'j' || k === 't') ? nlFind(k, id) : null;
  return x ? x[0] : '';
}
// 表に出す名前: 略名（ほかの人と同じ略名ならフルネーム）
const nlShow = (k, p) => { const ab = p.ab || p.nm; return nlBlkMap()[k].n.get(ab) > 1 ? p.nm.replace(' ', '') : ab; };
const nlBlkCirc = (k, id) => { const b = nlBlk(k, id); return b === '北海道' ? '北海道' : NAR_SOUTH.has(b) ? '南関東' : b === 'JRA' ? 'JRA' : 'ほか'; };
function nlWho(k, id, y = S.year) {
  if (id === 'me') return { nm: S.farm, me: true };
  if (nlJraId(id)) { const w = ldWho(k, id, y); return { ...w, jra: true }; }
  if (k === 'j' || k === 't') { const x = nlFind(k, id); return { nm: x ? nlShow(k, x[1]) : id, full: x ? x[1].nm : id, blk: x ? x[0] : '', p: x ? x[1] : null }; }
  if (k === 'o') { const o = ppWorld().loc.narOw.find(q => q.nm === id); return { nm: id, silk: o ? o.silk : null }; }
  if (k === 'b') { const b = bdWorld().byId.get(id); return b ? { nm: b.nm, kind: b.kind } : { nm: '—' }; }
  const h = H(id); return { nm: h ? h.nm : '—', h };
}

// ---- 年を閉じる（leading.js の ldClose から。12月の最後の週のあと） ----
// upto: この年までの表を閉じる（ldRace が年の替わりを見つけたときは、今年の表を閉じない）。返り値は年間総括に出す順位と表彰
function nlClose(upto = S.year) {
  const L = S.nl; if (!L || L.y > upto) return null;
  const y = L.y, rec = { y, n: L.n, ns: L.ns, nh: L.nh, N: {}, mj: L.mj || {}, mt: L.mt || {} };
  const keep = { j: new Set(Object.keys(L.mj || {})), t: new Set(Object.keys(L.mt || {})), o: new Set(['me']), b: new Set(['me']), s: new Set(byStatus('stud').map(h => h.id).concat(mine().filter(h => h.wasStud).map(h => h.id))) };
  // 表彰は表を閉じる前に（今年の表から選ぶ）
  rec.aw = nlAwards(L, y);
  for (const [k] of NL_KINDS) {
    const all = nlTable(k, y);
    rec.N[k] = all.length;
    // 騎手・調教師は地区ごとの上位も（地区の表を過去の年でも見られるように）
    const loc = new Set();
    if (k === 'j' || k === 't') for (const [c] of NL_CIRCS.slice(1)) { let n = 0; for (const r of all) if (nlBlkCirc(k, r[0]) === c && n++ < NL_TOP) loc.add(r[0]); (rec.Nc ||= {})[k + c] = n; }
    rec[k] = all.filter(x => x[1] <= NL_TOP || keep[k].has(x[0]) || loc.has(x[0])).map(x => x.map(v => typeof v === 'number' ? Math.round(v * 10) / 10 : v));
  }
  delete S.nl;
  S.nlH = (S.nlH || []).filter(x => x.y !== y); S.nlH.push(rec); S.nlH.sort((a, b) => a.y - b.y);
  const me = k => { const x = rec[k].find(r => r[0] === 'me'); return x ? [x[1], rec.N[k]] : null; };
  const out = { b: me('b'), o: me('o'), N: rec.N.b, aw: rec.aw, y };
  const ysy = ys(y); ysy.nlb = out.b; ysy.nlo = out.o;
  for (const a of rec.aw) if (a[2] && (a[2] === 'me' || S.horses[a[2]])) log(`${a[3]}が${y}年の${nlAwTitle(a)}に選ばれる`, 'g1');
  return out;
}
// 自分の牧場のいまの順位（地方。今年の途中）
function nlMeNow() {
  const r = k => { const t = nlTable(k), x = t.find(a => a[0] === 'me'); return x ? [x[1], t.length] : null; };
  return { b: r('b'), o: r('o') };
}

// ---- 年度表彰 ----
// 実際（調べ leading-research.md の5章・3章）: NAR グランプリは、馬の部門を優秀馬選定委員会の票決で、騎手・調教師の勝利回数・賞金収得・勝率の部門はその年の数の1位、
// 殊勲賞は選考（該当なしの年がある）。馬主・生産者の部門はない。南関東は「南関東4競馬場きゅう舎関係者表彰」で人だけ（最優秀騎手賞は南関東4場の勝利数1位）。
// ホッカイドウ競馬が独自に選ぶ年度表彰は見つからなかった（成績タブには門別のリーディング1位を出す）。発表は NAR グランプリが1月中ごろ・南関東が2月中ごろ（ゲームは年の締め）
const NL_AW_GROUPS = [['nar', 'NARグランプリ'], ['south', '南関東4競馬場きゅう舎関係者表彰']];
// 馬の部門（NAR グランプリ。地方の所属の馬だけ）: [鍵, 名前, 馬の条件 (x: 馬の行の見方), 点の欄, 勝ちの欄]。勝ちのない馬は選ばない（その部門は「該当馬なし」）
const NL_AW_HORSE = [
  ['hoy', '年度代表馬', () => true, 4, 7],
  ['2c', '2歳最優秀牡馬', x => x.a === 2 && x.sx !== 'F', 4, 7],
  ['2f', '2歳最優秀牝馬', x => x.a === 2 && x.sx === 'F', 4, 7],
  ['3c', '3歳最優秀牡馬', x => x.a === 3 && x.sx !== 'F', 4, 7],
  ['3f', '3歳最優秀牝馬', x => x.a === 3 && x.sx === 'F', 4, 7],
  ['4c', '4歳以上最優秀牡馬', x => x.a >= 4 && x.sx !== 'F', 4, 7],
  ['4f', '4歳以上最優秀牝馬', x => x.a >= 4 && x.sx === 'F', 4, 7],
  ['sp', '最優秀短距離馬', () => true, 5, 8],
  ['tf', '最優秀ターフ馬', () => true, 6, 9],
];
// 人の部門: [鍵, 名前, 組, 種類, 地区（所属。null は地方の全部）, 値（行 r から。0 なら選ばない）, 該当なしを書くか]。
// 勝率の部門の下限（実際の決まりは未確認）。殊勲賞は、地方のレースの JpnI・G1 の勝ちのいちばん多い人（いなければ該当なし。実際は選考）
const NL_RATE_MIN = 100;
const nlRate = r => r[0] >= NL_RATE_MIN ? r[1] / r[0] : 0;
const NL_AW_PEOPLE = [
  ['jw', '最優秀勝利回数騎手賞', 'nar', 'j', null, r => r[1]],
  ['je', '最優秀賞金収得騎手賞', 'nar', 'j', null, r => r[4]],
  ['jr', '最優秀勝率騎手賞', 'nar', 'j', null, nlRate],
  ['jg', '殊勲騎手賞', 'nar', 'j', null, r => r[6], true],
  ['tw', '最優秀勝利回数調教師賞', 'nar', 't', null, r => r[1]],
  ['te', '最優秀賞金収得調教師賞', 'nar', 't', null, r => r[4]],
  ['tr', '最優秀勝率調教師賞', 'nar', 't', null, nlRate],
  ['tg', '殊勲調教師賞', 'nar', 't', null, r => r[6], true],
  ['sj', '最優秀騎手賞', 'south', 'j', '南関東', r => r[1]],
];
// 成績の文字列を分けたもの: [月, レース, 格, 着, 場（JRA・海外。地方は空）, 印]。nlListNar は地方の所属のときの成績だけ（印 j のないもの）
const nlList = v => (v[11] || '').split(';').filter(Boolean).map(s => s.split('|'));
const nlListNar = v => nlList(v).filter(e => !(e[5] || '').includes('j'));
// 表彰の行: [組, 部門, 鍵（馬は id、人は鍵）, 名前, 生年（人は0）, 性|地区（人は所属）, 理由（おもな成績・数）, 自分の馬の順位 [id, 名前, 順位] か null]
function nlAwards(L, y) {
  const out = [], hs = Object.entries(L.h || {}).map(([id, a]) => ({ id, nm: a[0], by: a[1], sx: a[2], c: a[3], a: y - a[1], v: a, mine: !!S.horses[id] }));
  const row = (cat, x, why, my = null) => x ? ['nar', cat, x.id, x.nm, x.by, x.sx + '|' + x.c, why, my] : ['nar', cat, '', '', 0, '', '', my];
  const myRank = (c, top) => { const i = c.findIndex(x => x.mine); return i >= 0 && c[i] !== top ? [c[i].id, c[i].nm, i + 1] : null; };
  // NAR グランプリの馬の部門（地方の所属のときに点の入った馬。点も地方の所属のときの分だけ）
  const pool = hs.filter(x => x.c !== 'JRA' && x.v[4] > 0);
  for (const [cat, , f, pi, wi] of NL_AW_HORSE) {
    const c = pool.filter(x => f(x) && x.v[pi] > 0).sort((a, b) => b.v[pi] - a.v[pi] || b.v[wi] - a.v[wi] || b.v[10] - a.v[10] || a.id.localeCompare(b.id));
    const win = c.find(x => x.v[wi] > 0);
    // 年度代表馬は JpnI・G1 か地元の最上位の重賞（SI・H1・S1 など）の勝ちのある馬から（いなければ重賞の勝ちのある馬から）
    const top = cat === 'hoy' ? c.find(x => x.v[10] > 0 || nlListNar(x.v).some(e => e[3] === '1' && nlGK(e[2]) === 's1')) || win : win;
    out.push(row(cat, top, top ? nlAwWhy(top.v, pi === 5 ? 'sp' : pi === 6 ? 'tf' : '') : '', myRank(c, top)));
  }
  // ダートグレード競走特別賞馬: 地方の競馬場の JpnI〜III・G1 の点のいちばん多い馬（JRA の馬も地方の馬も。勝ちのある馬）
  const dg = hs.filter(x => (x.v[13] || 0) > 0 && nlList(x.v).some(e => e[3] === '1' && !e[4] && /^(G|Jpn)/.test(e[2]))).sort((a, b) => b.v[13] - a.v[13] || nlDgTop(b.v) - nlDgTop(a.v) || a.id.localeCompare(b.id));   // 同点は地方の競馬場の JpnI・G1 の勝ち（どの所属のときも）
  out.push(row('dg', dg[0] && nlList(dg[0].v).every(e => !(e[3] === '1' && !e[4] && /^(G|Jpn)/.test(e[2])) || (e[5] || '').includes('j')) ? { ...dg[0], c: 'JRA' } : dg[0], dg[0] ? nlAwWhy(dg[0].v, 'dg') : '', myRank(dg, dg[0])));
  // 特別表彰馬（毎年とはかぎらない。実際は地方競馬の発展に功績のあった馬。JRA の馬も）: JRA・海外の G1 を勝った地方の馬（年度代表馬のほか）と、
  // 地方の JpnI・G1 と海外の G1 をどちらも勝った JRA の馬（ダートグレード競走特別賞馬のほか。2025年のフォーエバーヤングの形）
  const got = new Set(out.filter(a => a[1] === 'hoy' || a[1] === 'dg').map(a => a[2]));
  const away = e => e[3] === '1' && !!e[4] && nlGK(e[2]) === 'top', home = e => e[3] === '1' && !e[4] && nlGK(e[2]) === 'top';
  // 枝は決め手の勝ちを走ったときの所属で選ぶ（調べ 5-1）: 地方の所属のときの JRA・海外の G1 の勝ちなら地方の馬、JRA の馬のとき（印 j）の地方の JpnI・G1 と海外の G1 の勝ちなら JRA の馬
  const jraRuns = v => nlList(v).filter(e => (e[5] || '').includes('j'));
  const sp = hs.filter(x => !got.has(x.id)).map(x => nlListNar(x.v).some(away) ? x : jraRuns(x.v).some(away) && jraRuns(x.v).some(home) ? { ...x, c: 'JRA' } : null).filter(Boolean)
    .sort((a, b) => nlTot(b.v, 0) - nlTot(a.v, 0) || a.id.localeCompare(b.id));
  for (const x of sp.slice(0, 2)) out.push(row('sp1', x, nlAwWhy(x.v, 'top')));
  // 人
  for (const [cat, , g, k, circ, val, none] of NL_AW_PEOPLE) {
    const rows = Object.entries(L[k] || {}).filter(([id]) => !nlJraId(id) && (!circ ? !!nlBlk(k, id) : nlBlkCirc(k, id) === circ));
    const best = rows.map(([id, r]) => [id, r, val(r)]).filter(x => x[2] > 0).sort((a, b) => b[2] - a[2] || b[1][4] - a[1][4] || String(a[0]).localeCompare(String(b[0])))[0];
    if (!best) { if (none) out.push([g, cat, '', '', 0, '', '', null]); continue; }
    const [id, r] = best, w = nlWho(k, id, y);
    out.push([g, cat, id, w.nm, 0, nlBlk(k, id), `${r[0]}戦${r[1]}勝・勝率${(r[0] ? r[1] / r[0] * 100 : 0).toFixed(1)}%・賞金${yen(Math.round(r[4]))}${r[6] ? `・JpnI ${r[6]}勝` : ''}`, null]);
  }
  return out;
}
// 地方の競馬場の JpnI・G1 の勝ちの数（所属を問わない。ダートグレード競走特別賞の同点）
const nlDgTop = v => nlList(v).filter(e => e[3] === '1' && !e[4] && nlGK(e[2]) === 'top').length;
// 理由の文: おもな勝ち（3つまで）と点
function nlAwWhy(v, kind) {
  // 馬の部門（kind が ''・sp・tf）は地方の所属のときの成績だけ、ダートグレード（dg）と特別表彰（top）は JRA の馬のときの成績も
  const list = kind === 'dg' || kind === 'top' || kind === 'all' ? nlList(v) : nlListNar(v);
  const fit = e => kind === 'top' ? nlGK(e[2]) === 'top' : kind === 'dg' ? !e[4] && /^(G|Jpn)/.test(e[2]) : kind === 'sp' ? (e[5] || '').includes('s') : kind === 'tf' ? (e[5] || '').includes('t') : true;
  const wins = list.filter(e => e[3] === '1' && fit(e));
  const show = (wins.length ? wins : list).slice(0, 3).map(e => `${e[1]}${e[2] ? `（${e[2]}）` : ''}${e[3] === '1' ? '' : ` ${e[3]}着`}`);
  // 勝ちが4つ以上なら、その部門の勝ちの数（馬の部門は地方の所属のときの欄、ダートグレードは成績の文字列、特別表彰・成績タブは所属を問わない合計）
  const n = kind === 'sp' ? v[8] : kind === 'tf' ? v[9] : kind === 'dg' ? wins.length : kind === 'top' ? nlTot(v, 2) : kind === 'all' ? nlTot(v, 1) : v[7];
  return `${show.join('・')}${wins.length > 3 ? ` ほか・計${Math.max(n, wins.length)}勝` : ''}`;
}
const nlAwCat = (g, cat) => (NL_AW_HORSE.find(c => c[0] === cat) || NL_AW_PEOPLE.find(c => c[0] === cat) || ({ sp1: [, '特別表彰馬'], dg: [, 'ダートグレード競走特別賞馬'] })[cat] || [, cat])[1];
// 人の部門の種類（騎手 j・調教師 t）。馬の部門は null
const nlAwKind = cat => (NL_AW_PEOPLE.find(c => c[0] === cat) || [])[3] || null;
const nlAwGroup = g => (NL_AW_GROUPS.find(x => x[0] === g) || [, g])[1];
const nlAwTitle = a => `${nlAwGroup(a[0])} ${nlAwCat(a[0], a[1])}`;
// 馬の受賞（馬の頁）: [年, 表彰の名前]
function nlAwOf(h) {
  const out = [];
  for (const r of S.nlH || []) for (const a of r.aw || []) if (a[2] === h.id && a[4] === h.by) out.push([r.y, `${nlAwGroup(a[0])} ${nlAwCat(a[0], a[1])}`]);
  return out;
}

// ---- セーブの形（leading.js の ldPack・ldUnpack から） ----
// 人の行は種類ごとに1つの文字列 "鍵:数,数,…;"（後ろの0を除く）。地方の人の鍵は名前（: ; , を含まない）。馬の表彰の成績は配列のまま
const NL_PK = ['j', 't', 'o', 'b', 's'];
const nlRowStr = (id, a) => { let n = a.length; while (n > 1 && !a[n - 1]) n--; return id + ':' + a.slice(0, n).map(v => Math.round(v * 10) / 10).join(','); };
function nlRowsOf(s, w) {
  const out = [];
  for (const x of (s || '').split(';')) { if (!x) continue; const i = x.lastIndexOf(':'), a = x.slice(i + 1).split(',').map(Number); while (a.length < w) a.push(0); out.push([x.slice(0, i), a]); }
  return out;
}
function nlPack(S0) {
  const out = {};
  if (S0.nl) { out.nl = { ...S0.nl, p: 1 }; for (const k of NL_PK) out.nl[k] = Object.entries(S0.nl[k] || {}).map(([id, a]) => nlRowStr(id, a)).join(';'); }
  if (S0.nlH) out.nlH = S0.nlH.map(r => r.p ? r : { ...r, p: 1, ...Object.fromEntries(['j', 't', 'o', 'b'].map(k => [k, (r[k] || []).map(x => nlRowStr(x[0], x.slice(1))).join(';')])) });
  return out;
}
function nlUnpack() {
  if (S.nl && S.nl.p) { const L = { ...S.nl }; delete L.p; for (const k of NL_PK) L[k] = Object.fromEntries(nlRowsOf(S.nl[k], 7)); S.nl = L; }
  if (S.nlH) S.nlH = S.nlH.map(r => { if (!r.p) return r; const o = { ...r }; delete o.p; for (const k of ['j', 't', 'o', 'b']) o[k] = nlRowsOf(r[k], 8).map(([id, a]) => [id, ...a]); return o; });
}
