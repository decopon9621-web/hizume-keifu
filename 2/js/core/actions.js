// プレイヤーの操作（種付け・購入・売却・引退・改名）
'use strict';

function doBreed() {
  const m = S.horses[S.ui.bMare], s = H(S.ui.bSire); if (!m || !s) return;
  const c = canBreed(m, s);
  if (!c.ok) { toast(c.why, 'bad'); return; }
  if (tryCover(m, s)) {
    log(`${m.nm}に${s.nm}を種付け（受胎）`, 'breed');
    toast(`${m.nm}が受胎しました。${m.preg.due}年${pregFm(m.preg)}月に出産予定です`);
    const nx = byStatus('mare').find(x => canBreed(x).ok); if (nx) S.ui.bMare = nx.id;
  } else toast(`${m.nm}は不受胎でした。種付け料はかかりません。来月また挑戦できます`, 'bad');
  render(); save();
}

function buyMare(id) {
  const r = REAL[id]; if (!r || S.horses[id] || meisinHerd(id)) return;   // 2026年に繁殖している名牝は、ライバルの繁殖牝馬として（buySaleMare。herd.js）
  if (S.money < r.price) { toast('資金が足りません', 'bad'); return; }
  S.money -= r.price; ys().buy += r.price;
  S.horses[id] = { ...r, g: [...r.g], f: [...r.f], gy: S.year - 6, st: 'mare', r: emptyRec(), hist: [], titles: [], fat: 0, inj: 0, preg: null };
  log(`名牝${r.nm}を繁殖牝馬として購入`);
  toast(`${r.nm}を迎えました。種付けは${inSeason() ? '今すぐ' : '2月から'}できます`);
  render(); save();
}

// 繁殖牝馬セールの上場馬か、ライバルの繁殖牝馬を買う。ライバルの牝馬はライバルの世界から自分の牧場へ移る
function buySaleMare(id) {
  const h = saleLots().find(x => x.id === id) || (rvGet(id) && rvGet(id).st === 'mare' ? rvGet(id) : null);
  if (!h || S.horses[id]) return;
  // 出産の月を過ぎた受胎（ふつうは月の初めに済んでいる）: 群れの牝馬の仔は世界に残り（herd.js の herdDeliver）、値段に受胎を入れない
  if (h.preg && pregBorn(h.preg)) { if (S.rv && S.rv.list[id] === h) herdDeliver(h); else { h.preg = null; delete h.px; } }
  const imp = importCost(h), price = salePrice(h) + imp;   // 海外の牝馬は輸入の費用も（world.js）
  if (S.money < price) { toast('資金が足りません', 'bad'); return; }
  S.money -= price; ys().buy += price;
  if (saleLots().includes(h)) saleBought(S.mareSale.k, price);   // セールで買った（ライバルのタブから買うのは庭先の取引）
  if (S.rv && S.rv.list[id] === h) {
    delete S.rv.list[id];
    for (const k of ['block', 'gwH', 'gel', 'retY', 'rg', 'blk']) delete h[k];   // rg・blk: 地方の牝馬の地域と所属（world.js）
    // あなたがセールで売った牝馬（pbv。consign.js の consMareToHerd）は、持っていった遺伝（伝える力・母の環境・距離の遺伝子・因子）のまま戻る
    const own = !!h.pbv;
    Object.assign(h, { bv: h.pbv || h.bv || rvBv(h), dg: h.dg ?? distType(h.d), bvd: h.bvd ?? bvdOf(h), mat: h.mat ?? r1(hashN('rvmat', h.id) * GEN.sM), devDone: true, f: REAL[id] ? [...(REAL[id].f || [])] : own ? h.f || [] : [], titles: h.titles || [], hist: h.hist || [], fat: 0, home: own && !!h.pb, wasRival: true });   // 名牝（群れの現役の名牝）は名牝の記録の f のまま。自家生産の牝馬を買い戻せば自家生産のまま
    if (own) { const bvk = h.pbvk; for (const k of ['pbv', 'pbvk', 'bvk', 'pb', 'sold']) delete h[k]; if (bvk) h.bvk = bvk; }   // 規則の値の印（もとライバルの牝馬）も元のまま
  } else S.mareSale.lots = S.mareSale.lots.filter(x => x !== h);
  if (S.mareSale) S.mareSale.rv = S.mareSale.rv.filter(x => x !== id);
  delete h.sale; delete h.px; h.st = 'mare'; h.paid = price; h.bought = S.year;
  S.horses[id] = h;
  if (h.preg) keepRival(H(h.preg.si));
  keepLine(h);   // 血統にいるライバル（父がライバルの種牡馬なら、その父も）の控え
  log(`繁殖牝馬${h.nm}を${imp ? '輸入' : '購入'}（${yen(price)}${imp ? `。うち輸入の費用 ${yen(imp)}` : ''}）`);
  toast(`${h.nm}を迎えました${h.preg ? `。${h.preg.due}年${pregFm(h.preg)}月に父${H(h.preg.si)?.nm || '—'}の仔が生まれる予定です` : `。種付けは${inSeason() ? '今すぐ' : '2月から'}できます`}`);
  render(); save();
}

