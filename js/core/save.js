// セーブ（このブラウザと claude.ai の保存場所）。形と決まりは docs/mechanics.md の「セーブ」
'use strict';

// ---- 形の版と保存の場所 ----
// SAVE_FMT: 保存の形の版（見出しの fmt）。2: 自分のセーブとライバルを1つの組にして書く（このブラウザは LS2、claude.ai は CLOUD2）。
// 1: 前の形（自分のセーブとライバルを別々に書いていた。このブラウザの LS_KEY・LS_RV、claude.ai の save・rivals）。読むだけで、新しい形に書けたら消す。
// fmt がこれより大きいセーブは、新しい版のゲームが書いたもの: 読み込まず、その場所には書かない（古いタブや古い版が新しいセーブを上書きしないように）。
// 3: ライバルの組の全部の文書の戦績を列の形で書く（rvHistOut。2026年12月、JRA の1世代を1000頭にしたとき）。前の版のゲームが読むと戦績が消えるので、版を上げて読ませない
// 次に中身の形を上げるときは5にし、LOCAL_FMT も SAVE_FMT より大きく保つ（4はこのブラウザの見出しで使った）
const SAVE_FMT = 3;
// LOCAL_FMT: このブラウザの見出し（LS2 の full・save・tip）の形の版。4: 組の全部を IndexedDB に置く形（idb の形。下の「このブラウザの大きな置き場」）で書いた見出し。
// 中身の形は SAVE_FMT のまま（claude.ai の見出しとセーブファイルは3のまま）。前の版のゲーム（3まで）は、見出しの4を「新しい版」と見て、このブラウザのセーブを読まず書かない
const LOCAL_FMT = 4;
const LS_KEY = 'hizume-keifu-save-v1', LS_RV = 'hizume-keifu-rivals-v1';
// full: 組の全部（自分のセーブとライバルの全部。縮めて書く）。save: 自分のセーブとライバルの差分（full からの。縮めずにすぐ書く）。
// tip: いちばん新しく書いた版の at と、含んでいる claude.ai の版（base）。別のタブが書いたかを見分ける小さな項目
const LS2 = { full: 'hizume-keifu-full-v2', save: 'hizume-keifu-save-v2', tip: 'hizume-keifu-tip-v2' };
const CLOUD2 = { full: 'full2', save: 'sv2' }, CLOUD1 = ['save', 'rivals'];
// 保存の組（SLOT）: 中央のゲーム（jra）と地方の始め方のゲーム（nar。S.mode 'nar'）は、別の置き場所に書く（片方を始めても、もう片方は消えない）。
// LS2・CLOUD2 の名前を組ごとに入れ替える（slotSet）。前の形（LS_KEY・LS_RV・claude.ai の save・rivals）は中央の組だけ。前の版のゲームは中央の組しか見ない。
// 最後に遊んだ組を LS_SLOT に覚え、タイトルはその組を開く（タイトルで切り替えられる）
const SLOTS = {
  jra: { ls: { ...LS2 }, cloud: { ...CLOUD2 }, nm: '中央' },
  nar: { ls: { full: 'hizume-keifu-full-nar', save: 'hizume-keifu-save-nar', tip: 'hizume-keifu-tip-nar' }, cloud: { full: 'full2n', save: 'sv2n' }, nm: '地方' },
};
const LS_SLOT = 'hizume-keifu-slot';
let SLOT = 'jra';
const slotOf = s => s && s.mode === 'nar' ? 'nar' : 'jra';
function slotSet(sl) {
  SLOT = SLOTS[sl] ? sl : 'jra'; Object.assign(LS2, SLOTS[SLOT].ls); Object.assign(CLOUD2, SLOTS[SLOT].cloud);
  try { localStorage.setItem(LS_SLOT, SLOT); } catch (e) { /* storage unavailable */ }
}

// gen: やり直すたびに増やす（書いている途中の保存が、やり直しのあとに書かないように）。
// lock.save: claude.ai に書かない理由（LOCK_MSG）。lock.local: このブラウザに書かない理由（新しい版のセーブがある）。
// loadedAt: いま遊んでいるゲームの元になったセーブの at（新しいゲームは0）。baseAt: このゲームが含んでいる claude.ai の版の at。
// ready: claude.ai の読み込みが終わった（使えないときも）。resetPending: 読み込みの前にやり直した（読み終えたら claude.ai のセーブも消す）。
// remote・remoteRv・localRv: 前の形のセーブ（claude.ai の save・rivals と、このブラウザの LS_RV を戻したもの）。
// cloud: claude.ai の新しい形（sv・full: 読んだ中身。svAt・fullAt: いまある版の at で、書く前に確かめる。retry: 失敗のあと次に試す時刻。
// tried: 目次ごとの、書く途中で失敗した版の at の並び（前に書けたときから。目次だけは書けていたら、次はそれも自分の版とみる。tip にも書いて、開き直しても使う）。
// local: このブラウザ（at: いまある版の at（tip）、fullAt: 組の全部の at、quotaWk: 組の全部が入りきらなかった週、need: セーブの中身が IndexedDB にある（見出しの idb））。
// bases: ライバルの差分の元（このブラウザ・claude.ai それぞれの、いま置いてある組の全部。ふだんは同じもの）。
// stale: 別のタブがこのブラウザに新しく書いた（このタブは保存をやめる）。st: 最後の保存の結果（{ local, cloud }。画面に出す）。wk: 最後に保存した週（週が進んだらすぐ書く）
const store = { db: null, uid: null, gen: 0, lock: {}, ready: false, resetPending: false, loadedAt: 0, baseAt: 0, savedAt: 0, lastAt: 0,
  remote: null, remoteRv: null, localRv: undefined,
  cloud: { sv: null, full: null, svAt: null, fullAt: null, retry: 0, wait: 0, retired: false, same: null, tried: {} },
  local: { at: null, fullAt: null, quotaWk: null, same: null, okLabel: null },
  bases: { local: null, cloud: null }, stale: null, st: { local: null, cloud: null }, wk: null, dirty: false, loading: false };
// ゲームを入れ替えたとき（新しいゲーム・読み込み・ファイル・やり直し）: 差分の元と、claude.ai に書きかけた版の覚えを捨てる
const basesReset = () => { store.bases = { local: null, cloud: null }; store.cloud.tried = {}; };
// claude.ai に書きかけた版（目次ごとの tried をまとめたもの）。tip に書いておく（saveChoice）
const triedAll = () => [...(store.cloud.tried[CLOUD2.save] || []), ...(store.cloud.tried[CLOUD2.full] || [])];
// tip を書く: at・含む claude.ai の版（base）と、書きかけた版（tried。あるときだけ）
const tipPut = (at, base) => { if (store.lock.local) return false; const tr = triedAll(); return tipWrite({ at, base, ...(tr.length ? { tried: tr } : {}) }); };
const LOCK_MSG = {
  zip: 'このブラウザでは claude.ai のセーブを読めないため、claude.ai には保存しません（このブラウザには保存します）',
  broken: 'claude.ai のセーブの中身がそろっていないため、今回は claude.ai に保存しません（このブラウザには保存します）',
  error: 'claude.ai のセーブを読めなかったため、今回は claude.ai に保存しません（このブラウザには保存します）',
  stale: 'claude.ai に、別の端末かタブで進めた新しいセーブがあります。上書きしないよう、claude.ai には保存しません。ページを読み込み直すと、どちらで続けるか選べます',
  quota: 'claude.ai の保存場所が上限（このページ全体で25,000文書か100MB）に達したため、claude.ai に保存できません（このブラウザには保存します）',
  newer: 'claude.ai に、新しい版のゲームで保存したセーブがあります。上書きしないよう、claude.ai には保存しません。ページを読み込み直してください',
};
const LOCAL_MSG = {
  quota: 'このブラウザの保存場所が足りません',
  blocked: 'このブラウザでは保存できません（プライベートブラウズや、サイトのデータを残さない設定のとき）',
  newer: 'このブラウザに、新しい版のゲームで保存したセーブがあります。上書きしないよう、このブラウザには保存しません。ページを読み込み直してください',
  error: 'このブラウザへの保存に失敗しました',
  idb: 'このブラウザのセーブは IndexedDB にありますが、今回は開けませんでした。上書きしないよう、このブラウザには保存しません。ページを読み込み直してください',
};
const nextAt = () => (store.lastAt = Math.max(Date.now(), store.lastAt + 1));   // 版の at（同じ時刻の版を作らない）

// ---- claude.ai の保存場所（1つの文書は256KiBまで。大きいものは縮めて、いくつかの文書に分ける）----
// 中身（文字列）を gzip で縮めて base64 にし（縮められないブラウザでは UTF-8 をそのまま base64 に）、BLOB_CHUNK 文字ずつの文書に分ける。
// 中身の文書は2つの場所（a・b）を交互に使う。いまの版でない方に全部書いてから目次を書き換え、目次には1つ前の版（prev）も残す。
// 途中で書けなくなっても、今の版か1つ前の版のどちらかは読める。文書を作り直さず上書きするので、ページ全体の文書の数の上限（25,000）に
// 達しても、前に作った文書には書ける（上限で増やせないのは、中身が大きくなって文書が増えるときだけ）
//   目次: data/users/<uid>/<name>            = { ...見出し, v: 4, slot, ver, n: 文書の数, enc: 'gz' | 'b64', prev: 1つ前の版の同じ項目 }
//   中身: data/users/<uid>/<name>.<slot>.<i> = { ver, d: 文字列の i 番目の切れ }
// 前の形（v3: 版ごとに新しい名前の文書、v1・v2: 1つの文書）も読める。空にした目次は { v: 4, at } だけ（slot なし）
const BLOB_CHUNK = 200000;
const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
const b64of = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const u8of = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
// gzBytes・gunzipBytes: 縮めたバイト（Uint8Array）のまま（このブラウザの IndexedDB に置く分）。gzText・gunzipText: base64 の字（localStorage・claude.ai・セーブファイル）
const gzBytes = async text => new Uint8Array(await new Response(new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
async function gzText(text) { return b64of(await gzBytes(text)); }
const gunzipBytes = u8 => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const gunzipText = b64 => gunzipBytes(u8of(b64));
// 前の形（v3）の書き終えなかった版。いまの形は決まった場所に書くので増えないが、前の版の残りを片づける
const LS_PEND = 'hizume-keifu-pending-v1', PEND_GRACE = 10 * 60 * 1000;
const pendGet = () => { try { const a = JSON.parse(localStorage.getItem(LS_PEND)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const pendSet = a => { try { localStorage.setItem(LS_PEND, JSON.stringify(a)); return true; } catch (e) { return false; } };
const delVer = (db, base, ver, n) => Promise.all(Array.from({ length: n }, (_, i) => db.doc(`${base}.${ver}.${i}`).delete().catch(() => {})));
// 目次のいまの版の at（なし・空・前の形の1つの文書は null）。書く前に、このタブが知っている at と比べる
const manAt = c => c && (c.v === 3 || (c.v === 4 && c.slot)) ? c.at ?? null : null;
// 書く。opt.alive: 中身を書く前と目次を書く直前に確かめる（false ならやめる）。opt.expect: このタブが知っている目次の at（null はない）。
// 違えば別のタブ・端末が書いたので書かず { stale, at }。opt.also: いっしょに確かめるほかの目次 [{ name, expect }]。
// 目次が新しい版の形（fmt が SAVE_FMT より大きい）なら書かず { newer }。opt.zip: 縮めるか（テスト用）
async function putBlob(db, uid, name, head, text, opt = {}) {
  const alive = opt.alive || (() => true);
  if (!alive()) return null;
  const base = `data/users/${uid}/${name}`, get = async nm => { const m = await db.doc(`data/users/${uid}/${nm}`).get(); return m.exists ? m.data() : null; };
  const check = async () => {
    for (const a of [{ name, expect: opt.expect }, ...(opt.also || [])]) {
      const c = a.name === name && cur !== undefined ? cur : await get(a.name);
      if (c && c.fmt > SAVE_FMT) return { newer: true, name: a.name };
      if (a.expect !== undefined && ![].concat(a.expect).includes(manAt(c))) return { stale: true, name: a.name, at: manAt(c) };   // expect は1つか、ありうる at の並び
    }
    return null;
  };
  let cur; cur = await get(name);
  const bad = await check(); if (bad) return bad;
  const live = cur && cur.v === 4 && cur.slot ? cur : null, slot = live && live.slot === 'a' ? 'b' : 'a';
  const ver = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), zip = opt.zip ?? canZip();
  const body = zip ? await gzText(text) : b64of(new TextEncoder().encode(text)), parts = [];
  for (let i = 0; i === 0 || i < body.length; i += BLOB_CHUNK) parts.push(body.slice(i, i + BLOB_CHUNK));
  if (!alive()) return null;
  for (let i = 0; i < parts.length; i++) await db.doc(`${base}.${slot}.${i}`).set({ ver, d: parts[i] });
  // 中身を書いているあいだに、別のタブ・端末が目次を書き換えていないか（書き換えていれば、目次は書かない）
  if (!alive()) return null;
  const now = await get(name); if (manAt(now) !== manAt(cur)) return { stale: true, name, at: manAt(now) };
  const prev = live ? (({ prev: _, ...p }) => p)(live) : null;
  await db.doc(base).set({ ...head, v: 4, slot, ver, n: parts.length, enc: zip ? 'gz' : 'b64', prev });
  return { bytes: body.length, n: parts.length, ver, slot };
}
// 覚えておいた前の形（v3）の途中の版のうち、目次から外れていて古いものの中身を消す（開いて、読み終えたあと）
async function cleanPending(db, uid) {
  const now = Date.now(), refs = {};
  for (const p of pendGet()) {
    if (p.uid !== uid || now - p.t < PEND_GRACE) continue;
    try {
      if (!(p.name in refs)) { const m = await db.doc(`data/users/${uid}/${p.name}`).get(), d = m.exists ? m.data() : null; refs[p.name] = d && d.v === 3 ? [d.ver, d.prev && d.prev.ver] : []; }
      pendSet(pendGet().filter(q => q.ver !== p.ver));
      if (!refs[p.name].includes(p.ver)) await delVer(db, `data/users/${uid}/${p.name}`, p.ver, p.n);
    } catch (e) { /* 次に開いたときにもう一度 */ }
  }
}
// 1つの版を読む。中身がそろわない（消えた・版が合わない）・壊れているときは null。読みに行けなかったとき（通信）は例外のまま
async function readVer(db, base, c) {
  const path = i => c.slot ? `${base}.${c.slot}.${i}` : `${base}.${c.ver}.${i}`;
  const parts = await Promise.all(Array.from({ length: c.n }, (_, i) => db.doc(path(i)).get()));
  if (parts.some(p => !p.exists || !p.data() || p.data().ver !== c.ver)) return null;
  const body = parts.map(p => p.data().d).join('');
  try { return c.enc === 'gz' ? await gunzipText(body) : c.enc === 'b64' ? new TextDecoder().decode(u8of(body)) : body; } catch (e) { return null; }
}
// 読む: { ...見出し, data, man: 目次の at } を返す。今の版が読めなければ1つ前の版。目次がないとき（空・移した印も）は「セーブなし」。
// 目次があるのにどちらの版も読めないとき・この端末では縮めた中身を戻せないとき・新しい版の形のときは { unreadable, why, man }（「なし」と区別して、上書きしない）。
// 読みに行けなかったとき（通信）は例外。opt.unzip: 戻せるか（テスト用）
async function getBlob(db, uid, name, opt = {}) {
  const base = `data/users/${uid}/${name}`, m = await db.doc(base).get();
  if (!m.exists) return null;
  const d = m.data();
  if (d && d.fmt > SAVE_FMT) return { unreadable: true, why: 'newer', at: d.at, label: d.label, man: d.at };
  if (!d || (d.v !== 3 && d.v !== 4)) return d && 'data' in d ? d : null;   // 前の形（1つの文書）。移した印（v: 9）は「なし」
  if (d.v === 4 && !d.slot) return null;   // 空にした目次
  const unzip = opt.unzip ?? typeof DecompressionStream === 'function';
  for (const c of [d, d.prev].filter(Boolean)) {
    if (c.enc === 'gz' && !unzip) return { unreadable: true, why: 'zip', at: c.at, label: c.label, man: d.at };
    const text = await readVer(db, base, c);
    if (text != null) { const { prev, ver, n, enc, v, slot, ...head } = c; return { ...head, v: d.v, data: text, man: d.at }; }
  }
  return { unreadable: true, why: 'broken', at: d.at, label: d.label, man: d.at };
}

// ---- このブラウザの項目 ----
// 1つの項目は「見出し（JSON）＋改行＋中身」。JSON.stringify は改行を書かないので、最初の改行で見出しと中身に分けられる。
// 中身は「自分のセーブ（JSON）＋改行＋ライバル（JSON）」。見出しの n・sum は縮める前の中身の文字数と FNV-1a（壊れていないかを確かめる）
const isQuota = e => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
function lsRead(key) {
  let s; try { s = localStorage.getItem(key); } catch (e) { return null; }
  return lsParse(s);
}
function lsParse(s) {
  if (s == null) return null;
  const i = s.indexOf('\n'); let head = null;
  if (i > 0) { try { head = JSON.parse(s.slice(0, i)); } catch (e) { head = null; } }
  return head && typeof head.at === 'number' ? { head, body: s.slice(i + 1) } : null;
}
// 見出しの JSON の Latin-1 の外の字（日本語の label など）を \uXXXX で書く（JSON.parse はそのまま戻す）。iPhone（WebKit）の localStorage は、
// 項目に1字でもそういう字があると項目の全部を1字2バイトで数えるので、縮めた base64 の組の全部が倍の大きさに数えられていた
const asciiJson = o => JSON.stringify(o).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
// 'ok' か、書けなかった理由（'quota' | 'blocked'）。書けなかったときは前の中身がそのまま残る（setItem は1度に置き換わる）
function lsPut(key, head, body) {
  try { localStorage.setItem(key, `${asciiJson(head)}\n${body}`); return 'ok'; } catch (e) { return isQuota(e) ? 'quota' : 'blocked'; }
}
// 中身を戻して確かめ、[自分のセーブ, ライバル] に分ける。壊れていれば例外。body: 字（localStorage。enc 'gz' は base64）か、縮めたバイト（IndexedDB の Uint8Array）
async function lsText(it) {
  const b = it.body, text = it.head.enc === 'gz' ? await (typeof b === 'string' ? gunzipText(b) : gunzipBytes(b)) : b;
  if (typeof text !== 'string' || text.length !== it.head.n || fnv(text) !== it.head.sum) throw Object.assign(new Error('このブラウザのセーブが壊れています'), { code: 'broken' });
  const i = text.indexOf('\n');
  return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + 1)];
}
// key: 組の tip（ふだんはいまの組。起動のときの片づけ blobTidy は両方の組を見る）
const tipRead = (key = LS2.tip) => { try { const s = localStorage.getItem(key); if (s == null) return { o: null }; const o = JSON.parse(s); return { o: o && typeof o.at === 'number' ? o : null }; } catch (e) { return { o: null, err: true }; } };
// idb の形（IndexedDB を開けた・セーブの中身が IndexedDB にある）では fmt を LOCAL_FMT にする（前の版のゲームは「新しい版」と見て、このブラウザには書かない）
const tipWrite = o => { try { localStorage.setItem(LS2.tip, JSON.stringify({ fmt: BLOB || store.local.need ? LOCAL_FMT : SAVE_FMT, ...o })); return true; } catch (e) { return false; } };
function lsRemove(...keys) { for (const k of keys) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } } }
// 前の形の自分のセーブ（読むだけ）
function lsGet() { try { const s = localStorage.getItem(LS_KEY); const o = s ? JSON.parse(s) : null; return o && o.data ? o : null; } catch (e) { return null; } }
// このブラウザにいまある版（起動のとき・ほかのタブが書いたとき）。書く前にこの at と tip を比べる。新しい版の形があれば、このブラウザには書かない
function localState() {
  const F = lsRead(LS2.full), D = lsRead(LS2.save), t = tipRead().o;
  store.local.at = t ? t.at : null; store.local.fullAt = F ? F.head.at : null;
  localLock(F, D, t);
}
// このブラウザに書けるか（localState と、IndexedDB を開けたかが分かったとき blobInit。at は触らない）。
// 新しい版の形（見出しか tip の fmt が LOCAL_FMT より大きい）があれば 'newer'。セーブの中身が IndexedDB にある（見出しの idb）のに今回は開けなかったら 'idb'
function localLock(F = lsRead(LS2.full), D = lsRead(LS2.save), t = tipRead().o) {
  store.local.need = !!(F && F.head.idb || D && D.head.idb);
  if ([F && F.head, D && D.head, t].some(h => h && h.fmt > LOCAL_FMT)) store.lock.local = 'newer';
  else if (store.local.need && blobState === 'off') store.lock.local = 'idb';
  else if (store.lock.local === 'newer' || store.lock.local === 'idb') delete store.lock.local;
}

