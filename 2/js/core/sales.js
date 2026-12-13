// セールの日程: 実際のセール（2026年の日程）の週だけ開き、その週を過ぎると、買われなかった馬はほかの買い手が落札するか主取（もう買えない）。
// 毎年同じ週に開く（番組と同じく2026年の日付を使う）。ゲームの週は、セールの最後の日を含む月〜日曜の週（その週末の開催の週）。docs/mechanics.md「セールの日程」
'use strict';

// k: 鍵、nm: 名前、md: 開催日（月日。初日と最終日）、mk: 若駒の値段の式（season.js の MK）、mare: 繁殖牝馬のセール（maresale.js の MSALE）、
// rate: 実際の売却率（2026年。主取の割合を決める）。実際の成績は umaichi.com の各セールの頁（2026-11-24 に取得。税別）
// 私的なノーザンファームミックスは入れない
const SALES = [
  { k: 'jsw', nm: 'ジェイエス冬季繁殖馬セール', md: ['0121'], mare: 'jsw', rate: 0.686 },
  { k: 'bu', nm: 'JRAブリーズアップセール', md: ['0428'], mk: ['breezeup'], rate: 0.987 },
  { k: 'training', nm: 'HBAトレーニングセール', md: ['0519'], mk: ['training'], rate: 0.784 },
  { k: 'chiba', nm: '千葉サラブレッドセール', md: ['0522'], mk: ['chiba'], rate: 0.95 },
  { k: 'kyushu', nm: '九州1歳市場', md: ['0623'], mk: ['kyushu'], rate: 0.543 },
  { k: 'hachinohe', nm: '八戸市場', md: ['0707'], mk: ['hachinohe'], rate: 0.478 },
  { k: 'select', nm: 'セレクトセール', md: ['0713', '0714'], mk: ['select1', 'select0'], rate: 0.939 },
  { k: 'selection', nm: 'セレクションセール', md: ['0720', '0721'], mk: ['selection'], rate: 0.9 },
  { k: 'summer', nm: 'サマーセール', md: ['0817', '0822'], mk: ['summer'], rate: 0.829 },
  { k: 'september', nm: 'セプテンバーセール', md: ['0914', '0917'], mk: ['september'], rate: 0.759 },
  { k: 'autumn', nm: 'オータムセール', md: ['1013', '1014'], mk: ['autumn'], rate: 0.763 },
  { k: 'js', nm: 'ジェイエス繁殖馬セール', md: ['1021'], mare: 'js', rate: 0.692 },
];
const SALE_BY = Object.fromEntries(SALES.map(s => [s.k, s]));
// 若駒の値段の式の鍵 → セール
const SALE_OF_MK = Object.fromEntries(SALES.flatMap(s => (s.mk || []).map(k => [k, s])));