function buyYoung(id) {
  const h = S.market.find(x => x.id === id); if (!h) return;
  if (S.money < h.price) { toast('資金が足りません', 'bad'); return; }
  S.money -= h.price; ys().buy += h.price;
  if (SALE_OF_MK[h.sale]) saleBought(SALE_OF_MK[h.sale].k, h.price);
  S.market = S.market.filter(x => x !== h);
  delete h.until; delete h.old;
  const label = h.nm;
  h.mk = false; h.paid = h.price; delete h.price; h.nm = autoName(); h.bought = S.year; delete h.hd; delete h.hrg;   // hd: 群れの仔の上場馬の印（herd.js）、hrg: 海外の群れの仔の地域（ovssale.js）
  S.horses[h.id] = h;
  if (narMode() && h.st === 'train') locMove(h, locWantAt(h), { enter: true });   // 地方の始め方: 2歳のセールで買った馬は預け先の既定（市場の行き先）の厩舎へ。あとで馬の頁から移籍できる（local.js）
  ensureEntries();
  keepLine(h);   // 父がライバルの種牡馬なら、その血統の控え
  log(`${label}を購入し「${h.nm}」と命名`);
  render(); save();
  queueModal(() => showHorse(h.id));
  toast(`${label}を購入し「${h.nm}」と名付けました。名前は変更できます`);
}

// 庭先ですぐ売る（セールに出すより手早いが安い。consign.js の quickPrice）。セールへの上場の申し込みは取り下げ（上場料は戻らない）
function sellHorse(id) {
  const h = S.horses[id]; if (!h || h.st === 'gone') return;
  const v = quickPrice(h); S.money += v; ys().sale += v;
  h.st = 'gone'; h.soldY = S.year; delete S.entries[id]; delete h.cons;
  if (S.ui.bMare === id) S.ui.bMare = null;
  log(`${h.nm}を売却（${yen(v)}）`);
  toast(`${h.nm}を${yen(v)}で売却しました`);
  render(); save(); closeModal();
}

function manualRetire(id, kind) {
  const h = S.horses[id]; if (!h) return;
  let msg = '';
  if (h.st === 'train') {
    if (kind === 'stud' && h.sx === 'M' && studOK(h)) { becomeStud(h); msg = `${h.nm}が種牡馬入りしました（種付け料 ${yen(h.fee)}）${studLate()}`; }
    else if (kind === 'mare' && h.sx === 'F') { h.st = 'mare'; h.preg = null; delete S.entries[id]; log(`${h.nm}が引退し繁殖入り`); msg = `${h.nm}が繁殖牝馬になりました`; }
    else { const v = Math.round(valueOf(h) * 0.3 / 10) * 10; S.money += v; h.st = 'gone'; delete S.entries[id]; msg = `${h.nm}が引退し、乗馬として譲渡されました（${yen(v)}）`; }
    h.retY = S.year;
  } else if (h.st === 'mare' || h.st === 'stud') { h.st = 'gone'; msg = `${h.nm}が功労馬として余生を送ります`; }
  toast(msg); render(); save(); showHorse(id);
}

function renameHorse(id) {
  const h = S.horses[id], el = $('#rn-' + id); if (!h || !el) return;
  const n = el.value.trim();
  if (!n) { toast('名前を入力してください', 'bad'); return; }
  if (n.length > 12) { toast('名前は12文字までです', 'bad'); return; }
  if (n !== h.nm && nameTaken(n)) { toast('同じ名前の馬がすでにいます', 'bad'); return; }
  if (n !== h.nm && h.rn) { h.rn = null; delete h.nm0; }   // 買ったライバルの牝馬: 付けた名前を、実名で表示していても使う（null: 読み込みで実名を付け直さない）
  h.nm = n; toast(`「${n}」に名前を変更しました`); render(); save(); showHorse(id);
}