// ---- このブラウザの大きな置き場（IndexedDB）----
// localStorage は1つのサイトで5MBほど。iPhone（WebKit）は、項目に1字でも Latin-1 の外の字（日本語）があると、その項目の全部を1字2バイトで数える。
// 10年の世界の組の全部（縮めて約270〜290万字）は見出しの日本語のせいで約5.6MBに数えられ、入らなかった（推し量り。端末では確かめていない）。
// そこで IndexedDB を開けたら（idb の形）、組の全部は IndexedDB に縮めたバイトのまま置き、localStorage には tip・見出し・すぐ書く差分（localSync）だけを置く。
// 開けない端末（IndexedDB のないブラウザ・開けない設定）は、今までどおり localStorage だけ（ls の形）。
//   IndexedDB（db IDB_NAME・store IDB_STORE。鍵は文字）:
//     <組>/full/<at>: 組の全部。gzip のバイト（Uint8Array）。縮められないブラウザでは字のまま。版ごとに鍵が違う（書き終えて見出しを替えるまで、前の版が残る）
//     <組>/j/<at>: 差分の中身（起動のときに localStorage から移したもの。字）
//   localStorage: LS2.full は見出しだけ（idb: 1。中身は full/<見出しの at>）。LS2.save はすぐ書く差分（見出しと中身。起動のときに中身を移すと、見出しだけで idb: 1）。
//   見出しの enc・n・sum は今と同じ（中身を戻して確かめる）。組の全部の見出しの prev: 1つ前の組の全部の at（片づけで残す）
// 書く順: 中身を IndexedDB に書き終えてから（transaction の complete）、localStorage の見出しを替える。1つ前の版は見出しの prev として残し、それより前の版は、見出しを替えてしばらくたってから消す（blobPrune。
// localStorage はあとからまとめてディスクに書くので、端末ごと落ちると少し前の見出しに戻りうる。そのときも見出しの指す中身が残るように）
const IDB_NAME = 'hizume-keifu', IDB_STORE = 'blobs';
// 待つ時間（ミリ秒）。open: 開けなければ1回だけ開き直す（iOS で最初の open が返らないことがある）。write・read: 返らなければ失敗にして接続を捨てる（保存や「続きから」が止まらないように）
const BLOB_MS = { open: 3000, write: 20000, read: 5000 };
// move: その組の tip がこれより前のときだけ、起動のときに移して片づける（別のタブがいま遊んでいるかもしれない組には触らない。localStorage はタブごとに写しを持ち、
// ほかのタブの書き込みは少し遅れて届くので、確かめてから書いても負けることがある）。prune: これより新しい項目は消さない。wait: 組の全部を書いてから片づけるまで
const BLOB_AGE = { move: 5 * 60e3, prune: 10 * 60e3, wait: 60e3 };
// BLOB: 開けた置き場（blobWrap したもの。null は ls の形）。blobState: 'wait'（開いているところ）| 'on' | 'off'。blobReady: 開けたかが分かるまで（移すのは待たない）
let BLOB = null, blobState = 'off', blobReady = Promise.resolve();
let blobOpen = () => idbBlob(IDB_NAME);   // テストが差し替える（テストのページでは本物の db を開かない）
const blobKey = (sl, kind, at) => `${sl}/${kind}/${at}`, blobAt = k => +k.slice(k.lastIndexOf('/') + 1);
const blobSame = (a, b) => {
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};
// IndexedDB を開く（開けない・時間切れは null。時間切れのあとで開けた接続は閉じる）
function idbOpen(name) {
  return new Promise(res => {
    let done = false, tm = 0;
    const fin = db => { if (done) { if (db) { try { db.close(); } catch (e) { /* 閉じてある */ } } return; } done = true; clearTimeout(tm); res(db); };
    tm = setTimeout(() => fin(null), BLOB_MS.open);
    try {
      const rq = indexedDB.open(name, 1);
      rq.onupgradeneeded = () => { const db = rq.result; if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE); };
      rq.onsuccess = () => fin(rq.result);
      rq.onerror = e => { if (e && e.preventDefault) e.preventDefault(); fin(null); };
    } catch (e) { fin(null); }
  });
}
// IndexedDB の置き場: { get, put, add（同じ鍵があれば失敗）, del, keys（鍵の頭で並べる）, reset（接続を捨てる） }。null: indexedDB がない・開けない。
// 1つの操作が1つの transaction で、書くのは complete で済む（durability 'strict'）。値は字か Uint8Array。
// 接続が死んでいたら（Safari は裏に回ると切れることがある: InvalidStateError・UnknownError）、開き直して1回だけやり直す
async function idbBlob(name) {
  try { if (typeof indexedDB === 'undefined' || !indexedDB) return null; } catch (e) { return null; }
  let db = await idbOpen(name) || await idbOpen(name), opening = null;
  if (!db) return null;
  const watch = d => { d.onclose = () => { if (db === d) db = null; }; d.onversionchange = () => { try { d.close(); } catch (e) { /* 閉じてある */ } if (db === d) db = null; }; return d; };
  const drop = d => { if (d && db === d) { try { d.close(); } catch (e) { /* 閉じてある */ } db = null; } };
  watch(db);
  const conn = async () => {
    if (db) return db;
    opening ||= idbOpen(name).then(d => { opening = null; if (d) db = watch(d); return d; });
    const d = await opening;
    if (!d) throw Object.assign(new Error('IndexedDB を開けません'), { code: 'closed' });
    return d;
  };
  const run = async (mode, fn) => {
    for (let k = 0; ; k++) {
      const d = await conn();
      try {
        return await new Promise((res, rej) => {
          const tx = mode === 'readwrite' ? d.transaction(IDB_STORE, mode, { durability: 'strict' }) : d.transaction(IDB_STORE, mode);
          const rq = fn(tx.objectStore(IDB_STORE)); let out;
          const err = () => { try { return rq.error || tx.error; } catch (e) { return tx.error; } };
          rq.onsuccess = () => { out = rq.result; };
          tx.oncomplete = () => res(out);
          tx.onerror = tx.onabort = () => rej(err() || new DOMException('IndexedDB の操作が取り消されました', 'AbortError'));
        });
      } catch (e) {
        if (k || !e || (e.name !== 'InvalidStateError' && e.name !== 'UnknownError')) throw e;
        drop(d);
      }
    }
  };
  return {
    get: k => run('readonly', s => s.get(k)).then(v => v === undefined ? null : v),
    put: (k, v) => run('readwrite', s => s.put(v, k)).then(() => true),
    add: (k, v) => run('readwrite', s => s.add(v, k)).then(() => true),
    del: k => run('readwrite', s => s.delete(k)).then(() => true),
    keys: p => run('readonly', s => s.getAllKeys(IDBKeyRange.bound(p, p + String.fromCharCode(0xffff)))).then(a => (a || []).map(String)),
    reset: () => drop(db),
  };
}
// 操作ごとに待つ時間を限る（返らなければ code 'timeout' で失敗にし、接続を捨てる。次の操作で開き直す）
function blobWrap(B) {
  const lim = (ms, f) => new Promise((res, rej) => {
    const tm = setTimeout(() => { try { if (B.reset) B.reset(); } catch (e) { /* 捨てた */ } rej(Object.assign(new Error('IndexedDB の返事がありません'), { code: 'timeout' })); }, ms);
    Promise.resolve().then(f).then(v => { clearTimeout(tm); res(v); }, e => { clearTimeout(tm); rej(e); });
  });
  return {
    get: k => lim(BLOB_MS.read, () => B.get(k)), keys: p => lim(BLOB_MS.read, () => B.keys(p)), del: k => lim(BLOB_MS.read, () => B.del(k)),
    put: (k, v) => lim(BLOB_MS.write, () => B.put(k, v)), add: (k, v) => lim(BLOB_MS.write, () => B.add(k, v)),
  };
}
// 見出しの指す中身を読む（idb の形）。読めないときは例外（「続きから」が理由を出す）: 中身がない code 'missing'、今回は開けない code 'idb'。
// 返事がない（code 'timeout'）・取り消された（AbortError など）も、そのまま例外（読み込み直せば読めることがある）
async function blobGet(sl, kind, at) {
  if (blobState === 'wait') await blobReady;
  if (!BLOB) throw Object.assign(new Error(LOCAL_MSG.idb), { code: 'idb' });
  const v = await BLOB.get(blobKey(sl, kind, at));
  if (v == null) throw Object.assign(new Error('このブラウザのセーブの中身（IndexedDB）が見つかりません'), { code: 'missing' });
  return v;
}
// 起動のとき（initStore）: IndexedDB を開き、開けたら idb の形にする。移すのと片づけ（blobTidy）は待たずに裏で
async function blobInit() {
  blobState = 'wait';
  let B = null; try { B = await blobOpen(); } catch (e) { B = null; }
  BLOB = B ? blobWrap(B) : null; blobState = BLOB ? 'on' : 'off';
  // タイトルなら出し直す。遊んでいる途中は at を読み直さない（読み直すと、別のタブが書いたことに気づけなくなる）
  if (!S) { localState(); const slot = typeof $ === 'function' && $('#cont-slot'); if (slot && typeof contHtml === 'function') slot.innerHTML = contHtml(); }
  else localLock();
  if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
  if (BLOB) blobTidy();
}
// どちらの組も: localStorage の組の全部を移し（blobMigrate）、差分の中身を移し（journalMove）、使わない項目を消す（blobPrune）。BLOB_AGE.move より前に書いた組だけ
async function blobTidy() {
  for (const sl of Object.keys(SLOTS)) {
    try {
      const t = tipRead(SLOTS[sl].ls.tip).o;
      if (t && Date.now() - t.at < BLOB_AGE.move) continue;
      await blobMigrate(sl); await journalMove(sl); await blobPrune(sl);
    } catch (e) { /* 次に開いたときにもう一度 */ }
  }
}
// localStorage の組の全部（ls の形）を IndexedDB に移す。書いて読み戻し、同じと確かめてから見出しを替える（localStorage の中身はそこで1度に消える）。
// at は変えないので、その組の差分（fullAt）も、移す前から開いていたタブの覚えもそのまま使える。見出しを替える前に閉じても、localStorage の組の全部がそのまま残る。
// 壊れた組の全部も中身のまま移す（localStorage に残すと場所をふさぐ。見出しの n・sum は元のままなので、読むと今までどおり「壊れています」と出て、書き出しにも入る）
async function blobMigrate(sl) {
  const K = SLOTS[sl].ls, B = BLOB; let raw, tip0; try { raw = localStorage.getItem(K.full); tip0 = localStorage.getItem(K.tip); } catch (e) { return; }
  const F = lsParse(raw);
  if (!B || !F || F.head.idb || F.head.fmt > SAVE_FMT) return;
  let v = F.body;
  if (F.head.enc === 'gz') { try { v = u8of(F.body); } catch (e) { v = F.body; } }   // base64 として読めなければ字のまま（読むときは今と同じ道）
  const key = blobKey(sl, 'full', F.head.at);
  await B.put(key, v);
  if (!blobSame(await B.get(key), v)) return;
  if (localStorage.getItem(K.full) !== raw) return;   // あいだに別のタブが書いた（次に開いたときにもう一度）
  if (lsPut(K.full, { ...F.head, fmt: LOCAL_FMT, idb: 1 }, '') === 'ok') tipLift(K.tip, tip0);
}
// 移したあと（見出しを版4にした）: tip が tip0 のままなら、同じ中身で版だけ LOCAL_FMT にして書き直す（at は変えないので、遊んでいるタブは止まらない）。
// 前の版のゲームは tip の storage の知らせしか見ないので、開いたままの前の版のタブも、これで localState を読み直して「新しい版」になる
function tipLift(key, tip0) {
  try {
    const t = tip0 == null ? null : JSON.parse(tip0);
    if (t && typeof t.at === 'number' && (t.fmt || 0) < LOCAL_FMT && localStorage.getItem(key) === tip0) localStorage.setItem(key, JSON.stringify({ ...t, fmt: LOCAL_FMT }));
  } catch (e) { /* 書けなくても、見出しは版4なので、読み直したタブは止まる */ }
}
// 差分の中身を IndexedDB に移し、localStorage には見出しだけを残す（起動のとき。遊んでいない組の差分が localStorage をふさがないように）。
// 遊んでいるあいだは localSync が差分の全部を localStorage に書き直すので、保存のたびに移しても遊んでいる組の大きさは変わらない（だから起動のときだけ）
async function journalMove(sl) {
  const K = SLOTS[sl].ls, B = BLOB; let s, tip0; try { s = localStorage.getItem(K.save); tip0 = localStorage.getItem(K.tip); } catch (e) { return; }
  const D = lsParse(s);
  if (!B || !D || D.head.idb || D.head.fmt > LOCAL_FMT) return;
  const key = blobKey(sl, 'j', D.head.at);
  await B.put(key, D.body);
  if (!blobSame(await B.get(key), D.body)) return;
  if (localStorage.getItem(K.save) !== s || localStorage.getItem(K.tip) !== tip0) return;   // あいだに別のタブが書いた
  if (lsPut(K.save, { ...D.head, fmt: LOCAL_FMT, idb: 1 }, '') === 'ok') tipLift(K.tip, tip0);
}
// 使わない項目を消す。localStorage の見出し（組の全部の at と prev、差分の at と fullAt）が指すものと、BLOB_AGE.prune より新しいもの
// （別のタブが移している・書いている途中のもの）は残す。v74 のやり直しや、開けなかった回のやり直しで残った項目もここで消える（組の全部は、その組に次に書いたあとで）。消せなくても何も言わない。
// 見出しを読めない・壊れているときは、残すものが分からないので何も消さない。組の全部の見出しがないときは full/ を消さない（localStorage だけが消えた回に、唯一の中身を消さない）
async function blobPrune(sl) {
  const B = BLOB; if (!B) return;
  const K = SLOTS[sl].ls; let fs, ds; try { fs = localStorage.getItem(K.full); ds = localStorage.getItem(K.save); } catch (e) { return; }
  const F = lsParse(fs), D = lsParse(ds), old = Date.now() - BLOB_AGE.prune;
  if ((fs != null && !F) || (ds != null && !D)) return;
  const keep = new Set([F && F.head.at, F && F.head.prev, D && D.head.at, D && D.head.fullAt].filter(x => typeof x === 'number'));
  for (const kind of F ? ['full', 'j'] : ['j']) for (const k of await B.keys(`${sl}/${kind}/`)) { const at = blobAt(k); if (!keep.has(at) && at < old) await B.del(k).catch(() => {}); }
}
// 組の全部を書いたあと、BLOB_AGE.wait たってから片づける（それまでに localStorage の見出しの書き換えがディスクに届く）
const blobPruneT = {};
const blobPruneLater = sl => { clearTimeout(blobPruneT[sl]); blobPruneT[sl] = setTimeout(() => { blobPrune(sl).catch(() => {}); }, BLOB_AGE.wait); };
// やり直したとき: その組の項目のうち、やり直したときまでの版（at ≦ cut）を消す（やり直したあとに始めたゲームの項目は残す）
async function blobClear(sl, cut) {
  try {
    if (blobState === 'wait') await blobReady;
    const B = BLOB; if (!B) return;
    for (const kind of ['full', 'j']) for (const k of await B.keys(`${sl}/${kind}/`)) if (blobAt(k) <= cut) await B.del(k);
  } catch (e) { /* 残った項目は誰も指さないので、あとの片づけで消える */ }
}

