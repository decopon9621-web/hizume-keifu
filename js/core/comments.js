// レース後のコメント（自分の馬）。騎手は走りぶり（スタート・位置取りとペース・不利・馬場・距離・上がり・馬体重）から、
// 調教師はレースのあとの状態と次の予定（rotation.js の予定。週が替わったあとに作る）から。
// 言い回しはレースと馬から決まる乱数で選ぶ（ほかの乱数の流れを変えない）。週のレポートの結果の行と、馬の戦績（hist の19番目 [騎手, 調教師, 調教師の名前]）に残す
'use strict';

const CMT_KEEP = 8;   // コメントを残す戦績の数（新しい順。セーブを大きくしないため、古い戦績からは外す）
// 言い回しを1つ選ぶ。key はレースと馬、tag は場面（場面ごとに別の乱数）
const cmtPick = (key, tag, list) => list[Math.floor(hashU(S.seed || 1, 'cmt', ...key, tag) * list.length)];

// 騎手のコメント（2〜3文）。res: レースの結果、r: 自分の馬の行、h: 馬
function jockeyComment(res, r, h) {
  const rc = res.rc, key = [res.y, res.wk, rc.id, h.id], P = (tag, list) => cmtPick(key, tag, list);
  if (r.stop) return P('stop', ['道中で走りがおかしくなったので、無理をさせずに止めました。大事でなければいいのですが。', 'レースの途中で異常を感じて止めました。馬が無事であることを願っています。', '急に手応えがなくなり、止めるしかありませんでした。申し訳ありません。']);
  const ran = res.runners.filter(x => !x.stop), N = ran.length, fin = ran.indexOf(r) + 1, win = fin === 1;
  // 通過順: 最初のコーナー p1 → 4コーナー p4 → 着順。move は勝負所で上げた順位、gain は直線で上げた順位（コーナーのない直線のレースは序盤の位置から）
  const p1 = r.pass && r.pass.length ? r.pass[0] : r.qi + 1, p4 = r.pass && r.pass.length ? r.pass[r.pass.length - 1] : p1;
  const move = p1 - p4, gain = p4 - fin;
  const upRank = 1 + ran.filter(x => x.up < r.up - 0.05).length, front = r.grp <= 1, pace = res.pace;
  const lens = win ? 0 : (r.time - ran[0].time) / 0.16;   // 勝ち馬との差（馬身。0.16秒で1馬身）
  const out = [];
  // 1文目: いちばん大きな出来事（不利・出遅れ・掛かり・斜行）か、位置取りとペースの話
  const foul = r.fuV && (res.fouls || []).find(f => f.vic.includes(r.no));
  if (foul && (r.fuL || 0) >= 1) {
    const at = foul.zone === '直線' ? '直線で' : foul.zone === '発走' ? 'スタート直後に' : foul.where;
    out.push(P('foul', [`${at}寄られる不利があって、そこで流れが止まってしまいました。`, `${at}前が狭くなる場面があり、${win ? 'ひやりとしました' : 'あれが痛かったです'}。`, `${at}ぶつけられて、リズムを崩してしまいました。`]));
  } else if (r.dk) out.push(P('dk', ['スタートで出遅れてしまい、後ろからの競馬になりました。', 'ゲートの出が悪く、思っていた位置を取れませんでした。', '出負けして、予定より後ろの位置になりました。']));
  else if (r.kk) out.push(P('kk', ['道中は掛かってしまい、なだめるのに苦労しました。', '前半は力んで行きたがり、折り合いを欠きました。', '口を割って掛かる場面があり、脚を使ってしまいました。']));
  else if (r.fuO) { const f = (res.fouls || []).find(x => x.no === r.no), dir = f && f.dir ? f.dir : '内'; out.push(P('fuO', [`${f ? f.where : '直線で'}${dir}にもたれてしまい、まわりに迷惑をかけました。`, `追ってから${dir}にもたれる癖を出してしまいました。`])); }
  else {
    // 道中の位置（最初のコーナー）→ 勝負所 → 直線。ペースが結果に響いたときはその話を挟む
    const at = p1 <= 1 ? 'ハナ' : p1 <= Math.max(2, N * 0.3) ? '好位' : p1 <= N * 0.6 ? '中団' : '後方';
    const A = move >= 3 ? P('mv', [`${at === '後方' ? '後方' : '中団'}から勝負所で押し上げて`, `3コーナーから${p1 - p4}頭ほど交わして進出して`])
      : { ハナ: P('a0', ['ハナを切って', '先手を取って', '逃げる形で']), 好位: P('a1', [p1 <= 3 ? `${p1}番手につけて` : '好位につけて', '前目の位置で流れに乗って']),
        中団: P('a2', ['中団で脚を溜めて', '馬群の中でじっと我慢して', `${p1}番手あたりで運んで`]), 後方: P('a3', ['後方で脚を溜めて', '後ろから', 'じっくり後ろに構えて']) }[at];
    const why = !win && front && pace === 'ハイ' ? 'ペースが速かった分、' : !win && !front && pace === 'スロー' ? 'スローで前も止まらず、' : '';
    const B = win ? (p4 === 1 ? P('bw1', ['直線も押し切ってくれました。', '最後までしっかり脚を使ってくれました。', '直線は後続を寄せつけませんでした。']) : P('bw2', ['直線で鋭く伸びて差し切りました。', '最後はきっちり捕まえてくれました。', '外に出してからの伸びは見事でした。']))
      : gain >= 3 ? P('bg', [`直線ではよく伸びていますが、${lens > 3 ? '前との差が大きすぎました' : '届きませんでした'}。`, '最後はいい脚を使っていますが、追い出してから時間がかかりました。'])
        : gain <= -3 ? P('bd', ['直線で止まってしまいました。', '直線の入り口で一杯になりました。', '4コーナーまでは手応えがありましたが、最後は苦しくなりました。'])
          : P('bx', ['直線は同じ脚色になってしまいました。', '最後はジリジリとしか伸びませんでした。', '直線で伸び切れませんでした。']);
    out.push(`${A}、${why}${B}`);
  }
  // 2文目: 馬場・距離・馬場の種類・上がり・馬体重のうち、目立つもの
  const dd = rc.dist - h.d, wrongSf = rc.sf === '芝' ? h.t <= -0.3 : h.t >= 0.3;
  // 時計の判定（タイム指数とそのクラスの勝ち馬の水準）。上位に来て時計が優秀なとき、勝っても時計が遅いときに話す
  const tj = tiJudge(r.ti, tiStd(rc)), tm = fmtTime(Math.round(r.time * 10) / 10);
  const extra = tj === '優秀' && fin <= 3 ? P('ti+', [`時計（${tm}）も優秀です。`, '時計も速く、中身の濃いレースでした。'])
    : tj === '遅い' && win ? P('ti-', ['時計は平凡なので、上のクラスでは課題もあります。', '勝ちはしましたが、時計はもう少し詰めたいです。'])
    : res.going >= 2 && r.gd >= 0.8 ? P('mud+', ['重い馬場は上手でした。', '道悪は苦にしていません。'])
    : res.going >= 2 && r.gd <= -0.8 ? P('mud-', ['馬場に脚を取られて、走りづらそうでした。', 'この馬場は合っていませんでした。'])
      : wrongSf ? (rc.sf === '芝' ? P('sfT', ['芝よりダートのほうが走りやすそうです。', '芝だと切れ負けします。']) : P('sfD', ['砂をかぶって嫌がっていました。芝のほうが合っています。', 'ダートは合っていない感じです。']))
        : dd > 400 && !win ? P('far', ['最後は距離が少し長かったかもしれません。', 'この距離だと最後に甘くなります。'])
          : dd < -400 && !win ? P('near', ['この距離だと忙しいです。もう少し長いほうがいい。', '流れが速すぎて、ついていくのに精一杯でした。'])
            : upRank <= 2 && !win ? P('up1', [`上がり${r.up.toFixed(1)}は${upRank === 1 ? 'メンバー最速' : '2番目'}で、脚は使っています。`, `最後の脚（上がり${r.up.toFixed(1)}）は${upRank === 1 ? 'いちばん' : '上位'}でした。`])
              : r.bwd >= 10 ? P('bw+', ['少し体に余裕がありました。', '馬体が増えて、太め残りの感じでした。'])
                : r.bwd <= -10 ? P('bw-', ['体が少し寂しく見えました。', '馬体が減っていて、本来の力強さがありませんでした。']) : '';
  if (extra) out.push(extra);
  // 3文目: 結果
  const m2 = win && ran[1] ? ran[1].margin : '';
  const res3 = win ? (['ハナ', 'アタマ', 'クビ'].includes(m2) ? P('rc', ['最後はよく凌いでくれました。', '際どかったですが、勝ち切ってくれてよかった。']) : ['大差', '10', '9', '8', '7', '6', '5', '4', '3'].includes(m2) ? P('rb', ['着差以上に強い内容でした。', '能力の違いを見せてくれました。']) : P('rw', ['よく頑張ってくれました。', 'うまく力を出せました。']))
    : fin === 2 ? (['ハナ', 'アタマ', 'クビ', '1/2'].includes(r.margin) ? P('r2c', [`${r.margin}差でした。勝たせてあげたかったです。`, `${r.margin}差の2着。悔しいです。`]) : P('r2', [`勝ち馬とは${r.margin === '大差' ? '大差' : r.margin + '馬身'}。相手が一枚上でした。`, '勝ち馬が強かったです。']))
      : fin <= 5 ? (lens < 2 ? P('r3c', ['勝ち負けまであと少しでした。', '上位とはほとんど差がありません。']) : P('r5', [`${fin}着は確保してくれました。`, '次につながる内容だと思います。']))
        : lens > 12 ? P('rf', ['大きく離されてしまい、今の力では厳しい相手でした。', '今日は相手が強すぎました。'])
          : r.pop <= 3 ? P('rp', ['人気に応えられず、申し訳ありません。', '期待していただいたのに、すみません。'])
            : fin >= N - 1 ? P('rl', ['今日は力を出せませんでした。', '何が悪かったのか、もう一度確かめたいです。']) : P('rm', ['力は出してくれています。', '着順ほど負けてはいません。', '展開ひとつで、もっとやれるはずです。']);
  out.push(res3);
  return out.join('');
}