// 開催日 → ゲームの週: 最後の日の前の日より後に始まる最初の開催の週（月〜金のセールはその週末、土曜で終わるセールはその土日の週）
const mdDate = md => new Date(PROGRAM_YEAR, +md.slice(0, 2) - 1, +md.slice(2));
SALES.forEach(s => { const d = mdDate(s.md[s.md.length - 1]); d.setDate(d.getDate() - 1); s.wk = (WEEKS.find(w => mdDate(w.dates[0]) >= d) || WEEKS[WEEKS.length - 1]).wk; });
// 開催日の表示（1/21(水)、7/13(月)〜14(火)）
const saleDays = s => s.md.map((md, i) => { const t = mdLabel(md); return i && md.slice(0, 2) === s.md[0].slice(0, 2) ? t.replace(/^\d+\//, '') : t; }).join('〜');
// 何を売るセールか
// 海外のセール（js/core/ovssale.js の s.ovs）は当歳・1歳・2歳（what が年齢の数）か繁殖牝馬（'mare'）
const OVS_WHAT = { 0: '当歳', 1: '1歳', 2: '2歳', mare: '繁殖牝馬' };
const saleWhat = s => s.ovs ? OVS_WHAT[s.ovs.what] || '繁殖牝馬' : s.mare ? '繁殖牝馬' : s.mk.map(k => MK[k].age >= 2 ? '2歳' : MK[k].age ? '1歳' : '当歳').join('・');
// 上場する頭数（ゲームの中。若駒のセールは実際の上場の7分の1（season.js の SALE_SCALE）、海外のセールは14分の1（ovssale.js の OVS_SALE_SCALE）。繁殖牝馬のセールは maresale.js の MSALE）
const saleSize = s => s.ovs ? OVS_LOTS[s.k] || 8 : s.mare ? MSALE[s.mare].lots : s.mk.reduce((a, k) => a + MK[k].n, 0);

// これからのセール（今週を含めて n 件）。w: 通しの週
function upcomingSales(n = SALES.length) {
  const now = absWeek(), out = [];
  for (let y = 0; out.length < n && y < 2; y++) for (const s of SALES) { const w = (S.year + y) * WEEKS.length + s.wk; if (w >= now && out.length < n) out.push({ s, w, y: S.year + y }); }
  return out;
}
// 今週開いているセール（S.sales: 開いているセールの記録 { k, y, wk, until, n, mine, spent }）
const salesOpen = () => (S.sales || []).filter(r => r.until >= absWeek());

// ゲームを始める週: 実際の2026年10月21日のジェイエス繁殖馬セールの週（10月第4週）。その週のセールは本番で、上場馬は実際の馬（js/data/sale2026.js）。
// 前の週のオータムセールは終わっている。2歳のセールは翌年の4〜5月から
const GAME_START = { y: +REAL_SALE.date.slice(0, 4), wk: SALE_BY.js.wk };
// ゲームを始めたとき: その週のセールを開き、上場馬を作る（種牡馬の一覧の標準の繁殖牝馬 refMare にも、すぐ使う）
function startSales() {
  S.market = []; S.sales = []; S.saleLog = [];
  for (const s of SALES.filter(s => s.wk === S.week)) openSale(s);
  saleStock();
}

// 週が替わったときに: 過ぎたセールを閉じ、今週のセールを開く（nextWeek から）
function saleWeek(rep) {
  closeSales(rep);
  consSweep();   // セールの記録がないまま過ぎた自分の上場の申し込み（consign.js）
  for (const s of SALES.filter(s => s.wk === S.week)) openSale(s, rep);
}

// セールを開く。上場馬は、市場ではじめて見るときに作る（saleStock。見ないまま進めた週は作らないので、自動で何年も進めても重くならない）
function openSale(s, rep) {
  const rec = { k: s.k, y: S.year, wk: S.week, until: absWeek(), n: saleSize(s), mine: 0, spent: 0 };
  (S.sales ||= []).push(rec);
  if (S.ui && S.ui.lotShow) delete S.ui.lotShow[s.k];   // 市場の一覧で「さらに」と広げた頭数は、前の年の同じセールから持ち越さない（market.js の lotView）
  const my = consLots(s.k);   // 自分の上場馬（consign.js）
  if (rep) rep.notes.push(`<b>${esc(s.nm)}</b>（${saleDays(s)}・${saleWhat(s)}）が今週開かれます。上場${rec.n}頭（市場）。今週を過ぎると買えません${my.length ? `。あなたの上場馬：${my.map(h => esc(h.nm)).join('・')}（週が終わると結果が出ます）` : ''}`);
}
// 開いているセール（k を渡せばそのセールだけ）の上場馬を作る。作ったら true（市場の画面はセーブする）
function saleStock(k = null) {
  let made = false;
  for (const r of salesOpen()) {
    if (r.gen || (k && r.k !== k)) continue;
    const s = SALE_BY[r.k]; r.gen = 1; made = true;
    if (s.ovs) { r.n = ovsStock(s, r); continue; }   // 海外のセール（ovssale.js）
    if (s.mare) { openMareSale(s.mare); S.mareSale.until = r.until; r.n = saleLots().length; continue; }
    const used = rvNames(), lots = [];
    for (const mk of s.mk) { const pool = marketPool(mk); for (let i = 0; i < MK[mk].n; i++) { const h = makeMarketHorse(mk, used, pool); if (h) { h.until = r.until; lots.push(h); } } }
    S.market = [...S.market, ...lots].sort((a, b) => b.price - a.price); r.n = lots.length;
  }
  return made;
}

// 買ったときにセールの記録に足す（buyYoung・buySaleMare）
function saleBought(k, price) {
  const r = salesOpen().find(r => r.k === k); if (r) { r.mine++; r.spent += price; }
}

// 過ぎたセールを閉じる: 買われなかった馬は、実際の売却率でほかの買い手が落札し、残りは主取。結果を週のレポートと S.saleLog（市場の画面）に。
// 上場馬を作らなかったセールは、頭数と売却率だけで数える（最高価格は出さない）
// 古いセーブの売れ残り（セールの記録のない上場馬。読み込んだ週は買える。save.js の migrateSales）は、結果を出さずに引き上げる
function closeSales(rep) {
  const now = absWeek(), done = (S.sales || []).filter(r => r.until < now);
  S.sales = (S.sales || []).filter(r => r.until >= now);
  const left = S.market.filter(h => !(h.until >= now));
  S.market = S.market.filter(h => h.until >= now);
  const mEnd = S.mareSale && !S.mareSale.closed && !(S.mareSale.until >= now), mLeft = mEnd ? saleLots() : [];
  if (mEnd) closeMareSale();
  for (const r of done) {
    const s = SALE_BY[r.k];
    if (!r.gen && s.mk) herdSkipSale(s);   // 見ないで進めた若駒のセールも、上場したはずの群れの仔を抜く（herd.js。あとのセールの中身が見た・見ないで変わらないように）
    if (!r.gen && s.ovs && s.ovs.what === 1) ovsHerdSkip(s);   // 海外の1歳のセリも同じ（ovssale.js）
    const lots = !r.gen ? Array.from({ length: r.n }, () => null) : s.mare ? mLeft : [...left.filter(h => SALE_OF_MK[h.sale] === s), ...(s.ovs ? ovsRvLots(r) : [])];   // 海外の繁殖馬のセールは、世界に残したまま上場したライバルの牝馬も
    // 実際のセールの上場馬は、実際の結果のとおり（落札額のある馬はほかの買い手が落札、ない馬は主取）
    const real = s.mare && S.mareSale && S.mareSale.real, sold = lots.filter(h => real && h && h.sale === 1 ? h.px != null : rnd() < s.rate), top = sold.reduce((b, h) => h && (!b || lotPrice(h) > lotPrice(b)) ? h : b, null);
    const my = consClose(r);   // 自分の上場馬の競り（consign.js）。週のレポートのお金の欄に、手取りと主取の手数料
    if (rep && my.length) rep.cons = (rep.cons || 0) + my.reduce((a, x) => a + (x.sold ? x.net : -(x.fee || 0)), 0);
    const e = { k: r.k, y: r.y, wk: r.wk, n: r.n, mine: r.mine, spent: r.spent, sold: sold.length, bo: lots.length - sold.length, top: top ? [top.nm, lotPrice(top)] : null, ...(my.length ? { my } : {}) };
    S.saleLog = [e, ...(S.saleLog || [])].slice(0, 8);
    if (rep) rep.notes.push(saleSummary(e));
    for (const h of lots) if (h && h.saleK) { delete h.saleK; delete h.pxc; }   // ライバルの牝馬の上場の印を外す
    if (s.mare) for (const h of sold) herdLeave(h);   // ほかの買い手に売れた群れの牝馬は世界を出る（herd.js）
    if (s.mk) herdRsvDone(s);   // 2歳のセールに取り分けた群れの仔で、上場しなかった仔も世代に加わる
  }
  // 群れの仔の上場馬（印 hd）は、買われなければライバルの世界に戻る（落札したほかの買い手・主取のどちらも。herd.js の herdUnsold）
  for (const h of left) if (h.hd) herdUnsold(h);
}
const lotPrice = h => h.mk ? h.price : h.saleK ? ovsLotYen(ovsSaleOf(h.saleK), h.pxc) : salePrice(h);
// セールの結果の1行
function saleSummary(e) {
  const s = SALE_BY[e.k], my = (e.my || []).filter(x => !x.out);
  return `<b>${esc(s.nm)}</b>が終わりました：上場${e.n + my.length}頭のうち${e.mine ? `あなたが${e.mine}頭（${yen(e.spent)}）、` : ''}ほかの買い手が${e.sold + my.filter(x => x.sold).length}頭を落札、主取${e.bo + my.filter(x => !x.sold).length}頭${e.top ? `（ほかの買い手の最高は${esc(e.top[0])}の${yen(e.top[1])}）` : ''}${e.my ? `。${consSummary(e.my)}` : ''}`;
}
// 自分の上場馬の結果（セールの記録の my。consign.js の consClose）
const consSummary = my => `あなたの上場馬：${my.map(x => x.out ? `${esc(x.nm)}は欠場` : x.sold
  ? `<b>${esc(x.nm)}</b>は<b>${yen(x.px)}</b>で落札（販売手数料 ${yen(x.com)}を引いて手取り ${yen(x.net)}）`
  : `${esc(x.nm)}は主取（${x.bid ? `最高の呼び値 ${yen(x.bid)}` : '呼び値がつかず'}${x.rsv ? `・最低落札価格 ${yen(x.rsv)}` : ''}・主取の手数料 ${yen(x.fee)}）`).join('、')}`;