// 自分のセーブがとても大きくなったら、子のいない引退馬を外す（ブラウザの保存場所は1つのサイトで5MBほど。ライバルの分も残す）。
// claude.ai には縮めて分けて書くので、そちらの上限はここでは気にしない。ライバル（S.rv）は別に詰めるので数えない
const OWN_MAX = 1500000;
function prune() {
  // ライバルの控え（S.ext）は、自分の馬・市場・セールの上場馬の血統（父母をたどる。受胎の相手も）にいる分だけ残す
  const refs = rvLineIds([...mine(), ...S.market, ...saleLots(), ...(S.mareSale ? S.mareSale.lots : [])]);   // 終わったセールの上場馬も（次のセールまで残す）
  for (const id in S.ext || {}) if (!refs.has(id)) delete S.ext[id];
  // 大きさには、その週だけの市場の上場馬（S.market。キーンランド9月なら約280頭・約0.2MB）を数えない（セールの週だけの重さで、引退馬を消したり戦績を削ったりしないように。消したものは戻らない）
  const { rv, rvPlan, market, ...own } = S;
  if (docBytes({ data: JSON.stringify(own) }) < OWN_MAX) return;
  // 消さない馬: 自分の馬・ライバル（自家の種牡馬の仔がいる）・市場・セール・控えの血統にいる馬
  const parents = rvLineIds([...mine(), ...rvAll(), ...S.market, ...saleLots(), ...Object.values(S.ext || {}), ...herdPendRoots()]);   // 世代になっていない群れの仔の父母も（herd.js）
  for (const h of mine()) if (h.st === 'gone' && !h.r.g1 && !parents.has(h.id) && !S.lines[h.id]) delete S.horses[h.id];
  // それでも大きければ、牧場を離れた馬の戦績を少しずつ軽くする（先にレース後のコメント、次に古い戦績。新しい戦績から残す）。
  // 現役・繁殖・種牡馬の馬の戦績は削らない
  const big = () => { const { rv: _rv, rvPlan: _p, market: _m, ...o } = S; return docBytes({ data: JSON.stringify(o) }) >= OWN_MAX; };
  const gone = mine().filter(h => h.st === 'gone');
  if (!big()) return;
  if (S.rres && S.rres.length > 20) { S.rres.splice(0, S.rres.length - 20); if (!big()) return; }   // 走ったレースの記録（races.js の rresSave）は新しい20レースまで
  for (const h of gone) for (const e of h.hist) if (e[18]) e[18] = null;
  for (const n of [30, 10, 4]) { if (!big()) return; for (const h of gone) if (h.hist.length > n) h.hist.length = n; }
}

// ---- 番号の表 ----
// ライバルの脚質・所属・状態・毛色と、勝負服の色・柄は番号で書く。書いたときの表をセーブに入れ、読むときはその表で戻す
// （表の途中に値を足しても、前のセーブがずれない）。表を持たない前のセーブは、そのころの表（*_V1。変えない）で読む
const RV_CODE_V1 = { plan: ['逃げ', '先行', '差し', '追込'], block: ['美浦', '栗東'], st: ['train', 'stud', 'mare', 'gone', 'past', 'young'], coat: ['鹿毛', '黒鹿毛', '青鹿毛', '青毛', '栗毛', '芦毛', '白毛'] };
const SILK_V1 = { c: ['白', '黒', '赤', '青', '黄', '緑', '桃', '水色', '紫', '薄紫', '茶', 'えび', '鼠'], p: ['無地', '一本輪', '縦縞', '襷', '山形', '星散'] };
const RV_CODE = { plan: ['逃げ', '先行', '差し', '追込'], block: ['美浦', '栗東'], st: ['train', 'stud', 'mare', 'gone', 'past', 'young'], coat: ['鹿毛', '黒鹿毛', '青鹿毛', '青毛', '栗毛', '芦毛', '白毛'] };   // いまの表（途中に足してよい）
const silkCodes = () => ({ c: SILK_COLORS.map(x => x[0]), p: [...PATTERNS] });
// 読み込んだセーブの勝負服を、書いたときの表（S.codes。前のセーブは SILK_V1）からいまの表（to。テストでは別の表）の番号に直す
function migrateCodes(to = silkCodes()) {
  const from = S.codes && S.codes.silk ? S.codes.silk : SILK_V1; delete S.codes;
  const map = (i, a, b) => { const j = b.indexOf(a[i]); return j >= 0 ? j : i; };
  if (S.silk) S.silk = { ...S.silk, c1: map(S.silk.c1, from.c, to.c), c2: map(S.silk.c2, from.c, to.c), p: map(S.silk.p, from.p, to.p) };
}

// base: このゲームが含んでいる claude.ai の版の at（その版から続けたか、そこまで claude.ai に書けている）。どちらで続けるかを決めるのに使う。
// 成績・リーディングの行は詰めた形で書く（leading.js の ldPack。読み込みの migrate で戻す）。番号の表（codes）も入れる
function packSave() {
  prune(); const { rv, ...rest } = S; if (rv) rest.rvKey = rv.key; Object.assign(rest, ldPack(S)); rest.codes = { silk: silkCodes() };
  return { v: 1, fmt: SAVE_FMT, at: nextAt(), base: store.baseAt, label: `${S.farm}${S.mode === 'nar' ? `（地方）` : ''}・${S.year}年${weekLabel()}`, data: JSON.stringify(rest) };
}
// ライバルの保存の形（v2）: 1頭を決まった順の配列にする（鍵の名前を毎回書かない）。並びと番号の表は保存に書いておく。
// 繁殖の価値 bv は g から、gy は by から作り直せるので持たない。よく出る文字列は番号にする。表にない鍵は最後の欄にまとめる。
// 母系（dam）は1列に（dams.js の packDam）。戦績（hist）の文字列の欄（レース名・格・馬場・コース・着差・騎手・不利）は、文書の文字列表（strs）の番号にする
const RV_KEYS = ['id', 'nm', 'sx', 'by', 'si', 'g', 'd', 't', 'gr', 'tm', 'hl', 'mud', 'plan', 'xp', 'st', 'fat', 'r', 'hist', 'gwH', 'block', 'skT', 'skLog', 'lastW', 'lastPos', 'hr', 'gel', 'rights', 'injW', 'titles', 'retY', 'gy', 'da', 'tr', 'bwL', 'bwV', 'dam', 'coat', 'ow', 'rdy'];
const REC_KEYS = [...new Set([...Object.keys(emptyRec()), 'sk'])];
const HIST_STR = new Set([2, 3, 9, 12, 13, 14, 17, 19]);   // 19: 競馬場
const RV_KEY_SET = new Set(RV_KEYS);
const packHist = (v, str) => v.map(e => e.map((x, j) => typeof x === 'string' && HIST_STR.has(j) ? str(x) : x));
// hist: 詰めた戦績を渡すとき（rvSnap の覚え。同じ戦績を毎週詰め直さない）
function packRv(h, str, hist = null) {
  const a = new Array(RV_KEYS.length);
  for (let i = 0; i < RV_KEYS.length; i++) {
    const k = RV_KEYS[i], v = h[k], c = RV_CODE[k];
    a[i] = k === 'r' ? REC_KEYS.map(q => v[q] || 0) : k === 'gy' ? (v === h.by ? null : v ?? null) : k === 'dam' ? (v ? packDam(v) : null)
      : k === 'hist' && v && str ? hist || packHist(v, str) : c && c.includes(v) ? c.indexOf(v) : v ?? null;
  }
  const ex = {}; let n = 0;
  for (const k in h) if (!RV_KEY_SET.has(k) && k !== 'bv' && k !== 'bvk' && h[k] !== undefined) { ex[k] = h[k]; n++; }   // 前は RV_KEYS.includes で、1頭ごとに鍵の数の2乗を見ていた（1世代1000頭の10年で1回 約60ms）
  if (n) a.push(ex);
  while (a.length && a[a.length - 1] === null) a.pop();
  return a;
}
// codes: 書いたときの番号の表（ない前の文書は RV_CODE_V1）
function unpackRv(a, keys, rk, strs, codes = RV_CODE_V1) {
  const h = {};
  keys.forEach((k, i) => {
    const v = a[i];
    if (v === null || v === undefined) return;
    h[k] = k === 'r' ? Object.fromEntries(rk.map((q, j) => [q, v[j] || 0])) : k === 'dam' ? unpackDam(v)
      : k === 'hist' && strs ? v.map(e => e.map((x, j) => typeof x === 'number' && HIST_STR.has(j) ? strs[x] : x))
      : codes[k] && typeof v === 'number' ? codes[k][v] : v;
  });
  if (a.length > keys.length && a[keys.length] && typeof a[keys.length] === 'object') Object.assign(h, a[keys.length]);
  h.gy ??= h.by; h.da ??= null; h.r ||= emptyRec(); h.hist ||= []; h.gwH ||= [];
  h.bv = rvBv(h);
  return h;
}
// ライバルの保存（セーブファイルとテスト）。saveAt: 同じときに書いた自分のセーブの at、wk: その時点の週
const docBytes = o => new TextEncoder().encode(JSON.stringify(o)).length;
const rvMeta = () => ({ nid: S.rv.nid, hall: S.rv.hall, hallN: S.rv.hallN ?? S.rv.hall.length, near: S.rv.near || [], key: S.rv.key, pc: S.rv.pc, pend: S.rv.pend, lv: S.rv.lv, hr: S.rv.hr, mo: S.rv.mo, sx: S.rv.sx, rpc: S.rv.rpc, yd: S.rv.yd, nf: S.rv.nf });   // yd: 2歳の世代の型の適距離と芝の収得賞金を直した印（rivals.js の rvYoungFix）、nf: 「ミチノク＋数字」の名前を付け直した印（rivals.js の rvNameFix）、sx: 世代を牡牝それぞれの順位に直した印（rivals.js の rvResex）、rpc: 地域の1世代の頭数（world.js の rgTopUp）
// noHist: 引退した馬の戦績を持たない軽い形（前の版のこのブラウザの写しにあった形。いまは書かない。テスト用）
function packRivals(saveAt = null, noHist = false) {
  if (!S || !S.rv) return null;
  const strs = [], ix = new Map(), str = s => { let i = ix.get(s); if (i === undefined) { i = strs.length; strs.push(s); ix.set(s, i); } return i; };
  const rows = Object.values(S.rv.list).map(h => packRv(noHist && h.st !== 'train' ? { ...h, hist: [] } : h, str));
  return { v: 2, at: Date.now(), saveAt, wk: absWeek(), key: S.rv.key, ...(noHist ? { noHist: true } : {}),
    data: JSON.stringify(rvHistOut({ ...rvMeta(), keys: RV_KEYS, rk: REC_KEYS, codes: RV_CODE, strs, rows })) };
}
// ---- 組の全部の文書の戦績を列の形で書く（SAVE_FMT 3） ----
// 文書の大きさのほとんどは戦績（1世代1000頭の10年の世界で、縮めた写し 336万字のうち約200万字）。1行ずつ（23欄の配列を馬ごとに）書くと、gzip が同じ欄どうしを
// うまく縮められない。そこで、戦績の全部を1つの並びにして（行の順・馬の中の順）、欄ごとの列にし（hx.c）、レースで決まる欄（年・月・レース名・格・頭数・馬場・コース・競馬場・
// タイム指数の基準）と行の長さは、レースの表（hx.rt。欄ごとの列、hx.rl は長さ）の番号（hx.r。前の行との差）にする。行ごとの戦績の数は hx.n（戦績の欄がない行は −1）。
// 1世代1000頭の10年の世界で、縮めた写しが 336万字 → 244万字（列だけで 257万字）。差分（rvSnap の delta）と、読み込んだあとの行は前と同じ1行ずつの形
const HX_RACE = [0, 1, 2, 3, 5, 9, 12, 19, 21], HX_RUN = [4, 6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 18, 20, 22];
function rvHistOut(d) {
  const I = d.keys.indexOf('hist'); if (I < 0) return d;
  if (d.rows.some(a => Array.isArray(a[I]) && a[I].some(e => !Array.isArray(e) || e.length > 23))) return d;   // 思っていない形の戦績があれば、前の形のまま
  const rows = new Array(d.rows.length), n = new Array(d.rows.length), rt = HX_RACE.map(() => []), rl = [], rix = new Map(), r = [], c = HX_RUN.map(() => []);
  let prev = 0;
  d.rows.forEach((a, i) => {
    const hs = a.length > I && Array.isArray(a[I]) ? a[I] : null;
    if (!hs) { rows[i] = a; n[i] = -1; return; }
    const b = a.slice(); b[I] = null; rows[i] = b; n[i] = hs.length;
    for (const e of hs) {
      const rk = HX_RACE.map(j => e[j] ?? null), key = e.length + JSON.stringify(rk);
      let k = rix.get(key);
      if (k === undefined) { k = rl.length; rix.set(key, k); rl.push(e.length); rk.forEach((v, t) => rt[t].push(v)); }
      r.push(k - prev); prev = k;
      HX_RUN.forEach((j, t) => c[t].push(e[j] ?? null));
    }
  });
  return { ...d, rows, hx: { n, rt, rl, r, c } };
}
// 列の形の戦績を、行の戦績に戻す（d を書き換えて返す。hx のない文書はそのまま）。hx を作ったあとに足した行（n のない行）はそのまま
function rvHistIn(d) {
  const x = d && d.hx; if (!x) return d;
  const I = d.keys.indexOf('hist'); let k = 0, ri = 0;
  d.rows.forEach((a, i) => {
    const m = x.n[i]; if (!(m >= 0)) return;
    const hs = new Array(m);
    for (let q = 0; q < m; q++, k++) {
      ri += x.r[k];
      const L = x.rl[ri], e = new Array(L).fill(null);
      HX_RACE.forEach((j, t) => { if (j < L) e[j] = x.rt[t][ri]; });
      HX_RUN.forEach((j, t) => { if (j < L) e[j] = x.c[t][k]; });
      hs[q] = e;
    }
    setAt(a, I, hs);
  });
  delete d.hx;
  return d;
}
// 組の全部の文書（JSON）を戻す（戦績は行の形に）
const rvDocParse = text => rvHistIn(JSON.parse(text));
// o: { data: ライバルの JSON, delta?: 差分の JSON（組の全部からの。rvDeltaApply） }
function unpackRivals(o) {
  let d = rvDocParse(o.data);
  if (!d.rows) return d;   // v1: S.rv をそのまま書いていた
  if (o.delta) d = rvDeltaApply(d, JSON.parse(o.delta));
  const list = {}, codes = d.codes || RV_CODE_V1;
  for (const a of d.rows) { const h = unpackRv(a, d.keys, d.rk, d.strs, codes); list[h.id] = h; }
  // 殿堂を数え始める前の文書は、殿堂の全部を持っている（前の版の、殿堂と引退馬を絞った軽い形 light を除く）
  return { nid: d.nid, hall: d.hall || [], near: d.near || [], hallN: d.hallN ?? (o.light ? undefined : (d.hall || []).length), key: d.key, pc: d.pc, pend: d.pend, lv: d.lv, hr: d.hr, mo: d.mo, sx: d.sx, rpc: d.rpc, yd: d.yd, nf: d.nf, list };
}