// 調教師のコメント（1〜2文）。週が替わったあとに、その馬の今の予定（rotPlan）から次走を話す
function trainerComment(res, r, h) {
  const rc = res.rc, key = [res.y, res.wk, rc.id, h.id], P = (tag, list) => cmtPick(key, tag, list);
  if (h.st !== 'train') return P('gone', ['ここまでよく頑張ってくれました。', 'お疲れさまでした。この馬には本当に感謝しています。']);
  if (isInj(h)) { const m = WEEKS[h.injW % WEEKS.length].m; return P('inj', [`残念ながら故障が見つかりました。治療に専念させて、${m}月ごろの復帰を目指します。`, `脚元に異常が出たので、休ませます。復帰は${m}月ごろの見込みです。`]); }
  const ran = res.runners.filter(x => !x.stop), fin = ran.indexOf(r) + 1, out = [];
  if (h.loc) return locTrainerComment(res, r, h, fin, P);   // 南関東の所属（local.js）
  // 1文目: 結果とクラス
  if (fin === 1) {
    if (isG1(rc)) out.push(P('g1', ['最高の結果です。馬をほめてあげたい。', 'スタッフ一同、本当にうれしいです。']));
    else if (isGraded(rc)) out.push(P('gw', ['重賞を勝てたのは大きいです。', 'これで胸を張って大きいところへ行けます。']));
    else if (rc.cls === 'op') out.push(P('opw', ['オープンでも勝ち負けできる力がついてきました。', '次は重賞でも楽しみです。']));
    else if (horseLevel(h) >= 4) out.push(P('op', ['これでオープン入り。次は重賞も視野に入れます。', 'オープンに上がったので、ここからが本番です。']));
    else { const tj = tiJudge(r.ti, tiStd(rc)); out.push(`これで${CLS[horseClass(h)].nm}。${tj === '優秀' || tj === '速い' ? P('upT', ['時計も速いので、上のクラスでも楽しみです。', `時計も${tj === '優秀' ? '優秀で' : '速く'}、上でも通用すると思います。`]) : P('up', ['上のクラスでも楽しみです。', '一つずつ上がっていきたいです。'])}`); }
  } else if (h.fat > 50) out.push(P('tired', ['疲れが出ているので、しっかり休ませます。', 'レースの疲れが見えるので、無理はさせません。']));
  else if (r.bwd <= -10) out.push(P('thin', ['馬体を戻すことを優先します。', '体重が減っていたので、まずは体を戻します。']));
  else out.push(fin <= 3 ? P('good', ['いい内容でした。', '状態は上向いています。', '力をつけてきました。']) : P('ok', ['レース後も脚元は大丈夫です。', '使ったことで良くなってくると思います。', '状態は変わりありません。']));
  // 2文目: 次の予定（自分で決める馬は登録のとおり）
  const plan = rotPlan(h), next = plan.runs[0], now = absWeek();
  if (!next) out.push(rotLocked(h) ? P('lock', ['次のレースはオーナーにお任せします。', '次走はオーナーと相談して決めます。']) : P('none', ['次走は状態を見て決めます。', 'しばらく様子を見てから、次を考えます。']));
  else {
    const p = next.p, when = `${p.m}月の${esc(p.nm)}`, gap = next.w - (res.y * WEEKS.length + res.wk), iv = gap >= 2 && gap <= 10 ? `中${gap - 1}週で、` : '次は', rest = plan.rests.find(s => s.from <= now + 1 && s.to >= now);
    const tgt = plan.target && plan.target !== next && plan.target.w > next.w ? plan.target : null;
    if (rest && rest.why === '夏休み') out.push(P('sum', [`夏は休ませて、秋は${when}から始動します。`, `ここで夏休みに入れて、${when}で復帰させます。`]));
    else if (rest && rest.why === '放牧') out.push(P('brk', [`一度放牧に出して、${when}で復帰させる予定です。`, `ここで少し休ませて、${when}を目標に乗り込みます。`]));
    else if (next.why.includes('前哨戦')) out.push(P('trial', [`次は${when}で、${esc(next.why.replace(/の前哨戦.*/, ''))}の優先出走権を取りにいきます。`, `${when}を使って、${esc(next.why.replace(/の前哨戦.*/, ''))}を目指します。`]));
    else if (tgt) out.push(P('tgt', [`${when}を使って、${esc(tgt.p.nm)}が目標です。`, `${when}から${esc(tgt.p.nm)}へ向かう予定です。`]));
    else out.push(P('next', [`${iv}${when}（${p.sf}${p.dist}m）を予定しています。`, `${when}に向けて調整していきます。`, `問題がなければ、${when}に向かいます。`]));
  }
  return out.join('');
}

