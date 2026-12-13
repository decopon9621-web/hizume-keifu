// 地方の馬と JRA の行き来の画面（core/locjra.js）: 馬の頁の「JRA へ移籍」と、地方の画面の JRA のレースの説明
'use strict';

const certChip = h => (h.cert ? `<span class="chip gold" title="${esc(h.cert.y + '年 ' + h.cert.nm)}を勝った">JRA ${certName(h.cert.k).replace('競走', '')}馬</span>` : '')
  + (h.jsh ? `<span class="chip gold" title="${esc(h.jsh.y + '年 ' + h.jsh.nm)}を勝った">JRA 指定競走勝馬</span>` : '');
// 地方の画面の今週のレースの1行の説明（JRA のレース）: 場・コース・クラス・出られる見込み
function locJraRaceNote(h, rc) {
  const p = PROGRAM_BY_ID.get(rc.id), ch = p ? chanceText(entryChance(h, p, absWeek()), p, absWeek()) : null;
  return `${raceWhere(rc)} ・ ${courseText(rc)} ・ JRA ${rc.cls === 'op' ? (rc.g ? gradeLabel(rc.g) : 'オープン') : LV_JP[LEVEL[rc.cls]]}${ch ? ` ・ ${ch.label}` : ''}`;
}
// 馬の頁: JRA へ移籍（地方の所属の馬）。認定馬の印・JRA の収得賞金（地方の数え方）・移ったあとのクラス・条件。
// 地方の所属のまま JRA のレースに出られるかも
function jraMoveView(h) {
  if (!h.loc || h.st !== 'train') return '';
  const c = jraMoveCheck(h), a = ageOf(h), sk = h.r.sk || 0, lv = skLevel(sk, a), who = locJraWho(h, a), nar = narMode() && !jraOwnerOk();
  const cls = c.debut ? '新馬（まだ走っていない）' : LV_JP[lv];
  const tr = h.loc.jtr && trGet(h.loc.jtr), staff = tr ? `前の JRA の${esc(tr.nm)}厩舎（${esc(tr.blk)}）` : 'JRA の厩舎（おまかせ。馬の頁で替えられます）';
  const big = sk > LOC_JRA.bigSk.old ? 'ダートの交流重賞と、フェブラリーS・宝塚記念・ジャパンC・チャンピオンズC・有馬記念にも申し込めます。' : sk > LOC_JRA.bigSk.y3 && a === 3 ? '3歳のダートの交流重賞（ユニコーンS・レパードS）にも申し込めます。' : '';
  const stay = who.ok ? `地方の所属のまま、JRA の特別指定交流競走（自分のクラス〈${LV_JP[locCondLv(h, a, S.month)]}〉のレース。前2走のどちらかで5着以内が要ります）に申し込めます。${big}今週のレースは「${esc(locTabName())}」で選べます。`
    : `地方の所属のまま JRA の特別指定交流競走には出られません（${esc(who.why)}）。${big}${big ? `今週のレースは「${esc(locTabName())}」で選べます。` : ''}`;
  const why = nar ? `地方の始め方では、所持金が${yen(LOC_JRA.owner)}以上になると JRA の馬主に登録でき、JRA へ移せます（実際の個人馬主の資産の条件）。` : c.why ? esc(c.why) : '';
  return `<section><h3>JRA へ移籍 ${certChip(h)}</h3>
    <p style="margin:0">JRA の収得賞金 <b>${yen(sk)}</b>（地方の1着と、本賞金100万以上の2着を JRA の数え方で）・移ったあとのクラス <b>${cls}</b></p>
    <p class="small muted" style="margin:4px 0 0">${stay}</p>
    <p class="small muted" style="margin:4px 0 0">JRA へ移るには、JRA に登録されたことのない馬は収得賞金が2歳150万・3歳300万・4歳以上500万を超えるか、認定馬（3歳の12月まで）。JRA にいた馬は地方で3勝（3歳までなら2勝）。どちらも、移る前の半年に走っていること。移ると ${staff} に入り、${LOC_JRA.wait}週後から JRA のレースに出られます（預託料 週14万円・輸送費 ${yen(LOC_MOVE.cost)}）。地方の成績は馬の頁に残ります。</p>
    ${c.ok && !nar ? `<p style="margin:6px 0 0"><button class="btn" type="button" data-a="jramove" data-id="${h.id}" data-arm="JRA への移籍を確定">JRA へ移籍（${cls}）</button></p>` : `<p class="small neg" style="margin:6px 0 0">${why}</p>`}</section>`;
}
// 馬の頁: 地方にいたときの成績（JRA へ移った馬）
function lhistView(h) {
  if (!h.lhist || !h.lhist.length) return '';
  return `<section><h3>地方にいたとき</h3>${h.lhist.map(x => `<p style="margin:0">${esc(x.at)}（${x.y0}〜${x.y1}年） ${x.r[0]}戦${x.r[1]}勝（${x.r[1]}-${x.r[2]}-${x.r[3]}-${x.r[0] - x.r[1] - x.r[2] - x.r[3]}）・本賞金 ${yen(Math.round(x.r[4] * 10) / 10)}${x.sw ? `・地方重賞 ${x.sw}勝` : ''}</p>${x.ti.length ? `<div class="titles">${x.ti.map(t => `<span class="chip gold">${esc(t)}</span>`).join('')}</div>` : ''}`).join('')}${certChip(h) ? `<p style="margin:4px 0 0">${certChip(h)}</p>` : ''}</section>`;
}