// ---- ライバルの差分（毎週ライバルの全部を縮めて送らないように）----
// 1頭の行を、変わりにくい部分（c）・よく変わる欄（hs: RV_HOT の欄ごと、ex: 表にない鍵の欄の鍵ごと）・戦績（s。新しい戦績は前に足される）に分けて比べる。
// 差分 = 増えた・変わりにくい部分が変わった行（行ごと）、変わったよく変わる欄だけ（[欄の番号, 値, …] と、表にない鍵の欄の変わった鍵・消えた鍵）、
// 前に増えた戦績だけ、消えた行の id。差分の文字列表は、元の表の続き（元の番号は変えない）。
// 行ごとの変わりにくい部分は表にない鍵の欄の有無も含むので、それが同じ行どうしなら、欄ごとに当てれば同じ行になる
const RV_HOT = ['xp', 'fat', 'r', 'gwH', 'skT', 'skLog', 'lastW', 'lastPos', 'hr', 'injW', 'bwL', 'bwV'];
const rvIdx = keys => ({ hot: RV_HOT.map(k => keys.indexOf(k)), hist: keys.indexOf('hist'), ex: keys.length });
// s: 戦績の JSON がもう分かっているとき（rvSnap の覚え）
function rvRowParts(a, I, s = null) {
  const c = a.slice(), hs = [], hv = [];
  for (const i of I.hot) { const v = i >= 0 ? a[i] ?? null : null; hv.push(v); hs.push(JSON.stringify(v)); if (i >= 0 && i < c.length) c[i] = null; }
  const exv = a.length > I.ex && a[I.ex] && typeof a[I.ex] === 'object' ? a[I.ex] : null; if (c.length > I.ex) c[I.ex] = null;
  const ex = exv ? {} : null; if (exv) for (const k in exv) ex[k] = JSON.stringify(exv[k]);
  const hist = a[I.hist] || []; if (I.hist < c.length) c[I.hist] = null;
  return { c: JSON.stringify(c), hs, hv, ex, exv, s: s ?? JSON.stringify(hist), n: hist.length, hist };
}
const rvPartsKeep = p => ({ c: p.c, hs: p.hs, ex: p.ex, s: p.s, n: p.n });
// 詰めた戦績の文字列の番号のいちばん大きい値（-1: 文字列なし）
const histMaxIx = pk => { let m = -1; for (const e of pk) for (const j of HIST_STR) if (typeof e[j] === 'number' && e[j] > m) m = e[j]; return m; };
// いまのライバルを詰め、元（base）からの差分も作る。{ rows, parts, strs, ix, meta, delta | null, hc }
// 戦績の覚え（hc。馬の id → { hist: 戦績の配列, len, first: 先頭の行, packed: 詰めた戦績, s: その JSON }）: 戦績は前に足すか、短く切るか、配列ごと替えるだけなので、
// 配列・長さ・先頭の行が同じなら中身も同じ。毎週ほとんどの馬の戦績は変わらないので、詰め直さない（1世代1000頭の10年の世界で、1回の保存の詰め直しが約90ms → 約40ms）。
// 詰めた番号は文字列表しだいなので、覚えは元ごと（base.hc）に持ち、元の表にある文字列だけの戦績を入れる（元のあとに足した文字列の番号は、詰めるたびに違いうる）。
// この版を次の元にするとき（genView の newBase）は、この版の全部の戦績の覚え（hc）がそのまま使える
function rvSnap(base) {
  const I = rvIdx(RV_KEYS), strs = base ? base.strs.slice() : [], ix = base ? new Map(base.ix) : new Map();
  const str = s => { let i = ix.get(s); if (i === undefined) { i = strs.length; strs.push(s); ix.set(s, i); } return i; };
  const rows = [], parts = new Map(), add = [], up = [], hc = new Map(), bc = base ? (base.hc ||= new Map()) : null, s0 = base ? base.strs.length : 0;
  for (const h of Object.values(S.rv.list)) {
    const hh = h.hist, c0 = bc && hh ? bc.get(h.id) : null, hit = c0 && c0.hist === hh && c0.len === hh.length && c0.first === hh[0] ? c0 : null;
    const a = packRv(h, str, hit ? hit.packed : null), p = rvRowParts(a, I, hit ? hit.s : null), id = a[0];
    if (hh && a[I.hist]) {
      const e = hit || { hist: hh, len: hh.length, first: hh[0], packed: a[I.hist], s: p.s };
      hc.set(id, e);
      if (bc && !hit && histMaxIx(e.packed) < s0) bc.set(id, e);
    }
    rows.push(a); parts.set(id, rvPartsKeep(p));
    if (!base) continue;
    const b = base.parts.get(id);
    if (!b || b.c !== p.c) { add.push(a); continue; }
    let hist = 0, hot = 0, exSet = 0, exDel = 0;
    if (b.s !== p.s) { const k = p.n - b.n; if (k > 0 && JSON.stringify(p.hist.slice(k)) === b.s) hist = p.hist.slice(0, k); else { add.push(a); continue; } }
    for (let j = 0; j < p.hs.length; j++) if (p.hs[j] !== b.hs[j]) (hot ||= []).push(j, p.hv[j]);
    if (p.ex) { const be = b.ex || {}; for (const k in p.ex) if (p.ex[k] !== be[k]) (exSet ||= {})[k] = p.exv[k]; for (const k in be) if (!(k in p.ex)) (exDel ||= []).push(k); }
    if (hot || hist || exSet || exDel) { const e = [id, hot, hist, exSet, exDel]; while (e[e.length - 1] === 0) e.pop(); up.push(e); }   // 後ろの空き（0）は書かない
  }
  const del = base ? [...base.parts.keys()].filter(id => !parts.has(id)) : [];
  return { rows, parts, strs, ix, meta: rvMeta(), delta: base ? { base: base.at, s0: base.strs.length, add, up, del } : null, hc };
}
// 組の全部のライバル（JSON を戻したもの）に差分を当てる。合わなければ例外（code: 'delta'）
const setAt = (a, i, v) => { if (i < 0 || (v == null && i >= a.length)) return; while (a.length < i) a.push(null); a[i] = v; };
function rvDeltaApply(d, x) {
  const same = (p, q) => JSON.stringify(p ?? null) === JSON.stringify(q ?? null);
  if (!x || !d.rows || x.s0 !== d.strs.length || !same(x.keys, d.keys) || !same(x.rk, d.rk) || !same(x.codes, d.codes)) throw Object.assign(new Error('ライバルの差分が元の版と合いません'), { code: 'delta' });
  const I = rvIdx(d.keys), rows = new Map(d.rows.map(a => [a[0], a]));
  for (const id of x.del) rows.delete(id);
  for (const a of x.add) rows.set(a[0], a);
  for (const [id, hot, hist, exSet, exDel] of x.up) {
    const a = rows.get(id); if (!a) throw Object.assign(new Error('ライバルの差分が元の版と合いません'), { code: 'delta' });
    if (hot) for (let q = 0; q < hot.length; q += 2) setAt(a, I.hot[hot[q]], hot[q + 1]);
    if (exSet || exDel) { const o = { ...(a[I.ex] || {}), ...(exSet || {}) }; for (const k of exDel || []) delete o[k]; a[I.ex] = o; }
    if (hist) setAt(a, I.hist, [...hist, ...(a[I.hist] || [])]);
  }
  const { base, s0, add, up, del, strs, at, wk, v, ...meta } = x;
  return { ...d, ...meta, strs: d.strs.concat(strs), rows: [...rows.values()] };
}
// 読み込んだ組の全部から、差分の元を作る（このゲームの表と同じ並び・番号の表のときだけ。違えば次の保存で組の全部を書く）
function baseOf(d, at, len) {
  const same = (p, q) => JSON.stringify(p) === JSON.stringify(q);
  if (!d || !d.rows || !same(d.keys, RV_KEYS) || !same(d.rk, REC_KEYS) || !same(d.codes, RV_CODE)) return null;
  const I = rvIdx(RV_KEYS), parts = new Map();
  for (const a of d.rows) parts.set(a[0], rvPartsKeep(rvRowParts(a, I)));
  return { at, parts, strs: d.strs, ix: new Map(d.strs.map((s, i) => [s, i])), len };
}
// 差分がこれより大きくなったら、組の全部を書き直す（元を新しくする）
const REBASE = { min: 200000, frac: 0.3 };

// 読み込んだ S に、組のライバルを戻す。src: { key, data, delta?, wk, ... }（組の全部・差分・前の形の文書・セーブファイルの中のもの）。
// 見つからないときは黙って作り直さない（殿堂やライバルの戦績が消えるので）: 例外（code: 'norv'）にして、プレイヤーに聞く。
// 作り直すと決めたとき（opt.rebuild）だけ、新しい世界を作る。週が合わないとき（作り直したときも）は、今週の想定を作り直す
function restoreRivals(src = null, opt = {}) {
  if (S.rv && S.rv.list) { S.rvKey = S.rv.key; rgEnsure(); rgTopUp(); nrTopUp(); rvNameFix(); return; }
  const c = src && src.key && src.key === S.rvKey && src.data ? src : null;
  if (!c && !opt.rebuild) throw Object.assign(new Error('このセーブと組のライバルの世界が見つかりません'), { code: 'norv' });
  S.rv = c ? unpackRivals(c) : null;
  // 作り直した世界は新しい名前の付け方だが、自分のセーブ（自分の馬の母系・市場・記録・歩み）には前の版の「ミチノク＋数字」が残りうるので、付け直しを1回通す
  if (!S.rv) { rvInit(); delete S.rv.nf; rvNameFix(); }
  else {
    S.rv.nid = Math.max(S.rv.nid, rvNidFloor());   // 古い文書でも、自分の馬・控えの元ライバルと id が重ならないように
    for (const h of rvAll()) if (h.st === 'train' || h.st === 'young') h.bv = rvBv(h);   // 現役の伝える力の推定は父母（世界の種牡馬・群れの牝馬）から。読み戻す途中では父母を引けないので、そろってから
    if ((S.rv.pc || 100) < RV.perCrop) rvTopUp();   // 1世代100頭だったころのセーブ: 今いる世代の頭数を足す（1回だけ）
    rgEnsure();   // 地方・海外の馬のいない前の世界には、型から足す（world.js）
    if (!S.rv.sx) { rvResex(); S.rv.sx = 1; }   // 牡牝をまとめて並べていた前の版の世代は、牡牝それぞれの順位に合わせ直す（1回だけ。rivals.js）
    rvYoungFix();   // 2歳の世代の型が2歳戦の距離のままだった前の版の世界: 適距離と6能力、芝の収得賞金を直す（1回だけ。rivals.js）
    rgTopUp();   // 海外の1世代が少なかった前の版の世界: いまの頭数まで現役を足す（1回だけ。world.js）
    nrTopUp();   // 南関東と門別の名前のある地元の馬に格付けのない前の版の世界: 厚みの馬を足し、格付けを付ける（1回だけ。narrival.js）
    rvNameFix();   // 名前の部品が少なかった前の版の「ミチノク＋数字」の名前（ライバル・母系の牝馬・記録）を付け直す（1回だけ。rivals.js）
  }
  if (!c || c.wk !== absWeek()) S.rvPlan = null;
  S.rvKey = S.rv.key;
}
// 自分の馬とライバルの世界の両方にいる馬（前の形で、買ったあと自分のセーブだけが書けて閉じたとき）は、自分の馬にする。直した頭数
function reconcileRivals() {
  let n = 0;
  if (S.rv && S.rv.list) for (const id in S.horses) if (S.rv.list[id]) { delete S.rv.list[id]; n++; }
  return n;
}
// 前の形: 読み込んだ自分のセーブ（at・rvKey）と組のライバルを、このブラウザと claude.ai の文書から選ぶ。
// 同じときに書いたもの → 同じ週のもの → 新しいもの（軽い形でないもの）の順。{ rv, exact: 同じときのものか, wkOff: 週のずれ } か null
function oldRvPick(key, at, wkNow) {
  const local = store.localRv !== undefined ? store.localRv : lsRvParse();
  const m = o => o.saveAt && o.saveAt === at ? 1 : 0, w = o => o.wk === wkNow ? 1 : 0, t = o => o.saveAt || o.at || 0;
  const c = [local, store.remoteRv].filter(o => o && o.key && o.key === key && o.data)
    .sort((a, b) => m(b) - m(a) || w(b) - w(a) || t(b) - t(a) || (a.light || a.noHist ? 1 : 0) - (b.light || b.noHist ? 1 : 0) || (b.at || 0) - (a.at || 0))[0];
  return c ? { rv: c, exact: m(c) === 1, wkOff: c.wk != null ? wkNow - c.wk : null } : null;
}

// ---- 前の形のライバルのこのブラウザの写し（LS_RV。読むだけ）----
// 縮めた写しは非同期でしか戻せないので、起動のときに戻しておく（lsRvRead。store.localRv）
const lsRvParse = () => { try { const o = JSON.parse(localStorage.getItem(LS_RV)); return o && o.enc === 'gz' ? null : o; } catch (e) { return null; } };
async function lsRvRead() {
  let o = null; try { o = JSON.parse(localStorage.getItem(LS_RV)); } catch (e) { o = null; }
  if (o && o.enc === 'gz') { try { const { z, enc, ...head } = o; o = { ...head, data: await gunzipText(z) }; } catch (e) { o = null; } }
  store.localRv = o;
}

// ---- 保存 ----
// 1回の保存（版）: 自分のセーブと、ライバルの全部か差分を、同じときに詰める。
// このブラウザには、差分の元（組の全部）があれば、自分のセーブと差分をすぐ（待たずに）1つの項目に書く。元がない・差分が大きいときは、
// 組の全部を縮めて書き（元を新しくして、差分の項目を消す）。claude.ai にも同じ組を書く（差分は claude.ai にある組の全部からのもの）。
// どの時点でも、それぞれの場所には組のそろった版が残る（書けなかったときは前の組がそのまま）
let saveTimer = 0;
// 操作のたびに呼ぶ。ふだんは0.5秒待ってまとめて書く。週が進んだら、すぐこのブラウザに書く（閉じても、その週を失わない）
function save() {
  if (!S) return;
  clearTimeout(saveTimer); store.dirty = true;
  if (store.wk !== absWeek()) { flushSave(); return; }
  saveTimer = setTimeout(flushSave, 500);
}
// 操作ではなく、見るときに決まったゲームの中身（今週の天気 ensureWeather・ライバルの申込の想定 rvPlanMake。ふだんは週送りの保存の前に決める）:
// 書かずに変わったと覚える。次の保存か、閉じる・隠れるとき（saveSync）に書く（見ただけで閉じて開き直しても、同じ天気と相手）
function saveMark() { if (S) store.dirty = true; }
// ページを閉じる・隠れるとき（main.js）: まだ書いていない変更があれば、このブラウザにすぐ書く
function saveSync() { if (S && store.dirty) { clearTimeout(saveTimer); flushSave(); } }

