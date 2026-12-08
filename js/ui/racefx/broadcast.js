// D: 放送の演出。A・B どちらの映像の上にも重ねる DOM の層（順位の帯・残り距離・ラップ・実況の字幕・写真判定・結果）と、
// 時間の進め方（ダイジェストの速さ・ゴール前のスロー・写真判定で止める・ゴール前200mのリプレイ）
// 実況の文は fxCommentary(mo) が時刻つきの素の日本語で作る（あとで読み上げに回せるよう、記号や HTML を入れない）
'use strict';

const FX_MARGIN_SAY = { ハナ: 'ハナ差', アタマ: 'アタマ差', クビ: 'クビ差', '1/2': '半馬身差', '3/4': '4分の3馬身差', '1 1/4': '1馬身と4分の1差', '1 1/2': '1馬身半差', '1 3/4': '1馬身と4分の3差', '2 1/2': '2馬身半差', 大差: '大差' };
const fxMarginSay = m => FX_MARGIN_SAY[m] || `${m}馬身差`;
const fxLenSay = L => { const h = Math.round(L * 2) / 2; return h < 0.5 ? 'わずか' : h === 0.5 ? '半馬身' : h > 10 ? '10馬身以上' : `${Math.floor(h)}馬身${h % 1 ? '半' : ''}`; };
const fxTimeSay = s => { const d = Math.round(s * 10), mn = Math.floor(d / 600), sc = Math.floor(d / 10) % 60; return `${mn ? mn + '分' : ''}${sc}秒${d % 10}`; };
const FX_PACE_SAY = { ハイ: 'ハイペース', 平均: '平均ペース', スロー: 'スローペース' };
// 時計の表示。fmtTime は59.96秒を「1:60.0」と書いてしまうので、先に0.1秒に丸める
const fxTime = s => fmtTime(Math.round(s * 10) / 10);