// 週が替わったあとに、その週の自分の馬のレースにコメントを付ける（nextWeek の最後、予定を立て直したあと）
function raceComments(rep) {
  for (const res of rep.races) for (const r of res.runners) {
    if (!r.mine) continue;
    const h = S.horses[r.hid]; if (!h) continue;
    const t = h.loc ? locTrainer(h) : ensureTrainer(h), jk = jockeyComment(res, r, h), tr = trainerComment(res, r, h);   // 南関東の所属（引退した馬も）は、その場の調教師
    r.cmt = { jk, tr, jn: jkLabel(r), tn: t.nm };
    const e = h.hist && h.hist[0];
    if (e && e[0] === res.y && e[2] === res.rc.nm) e[18] = [jk, tr, t.nm];
    (h.hist || []).forEach((x, i) => { if (i >= CMT_KEEP && x[18]) x[18] = null; });
  }
}

// レース前の調教師のコメント（追い切り・状態・意気込み）。出走登録の画面と出馬表に出す。
// 今の力・疲れ・前走からの間隔と、ローテーションの予定（目標・前哨戦・登録）・見込みの印から作る（保存しない。同じ週なら同じ文）
function preComment(h, p) {
  if (h.loc) return locPreComment(h, p);   // 南関東の所属の馬（交流重賞の出馬表。local.js）
  const rc = raceOf(p), key = [S.year, S.week, p.id, h.id, 'pre'], P = (tag, list) => cmtPick(key, tag, list);
  const t = ensureTrainer(h), now = absWeek(), iv = h.lastW != null ? now - h.lastW : null, u = k => hashU(S.seed || 1, 'oikiri', S.year, S.week, h.id, k);
  // 最終追い切り: 美浦は坂路かWコース、栗東は坂路かCW。時計は今の力と疲れと調子（厩舎の見立て）から（強い馬・疲れのない馬・調子の良い馬ほど速い）
  const cm = condMark(h), R = (baseRating(h, rc.sf, rc.dist) + xpBonus(h)) * curMul(h) - fatPen(h), z = (R - 70) / 8 + cm.v / 3, f = h.fat / 20, hill = u('c') < 0.55;
  const tt = hill ? clamp(53.0 - 0.8 * z + (u('t') - 0.5) * 1.2 + f, 49.8, 56.5) : clamp(82.8 - 1.3 * z + (u('t') - 0.5) * 2 + 1.5 * f, 78.8, 87.0);
  const l1 = clamp(12.4 - 0.35 * z + (u('l') - 0.5) * 0.6 + 0.3 * f, 11.0, 13.6), good = hill ? tt <= 52.4 : tt <= 81.8;
  const work = `${t.blk === '美浦' ? '美浦' : '栗東'}${hill ? '坂路' : t.blk === '美浦' ? 'Wコース' : 'CW'}で${hill ? '4F' : '6F'} ${tt.toFixed(1)}秒、ラスト1F ${l1.toFixed(1)}秒`;
  const out = [P('work', [`最終追い切りは${work}。`, `追い切りは${work}と、${good ? '動きは上々です' : 'まずまずの動きでした'}。`, `今週は${work}と追い切りました${good ? '。いい動きでした' : ''}。`])];
  // 状態: デビュー・休み明け・詰まった間隔・疲れ・順調
  out.push(!h.r.n ? P('debut', ['ゲートも問題なく、仕上がりは上々です。', '初めての実戦ですが、調教では素質の高さを見せています。'])
    : iv != null && iv >= 10 ? P('fresh', ['休み明けですが、乗り込みは十分です。', '久々なので、ここを使って良くなってくると思います。'])
      : iv != null && iv <= 3 ? P('tight', ['間隔が詰まっているので、軽めの調整にしました。', '使い詰めなので、疲れを残さないようにしました。'])
        : h.fat > REST_FAT ? P('tired', ['疲れが少し残っていますが、気配は悪くありません。'])
          // 調子（厩舎の見立て。condMark の5段階）
          : cm.i === 0 ? P('top', ['状態は最高です。今がいちばんいい時かもしれません。', '気配が素晴らしく、状態は文句なしです。'])
            : cm.i === 1 ? P('up', ['状態は上向きです。', '叩いた上積みがあります。', '前走より良くなっています。'])
              : cm.i === 3 ? P('down', ['少し調子が落ちているので、様子を見ながら仕上げました。', '前走ほどの気配ではありません。'])
                : cm.i === 4 ? P('low', ['状態がひと息で、正直なところ良くはありません。', '調子が戻りきっていないので、今回は厳しいかもしれません。'])
                  : P('ok', ['状態は変わりなく、順調です。', '前走のあとも順調に来ています。']));
  // 意気込み: ローテーションの予定（目標・前哨戦・登録）、格上挑戦、見込みの印
  const run = rotPlan(h).runs.find(r => r.id === p.id), why = run ? run.why : '', m = markMargin(h, rc);
  const to = why.includes('前哨戦') ? why.replace(/の前哨戦.*/, '') : '';
  out.push(why.startsWith('目標') ? P('tgt', ['ここが目標でした。いい状態で臨めます。', 'このレースを目標に仕上げてきました。'])
    : to ? P('trial', [`${esc(to)}へ向けて、ここで権利を取りたいです。`, `${esc(to)}に出るためにも、結果を出したいです。`])
      : run && run.pin ? P('pin', ['オーナーのご希望のレース。結果で応えたいです。', '狙っていたレースなので、いい状態で出せてよかったです。'])
      : isChallenge(h, p) ? P('chal', ['格上挑戦ですが、どこまでやれるか楽しみです。', '相手は強くなりますが、力は通用すると思います。'])
        : m >= 4 ? P('m4', ['勝ち負けになると思います。', '能力的には上位です。いい競馬をしてくれるはず。'])
          : m >= 0 ? P('m0', ['上位争いを期待しています。', '流れひとつで勝ち負けです。'])
            : m >= -3 ? P('m3', ['相手は揃いましたが、展開ひとつです。', '掲示板には来てほしいです。'])
              : P('m7', ['相手は強いですが、経験を積ませたいです。', '今回は胸を借りるつもりで。']));
  return out.join('');
}