// 1つの元（base）から見た、この版のライバル: base（差分の元の at）・delta（差分の JSON。元がなければ null）・rebase（組の全部を書き直す）・
// rvFull（組の全部の JSON）・newBase（この版を元にするとき。同じ版では同じもの）
function genView(g, base, snap) {
  if (!snap) return { base: null, delta: null, rebase: true, rvFull: () => '', newBase: () => null };
  const delta = snap.delta ? JSON.stringify({ v: 1, at: g.at, wk: g.wk, keys: RV_KEYS, rk: REC_KEYS, codes: RV_CODE, ...snap.meta, ...snap.delta, strs: snap.strs.slice(snap.delta.s0) }) : null;
  let rv = null, nb = null;
  const rvFull = () => rv ??= JSON.stringify(rvHistOut({ ...snap.meta, keys: RV_KEYS, rk: REC_KEYS, codes: RV_CODE, strs: snap.strs, rows: snap.rows }));
  return { base: delta ? base.at : null, delta, rebase: !delta || delta.length > Math.max(REBASE.min, REBASE.frac * base.len), rvFull,
    newBase: () => nb ??= { at: g.at, parts: snap.parts, strs: snap.strs, ix: snap.ix, len: rvFull().length, hc: snap.hc } };
}
// 版を詰める。差分はそれぞれの場所の元から作る（g.local・g.cloud）。2つの元が同じなら1回だけ詰める。
// claude.ai の元がないか、書かないときは、claude.ai の分は詰めない（書くなら組の全部を g.local から書く）
function packGen() {
  const p = packSave(), bl = store.bases.local, bc = store.bases.cloud;
  const g = { at: p.at, gen: store.gen, base: p.base, label: p.label, key: S.rv ? S.rv.key : null, wk: absWeek(), own: p.data };
  g.alive = () => g.gen === store.gen && !!S;
  g.local = genView(g, bl, S.rv ? rvSnap(bl) : null);
  g.cloud = bc === bl ? g.local : bc && store.db && !store.lock.save && S.rv ? genView(g, bc, rvSnap(bc)) : null;
  return g;
}
const genHead = (g, kind, extra = {}) => ({ fmt: SAVE_FMT, kind, at: g.at, base: g.base, label: g.label, key: g.key, wk: g.wk, ...extra });
// tip に書く「含んでいる claude.ai の版」: 詰めたときの版と、いままでに claude.ai に書けた版の新しいほう（同じゲームなので、あとの版は前の版を含む）
const tipBase = g => Math.max(g.base || 0, store.baseAt || 0);
// このブラウザに、自分のセーブと差分を待たずに書く。'ok' | 'same' | 'later'（組の全部から書く）| 'stale' | 'quota' | 'blocked' | 'newer'
function localSync(g) {
  if (store.lock.local) return store.lock.local;
  const t = tipRead(); if (t.err) return 'blocked';
  if ((t.o ? t.o.at : null) !== store.local.at) { markStale(t.o ? t.o.at : null); return 'stale'; }
  const v = g.local;
  if (!v.delta || store.local.fullAt !== v.base) return 'later';
  if (store.local.same && store.local.same.own === g.own && store.local.same.delta === v.delta && store.local.same.fullAt === v.base) return 'same';
  const body = `${g.own}\n${v.delta}`;
  const r = lsPut(LS2.save, genHead(g, 'save', { ...(BLOB ? { fmt: LOCAL_FMT } : {}), fullAt: v.base, enc: 'raw', n: body.length, sum: fnv(body) }), body);   // idb の形でも localStorage にすぐ書く（閉じても、その週を失わない）
  if (r !== 'ok') return r;
  if (tipPut(g.at, tipBase(g))) store.local.at = g.at;
  store.local.same = { own: g.own, delta: v.delta, fullAt: v.base };
  return 'ok';
}
// このブラウザに組の全部を縮めて書く（差分の項目は消す。前の形の写しも消す）。書く前に、このあとに新しい版を書いていないかも確かめる。
// idb の形: 中身を IndexedDB の新しい鍵（full/<g.at>）に書き終えてから、もう一度確かめて localStorage の見出しを替える。
// 1つ前の版は見出しの prev として残し、それより前の版と使わない差分の中身は blobPruneLater の片づけで消す
async function localFull(g, text, at0) {
  if (store.lock.local) return store.lock.local;
  if (store.local.quotaWk === g.wk && !g.force) return 'quota';   // 同じ週に入りきらなかった: 縮め直さない（重いので）。週が変われば試す
  if (blobState === 'wait') { await blobReady; if (store.lock.local) return store.lock.local; }   // IndexedDB を開いているところ: どちらの形か分かるまで待つ
  const B = BLOB, sl = SLOT;
  let body = text, enc = 'raw';
  if (canZip()) { try { body = B ? await gzBytes(text) : await gzText(text); enc = 'gz'; } catch (e) { body = text; enc = 'raw'; } }
  // このタブの版と tip を確かめる（縮めているあいだ・IndexedDB に書いているあいだに、このタブか別のタブが書いていないか）
  const check = () => {
    if (!g.alive()) return 'skip';
    if (store.local.at !== at0) return 'later';   // このタブがもっと新しい版を書いた（その版の保存で書く）
    const t = tipRead(); if (t.err) return 'blocked';
    if ((t.o ? t.o.at : null) !== store.local.at) { markStale(t.o ? t.o.at : null); return 'stale'; }
    return null;
  };
  let bad = check(); if (bad) return bad;
  const head = genHead(g, 'full', { enc, n: text.length, sum: fnv(text) });
  if (B) {
    const F0 = lsRead(LS2.full);
    Object.assign(head, { fmt: LOCAL_FMT, idb: 1 }); if (F0 && F0.head.at !== g.at) head.prev = F0.head.at;
    try { await B.add(blobKey(sl, 'full', g.at), body); }   // add: 同じ鍵（同じミリ秒の別のタブ）があれば書かない
    catch (e) { if (isQuota(e)) { store.local.quotaWk = g.wk; return 'quota'; } return 'error'; }
    bad = check(); if (bad) return bad;   // やめたときに書いた項目は、誰も指さないので片づけで消える
  }
  const r = lsPut(LS2.full, head, B ? '' : body);
  if (r !== 'ok') { if (r === 'quota') store.local.quotaWk = g.wk; return r; }
  store.local.fullAt = g.at; store.local.quotaWk = null; store.local.same = null;
  lsRemove(LS2.save, LS_KEY, LS_RV);   // 組の全部のほうが新しいので差分はいらない。前の形の写しは、新しい形に書けたので消す（場所をあける）
  if (B) store.local.need = true;
  if (tipPut(g.at, tipBase(g))) store.local.at = g.at;
  if (B) blobPruneLater(sl);
  return 'ok';
}
// claude.ai に書く。'ok' | 'same' | 'stale' | 'newer' | 'quota' | 'error' | 'skip'。
// 書く途中で失敗した版は覚えておき（前に書けたときからみな）、次に書くときは、目次がそのどれかでも自分の版とみる（失敗と出ても、目次だけ書けていることがある）。
// 組の全部が失敗したときは、claude.ai の差分の元を捨てる（目次だけ書けていたら、claude.ai の組の全部はもうその版。前の元からの差分を書くと読まれない）
async function cloudPut(name, g, text, extra = {}) {
  const head = genHead(g, name === CLOUD2.full ? 'full' : 'save', extra), cl = store.cloud;
  const ex = nm => [nm === CLOUD2.full ? cl.fullAt : cl.svAt, ...(cl.tried[nm] || [])];
  // 2つの目次の両方を確かめる（別の端末の進みは、差分にも組の全部にもありうる）
  const other = name === CLOUD2.full ? CLOUD2.save : CLOUD2.full, opt = { expect: ex(name), also: [{ name: other, expect: ex(other) }] };
  try {
    const r = await putBlob(store.db, store.uid, name, head, text, { ...opt, alive: g.alive });
    if (!r) return 'skip';
    if (r.newer) { store.lock.save = 'newer'; return 'newer'; }
    if (r.stale) { store.lock.save = 'stale'; return 'stale'; }
    if (name === CLOUD2.full) cl.fullAt = g.at; else cl.svAt = g.at;
    delete cl.tried[name];
    return 'ok';
  } catch (e) {
    const tr = cl.tried[name] ||= []; tr.push(g.at); if (tr.length > 50) tr.shift();
    if (name === CLOUD2.full) { store.bases.cloud = null; cl.same = null; }
    // 開き直しても「この版は自分の版」と分かるよう、tip にも書いておく（このタブの tip のときだけ）
    const t = tipRead().o; if (g.alive() && t && t.at === store.local.at) tipPut(t.at, t.base || 0);
    const code = e && e.code;
    if (code === 'quota_exceeded') { store.lock.save = 'quota'; return 'quota'; }
    return 'error';
  }
}
// 待ってから書く分（縮める・claude.ai）。版は1つずつ順に、待っているあいだに新しい版が来たら古い版は飛ばす。
// どちらかの場所が組の全部を書く版では、書ける場所はみな同じ組の全部（g.local から詰めたもの）を書き、差分の元をそろえる
// （元が場所ごとに違ったままだと、片方が書くたびに元が動き、もう片方が毎回組の全部を書くことになるため）
async function flushAsync(g, res) {
  const at0 = store.local.at, L = g.local, C = g.cloud;
  let full = null; const fullText = () => full ??= `${g.own}\n${L.rvFull()}`;
  const cOn = !!store.db && !store.lock.save && (g.force || Date.now() >= store.cloud.retry);
  const cNeed = cOn && store.cloud.fullAt !== g.at && (!C || !C.delta || C.base !== store.cloud.fullAt || C.rebase);
  const lUsable = !store.lock.local && store.local.quotaWk !== g.wk;
  // このブラウザ: 元がない・差分が大きい・差分を書けなかった（場所が足りない）・claude.ai が組の全部を書くときは、組の全部を書く
  let lFull = false;
  if (['later', 'quota'].includes(res.local) || (res.local === 'ok' && L.rebase) || (['ok', 'same'].includes(res.local) && cNeed && lUsable)) {
    const r = await localFull(g, fullText(), at0);
    if (r === 'ok') { store.bases.local = L.newBase(); res.local = 'ok'; lFull = true; }
    else if (!['ok', 'same'].includes(res.local)) res.local = r;
  }
  // claude.ai: 組の全部がこの版なら済み。claude.ai にある組の全部からの差分なら差分を、でなければ（このブラウザが組の全部を書いた版でも）組の全部を書く
  if (!g.alive()) return;
  if (!store.db) res.cloud = 'off';
  else if (store.lock.save) res.cloud = store.lock.save === 'error' ? 'locked' : store.lock.save;   // 読めなかったので書かない（毎回「失敗・もう一度」と知らせない）
  else if (Date.now() < store.cloud.retry && !g.force) res.cloud = 'later';
  else if (store.cloud.fullAt === g.at) res.cloud = 'ok';
  // 差分は、その差分の元がいま claude.ai にある組の全部のときだけ（cNeed は縮める前に決めたので、ここで確かめ直す）
  else if (!lFull && C && C.delta && !C.rebase && C.base === store.cloud.fullAt) {
    const sm = store.cloud.same;
    res.cloud = sm && sm.own === g.own && sm.delta === C.delta && sm.fullAt === C.base ? 'same' : await cloudPut(CLOUD2.save, g, `${g.own}\n${C.delta}`, { fullAt: C.base });
    if (res.cloud === 'ok') store.cloud.same = { own: g.own, delta: C.delta, fullAt: C.base };
  } else {
    res.cloud = await cloudPut(CLOUD2.full, g, fullText());
    if (res.cloud === 'ok') { store.bases.cloud = L.newBase(); store.cloud.same = null; retireCloud1(store.db, store.uid); }
  }
  if (res.cloud === 'ok' || res.cloud === 'same') {
    store.cloud.retry = 0; store.cloud.wait = 0;
    // claude.ai に書けた: このゲームはその版を含む。このタブがそのあとに書いた版（同じゲーム）も含むので、tip の含む版を上げる（別のタブの tip には触らない）
    store.baseAt = Math.max(store.baseAt || 0, g.at);
    const t = tipRead().o;
    if (g.alive() && t && t.at >= g.at && t.at === store.local.at && ((t.base || 0) < g.at || (t.tried || []).length !== triedAll().length)) tipPut(t.at, Math.max(t.base || 0, g.at));
  } else if (res.cloud === 'error') { store.cloud.wait = Math.min(300000, (store.cloud.wait || 15000) * 2); store.cloud.retry = Date.now() + store.cloud.wait; }
}
// 保存する。{ at, local, cloud }（それぞれの結果）を返す。別のタブがこのブラウザに新しく書いていたら、どこにも書かない（stale）
let flushNext = null, flushLoop = null;
async function flushSave(opt = {}) {
  if (!S) return null;
  clearTimeout(saveTimer);
  if (store.stale) { saveStatus({ local: 'stale', cloud: null }); return { local: 'stale', cloud: null }; }
  const g = packGen(); g.force = !!opt.force;
  store.dirty = false; store.wk = g.wk; store.local.mine = g.at;   // mine: このタブがこのブラウザに書こうとしている版（公開し直しの控え。hotSnap）
  const res = { at: g.at, label: g.label, local: localSync(g), cloud: null };
  if (res.local === 'stale') { saveStatus(res); return res; }
  if (flushNext) flushNext.res.cloud = 'later';   // 待っていた古い版は飛ばす（この版で書く）
  flushNext = { g, res };
  if (!flushLoop) flushLoop = runFlush();
  await flushLoop;
  return res;
}
async function runFlush() {
  await null;   // 先に flushLoop に入れてから回す
  try {
    while (flushNext) {
      const { g, res } = flushNext; flushNext = null;
      try { if (g.alive()) await flushAsync(g, res); } catch (e) { res.cloud ??= 'error'; }
      if (g.alive()) saveStatus(res);
    }
  } finally { flushLoop = null; }
}
// 保存の結果を覚えて、画面の知らせを出し直す。うまくいっていたのが失敗に変わったとき（とその逆）は、そのたびに知らせる
const LOCAL_BAD = ['quota', 'blocked', 'error', 'newer', 'idb'], CLOUD_BAD = ['quota', 'error', 'stale', 'newer'];
function saveStatus(res) {
  const was = store.st, now = Date.now();
  const lOk = res.local === 'ok' || res.local === 'same', cOk = res.cloud === 'ok' || res.cloud === 'same';
  const local = lOk ? { ok: true, t: now, label: res.label } : LOCAL_BAD.includes(res.local) || res.local === 'stale' ? { ok: false, why: res.local, t: now, okLabel: (was.local && (was.local.ok ? was.local.label : was.local.okLabel)) || null } : was.local;
  const cloud = cOk ? { ok: true, t: now, label: res.label } : CLOUD_BAD.includes(res.cloud) ? { ok: false, why: res.cloud, t: now } : res.cloud === 'off' ? null : was.cloud;
  if (lOk || cOk) store.savedAt = now;
  store.st = { local, cloud };
  if (typeof toast === 'function' && res.local !== 'stale') {
    if (local && !local.ok && (!was.local || was.local.ok || was.local.why !== local.why)) toast(`${LOCAL_MSG[local.why] || LOCAL_MSG.error}。${cOk ? 'claude.ai には保存しています' : 'セーブを書き出しておいてください'}`, 'bad');
    else if (local && local.ok && was.local && !was.local.ok) toast('このブラウザに保存できるようになりました');
    if (cloud && !cloud.ok && (!was.cloud || was.cloud.ok || was.cloud.why !== cloud.why)) toast(cloud.why === 'error' ? 'claude.ai への保存に失敗しました（このブラウザには保存しています。少しあとで、もう一度試します）' : LOCK_MSG[cloud.why], 'bad');
  }
  if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
}
// 別のタブがこのブラウザに新しい版を書いた: このタブは保存をやめ、プレイヤーに選んでもらう（saveAlertUpdate）
function markStale(at) {
  if (store.stale) return;
  store.stale = { at, t: Date.now() };
  clearTimeout(saveTimer);
  if (typeof toast === 'function') toast('別のタブでこのゲームが保存されました。このタブの進みは保存していません', 'bad');
  if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
}
// ほかのタブがこのブラウザに書いたとき（storage の知らせ）。遊んでいるゲームがあれば保存をやめ、タイトルなら出し直す
function onStorage(e) {
  if (e.key !== LS2.tip && e.key !== null) return;
  if (!S) { localState(); const slot = typeof $ === 'function' && $('#cont-slot'); if (slot) slot.innerHTML = contHtml(); return; }
  let t = null; try { t = e.newValue ? JSON.parse(e.newValue) : null; } catch (x) { t = null; }
  if ((t ? t.at : null) !== store.local.at) markStale(t ? t.at : null);
}
// 公開し直しの控えの保存の分（main.js の hot.snapshot）: まだ書いていない変更をこのブラウザにすぐ書いてから、いまの tip と、
// このページが書こうとしている版（mine。縮めて書く組の全部は、控えのあとで tip になる）を入れる
function hotSnap() { saveSync(); return { tip: store.local.at, mine: store.local.mine ?? null, stale: !!store.stale }; }
// 公開し直しで引き継いだゲーム（main.js の start。data: 前のページの控え）: 前のページで別のタブに追い越されていた、
// または前のページが知っていた版（tip）のあとに別のタブが書いていたら、このタブは保存をやめて聞く。
// 前のページが控えのあとで自分の版（mine）を書き終えたのは、別のタブではない（前の形の控えには tip がないので、今までどおり）
function hotStale(data) {
  if (!data || !data.S || !S) return;
  const moved = 'tip' in data && data.tip !== store.local.at && !(data.mine != null && data.mine === store.local.at);
  if (data.stale || moved) markStale(store.local.at);
}
// 「このタブの進みで上書きする」: いまある版を承知で上書きする（別のタブは、それを見て保存をやめる）
async function saveOverwrite() {
  store.stale = null; localState();
  if (store.lock.save === 'stale' && store.db) {
    try {
      const get = async nm => { const m = await store.db.doc(`data/users/${store.uid}/${nm}`).get(); return manAt(m.exists ? m.data() : null); };
      [store.cloud.svAt, store.cloud.fullAt] = await Promise.all([get(CLOUD2.save), get(CLOUD2.full)]);
      delete store.lock.save;
    } catch (e) { /* 読めなければ claude.ai には書かないまま */ }
  }
  return flushSave({ force: true });
}
// 「いま保存する」: 保存して、どこに書けたかの文を返す。{ ok, msg }
async function saveNow() {
  if (!S) return { ok: false, msg: '' };
  const r = await flushSave({ force: true }) || {};
  const lOk = r.local === 'ok' || r.local === 'same', cOk = r.cloud === 'ok' || r.cloud === 'same';
  if (r.local === 'stale') return { ok: false, msg: '別のタブでこのゲームが保存されたため、このタブでは保存していません' };
  const cloudTxt = !store.db ? '' : cOk ? '' : `claude.ai には保存できませんでした（${LOCK_MSG[store.lock.save] || '通信に失敗しました。少しあとで、もう一度試します'}）`;
  if (lOk) return { ok: !cloudTxt, msg: cloudTxt ? `このブラウザに保存しました。${cloudTxt}` : `保存しました（${store.db ? 'このブラウザと claude.ai' : 'このブラウザ'}）` };
  const why = LOCAL_MSG[r.local] || LOCAL_MSG.error;
  return { ok: false, msg: cOk ? `claude.ai に保存しました。このブラウザには保存できませんでした（${why}）` : `保存できませんでした（${why}）。セーブを書き出してください` };
}

