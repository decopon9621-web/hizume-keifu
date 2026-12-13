// 画面の部品（勝負服、バッジ、血統表、能力バー、トースト）
'use strict';

let silkUid = 0;

// 戦績の着順（競走中止は「中止」）
const posText = p => p === '中止' ? '中止' : `${p}着`;

function silkSvg(sk, size = 28) {
  const c1 = SILK_COLORS[sk.c1][1], c2 = SILK_COLORS[sk.c2][1], id = 'sk' + (silkUid++);
  const body = 'M10 4 L14 2 Q17 4.5 20 2 L24 4 L31 11 L27 16 L24 13 L24 28 L10 28 L10 13 L7 16 L3 11 Z';
  let pat = '';
  switch (sk.p) {
    case 1: pat = `<rect x="0" y="14" width="34" height="4.5" fill="${c2}"/>`; break;
    case 2: pat = [11.5, 15.5, 19.5].map(x => `<rect x="${x}" y="0" width="2.2" height="30" fill="${c2}"/>`).join(''); break;
    case 3: pat = `<path d="M9 5 L14 3 L26 27 L21 29 Z" fill="${c2}"/>`; break;
    case 4: pat = `<path d="M10 13 L17 19 L24 13 L24 17.5 L17 23.5 L10 17.5 Z" fill="${c2}"/>`; break;
    case 5: pat = [[14, 10], [20, 10], [17, 15.5], [14, 21.5], [20, 21.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${c2}"/>`).join(''); break;
  }
  const sleeves = `<path d="M3 11 L10 4 L10 13 L7 16 Z M31 11 L24 4 L24 13 L27 16 Z" fill="${sk.p === 0 ? c2 : c1}"/>`;
  return `<svg class="silk" width="${size}" height="${Math.round(size * 30 / 34)}" viewBox="0 0 34 30" aria-hidden="true"><defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs><path d="${body}" fill="${c1}"/><g clip-path="url(#${id})">${pat}${sleeves}</g><path d="${body}" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1"/></svg>`;
}

// 格の札。レース（p）か、成績に残した格の文字（「G1」「海外G1」「JpnI」、古いセーブの「海外」）を受け取る
const gradeBadge = x => {
  if (x === 'SI' || x === 'SII' || x === 'SIII' || x === 'H1' || x === 'H2' || x === 'H3') return `<span class="gr gs">${x}</span>`;   // 戦績の表の地方の重賞（hist の格。南関東の S、門別の H）
  if (typeof x === 'string' && TRIP_GRADE[x]) return `<span class="gr gs">${esc(x)}</span>`;   // ほかの地区の地方の重賞の格（遠征。expedition.js）
  if (x && typeof x === 'object' && x.trip) return `<span class="gr gs">${esc(x.sg)}</span>`;
  if (x && typeof x === 'object' && x.loc) {   // 地方の地元のレース（重賞・格）。門別の種類は m で始まる（m2n 新馬・m2a と m2m 未勝利・mC4 など）
    const k = (x.lk || '').replace(/^m(?=[23ABC])/, '');
    return x.sg ? `<span class="gr gs">${esc(x.sg)}</span>` : `<span class="gr gc">${esc(k === '2n' ? '新馬' : k === '2a' || k === '2m' || k === '3m' ? '未勝利' : /^[23]/.test(k) ? x.age + '歳' : k.replace(/s$/, ''))}</span>`;
  }
  const t = x && typeof x === 'object' ? (x.g ? gradeText(x) : '') : x === '海外' ? '海外G1' : x ? gradeLabel(x) : '';
  if (!t) return `<span class="gr gc">${x && typeof x === 'object' && x.cls === 'op' ? 'OP' : '条件'}</span>`;   // オープン特別は「OP」
  const cls = t.startsWith('海外') ? 'gx' : /^(G1|JpnI)$/.test(t) ? 'g1' : /^(G2|JpnII)$/.test(t) ? 'g2' : /^(G3|JpnIII)$/.test(t) ? 'g3' : t === 'L' ? 'gl' : 'gx';
  return `<span class="gr ${cls}">${t}</span>`;
};

// 戦績の行の競馬場。古い行（19番目がない）は、その月に同じ名前のレースが1つの場だけなら、番組から
function histVenue(e) {
  if (e[19]) return e[19];
  const vs = new Set(PROGRAM.filter(q => q.nm === e[2] && q.m === e[1]).map(q => q.venue));
  return vs.size === 1 ? [...vs][0] : '';
}
// タイム指数と判定（chip）。指数のない行（古い戦績・中止）は —
const TI_CLS = { 優秀: 'gold', 速い: 'turf', 平凡: '', 遅い: 'bad' };
const tiCell = (ti, std) => ti == null ? '—' : `${ti}${std != null ? ` <span class="chip ${TI_CLS[tiJudge(ti, std)]}">${tiJudge(ti, std)}</span>` : ''}`;

const recStr = h => `${h.r.w}-${h.r.p2}-${h.r.p3}-${h.r.n - h.r.w - h.r.p2 - h.r.p3}`;

const sexAge = h => { const a = ageOf(h); return `${h.sx === 'M' ? (h.gel ? 'セ' : '牡') : '牝'}${a <= 0 ? '・当歳' : a}`; };

const fatBar = (h, lbl) => `<span class="fat ${h.fat >= 50 ? 'hi' : ''}" title="疲労 ${h.fat}"><i style="width:${h.fat}%"></i></span>${lbl ? `<span class="small muted">疲労 ${h.fat}</span>` : ''}`;
// 調子（厩舎の見立て。5段階の矢印）と、最近の週の流れ（古い順）。レースの週の追い切り評価
const condChip = (h, w) => { const c = condMark(h, w); return `<span class="cond c${c.i}" title="調子（厩舎の見立て）">${c.ar} ${c.nm}</span>`; };
const condTrend = (h, n = 8) => { const now = absWeek(); return Array.from({ length: n }, (_, i) => { const c = condMark(h, now - n + 1 + i); return `<span class="cond c${c.i}" title="${n - 1 - i ? `${n - 1 - i}週前` : '今週'} ${c.nm}">${c.ar}</span>`; }).join(''); };
const workChip = h => { const g = workGrade(h); return `<span class="chip ${g === 'A' ? 'turf' : g === 'D' ? 'warn' : ''}" title="最終追い切りの評価（A〜D。厩舎の見立てで、外れることもある）">追い切り ${g}</span>`; };

const coatDot = h => `<span class="coat" style="--coat:${COAT_HEX[coatBase(h.coat)] || COAT_HEX['鹿毛']}" title="${esc(h.coat || '鹿毛')}"></span>`;

const factorChips = h => (h.f || []).map(f => `<span class="chip gold">${FACT_JP[f]}因子</span>`).join('');

function toast(msg, kind) {
  const el = document.createElement('div'); el.className = 't' + (kind === 'bad' ? ' bad' : ''); el.textContent = msg;
  $('#toast').appendChild(el); setTimeout(() => el.remove(), 3600);
}

// 血統表の「系統で色分け」。<html> の class（pedc）で切り替えるので描き直さない。見る人ごとに localStorage に覚える（使えないときは今回だけ）
const PEDC_KEY = 'hizume-keifu-pedcolor';
const pedColorOn = () => document.documentElement.classList.contains('pedc');
function setPedColor(on) {
  document.documentElement.classList.toggle('pedc', on);
  document.querySelectorAll('[data-a=pedcolor]').forEach(b => b.setAttribute('aria-pressed', on));
  try { localStorage.setItem(PEDC_KEY, on ? '1' : '0'); } catch (e) { /* storage unavailable */ }
}
function initPedColor() { try { document.documentElement.classList.toggle('pedc', localStorage.getItem(PEDC_KEY) === '1'); } catch (e) { /* storage unavailable */ } }
initPedColor();

// 凡例の大系統を押すと、その表でその大系統だけを強調する（もう一度押すと戻る）
function pedFocus(el) {
  const box = el.closest('.pedbox'), v = box.dataset.focus === el.dataset.v ? '' : el.dataset.v;
  box.dataset.focus = v; box.classList.toggle('focus', !!v);
  box.querySelectorAll('td.lg').forEach(td => td.classList.toggle('on', td.dataset.g === v));
  box.querySelectorAll('[data-a=pedfocus]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
}

const lgSw = g => `<i class="sw lg-${g ? g.c : 'unk'}${g && g.old ? ' old' : ''}" aria-hidden="true"></i>`;

// 色分けの凡例: 表にある大系統と、その割合（pedShares。足すと100%）
function pedLegend(gens) {
  const sh = pedShares(gens), pc = pct100(sh.map(s => s.v));
  return `<div class="ped-leg"><div class="lg-items" role="group" aria-label="大系統の割合">${sh.map((s, i) => `<button class="lg-i" type="button" data-p="${pc[i]}" ${s.g ? `data-a="pedfocus" data-v="${s.g.c}" aria-pressed="false"` : 'disabled'}>${lgSw(s.g)}<span>${esc(s.g ? s.g.nm : '不明')}</span><b>${pc[i] ? pc[i] + '%' : '1%未満'}</b></button>`).join('')}</div>
    <p class="small muted">割合は色の面積：世代ごとの割合（父と母が各50%、祖父母が各25%…）を5世代で平均したもの。牝馬はその父の系統。斜線は古い大系統（右上がりは色を借りたネイティヴダンサー系・テディ系・マッチェム系）。大系統は系譜タブの系統図と同じ分け方で、種付けの絞り込みとはちがいます。押すとその系統だけを強調します。</p></div>`;
}

function pedTable(gens, cm) {
  let html = `<div class="pedbox"><div class="ped-bar"><button class="btn sm pedc-tg" type="button" data-a="pedcolor" aria-pressed="${pedColorOn()}"><i class="sw-mini" aria-hidden="true"></i>系統で色分け</button></div><div class="ped-wrap"><table class="ped"><tbody>`;
  for (let r = 0; r < 32; r++) {
    html += '<tr>';
    for (let k = 1; k <= 5; k++) {
      const span = 32 >> k; if (r % span) continue;
      const i = r / span, id = gens[k - 1][i], h = H(id), cx = id && cm.has(id) ? cm.get(id) : 0;
      // 大系統の class（色分けのとき使う）と、系統名の title（色だけに頼らない）
      const l = h ? lineOf(id) : null, g = h ? groupOf(l) : null, ln = g && l !== 'other' && lineName(l) !== g.nm ? `${lineName(l)}（${g.nm}）` : g ? g.nm : '';
      html += `<td rowspan="${span}" class="g${k} ${i % 2 === 0 ? 'm' : 'f'}${cx ? ' x x' + cx : ''}${g ? ` lg lg-${g.c}${g.old ? ' old' : ''}` : ''}"${g ? ` data-g="${g.c}" title="${esc(ln)}"` : ''}>${h ? `<span class="pn">${esc(h.nm)}</span>${k <= 3 ? `<span class="py">${h.by}</span>` : ''}` : '<span class="pn unk">—</span>'}</td>`;
    }
    html += '</tr>';
  }
  return html + `</tbody></table></div>${pedLegend(gens)}</div>`;
}

function crossList(pv) {
  const cs = pv.crosses.filter(c => c.both).slice(0, 6);
  if (!cs.length) return `<p class="small muted" style="margin:0">5代以内にインブリードはありません${pv.out ? '（アウトブリード）' : '。分からない祖先が多いので、アウトブリードの効果はありません'}。</p>`;
  return `<ul class="cross">${cs.map((c, i) => { const h = H(c.id), mir = Math.abs(c.pct - 0.1875) < 1e-6; return `<li class="x${i + 1}"><i></i><span class="cn">${esc(h ? h.nm : '?')}</span><span class="cg">${c.s.join('・')}×${c.d.join('・')}</span><span class="cp">${pctStr(c.pct)}</span>${mir ? '<span class="chip gold">奇跡の血量</span>' : ''}${h && h.f && h.f.length ? `<span class="chip">${h.f.map(f => FACT_JP[f]).join('・')}因子</span>` : ''}</li>`; }).join('')}</ul>`;
}

function statBlock(h, cur) {
  return `<div class="stats">${STATS.map((k, i) => { const v = h.g[i], c = cur ? Math.round(v * cur) : v; return `<div class="stat"><span>${STAT_JP[k]}</span><span class="bar">${cur ? `<b style="width:${Math.min(100, v)}%"></b>` : ''}<i style="width:${Math.min(100, c)}%"></i></span><span class="lt ${letter(v)}">${letter(v)}</span></div>`; }).join('')}</div>`;
}

function expBlock(e) {
  return `<div class="stats">${STATS.map((k, i) => { const v = e.g[i], lo = clamp(v - 8, 0, 100), hi = clamp(v + 8, 0, 100); return `<div class="stat"><span>${STAT_JP[k]}</span><span class="bar"><u style="left:${lo}%;width:${hi - lo}%"></u><s style="left:calc(${Math.min(100, v)}% - 1px)"></s></span><span class="lt ${letter(v)}">${letter(v)}</span></div>`; }).join('')}</div>`;
}

// レーティング（rating.js）: 馬の詳細の欄。いまの値（過去1年の最高）と、それを得たレース
function rtFact(h) {
  const v = ratingOf(h);
  if (v == null) return '— <span class="small muted">（オープン・重賞の4着以内、GⅠは全着順で付きます）</span>';
  const s = ratingSrc(h);
  return `${v} <span class="small muted">（${s ? `過去1年の最高・${esc(s[2] || '')}` : 'ハンデキャッパーの見立て'}）</span>`;
}
// 出馬表・一覧の短い表示（値がなければ空）
const rtShort = h => { const v = h ? ratingOf(h) : null; return v == null ? '' : String(v); };