// 実況の台本: [{ t 時刻, text 文, pri 大事さ（3=必ず出す）, kind }]
function fxCommentary(mo) {
  const rc = mo.rc, g = mo.g, D = mo.D, out = [], nm = h => h ? h.nm : 'ほかの馬', mine = mo.R.filter(h => h.mine);   // 頭数が少ないときに2・3番手がいないこともある
  const say = (t, text, pri, kind) => out.push({ t, text, pri, kind });
  const mineNote = (o, close) => mine.map(h => { const k = o.indexOf(h) + 1; return close && k <= 3 ? `${nm(h)}も伸びてくる！` : `${nm(h)}は${k}番手。`; }).join('');
  // 途中の坂は言いすぎないよう、いちばん大きい1つだけ（京都は最後の「淀の坂」の上りと下り）。ゴール前の上りはいつも言う
  const midSl = mo.events.filter(e => e.kind === 'slope' && !(e.up && e.left <= 650)), slSay = new Set();
  if (g.venue === '京都') { const up = midSl.filter(e => e.up && e.left > 500).pop(); if (up) slSay.add(up).add(midSl.find(e => !e.up && e.m0 > up.m0)); }
  else if (midSl.length) slSay.add(midSl.reduce((a, e) => e.rise > a.rise ? e : a));
  for (const e of mo.events) switch (e.kind) {
    case 'start': say(e.t, `${g.venue}、${rc.sf === 'ダ' ? 'ダート' : '芝'}${D}メートル。${mo.N}頭がいっせいにスタート。${e.dk.length ? e.dk.map(nm).join('、') + 'は出遅れました。' : 'そろったスタートです。'}`, 3, 'start'); break;
    case 'kk': say(e.t, `${nm(e.h)}は掛かり気味、騎手がなだめています。`, 1, 'kk'); break;
    case 'early': say(e.t, `先手を取ったのは${nm(e.o[0])}。2番手に${nm(e.o[1])}、その後ろに${nm(e.o[2])}。`, 2, 'early'); break;
    case 'f3': say(e.t, `前半の600メートルは${fxTimeSay(mo.f3 || e.v)}${mo.pace ? '、' + FX_PACE_SAY[mo.pace] : ''}です。`, 1, 'lap'); break;
    case 'p1000': say(e.t, `1000メートルの通過は${fxTimeSay(e.v)}。`, 1, 'lap'); break;
    case 'corner': {
      const lap = e.again ? '1周目の' : '', ld = nm(e.o[0]);
      if (e.c === 0) say(e.t, `${lap}1コーナーに入ります。先頭は${ld}、リードは${fxLenSay(e.lead)}。`, 2, 'corner');
      else if (e.c === 1) say(e.t, `${lap}2コーナーを回って向こう正面へ。${mineNote(e.o) || `先頭から最後方まではおよそ${Math.round(e.span)}馬身。`}`, 1, 'corner');
      else if (e.c === 2) say(e.t, `${lap}3コーナー。${ld}が先頭、最後方まではおよそ${Math.round(e.span)}馬身。`, 2, 'corner');
      else say(e.t, `${lap}4コーナーをカーブ。${e.lead < 0.6 ? `${ld}に${nm(e.o[1])}が並びかける。` : `${ld}が先頭のまま。`}`, 2, 'corner');
      break;
    }
    case 'straight': say(e.t, `さあ最後の直線！ ${e.lead < 0.6 ? `${nm(e.o[0])}と${nm(e.o[1])}が並んでいる。` : `先頭は${nm(e.o[0])}、リードは${fxLenSay(e.lead)}。`}${mineNote(e.o)}`, 3, 'straight'); break;
    case 'rem':
      if (e.left === 400) say(e.t, `残り400。${nm(e.o[0])}が先頭、${nm(e.o[1])}も来ている！`, 2, 'rem');
      else say(e.t, e.lead < 1 ? `残り200！ ${nm(e.o[0])}か、${nm(e.o[1])}か！${mineNote(e.o, true) && ' ' + mineNote(e.o, true)}` : `残り200、${nm(e.o[0])}が${fxLenSay(e.lead)}のリード！`, 3, 'rem');
      break;
    // 残り120m からの交代は「かわした」。ゴールの2.5秒前（はじめの2倍速で1.25秒）より後は、すぐゴールの字幕に替わって読めないので言わず、ゴールの文（差し切って・捕らえて）に任せる
    case 'lead': if (e.left > 120) say(e.t, `${nm(e.h)}が先頭に立ちました。`, e.left < 500 ? 2 : 1, 'lead'); else if (mo.tw - e.t >= 2.5) say(e.t, `${nm(e.h)}が${nm(e.prev)}をかわした！`, 3, 'lead'); break;
    case 'break': say(e.t, `${nm(e.h)}が抜け出した！`, 2, 'break'); break;
    case 'chase': say(e.t, e.wide ? `大外から${nm(e.h)}が猛然と追い込んでくる！` : e.inside ? `内から${nm(e.h)}が伸びてくる！` : `${nm(e.h)}が差を詰める！`, 2, 'chase'); break;
    // 坂: ゴール前の上りは場の名前つきで（「中山の急坂」など）。京都の3コーナーの坂は「淀の坂」
    case 'slope': {
      const r = e.rise.toFixed(1).replace(/\.0$/, '');
      // 急坂は勾配で決める（中山・阪神・中京はおよそ1.5〜2%。東京は高さはあるがゆるやか）
      if (e.up && e.left <= 650) say(e.t, `${g.venue}の${e.rise / Math.max(1, e.m1 - e.m0) >= 0.015 ? '急坂' : '坂'}！ ${nm(e.o[0])}が先頭で坂を駆け上がる。`, 2, 'slope');
      else if (!slSay.has(e)) break;
      else if (g.venue === '京都' && e.left > 500) say(e.t, e.up ? '淀の坂、3コーナーの上りにかかります。' : '淀の坂を下って4コーナーへ。', 1, 'slope');
      else say(e.t, e.up ? `高さ${r}メートルの上り坂にかかります。` : `${r}メートルの下り坂、ここで勢いがつきます。`, 1, 'slope');
      break;
    }
    case 'finish': {
      const w = e.o[0], s2 = e.o[1], my = mine.filter(h => h !== w).map(h => `${nm(h)}は${h.i + 1}着。`).join('');
      say(e.t, e.photo ? `${nm(w)}と${nm(s2)}、並んでゴールイン！ 写真判定です。` : `${nm(w)}${e.sashi ? 'が差し切ってゴールイン！' : '、1着でゴールイン！'} 2着の${nm(s2)}に${fxMarginSay(e.margin)}。${my}`, 3, 'finish');
      if (e.photo) say(e.t + 0.4, `写真判定の結果、1着は${nm(w)}。${fxMarginSay(e.margin)}で${nm(s2)}${e.caught ? 'を捕らえていました' : 'をしのぎました'}。${my}`, 3, 'photo');
      if (w.mine && S && S.farm) say(e.t + 0.6, `${S.farm}の${nm(w)}がやりました！`, 3, 'mine');
      break;
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

// 時間の進め方。tick(実時間の秒) が { t レースの時刻, dt 進んだ秒, ph 場面, replay, cut（カメラを飛ばす）, slow } を返す
// 場面: gate（発走前）→ race → photo（写真判定で止める）→ replay（ゴール前200mをゆっくり）→ done。D を切ると race → done だけ
// 速さ: speed（倍）。レースの途中でも変えられ、勝手には変えない。ゴール前のリプレイはその半分の速さ。jump(秒) で巻き戻し・早送り
// ゴール前のスロー（残り約110mからゴールの直後まで）は slowmo で入れる。放送の演出（d）とは別で、はじめは入れない
function fxDirector(mo) {
  const D = mo.D, tw = mo.tw, tLast = Math.max(...mo.R.map(h => h.time));
  const tRace = Math.min(mo.tEnd - 0.3, Math.max(tw + 3.5, tLast + 1)), tSlow = mo.tFront(D - 110), t200 = mo.tFront(D - 200);
  const me = {
    speed: 2, d: true, slowmo: false, playing: true, tRace, t200, tSlow,
    st: null,
    restart() { me.st = { t: -1.8, dt: 0, ph: 'gate', replay: false, cut: true, slow: false, rate: me.speed, hold: 0 }; },
    seek(t) { const s = me.st; s.t = clamp(t, -1.8, tRace); s.ph = s.t < 0 ? 'gate' : 'race'; s.replay = false; s.hold = 0; s.cut = true; s.slow = false; s.rate = me.speed; },
    // 巻き戻しと早送り（レースの d 秒）。リプレイの中ではリプレイの中で動く。写真判定と終わったあとは、戻すとレースへ、送ると先へ
    jump(d) {
      const s = me.st;
      if (s.ph === 'replay') { s.t = Math.max(t200 - 1.2, s.t + d); s.cut = true; }
      else if (s.ph === 'photo' || s.ph === 'pause' || s.ph === 'done') { if (d < 0) me.seek(tRace + d); else if (s.ph !== 'done') { s.ph = 'pause'; s.hold = 99; } }
      else me.seek(s.t + d);
    },
    tick(wdt) {
      const s = me.st; let dt = 0;
      if (!me.playing) { s.dt = 0; const ret = { ...s }; s.cut = false; return ret; }
      switch (s.ph) {
        case 'gate': dt = wdt; if (s.t + dt >= 0) { s.ph = 'race'; s.rate = me.speed; } break;
        case 'race': {
          const slow = me.slowmo && s.t >= tSlow && s.t <= tw + 0.35, r = slow ? Math.min(me.speed, 0.35) : me.speed;
          s.rate += (r - s.rate) * Math.min(1, wdt * 8); s.slow = slow; dt = wdt * s.rate;
          if (s.t + dt >= tRace) { dt = Math.max(0, tRace - s.t); s.ph = me.d ? (mo.photo ? 'photo' : 'pause') : 'done'; s.hold = 0; }
          break;
        }
        case 'photo': s.hold += wdt; if (s.hold > 4.4) { s.ph = 'pause'; s.hold = 0; } break;
        case 'pause': s.hold += wdt; if (s.hold > 0.7) { s.ph = 'replay'; s.t = t200 - 1.2; s.replay = true; s.cut = true; } break;
        case 'replay': dt = wdt * me.speed * 0.5; if (s.t + dt >= tw + 1.4) { s.ph = 'done'; s.replay = false; s.cut = true; s.t = tRace; dt = 0; } break;
      }
      s.t += dt; s.dt = dt;
      const ret = { ...s }; s.cut = false; return ret;
    },
  };
  me.restart();
  return me;
}

// 写真判定の絵: ゴールの瞬間の上位を横から並べ、色を抜いてセピアにする
function fxPhoto(cv, mo) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(200, cv.clientWidth), h = Math.max(90, cv.clientHeight);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = mo.at(mo.tw), f = mo.g.dir === 'R' ? -1 : 1, D = mo.D;
  let top = st.filter(s => s.h.time - mo.tw < 0.12).sort((a, b) => a.h.i - b.h.i).slice(0, 4);
  if (top.length < 2) top = st.slice().sort((a, b) => a.h.i - b.h.i).slice(0, 2);
  const k = w / 7, cx = f > 0 ? w * 0.66 : w * 0.34;
  ctx.fillStyle = '#ECE7DC'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,.10)'; ctx.lineWidth = 1;
  for (let x = cx % (k * 0.5); x < w; x += k * 0.5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  // 遠い（内の）馬ほど上に小さく
  const far = top.slice().sort((a, b) => (mo.g.straight ? b.lane - a.lane : a.lane - b.lane));
  far.forEach((s, j) => { const sc = k * (0.86 + 0.14 * j / Math.max(1, far.length - 1)), y = h * (0.7 + 0.2 * j / Math.max(1, far.length - 1)); fxHorseSide(ctx, cx + f * (s.m - D - 1.9) * sc, y, sc, f, s.ph, s.h, { run: 1, push: 1, v: s.v, pin: true }); });
  ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#F2E2C2'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#1A1A1A'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
  ctx.fillStyle = '#1A1A1A'; ctx.font = `700 13px ${FONT_BODY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('写真判定', 10, 8); ctx.font = `500 11px ${FONT_BODY}`; ctx.fillText(fxTime(mo.tw), 10, 26);
}

// 重ねる層（DOM）。update(tick の結果, 実時間の秒) を毎フレーム呼ぶ
function fxOverlay(stage, mo) {
  const rc = mo.rc, g = mo.g, D = mo.D, lines = fxCommentary(mo);
  const el = document.createElement('div'); el.className = 'fx-ov';
  const course = `${esc(g.venue)} ${rc.sf}${D}m${rc.lay === '外' ? '外' : rc.lay === '直' ? '直線' : ''}・${GOING[mo.res.going] || '良'}・${esc(mo.res.weather || '')}`;
  el.innerHTML = `<div class="fx-top"><div class="fx-ttl">${gradeBadge(rc)}<b>${esc(rc.nm)}</b><span>${course}</span></div>
    <div class="fx-clk"><b class="fx-rem"></b><span class="fx-time"></span><span class="fx-lap"></span></div></div>
    <div class="fx-flag" hidden></div>
    <p class="fx-cap"></p>
    <ol class="fx-strip" aria-label="通過順">${mo.R.map(h => `<li data-i="${h.i}" class="${h.mine ? 'me' : ''}"><span class="waku w${h.waku}">${h.no}</span><span class="nm">${esc(h.nm)}</span></li>`).join('')}</ol>
    <div class="fx-photo" hidden><canvas></canvas><p></p></div>
    <div class="fx-board" hidden></div>`;
  stage.appendChild(el);
  const q = s => el.querySelector(s), chips = [...el.querySelectorAll('.fx-strip li')];
  const E = { rem: q('.fx-rem'), time: q('.fx-time'), lap: q('.fx-lap'), flag: q('.fx-flag'), strip: q('.fx-strip') };
  // 毎フレーム書く文字は、変わったときだけ書く（ページ全体の割り付けをやり直させない）
  const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  const ev = k => mo.events.find(e => e.kind === k);
  const eF3 = ev('f3'), e1k = ev('p1000');
  let cap = null, capAt = -1e9, wall = 0, lastKey = '', capIdx = 0, ph0 = '', chipW = 0, vis = 1, photoAt = 0, flag0 = null;
  function showCap(line) { cap = line; capAt = wall; const p = q('.fx-cap'); p.textContent = line.text; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); }
  // 順位の帯: 入れ替わったときだけ滑らせる（最初と、時刻を飛ばしたときはすぐその位置へ）
  function strip(t, jump) {
    const ord = t <= 0 ? mo.R.slice().sort((a, b) => a.no - b.no) : mo.orderAt(t), key = ord.map(h => h.i).join(',');
    if (!chipW || jump || key !== lastKey) {
      const still = !chipW || jump;
      if (!chipW) { chipW = chips[0].offsetWidth + 4; vis = Math.max(1, Math.floor((E.strip.clientWidth + 4) / chipW)); }
      if (still) el.classList.add('still');
      ord.forEach((h, k) => { const c = chips[h.i]; c.style.transform = `translateX(${k * chipW}px)`; c.classList.toggle('off', k >= vis); });
      if (still) { void el.offsetWidth; el.classList.remove('still'); }
      lastKey = key;
    }
  }
  function board() {
    const R = mo.res.runners, show = R.map((r, i) => [r, i]).filter(([r, i]) => i < 5 || r.mine);
    q('.fx-board').innerHTML = `<h3>確定</h3><table>${show.map(([r, i]) => `<tr class="${r.mine ? 'me' : ''}"><td class="n">${i + 1}</td><td><span class="waku w${r.waku}">${r.no}</span></td><td>${esc(r.nm)}</td><td class="n">${fxTime(r.time)}</td><td>${i ? esc(r.margin) : ''}</td></tr>`).join('')}</table>
      <p>${mo.f3 ? `前半3F ${mo.f3.toFixed(1)}・上がり3F ${mo.l3.toFixed(1)}（${esc(mo.pace)}ペース）` : ''}</p>${mo.laps && mo.laps.length > 1 ? `<p class="fx-laps">ラップ ${mo.laps.map(v => v.toFixed(1)).join('-<wbr>')}</p>` : ''}`;
  }
  return {
    lines, el,
    reset() { cap = null; capIdx = 0; q('.fx-cap').textContent = ''; q('.fx-board').hidden = true; q('.fx-photo').hidden = true; lastKey = ''; },
    // 放送の演出を外しても、時計（残り距離・走破タイム・ラップ）だけは出す
    show(on) { el.classList.toggle('mini', !on); chipW = 0; },
    resize() { chipW = 0; lastKey = ''; },
    // 上の帯の高さ（B の小さな地図をその下に置く）。割り付けを読むので、毎フレームではなく変わりうるときだけ
    top() { return q('.fx-top').offsetHeight + 2; },
    update(s, wdt) {
      wall += wdt;
      const t = s.t, ph = s.ph;
      if (ph !== ph0) {
        if (ph === 'photo') { const box = q('.fx-photo'); box.hidden = false; q('.fx-photo p').textContent = ''; fxPhoto(q('.fx-photo canvas'), mo); photoAt = wall; }
        if (ph === 'replay' || ph === 'gate' || ph === 'race') q('.fx-photo').hidden = true;
        if (ph === 'done') { board(); q('.fx-board').hidden = false; const c = q('.fx-cap'); c.classList.remove('on'); c.textContent = ''; } else q('.fx-board').hidden = true;
        if (ph === 'gate' || (ph === 'race' && ph0 !== 'gate')) { capIdx = lines.findIndex(l => l.t > t); if (capIdx < 0) capIdx = lines.length; }
        ph0 = ph;
      }
      if (ph === 'photo' && wall - photoAt > 2.2) { const w = mo.R[0]; q('.fx-photo p').textContent = `1着 ${w.no}番 ${w.nm}　${fxMarginSay(mo.margin)}`; }
      if (s.cut && (ph === 'race' || ph === 'gate')) { capIdx = lines.findIndex(l => l.t > t); if (capIdx < 0) capIdx = lines.length; }
      // 実況: 時刻を過ぎた文を順に出す。前の文から1.6秒（実時間）たつまでは大事な文（pri 3）以外を待たせ、待つ間にさらに新しい文が来たら古い方を捨てる
      if (!s.replay && ph !== 'done') {
        while (capIdx < lines.length && lines[capIdx].t <= t) {
          const ln = lines[capIdx], nx = lines[capIdx + 1], busy = wall - capAt < 1.6;
          if (ln.pri < 3 && ((busy && nx && nx.t <= t) || (nx && nx.t <= t && nx.pri >= ln.pri))) { capIdx++; continue; }
          if (ln.pri < 3 && busy) break;
          showCap(ln); capIdx++;
        }
      }
      // 残り距離・時計・ラップ
      const lead = t <= 0 ? 0 : Math.max(...mo.at(Math.max(0, t)).map(x => x.m)), left = D - lead;
      put(E.rem, ph === 'gate' ? '発走' : left > 0 ? `残り ${Math.max(100, Math.ceil(left / 100) * 100).toLocaleString('ja-JP')}m` : 'ゴール');
      put(E.time, t <= 0 ? '' : fxTime(Math.min(t, mo.tw)));
      const laps = [];
      if (eF3 && t >= eF3.t && mo.f3) laps.push(`前半3F ${mo.f3.toFixed(1)}`);
      if (e1k && t >= e1k.t) laps.push(`1000m ${fxTime(e1k.v)}`);
      if (t >= mo.tw && mo.l3) laps.push(`上がり3F ${mo.l3.toFixed(1)}`);
      put(E.lap, laps.slice(-2).join('　'));
      const ft = s.replay ? 'リプレイ ゴール前200m' : ph === 'photo' ? '写真判定' : s.slow ? 'スロー' : ph === 'done' ? '確定' : '';
      if (ft !== flag0) { flag0 = ft; E.flag.hidden = !ft; E.flag.textContent = ft; E.flag.dataset.k = s.replay ? 'replay' : ph; }
      strip(s.replay ? t : Math.min(t, mo.tEnd), s.cut);
    },
    destroy() { el.remove(); },
  };
}