// ---- どのセーブで続けるか ----
// l: このブラウザ、r: claude.ai。claude.ai の版がこのブラウザのセーブに含まれていれば（r.at ≦ l.base。同じ版も）このブラウザ。
// このブラウザのセーブに claude.ai のあとの進みがなければ claude.ai。両方に相手にない進みがあるとき（別の端末で遊んだあと、こちらでも遊んだ）は
// conflict で、両方を見せて選んでもらう（既定は claude.ai）。base のない前の形のセーブは、新しいほう
function saveChoice(l, r) {
  if (!l || !r) return { pick: l || r, conflict: false };
  if (l.at === r.at) return { pick: l, conflict: false };
  // claude.ai の版が、このブラウザが書きかけた版（失敗と返ったが目次は書けていた。tip の tried）なら、このブラウザの版はそれを含む
  if ((l.tried || []).includes(r.at)) return { pick: l, conflict: false };
  if (l.base != null) {
    if (r.at <= l.base) return { pick: l, conflict: false };
    return { pick: r, conflict: l.at > l.base };
  }
  return { pick: r.at >= l.at ? r : l, conflict: false };
}
// それぞれの場所の続きの候補（見出しだけ）。{ k, src, fmt, at, base, label, read: 中身を読む } か、新しい版の形なら { newer }。
// 新しい形と前の形の両方があって、前の形のほうが新しい（前の版のゲームが、あとから書いた）ときは両方
function localCands() {
  const out = [], F = lsRead(LS2.full), D = lsRead(LS2.save), t = tipRead().o;
  const f = F && F.head, d = D && D.head;
  if ([f, d, t].some(h => h && h.fmt > LOCAL_FMT)) out.push({ k: 'local', src: 'local', newer: true, at: Math.max(...[f, d, t].filter(Boolean).map(h => h.at)), label: (d || f || {}).label || '' });
  else if (f) {
    const h = d && d.fullAt === f.at && d.at > f.at ? d : f, base = t && t.at === h.at ? Math.max(t.base || 0, h.base || 0) : h.base || 0;
    out.push({ k: 'local', src: 'local', fmt: 2, at: h.at, base, tried: t && t.at === h.at ? t.tried || [] : [], label: h.label, read: readLocal2 });
  }
  const o = SLOT === 'jra' ? lsGet() : null;   // 前の形は中央の組だけ
  if (o && (!out.length || (!out[0].newer && o.at > out[0].at))) out.push({ k: out.length ? 'local1' : 'local', src: 'local', fmt: 1, at: o.at, base: o.base, label: o.label, read: () => readOld(o) });
  return out;
}
function remoteCands() {
  const out = [], cl = store.cloud, f = cl.full, d = cl.sv;
  if (cl.newer) out.push({ k: 'remote', src: 'remote', newer: true, at: cl.newer.at, label: cl.newer.label || '' });
  else if (f) { const h = d && d.fullAt === f.at && d.at > f.at ? d : f; out.push({ k: 'remote', src: 'remote', fmt: 2, at: h.at, label: h.label, read: readCloud2 }); }
  const o = store.remote && store.remote.data ? store.remote : null;
  if (o && (!out.length || (!out[0].newer && o.at > out[0].at))) out.push({ k: out.length ? 'remote1' : 'remote', src: 'remote', fmt: 1, at: o.at, base: o.base, label: o.label, read: () => readOld(o) });
  return out;
}
// { def: 既定の候補, list: 選べる候補（conflict のときは全部）, conflict, newer: 新しい版の形の候補 }
function saveOptions() {
  const L = localCands(), R = remoteCands(), newer = [...L, ...R].filter(c => c.newer);
  const l = L.filter(c => !c.newer), r = R.filter(c => !c.newer), ch = saveChoice(l[0] || null, r[0] || null);
  const conflict = ch.conflict || l.length > 1 || r.length > 1;
  return { def: ch.pick, list: conflict ? [...r, ...l] : ch.pick ? [ch.pick] : [], conflict, newer };
}
const remoteSave = () => remoteCands().find(c => !c.newer) || null;
const bestSave = () => saveOptions().def;

// 中身を読む: { at, own: 自分のセーブの JSON, rv: 組のライバル（restoreRivals に渡す）, full: 組の全部（差分の元の材料）,
// alt: 差分が当たらないときに使う組の全部だけの版（少し前）, note }
const split2 = s => { const i = s.indexOf('\n'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
function pairOf(src, fh, fOwn, fRv, dh, dText) {
  const full = { at: fh.at, own: fOwn, rv: { key: fh.key, wk: fh.wk, at: fh.at, data: fRv } };
  const out = { ...full, full: { at: fh.at, data: fRv }, src };
  if (dh && dText != null) { const [own, delta] = split2(dText); Object.assign(out, { at: dh.at, own, rv: { key: dh.key, wk: dh.wk, at: dh.at, data: fRv, delta }, alt: full }); }
  return out;
}
// 見出しが idb の形なら、中身は IndexedDB から（はじめに見出しと localStorage の中身を手に持つので、読んでいるあいだに移されても困らない）
async function readLocal2() {
  const sl = SLOT, F = lsRead(LS2.full), D = lsRead(LS2.save);
  if (!F) throw Object.assign(new Error('このブラウザのセーブが見つかりません'), { code: 'broken' });
  const h = F.head, [own, rv] = await lsText(h.idb ? { head: h, body: await blobGet(sl, 'full', h.at) } : F), useD = D && D.head.fullAt === h.at && D.head.at > h.at;
  let dText = null, note = null;
  // 差分が壊れていた・中身が見つからない: 組の全部（少し前の版）から。差分の中身を IndexedDB から今回は読めない（開けない・返事がない・取り消された）ときは、
  // 読み込みを失敗にする（組の全部から続けると、次の保存が差分を上書きし、差分の週が消える。差分は残すので、読み込み直せば読める）
  if (useD) {
    try { dText = (await lsText(D.head.idb ? { head: D.head, body: await blobGet(sl, 'j', D.head.at) } : D)).join('\n'); }
    catch (e) { if (D.head.idb && !(e && (e.code === 'broken' || e.code === 'missing'))) throw e; note = 'delta'; }
  }
  const out = pairOf('local', h, own, rv, dText != null ? D.head : null, dText);
  if (note) out.note = note;
  return out;
}
async function readCloud2() {
  const f = store.cloud.full, d = store.cloud.sv;
  if (!f) throw Object.assign(new Error('claude.ai のセーブが見つかりません'), { code: 'broken' });
  const [own, rv] = split2(f.data), useD = d && d.fullAt === f.at && d.at > f.at;
  return pairOf('remote', f, own, rv, useD ? d : null, useD ? d.data : null);
}
// 前の形: 自分のセーブと、組のライバルを選ぶ（oldRvPick）
async function readOld(o) {
  if (store.lsRvPending) await store.lsRvPending;
  let s; try { s = JSON.parse(o.data); } catch (e) { throw Object.assign(new Error('セーブデータを読めません'), { code: 'broken' }); }
  const wkNow = typeof s.week === 'number' && s.year ? s.year * WEEKS.length + s.week : null;
  const pick = s.rv ? null : oldRvPick(s.rvKey, o.at, wkNow);
  return { at: o.at, own: o.data, rv: pick ? pick.rv : null, src: 'old', old: pick ? { exact: pick.exact, wkOff: pick.wkOff } : null };
}

// rv: セーブファイルの中のライバル（restoreRivals）
// ゲームを入れ替えたとき（読み込み・セーブファイル・テストのゲーム）に、前のゲームから計った覚えを捨てる。血縁係数は同じ id が別の馬のことがあり、
// ライバルの上位の強さ（rotation.js の RV_BAR）・出走馬の決定の見本（entry.js）・調子は、種（S.seed）が同じでも別の時点のセーブや種のないゲームでは中身が違う
function clearGameCaches() {
  KIN.clear(); RV_BAR.clear(); sampleCache.clear(); outlookCache.clear(); COND_MEMO.clear();
  if (typeof locClear === 'function') locClear();   // 南関東の番組と週の選び（local.js）
  if (typeof tripClear === 'function') tripClear();   // 遠征の他地区の枠の申し込み（expedition.js）
}
// rv: 組のライバル（restoreRivals）。opt.rebuild: 見つからなければ作り直す（プレイヤーが決めたとき）
function migrate(rv = null, opt = {}) {
  clearGameCaches();
  migrateCodes();   // 勝負服の番号を、書いたときの表からいまの表に
  S.ui ||= {}; S.ui.tab ||= 'farm'; S.ui.bSort ||= 'match'; S.ui.bLine ||= 'all';
  // 牧場の維持費の前のセーブ: いま牧場にいる馬の分の馬房は、もう建ててあったことにする（season.js の FARM_UPKEEP）
  if (S.box == null && S.horses) { const n = farmHorses().length, U = FARM_UPKEEP; S.box = Math.max(U.box0, Math.ceil(n / U.bStep) * U.bStep); }
  S.ys ||= {}; S.lines ||= {}; S.nicks ||= {}; S.log ||= []; S.market ||= []; S.entries ||= {}; S.loc ||= {};   // S.loc: 南関東の今週の選び・天気（local.js）
  // レーティングの年の表（rating.js）。この仕組みの前のセーブは、読み込んだあとのレースから数え、その週から52週は見立てからの値も使う（S.rtFrom）
  if (!S.rt && !S.rtH) S.rtFrom ??= absWeek();
  if (!S.rt || S.rt.y !== S.year) S.rt = { y: S.year, h: {} }; S.rtH ||= [];
  // 月単位だったころのセーブ: その月の最初の週から再開する（出走登録は選び直し）
  if (S.week == null || !WEEKS[S.week]) { const i = WEEKS.findIndex(w => w.m === S.month); S.week = i >= 0 ? i : 0; S.entries = {}; }
  S.month = WEEKS[S.week].m;
  if (S.card && S.card.w !== absWeek()) delete S.card;   // ほかの週の出馬表（走らせる前のセーブから戻したときなど）
  // 月で持っていた故障（inj）を、治る週（injW）に直す
  for (const h of mine()) if (h.inj && !h.injW) { const left = h.inj - ym(); if (left > 0) h.injW = absWeek() + Math.round(left * 4.3); delete h.inj; }
  for (const h of mine()) { h.r ||= emptyRec(); h.hist ||= []; h.titles ||= []; h.f ||= []; h.fat ||= 0; if (h.real && REAL[h.id]) { h.si = REAL[h.id].si; h.da = REAL[h.id].da; h.by = REAL[h.id].by; if (REAL[h.id].g) h.g = [...REAL[h.id].g]; } }   // 買った名牝の能力も名簿にそろえる（名馬を5点上げる前のセーブ）
  // レース当日の要素を入れる前のセーブ: 乱数の種、道悪適性、収得賞金（勝ち数と重賞勝ちからのおおよそ）
  S.seed ||= 1 + Math.floor(rnd() * 2147483646);
  migrateGenetics();
  ldUnpack();   // 成績・リーディングの詰めた行を戻す
  restoreRivals(rv, opt);
  store.reconciled = reconcileRivals();   // 自分とライバルの両方にいる馬（前の形で、保存の途中で閉じたとき）は自分の馬に
  aliasSave();   // 同じ馬の2つ目の id（js/data/pedfill.js の ID_ALIAS）を指す父母を、残す id に付け替える（pedigree.js）
  // ライバルの種牡馬を種付けに使えるようにする前のセーブ: 種付け料と毛色を決める
  S.ext ||= {};
  for (const h of rvAll()) { if (h.st === 'stud' && h.fee == null) h.fee = rvFirstFee(h.r.e); if (h.st !== 'train' && !h.coat) h.coat = coatOf(H(h.si) || {}, {}); }
  // 種付け料を種牡馬リーディングで見直す前のセーブ: 2026年の種牡馬は最初の額から（S.fees が空）、自家・ライバルの種牡馬はいまの額から動かす。
  // 最初の額（fee0）は、ライバルは伝える力を決めた獲得賞金からの額、自家はいまの額。その年のリーディングは、読み込んだあとのレースから数える
  S.fees ||= {};
  for (const h of rvAll()) if (h.st === 'stud') h.fee0 ??= rvFirstFee(h.r.e);
  for (const h of byStatus('stud')) h.fee0 ??= h.fee;
  // 繁殖の伝える力を種付け料からの規則にする前のセーブ: ライバルの控え（S.ext）も同じ規則で（ライバルの世界の馬は読み込みで作り直している）
  for (const h of Object.values(S.ext)) if (h.st === 'stud' || h.st === 'mare') h.bv = rvBv(h);
  migrateSales();
  migrateDams();
  migrateRealNames();   // 型の馬の実名（名牝の型の馬を見つける。herd.js の meisinJoin。群れを作る前に）
  herdEnsure();   // 繁殖牝馬の群れのない前のセーブ: いまいるライバルの母から群れを作る（herd.js。母系のないとても古いセーブは、母系を付けてから）
  // 自家の種牡馬の産駒の通算（ライバルの世界の産駒も）を持つ前のセーブ: いまいる産駒から数えはじめる。初めて外の繁殖牝馬に付けた年は、種牡馬入りした年の次の年とみる。
  // 受胎の出産の月・流れる受胎（breeding.js の pregMake）のない前の受胎は、そのまま3月に生まれる（pregFm）
  // 通算は種牡馬入り（becomeStud）で作るので、ないのは前のセーブ。前の版は外の繁殖牝馬の種付け料を6月が終わるときに払っていた:
  // 3〜6月のセーブはまだ受け取っていないので、今年の頭数（群れの牝馬への種付けは済んだので、全部を数だけの外の牝馬として）を作り、10月に払う。
  // 7〜9月のセーブは7月に受け取り済みなので、10月には払わない（old）。7月からのセーブで今年種牡馬入りした馬は、来年を初めての種付けとみる
  if (!S.sr) {
    for (const h of byStatus('stud')) {
      h.bk0 ??= h.retY === S.year && S.month >= 7 ? S.year + 1 : Math.min(S.year, (h.retY ?? S.year - 1) + 1);
      if (S.month >= 3 && S.month <= 6) h.bk ??= { y: S.year, n: studBook(h, S.year), h: 0, c: 0 };
      else if (S.month >= 7 && S.month < FERT.check) h.bk ??= { y: S.year, n: 0, h: 0, c: 0, old: 1 };
    }
    offInit();
  }
  // 群れの現役の名牝（id が名簿の名牝）は、血統・能力・説明・値段を名牝の記録のまま（自分の馬にした名牝と同じ）
  for (const h of rvAll()) { const d = REAL[h.id]; if (d && d.stock === 'mare') Object.assign(h, { nm: d.nm, si: d.si, da: d.da, by: d.by, gy: d.by, note: d.note, price: d.price, ...(d.g ? { g: [...d.g] } : {}) }); }
  meisinMigrate();   // 現役の名牝を群れに入れる前のセーブ: 名牝の写しと名前のない母系の中の名牝を名牝の記録につなぎ、現役の名牝を群れに（herd.js）
  for (const h of mine()) {
    if (h.mud === undefined) h.mud = +clamp(0.6 * (mudOf(H(h.si) || {}) + mudOf(H(h.da) || {})) / 2 + gauss() * 0.35, -1, 1).toFixed(2);
    if (h.ca === undefined && !h.real) h.ca = caChild(H(h.si) || {}, H(h.da) || {});   // コース適性を入れる前のセーブ（走った数は数えていないので、これから見えてくる）
    if (h.r.sk === undefined) { const w = h.r.w; h.r.sk = [400, 500, 600, 900].slice(0, w).reduce((a, b) => a + b, 0) + Math.max(0, w - 4) * 1200 + h.r.gw * 1500; }
  }
  locJraMigrate();   // 地方の地元のレースの収得賞金（JRA の数え方）と認定馬を持つ前のセーブ（locjra.js）
  applyNames();   // 表示の名前を「実名で表示」の設定にそろえる
}

// セールの日程を入れる前のセーブ: 若駒と繁殖牝馬の売れ残りが次のセールまで残っていた。読み込んだ週だけは買えるようにし（前の版の上場馬として出す）、
// 次の週に黙って引き上げる（sales.js の closeSales）。繁殖牝馬セールを入れる前のセーブは、前の10月のセールを終わったセールとして置く
function migrateSales() {
  const now = absWeek();
  S.sales ||= []; S.saleLog ||= [];
  for (const h of S.market) if (h.until == null) { h.until = now; h.old = 1; }
  if (!S.mareSale) { openMareSale('js'); closeMareSale(); }
  else if (!S.mareSale.k) { S.mareSale.k = 'js'; S.mareSale.until = now; S.mareSale.old = 1; }
  S.mareRef ||= mareRefOf(S.mareSale.lots);
}

// 実名を入れる前のセーブ: 型から作った馬（ライバル・控え・買った牝馬）を、父・性・素質で型に引き当てて実名を付ける
// （id の順では引かない。世界を作り直したセーブは番号がずれ、前の型で作った世界は型が違う）。殿堂はゲームの名前で引く。
// rn が null の馬は、買ったあとに名前を付け直した牝馬（実名を付けない）
function migrateRealNames() {
  if (typeof RIVAL_SEED === 'undefined') return;
  // 型の父を実際の父に直した馬（REAL_SIRES）は、直した父でも引く
  const sig = (si, sx, g) => [si, sx, ...g].join('|'), sxOf = t => t.sx === 'G' ? 'M' : t.sx, fixSi = t => typeof REAL_SIRES === 'object' && REAL[REAL_SIRES[t.nm]] ? REAL_SIRES[t.nm] : null;
  const seeds = new Map([...RIVAL_SEED.map(t => [sig(t.si, sxOf(t), t.g), t.nm]), ...RIVAL_SEED.filter(fixSi).map(t => [sig(fixSi(t), sxOf(t), t.g), t.nm])]);
  const hs = [...rvAll(), ...Object.values(S.ext), ...mine()];
  for (const h of hs) if (h.rn === undefined && /^r\d+$/.test(h.id) && h.g) { const rn = realNameOf(seeds.get(sig(h.si, h.sx, h.g))); if (rn) { h.rn = rn; h.nm0 = h.nm; } }
  // 2028年から作り直した世界（前の版）の型の馬に、ずらす前の実際の生年（rby。名牝の型の馬を見つける。herd.js の meisinJoin。いまの rvInit は作るときに付ける）
  const seedBy = new Map(RIVAL_SEED.filter(t => realNameOf(t.nm)).map(t => [realNameOf(t.nm), t.by]));
  for (const h of hs) if (h.rn && h.rby === undefined && /^r\d+$/.test(h.id) && seedBy.has(h.rn) && seedBy.get(h.rn) !== h.by) h.rby = seedBy.get(h.rn);
  const byNm = new Map(hs.filter(h => h.rn).map(h => [h.nm0, h.rn]));
  for (const e of S.rv.hall) if (!e[6] && byNm.has(e[0])) e[6] = byNm.get(e[0]);
}

// 名前のない母系を入れる前のセーブ: 母が名簿にいない馬（ライバル・セールの上場馬・若駒セールの馬・それを買った自分の馬）に母系を付ける。
// 若駒セールの馬の母（名前と父）はそのまま母にする。ライバルの控え（S.ext）は、世界に同じ馬がいれば同じ母系を写す。現役のライバルには毛色も
function migrateDams() {
  const used = rvNames();
  for (const h of rvAll()) { ensureDam(h, used, null, true); h.coat ||= coatOf(H(h.si) || {}, {}); }
  for (const h of Object.values(S.ext || {})) { const v = rvGet(h.id); if (v && v.dam && !h.dam) { h.dam = JSON.parse(JSON.stringify(v.dam)); h.da = v.da; h.dmig = v.dmig; } else ensureDam(h, used, null, true); }
  for (const h of [...mine(), ...S.market, ...saleLots(), ...(S.mareSale && S.mareSale.closed ? S.mareSale.lots : [])]) ensureDam(h, used, null, true);
}

// 遺伝の仕組みを新しくする前のセーブ: 見えている値（素質・見立て・距離）は変えず、隠れた値だけを足す。
// 伝える力は、走った素質から相性などの分を外し、両親の伝える力との間に寄せて推す（親から順に）
const B_MIG = 0.198;
function migrateGenetics() {
  if (S.gv >= 2) return;
  const hs = [...mine(), ...S.market].filter(h => !h.real && h.g && !h.bv).sort((a, b) => a.by - b.by || +String(a.id).slice(1) - +String(b.id).slice(1));
  for (const h of hs) {
    const s = H(h.si), d = H(h.da), pv = s && d ? preview(s.id, d.id) : { bonus: {}, miracle: false, F: 0 };
    const Fb = (inbreedOf(s) + inbreedOf(d)) / 2, z0 = gauss(), bs = bvOf(s), bd = bvOf(d);
    const sd = Math.sqrt(0.5 * GEN.sA * GEN.sA * (1 - Fb) * (1 - B_MIG));
    h.bv = STATS.map((k, i) => {
      const P = h.g[i] - (pv.bonus[k] || 0) - (pv.miracle ? 2 : 0) + 30 * pv.F, PA = (bs[i] + bd[i]) / 2;
      return r1(PA + B_MIG * (P - GEN.mu - PA) + sd * (Math.sqrt(GEN.rhoA) * z0 + Math.sqrt(1 - GEN.rhoA) * gauss()));
    });
    h.dg = distType(h.d); h.bvd = Math.round(0.4 * (h.d - GEN.dBase[h.dg]));
    if (h.sx === 'F' && h.mat === undefined) h.mat = r1(gauss() * GEN.sM);
    h.xp = h.r ? h.r.n + 0.5 * h.r.gw + 0.5 * h.r.g1 : 0;
    h.devDone = true;   // 旧式で生まれた馬は素質が確定済み
  }
  S.gv = 2;
}

// 続きから。which: 候補の k（'local' | 'remote' | 'local1' | 'remote1'。両方に進みがあって選んでもらったとき）。省くと既定のほう。
// opt.rebuild: 組のライバルが見つからないとき、作り直して続ける（プレイヤーが決めたとき）。
// 読めなかった・直す途中で失敗したときは、もとのまま（タイトル）にして、理由と戻し方を見せる（modal.js の showLoadFail）。true / false
async function loadSave(which, opt = {}) {
  if (store.loading) return false;
  const o = saveOptions(), c = which ? o.list.find(x => x.k === which) || [...localCands(), ...remoteCands()].find(x => x.k === which) : o.def;
  if (!c || c.newer) return false;
  // 押したときに見せていた claude.ai のセーブ（両方を見せて選んでもらったときだけ。読んでいるあいだに読み終えた claude.ai の版は、見せていない）
  const shown = which && o.conflict ? o.list.find(x => x.src === 'remote') || null : null;
  store.loading = true;
  const keep = { S, loadedAt: store.loadedAt, baseAt: store.baseAt, bases: store.bases, dirty: store.dirty };
  // 読みはじめたときの、このブラウザの版（読んでいるあいだに別のタブが書いたら、読み終えてからこのタブを止める）
  const lat = store.local.at, lfull = store.local.fullAt;
  let step = 'read';
  try {
    const p = await c.read();
    step = 'parse'; S = JSON.parse(p.own);
    store.loadedAt = p.at;
    // このゲームが含んでいる claude.ai の版。claude.ai から読んだらその版。このブラウザのを選んだときは、その base
    // （両方を見せて選んでもらったときは、見せた claude.ai の版を承知で上書きするので、その at）
    store.baseAt = c.src === 'remote' ? p.at : shown ? shown.at : c.base ?? p.at;
    step = 'migrate';
    try { migrate(p.rv, opt); }
    catch (e) {
      if (!e || e.code !== 'delta' || !p.alt) throw e;
      // 差分が元に合わない: 組の全部（少し前の版）から続ける
      S = JSON.parse(p.alt.own); p.note = 'delta'; store.loadedAt = p.alt.at;
      migrate(p.alt.rv, opt);
    }
    // 押したときはまだ claude.ai を読み終えていなくて、読んでいるあいだに読み終え、そこにこのセーブの含まない新しい版があった:
    // claude.ai には書かない（このブラウザのセーブは base のまま残るので、次に開いたときに両方を見せて選んでもらえる）
    const r2 = remoteSave();
    if (store.db && c.src !== 'remote' && !store.lock.save && r2 && r2.at > (store.baseAt || 0)) store.lock.save = 'stale';   // 知らせは画面の上（saveAlertUpdate）
    // 読んでいるあいだに別のタブがこのブラウザに新しい版を書いた: 読んだのはその前の版なので、このタブは保存をやめて聞く
    if (store.local.at !== lat) { const now = store.local.at; store.local.at = lat; store.local.fullAt = lfull; markStale(now); }
    // 差分の元: 読んだ組の全部（このゲームの表と同じとき）。その組の全部がいまある場所（このブラウザ・claude.ai）の元にする
    basesReset();
    const b = p.full ? baseOf(rvDocParse(p.full.data), p.full.at, p.full.data.length) : null;
    if (b && store.local.fullAt === p.full.at && p.src !== 'old') store.bases.local = b;
    if (b && store.cloud.fullAt === p.full.at && p.src !== 'old') store.bases.cloud = b;
    store.wk = null;
    KIN.clear(); ensureEntries(); render(); if (!scrollToWeek()) window.scrollTo(0, 0);
    loadNotes(p);
    if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
    return true;
  } catch (e) {
    S = keep.S; store.loadedAt = keep.loadedAt; store.baseAt = keep.baseAt; store.bases = keep.bases; store.dirty = keep.dirty; KIN.clear();
    if (!S) render();
    if (typeof showLoadFail === 'function') showLoadFail(c, e, step); else if (typeof toast === 'function') toast('セーブデータを読み込めませんでした', 'bad');
    return false;
  } finally { store.loading = false; }
}
// 読み込んだあとの知らせ（黙って直さない）
function loadNotes(p) {
  const n = [];
  if (p.note === 'delta') n.push('いちばん新しい保存の一部が壊れていたため、その前に保存した版から続けます');
  if (p.old && !p.old.exact) n.push(`このセーブと同じときのライバルの写しがなかったため、${p.old.wkOff ? `${Math.abs(p.old.wkOff)}週${p.old.wkOff > 0 ? '前' : 'あと'}の` : 'いちばん近い'}写しを使いました`);
  if (store.reconciled) n.push(`自分の馬とライバルの世界の両方にいた${store.reconciled}頭を、自分の馬にそろえました`);
  if (n.length && typeof toast === 'function') toast(n.join('。'), 'bad');
}

// やり直す: 予約した保存を取り消し、書いている途中の保存も止めて（gen）、このブラウザと claude.ai のセーブを空にする。
// 読めなかったときの書き込み止め（lock）があっても、プレイヤーがはっきり消すと決めたので空にする。消したセーブの中身も消す。
// このブラウザの IndexedDB の項目は、localStorage の見出しを消してから消す（途中で閉じても、残るのは誰も指さない項目で、あとの片づけで消える）
async function resetGame() {
  const cut = nextAt(), sl = SLOT;   // やり直したときの版（これより後に始めたゲームの項目は消さない）
  clearTimeout(saveTimer); store.gen++;
  S = null; KIN.clear();
  lsRemove(LS2.save, LS2.full, LS2.tip, ...(SLOT === 'jra' ? [LS_KEY, LS_RV] : []));   // 前の形は中央の組だけ
  Object.assign(store.local, { at: null, fullAt: null, quotaWk: null, same: null, mine: null, need: false });
  if (store.lock.local === 'idb') delete store.lock.local;   // 消したので、守るセーブはもうない
  const bc = blobClear(sl, cut);
  store.remote = null; store.remoteRv = null; store.localRv = null; store.cloud.sv = store.cloud.full = null; store.cloud.same = null;
  store.baseAt = 0; basesReset(); store.stale = null; store.st = { local: null, cloud: null }; store.wk = null; store.cloud.tried = {};
  if (store.db) await clearCloudSave(store.db, store.uid);
  else if (!store.ready) store.resetPending = true;   // claude.ai をまだ読み終えていない: 読み終えたら消す（initStore）
  if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
  render(); window.scrollTo(0, 0);
  await bc;
}
// claude.ai のセーブを空にして、中身も消す。消したので、次のゲームは claude.ai に書いてよい（ライバルも新しい世界になる）
async function clearCloudSave(db, uid) {
  // 読んであった claude.ai の中身も捨てる（消せなかったときも、消すと決めたセーブをタイトルに出さない）
  store.cloud.sv = store.cloud.full = null; store.remote = null; store.remoteRv = null; store.cloud.same = null; store.cloud.tried = {};
  store.bases.cloud = null;
  try {
    for (const name of [CLOUD2.save, CLOUD2.full]) {
      const base = `data/users/${uid}/${name}`, m = await db.doc(base).get(), d = m.exists ? m.data() : null;
      if (d && d.fmt > SAVE_FMT) continue;   // 新しい版の形のセーブは消さない
      await db.doc(base).set({ v: 4, fmt: SAVE_FMT, at: Date.now() });
      const n = Math.max(d && d.n || 0, d && d.prev && d.prev.n || 0);
      for (const s of ['a', 'b']) for (let i = 0; i < n; i++) db.doc(`${base}.${s}.${i}`).delete().catch(() => {});
    }
    store.cloud.svAt = store.cloud.fullAt = null; store.cloud.retired = false;
    await retireCloud1(db, uid);
    store.lock = {}; store.remote = null; store.remoteRv = null; delete store.cloud.newer;
  } catch (e) { toast('claude.ai のセーブを消せませんでした（このブラウザのセーブは消えています）', 'bad'); }
}
// 前の形の claude.ai のセーブ（save・rivals）を、新しい形に書けたあとで片づける（目次を「移した」印にし、中身の文書を消す。文書の数を減らす）。
// 前の版のゲームは、この印を「セーブなし」と読む
async function retireCloud1(db, uid) {
  if (SLOT !== 'jra') return;   // 前の形（save・rivals）は中央の組のもの。地方の組では片づけない
  if (store.cloud.retired) return; store.cloud.retired = true;
  for (const name of CLOUD1) {
    const base = `data/users/${uid}/${name}`;
    try {
      const m = await db.doc(base).get(), d = m.exists ? m.data() : null;
      if (!d || d.moved) continue;
      await db.doc(base).set({ v: 9, fmt: SAVE_FMT, moved: name === 'save' ? CLOUD2.save : CLOUD2.full, at: Date.now() });
      if (d.v === 3) for (const c of [d, d.prev].filter(Boolean)) await delVer(db, base, c.ver, c.n);
    } catch (e) { store.cloud.retired = false; }
  }
  store.remote = null; store.remoteRv = null;
}

// 最後に遊んだ組（タイトルを出す前。main.js の start）。公開し直しで戻ったゲームはその組
function slotInit(s) {
  if (s) { slotSet(slotOf(s)); return; }
  try { if (localStorage.getItem(LS_SLOT) === 'nar') slotSet('nar'); } catch (e) { /* storage unavailable */ }
}
async function initStore() {
  blobReady = blobInit();   // IndexedDB を開く（待たない。見出しは localStorage にあるので、タイトルはすぐ出せる。中身を読む・書くときだけ待つ）
  localState();
  store.lsRvPending = lsRvRead();   // 前の形のライバルのこのブラウザの写し（縮めてあれば戻す）
  try { window.addEventListener('storage', onStorage); } catch (e) { /* 知らせのない環境 */ }
  try {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    downloadsCap();   // 書き出しの力は、押したときに待たないよう先に聞いておく
    deskCheck();   // デスクトップのアプリにできるか（Claude のデスクトップアプリの中の claude.ai だけ）
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const uid = await user.id(); if (!uid) return;
    store.conn = { db, uid };   // 読み終える前に組を替えても、新しい組を読めるように（slotSwitch）
    await storeRead(db, uid);
  } catch (e) { store.db = null; }
  finally { store.ready = true; }
}
// 組を替える（タイトルで中央と地方を切り替えたとき・別の組のゲームを始めた・読み込んだとき）: 書きかけの保存を捨て、その組のこのブラウザの版を読み、
// claude.ai の版を読み直す（読み終えるまで claude.ai には書かない）。替えたら true
function slotSwitch(sl) {
  if (!SLOTS[sl] || sl === SLOT) return false;
  store.slotGen = (store.slotGen || 0) + 1;
  clearTimeout(saveTimer); store.gen++;
  const c = store.conn || { db: store.db, uid: store.uid }, db = c.db, uid = c.uid;
  slotSet(sl);
  Object.assign(store, { db: null, lock: {}, ready: false, resetPending: false, loadedAt: 0, baseAt: 0, remote: null, remoteRv: null, stale: null, st: { local: null, cloud: null }, wk: null, dirty: false });
  store.cloud = { sv: null, full: null, svAt: null, fullAt: null, retry: 0, wait: 0, retired: false, same: null, tried: {} };
  store.local = { at: null, fullAt: null, quotaWk: null, same: null, okLabel: null };
  basesReset(); localState();
  (async () => { try { if (db && uid) await storeRead(db, uid); } catch (e) { store.db = null; } finally { store.ready = true; if (!S) { const s = $('#cont-slot'); if (s) s.innerHTML = contHtml(); } } })();
  return true;
}
// claude.ai のいまの組のセーブを読む（initStore と slotSwitch）
async function storeRead(db, uid) {
  const gen = store.slotGen || 0;   // 読むあいだに組を替えたら（slotSwitch が slotGen を進める）、前の組の読みは捨てる
  {
    // 読めなかったとき（通信の失敗は少し待って1回だけ読み直す。中身がそろわない・この端末では戻せない形・新しい版の形）は、その回は書かない
    // （読めていない新しいセーブを上書きしないため）。自分のセーブとライバルは組なので、どれか1つでも読めなければ claude.ai には書かない。
    // 読み終えてから書けるようにする（読む前に保存が走って、まだ知らない版を上書きしないため）
    const lock = {}, read = async name => {
      for (let k = 0; ; k++) {
        try { const o = await getBlob(db, uid, name); if (o && o.unreadable) { lock[name] = o.why; return o; } return o; }
        catch (e) { if (k) { lock[name] = 'error'; return null; } await new Promise(r => setTimeout(r, 300 + Math.random() * 400)); }
      }
    };
    const old = SLOT === 'jra';   // 前の形は中央の組だけ
    const [s2, f2, s1, r1] = await Promise.all([read(CLOUD2.save), read(CLOUD2.full), old ? read('save') : null, old ? read('rivals') : null]);
    if (gen !== (store.slotGen || 0)) return;
    const ok = o => o && !o.unreadable && o.data ? o : null;
    store.cloud.sv = ok(s2); store.cloud.full = ok(f2);
    store.cloud.svAt = s2 ? s2.man ?? null : null; store.cloud.fullAt = f2 ? f2.man ?? null : null;
    const nw = [s2, f2].find(o => o && o.unreadable && o.why === 'newer'); if (nw) store.cloud.newer = nw;
    if (ok(s1)) store.remote = s1;
    if (ok(r1)) store.remoteRv = r1;
    let why = null;
    if (store.resetPending) { store.resetPending = false; await clearCloudSave(db, uid); }   // 読み終える前にやり直していた
    else {
      // 読み終える前に「続きから」や新しいゲームを始めていて、claude.ai にこのゲームの含んでいない新しい版があるとき: 上書きしない。
      // このブラウザのセーブには base が残るので、次に開いたときは両方を見せて選んでもらえる（saveChoice）
      const rb = remoteSave(); if (S && rb && rb.at > (store.baseAt || 0)) lock.save = 'stale';
      const vals = Object.values(lock); why = vals.includes('newer') ? 'newer' : vals.includes('zip') ? 'zip' : vals[0];
      if (why) { store.lock.save = why; toast(LOCK_MSG[why], 'bad'); }
    }
    store.db = db; store.uid = uid;
    if (!why) cleanPending(db, uid).catch(() => {});
    if (!S) { const slot = $('#cont-slot'); if (slot) slot.innerHTML = contHtml(); }
    else if (S.ui.tab === 'lineage') render();
    if (typeof saveAlertUpdate === 'function') saveAlertUpdate();
  }
}

// ---- セーブファイル（手元に書き出す控え。ブラウザのデータを消したときや、claude.ai に保存できなかったときに、ここから戻す）----
// 1つの JSON に、自分のセーブとライバルを組で入れる（ライバルの key がセーブの rvKey、saveAt がセーブの at）。
// 中身はそれぞれ gzip で縮めて base64 にする（縮められないブラウザでは、そのままの文字）。中身の長さと FNV-1a の値で、壊れていないか確かめる
//   { app: 'hizume-keifu', v: 1, fmt, at: 書き出した時刻, label, farm, year, week,
//     save: { ...見出し（v・fmt・at・base・label）, rvKey, enc: 'gz' | 'raw', n: 中身の文字数, sum, d }, rivals: { ...見出し（v・at・saveAt・wk・key）, enc, n, sum, d } | null }
// claude.ai のページで保存できる拡張子に .hzk はないので .json にする
const FILE_APP = 'hizume-keifu', FILE_V = 1;
const FILE_ERR = {
  json: 'ひづめの系譜のセーブファイルではありません（JSON として読めません）',
  app: 'ひづめの系譜のセーブファイルではありません',
  newer: 'このゲームより新しい版で書き出したファイルです。ページを読み込み直してから、もう一度読み込んでください',
  zip: 'このブラウザでは、縮めたセーブファイルを戻せません（新しいブラウザで読み込んでください）',
  broken: 'ファイルが壊れています（途中で切れているか、中身が書き換わっています）',
  pair: 'ファイルの中の、自分のセーブとライバルの組が合いません',
};
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16); };
async function filePart(o, zip) { const { data, ...head } = o; return { ...head, enc: zip ? 'gz' : 'raw', n: data.length, sum: fnv(data), d: zip ? await gzText(data) : data }; }
// 書き出す中身を作る: { name, text }。セーブとライバルは、はじめに（待つ前に）まとめて詰めるので、同じときのもの。opt.zip: 縮めるか（テスト用）
async function packFile(opt = {}) {
  const zip = opt.zip ?? canZip(), p = packSave(), pr = packRivals(p.at);
  const name = `hizume_${S.farm.replace(/[\\/:*?"<>|.\s]+/g, '_')}_${S.year}年${weekLabel()}.json`;
  const head = { app: FILE_APP, v: FILE_V, fmt: SAVE_FMT, at: Date.now(), label: p.label, farm: S.farm, year: S.year, week: S.week };
  const file = { ...head, save: await filePart({ ...p, rvKey: pr ? pr.key : null }, zip), rivals: pr ? await filePart(pr, zip) : null };
  return { name, text: JSON.stringify(file) };
}
// 1つの切れを戻す: { ...見出し, data }。この端末では戻せない形なら 'zip'、壊れていれば null
async function unFilePart(c, unzip) {
  if (!c || typeof c !== 'object' || typeof c.d !== 'string') return null;
  if (c.enc === 'gz' && !unzip) return 'zip';
  let data; try { data = c.enc === 'gz' ? await gunzipText(c.d) : c.enc === 'b64' ? new TextDecoder().decode(u8of(c.d)) : c.d; } catch (e) { return null; }
  if (data.length !== c.n || fnv(data) !== c.sum) return null;
  const { enc, n, sum, d, ...head } = c; return { ...head, data };
}
// ファイルを読んで確かめる（いまのゲームには触らない）。{ ok: true, file, sv, rv, nRv } か { ok: false, why }（FILE_ERR の鍵）。
// sv・rv は packSave・packRivals と同じ形（{ ...見出し, data }）。opt.unzip: 戻せるか（テスト用）
async function readFile(text, opt = {}) {
  // 書き出したファイルは見出しの app から始まる。そう始まるのに読めなければ、途中で切れたもの
  let f; try { f = JSON.parse(text); } catch (e) { return { ok: false, why: text.startsWith(`{"app":"${FILE_APP}"`) ? 'broken' : 'json' }; }
  if (!f || typeof f !== 'object' || f.app !== FILE_APP || typeof f.v !== 'number') return { ok: false, why: 'app' };
  if (f.v > FILE_V || f.fmt > SAVE_FMT) return { ok: false, why: 'newer' };
  const unzip = opt.unzip ?? typeof DecompressionStream === 'function';
  const sv = await unFilePart(f.save, unzip), rv = f.rivals ? await unFilePart(f.rivals, unzip) : null;
  if (sv === 'zip' || rv === 'zip') return { ok: false, why: 'zip' };
  if (!sv || (f.rivals && !rv)) return { ok: false, why: 'broken' };
  let s, r = null;
  try { s = JSON.parse(sv.data); if (rv) r = JSON.parse(rv.data); } catch (e) { return { ok: false, why: 'broken' }; }
  if (!s || typeof s !== 'object' || !s.horses || typeof s.horses !== 'object' || !s.farm || !(s.year > 0)) return { ok: false, why: 'broken' };
  // 組: ライバルは、このセーブと同じときに書いた、同じ世界のもの。ライバルの世界のないセーブは、ライバルなし
  if (s.rvKey ? !rv || rv.key !== s.rvKey || sv.rvKey !== s.rvKey || !r || r.key !== s.rvKey || rv.saveAt !== sv.at : !!rv) return { ok: false, why: 'pair' };
  return { ok: true, file: f, sv, rv, nRv: r ? (r.rows || Object.keys(r.list || {})).length : 0 };
}
// 読んだファイルで、いまのゲームを置き換える（「続きから」と同じ道。migrate でライバルを組で戻し、前の版のセーブも直す）。
// 新しいゲームを始めるときと同じく、見えているこのブラウザと claude.ai のセーブを承知で置き換えるので、その版を含むとみなす（次の保存で上書きする）。
// claude.ai をまだ読み終えていなくて、そこに見ていない新しい版があれば、上書きしない（initStore）。直す途中で失敗したら、もとのゲームに戻して false
function applyFile(rf) {
  const keep = { S, loadedAt: store.loadedAt, baseAt: store.baseAt, bases: store.bases, dirty: store.dirty };
  try {
    S = JSON.parse(rf.sv.data);
    if (slotSwitch(slotOf(S))) keep.slot = true;   // 地方の始め方のファイルは地方の組に（中央は中央の組に）
    store.loadedAt = rf.sv.at;
    store.baseAt = Math.max((bestSave() || {}).at || 0, store.ready && remoteSave() ? remoteSave().at : 0);
    migrate(rf.rv); KIN.clear(); ensureEntries();
    basesReset(); store.wk = null;   // ファイルのライバルはどこにも書いていないので、次の保存で組の全部を書く
    return true;
  } catch (e) {
    S = keep.S; if (keep.slot) slotSwitch(slotOf(keep.S));   // 組を替えていたら戻す（替えると store を空にするので、そのあとで戻す）
    store.loadedAt = keep.loadedAt; store.baseAt = keep.baseAt; store.bases = keep.bases; store.dirty = keep.dirty; KIN.clear(); return false;
  }
}
// 読めなかったセーブの中身を、そのままファイルに書き出す（直すための控え。読めなくても消さずに残す）。c: 候補（saveOptions）
async function exportRaw(c) {
  const items = {};
  if (c.src === 'local') {
    const sl = SLOT;
    for (const k of [LS2.full, LS2.save, LS2.tip, LS_KEY, LS_RV]) { try { const v = localStorage.getItem(k); if (v != null) items[k] = v; } catch (e) { /* 読めない */ } }
    // idb の形: その組の IndexedDB の項目も入れる（鍵は 'idb:<鍵>'。縮めたバイトは { b64 }）
    try {
      if (blobState === 'wait') await blobReady;
      if (BLOB) for (const k of await BLOB.keys(sl + '/')) { const v = await BLOB.get(k); if (v != null) items['idb:' + k] = typeof v === 'string' ? v : { b64: b64of(v) }; }
    } catch (e) { /* 読めない（localStorage の分だけ書き出す） */ }
  } else { const cl = store.cloud; for (const [k, o] of [[CLOUD2.full, cl.full], [CLOUD2.save, cl.sv], ['save', store.remote], ['rivals', store.remoteRv]]) if (o) items[k] = o; }
  const name = `hizume_読めなかったセーブ_${new Date().toISOString().slice(0, 10)}.json`;
  return saveDownload(name, JSON.stringify({ app: FILE_APP, kind: 'raw', fmt: SAVE_FMT, at: Date.now(), src: c.src, label: c.label || '', items }));
}

// 手元に保存する。claude.ai のページでは downloads の力（見る人が確かめてから保存する。断られることもある）、ほかではふつうのダウンロード。
// { ok: true } か { ok: false, code }（downloads の失敗の code。claude.ai のページなのに力がないときは 'unavailable'）
let dlCap = null;
const downloadsCap = () => dlCap ||= window.claude && typeof window.claude.use === 'function' ? Promise.resolve().then(() => window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
// デスクトップのアプリにする（Claude のデスクトップアプリで開いた claude.ai のページだけ。公開のときに artifact へ desktop の力を宣言してあること）。
// deskApp: { d, state: 'available' | 'installed' | 'unavailable' } か null（ブラウザの claude.ai・ログインしていない・ホーム画面の版）。「セーブ」の画面が見る
let deskApp = null;
async function deskCheck() {
  try {
    const d = await window.claude.use('desktop');
    const st = d && d.install && typeof d.install.state === 'function' ? await d.install.state() : null;
    deskApp = st ? { d, state: st } : null;
  } catch (e) { deskApp = null; }
}
// 押したとき（クリックのうちに request を呼ぶ。その前に待たない）。'installed' | 'cancelled' | 'unavailable' | 'failed'
function deskInstall() {
  if (!deskApp || deskApp.state !== 'available') return Promise.resolve('unavailable');
  let p; try { p = Promise.resolve(deskApp.d.install.request()); } catch (e) { return Promise.resolve('failed'); }
  return p.then(r => { if (r === 'installed') deskApp.state = 'installed'; return r || 'failed'; }, () => 'failed');
}
async function saveDownload(name, text) {
  const blob = new Blob([text], { type: 'application/json' }), dl = await downloadsCap();
  if (dl) { try { await dl.save({ filename: name, data: blob }); return { ok: true }; } catch (e) { return { ok: false, code: (e && e.code) || 'unavailable' }; } }
  if (window.claude && typeof window.claude.use === 'function') return { ok: false, code: 'unavailable' };   // 枠の中ではリンクから保存できない
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { ok: true };
}
