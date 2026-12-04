// 名馬の能力・因子・毛色、父系の系統、ニックス
'use strict';

const STATS = ['spd', 'sta', 'pow', 'qui', 'gut', 'int'];

const STAT_JP = { spd: 'スピード', sta: 'スタミナ', pow: 'パワー', qui: '瞬発力', gut: '根性', int: '賢さ' };

const FACT_JP = { spd: 'スピード', sta: 'スタミナ', pow: 'パワー', qui: '瞬発', gut: '根性', int: '精神' };

// 名馬（FD・FM）の能力6つは、読み込むときに一律にこれだけ足す（99まで）。2026年の種牡馬・名牝は競走成績からの式で付けていて、
// 同じ式を名馬に当てると、ここに手で書いた値より平均3.8点高い（tools/stud/build_report.txt、47頭）。足して尺度をそろえる
const LEGEND_LIFT = 4;

// 名馬（FD）の実際の供用: [初めて種付けした年, 最後に種付けした年（2026年も供用中なら null）, 死んだ年（生きていれば null）]。
// 2026-11-24 に調べ、別に確かめ直した（出典は tools/stud/legend_stud.tsv）。馬の頁に出す。供用中の9頭は stock.js の LEGEND_STAND
const STUD_LIFE = {
  ndancer: [1965, 1987, 1990], nijinsky: [1971, 1991, 1992], halo: [1975, 1997, 2000], roberto: [1974, 1988, 1988], secretariat: [1974, 1989, 1989],
  mrp: [1975, 1999, 1999], northerntaste: [1976, 1999, 2004], maruzensky: [1978, 1997, 1997], danzig: [1981, 2004, 2006], nureyev: [1981, 2001, 2001],
  rudolf: [1987, 2004, 2011], sadlers: [1985, 2008, 2011], tonybin: [1989, 2000, 2000], dancingbrave: [1987, 1999, 1999], stormcat: [1988, 2008, 2013],
  brianstime: [1990, 2013, 2013], sunday: [1991, 2002, 2002], danehill: [1990, 2003, 2003], mcqueen: [1994, 2006, 2006], teio: [1995, 2013, 2013],
  sakurabakushin: [1995, 2011, 2011], kingmambo: [1994, 2010, 2016], staygold: [2002, 2014, 2015], specialweek: [2000, 2016, 2018], grasswonder: [2001, 2020, 2025],
  elcondor: [2000, 2002, 2002], tachyon: [2002, 2009, 2009], kurofune: [2002, 2018, 2021], galileo: [2002, 2021, 2021], symbolikriss: [2004, 2019, 2020],
  heartscry: [2007, 2020, 2023], blacktide: [2009, null, null], kingkame: [2005, 2018, 2019], deep: [2007, 2019, 2019], kanaloa: [2014, null, null],
  orfevre: [2014, null, null], goldship: [2016, null, null], kizuna: [2016, null, null], epiphaneia: [2016, null, null], duramente: [2017, 2021, 2021],
  kitasan: [2018, null, null], contrail: [2022, null, null], equinox: [2024, null, null],
};

// 種牡馬: [スピード,スタミナ,パワー,瞬発力,根性,賢さ, 適距離, 芝適性(-1ダ〜1芝), 成長(-1早熟〜1晩成), 気性, 体質, 種付け料(万円), 因子, 紹介]
const FD = {
  sunday: [90, 82, 80, 95, 92, 78, 2000, .6, 0, 82, 75, 3000, 'qui,gut', '米二冠馬。日本の血統地図を塗り替えた大種牡馬'],
  deep: [93, 85, 72, 99, 85, 85, 2200, .9, .1, 55, 80, 3000, 'qui,spd', '無敗の三冠馬。「飛ぶ」と評された末脚'],
  blacktide: [82, 80, 80, 85, 80, 72, 2000, .8, 0, 55, 70, 300, '', 'ディープインパクトの全兄。キタサンブラックの父'],
  staygold: [80, 90, 75, 85, 96, 70, 2400, .8, .6, 92, 85, 800, 'gut,sta', '香港ヴァーズで悲願のG1制覇。激しい気性'],
  heartscry: [82, 92, 78, 88, 88, 75, 2400, .8, .6, 55, 85, 1000, 'sta', '有馬記念でディープインパクトを破った'],
  specialweek: [85, 88, 80, 90, 85, 85, 2400, .9, 0, 45, 85, 500, 'sta', '日本ダービー、ジャパンカップ'],
  tachyon: [92, 78, 80, 92, 82, 80, 2000, .8, -.3, 55, 55, 700, 'spd', '無敗で皐月賞を制した幻の三冠候補'],
  kingkame: [88, 80, 90, 85, 82, 85, 2000, .3, 0, 45, 85, 1500, 'pow,spd', 'NHKマイルカップと日本ダービーの変則二冠'],
  kanaloa: [97, 65, 85, 90, 80, 82, 1400, .6, -.1, 50, 85, 1500, 'spd', '香港スプリント連覇の世界的スプリンター'],
  duramente: [92, 85, 88, 94, 84, 75, 2100, .8, -.1, 70, 65, 1000, 'qui,pow', '皐月賞・日本ダービーの二冠'],
  orfevre: [88, 92, 82, 92, 90, 60, 2400, .8, .3, 96, 80, 600, 'sta,gut', '三冠馬。凱旋門賞2年連続2着'],
  goldship: [78, 94, 90, 80, 92, 55, 2600, .7, .5, 99, 90, 300, 'sta,pow', 'G1 6勝。気まぐれな芦毛の怪物'],
  kitasan: [85, 94, 85, 82, 96, 88, 2600, .8, .5, 40, 95, 2000, 'sta,gut', 'G1 7勝。タフさと先行力'],
  equinox: [95, 88, 82, 96, 85, 90, 2200, .9, .1, 45, 80, 2000, 'spd,qui', 'G1 6勝。世界ランキング1位'],
  contrail: [90, 86, 78, 94, 84, 88, 2200, .9, 0, 40, 85, 1200, 'qui', '父子二代の無敗三冠馬'],
  kizuna: [88, 82, 84, 90, 88, 80, 2000, .7, 0, 55, 85, 1200, 'qui,gut', '日本ダービー馬'],
  epiphaneia: [87, 88, 88, 84, 85, 72, 2200, .7, 0, 78, 85, 1800, 'sta,pow', '菊花賞、ジャパンカップを圧勝'],
  symbolikriss: [84, 86, 88, 82, 84, 82, 2200, .6, .3, 45, 85, 500, 'pow', '天皇賞（秋）・有馬記念を連覇'],
  brianstime: [82, 85, 92, 75, 90, 70, 2200, 0, .2, 70, 85, 500, 'pow,gut', 'ナリタブライアンの父'],
  grasswonder: [87, 82, 90, 85, 90, 75, 2000, .6, 0, 60, 70, 500, 'pow,gut', '有馬記念連覇の栗毛の怪物'],
  elcondor: [86, 85, 92, 82, 88, 82, 2200, .4, -.1, 45, 85, 700, 'pow', 'ジャパンカップ、サンクルー大賞'],
  tonybin: [80, 92, 78, 90, 85, 75, 2400, .8, .4, 50, 80, 600, 'sta,qui', '凱旋門賞馬。長い直線で輝く産駒たち'],
  mcqueen: [78, 98, 82, 72, 92, 88, 3000, .8, .5, 35, 85, 300, 'sta', '天皇賞（春）連覇の名ステイヤー'],
  rudolf: [88, 90, 82, 85, 92, 98, 2400, .8, .2, 30, 85, 400, 'int,sta', '無敗の三冠を含むG1 7勝の「皇帝」'],
  teio: [87, 84, 78, 88, 86, 85, 2200, .8, -.1, 55, 55, 300, 'spd', '無敗の二冠。奇跡の有馬記念'],
  maruzensky: [94, 80, 88, 85, 85, 75, 1800, .5, -.3, 55, 70, 400, 'spd', '8戦無敗、着差合計61馬身'],
  northerntaste: [82, 82, 88, 80, 90, 78, 2000, .5, .6, 50, 90, 500, 'pow,gut', '日本で10度リーディングに輝いた名種牡馬'],
  sakurabakushin: [95, 58, 85, 85, 82, 78, 1200, .6, .2, 50, 90, 400, 'spd', 'スプリンターズステークス連覇'],
  kurofune: [90, 72, 92, 82, 82, 75, 1600, -.1, -.2, 50, 85, 500, 'pow', 'NHKマイルカップ、ジャパンカップダート'],
  dancingbrave: [90, 82, 80, 97, 84, 78, 2000, .9, 0, 50, 70, 600, 'qui', '凱旋門賞を豪脚で制す'],
  halo: [88, 75, 78, 90, 82, 70, 1800, .3, 0, 92, 75, 800, 'spd', 'サンデーサイレンスの父。激しい気性'],
  roberto: [85, 85, 92, 80, 90, 75, 2200, .3, .2, 60, 85, 800, 'pow', '英ダービー馬。パワーを伝える'],
  ndancer: [90, 75, 90, 85, 88, 80, 1800, .3, -.2, 60, 85, 2500, 'spd,pow', '世界の血統を席巻した20世紀最大の種牡馬'],
  nijinsky: [92, 90, 86, 88, 88, 78, 2400, .9, 0, 72, 80, 1200, 'sta,spd', '英三冠馬'],
  nureyev: [90, 80, 84, 92, 84, 78, 1800, .9, -.1, 80, 70, 1000, 'qui', '名牝ミエスクの父'],
  sadlers: [82, 93, 85, 78, 88, 80, 2400, .9, .3, 50, 90, 1800, 'sta', '欧州で14度のリーディングサイアー'],
  galileo: [86, 94, 84, 85, 90, 85, 2400, .9, .2, 45, 90, 2500, 'sta,gut', '英愛ダービー。欧州の帝王'],
  frankel: [98, 85, 86, 95, 90, 85, 1800, .9, 0, 60, 85, 3000, 'spd,qui', '14戦無敗の史上最強マイラー'],
  seathestars: [90, 90, 84, 92, 88, 90, 2200, .9, .1, 40, 90, 1500, 'sta,qui', '英ダービー、凱旋門賞'],
  danzig: [94, 62, 90, 82, 80, 75, 1300, .2, -.4, 60, 75, 1500, 'spd,pow', 'スピードを伝える大種牡馬'],
  danehill: [92, 72, 90, 85, 84, 85, 1400, .6, -.3, 45, 90, 1500, 'spd', '南北半球で活躍したシャトル種牡馬'],
  stormcat: [93, 60, 90, 80, 80, 72, 1300, -.2, -.6, 65, 80, 1500, 'spd,pow', '米国の大種牡馬。早熟のスピード'],
  mrp: [92, 65, 92, 78, 80, 75, 1400, -.4, -.3, 55, 80, 2000, 'spd,pow', 'ダートのスピードを世界に広めた'],
  kingmambo: [90, 80, 90, 86, 84, 82, 1800, .4, 0, 50, 85, 1200, 'pow', '仏英のマイルG1を制覇'],
  secretariat: [96, 88, 92, 88, 90, 80, 2000, .2, 0, 55, 85, 1500, 'spd,sta', '米三冠。ベルモントSを31馬身差'],
  tapit: [90, 78, 92, 80, 85, 80, 1800, -.6, 0, 55, 90, 1800, 'pow', '米国リーディングサイアー。ダートの名血'],
};

// 繁殖牝馬: 同じ並び。12番目は購入価格(万円)
const FM = {
  windinherhair: [82, 85, 72, 86, 80, 80, 2200, .8, .2, 45, 85, 6000, '', 'ディープインパクトの母。英オークス2着'],
  airgroove: [88, 86, 80, 90, 90, 85, 2000, .9, 0, 55, 85, 5000, 'qui', 'オークス、天皇賞（秋）。名牝系の祖'],
  urbansea: [86, 88, 80, 85, 86, 82, 2400, .9, .2, 45, 90, 6000, 'sta', '凱旋門賞馬。ガリレオ、シーザスターズの母'],
  miesque: [92, 72, 82, 92, 86, 82, 1600, .9, -.2, 45, 85, 5000, 'spd', 'BCマイル連覇。キングマンボの母'],
  vodka: [92, 82, 86, 92, 92, 70, 1800, .9, 0, 78, 70, 4000, 'qui,gut', '64年ぶりに日本ダービーを制した牝馬'],
  daiwascarlet: [92, 86, 84, 82, 94, 82, 2000, .7, -.1, 40, 80, 4000, 'spd,gut', '桜花賞、秋華賞、有馬記念'],
  gentildonna: [90, 88, 84, 92, 94, 85, 2200, .9, 0, 50, 85, 5000, 'gut', '牝馬三冠、ジャパンカップ連覇'],
  almondeye: [96, 86, 80, 98, 88, 88, 2000, .9, 0, 60, 80, 8000, 'spd,qui', '牝馬三冠を含む芝G1 9勝'],
  buenavista: [88, 86, 80, 93, 86, 82, 2200, .9, 0, 45, 85, 4500, 'qui', '桜花賞、オークス、ジャパンカップ'],
  libertyisland: [92, 88, 80, 95, 86, 86, 2200, .9, 0, 50, 75, 7000, 'qui', '牝馬三冠'],
  granalegria: [96, 72, 84, 94, 84, 84, 1600, .9, -.1, 60, 80, 5000, 'spd', '桜花賞、安田記念などG1 5勝'],
  sodashi: [90, 76, 84, 86, 85, 72, 1600, .6, -.2, 60, 85, 3000, 'spd', '白毛のG1馬。桜花賞、ヴィクトリアマイル'],
  cesario: [85, 88, 82, 88, 88, 82, 2400, .9, 0, 45, 70, 3500, 'sta', '日米オークス。エピファネイアの母'],
  kind: [85, 72, 80, 82, 78, 80, 1400, .7, -.2, 45, 85, 4000, '', 'フランケルの母'],
  orientalart: [72, 82, 74, 74, 78, 70, 2200, .7, .4, 75, 85, 2500, '', 'オルフェーヴル、ドリームジャーニーの母'],
  goldensash: [70, 78, 72, 74, 80, 70, 2000, .6, .3, 80, 85, 1500, '', 'ステイゴールドの母'],
  natalma: [82, 72, 80, 82, 80, 75, 1400, .3, -.2, 55, 80, 2000, '', 'ノーザンダンサーの母'],
  somethingroyal: [78, 85, 80, 75, 82, 78, 2000, .3, .1, 45, 90, 2000, '', 'セクレタリアトの母'],
  ladyblossom: [75, 65, 80, 74, 72, 70, 1200, 0, -.3, 55, 85, 1500, '', 'ロードカナロアの母'],
  manfath: [76, 74, 78, 76, 74, 72, 1600, .5, 0, 50, 85, 1500, '', 'キングカメハメハの母'],
};

// 血統表の奥にいる祖先の因子
const AF = { nearco: 'spd', nasrullah: 'spd', princequillo: 'sta', nativedancer: 'spd,pow', hailtoreason: 'gut', almahmoud: 'spd', special: 'qui', boldruler: 'spd', raisenative: 'spd', lyphard: 'qui' };

const COATS = {
  '芦毛': 'goldship,kurofune,mcqueen,mejirotitan,mejiroasama,tapit,pointflag,frenchdeputy',
  '白毛': 'sodashi,buchiko,shirayukihime',
  '栗毛': 'orfevre,daiwascarlet,secretariat,urbansea,tachyon,northerntaste,grasswonder,goldensash,orientalart,scarletbouquet',   // マルゼンスキーは鹿毛（netkeiba・JRA。tools/stud/stallion_coats.tsv）
  '青鹿毛': 'sunday,equinox,contrail,kizuna',
  '黒鹿毛': 'staygold,buenavista,specialweek,brianstime,halo,stormcat,blacktide,elcondor,symbolikriss',
};

// 毛色の基の名前（「栗毛（尾花栗毛）」→「栗毛」。色と遺伝はこちらで引く）
const coatBase = c => (c || '鹿毛').replace(/（.*）$/, '');
const COAT_HEX = { '鹿毛': '#7A4A26', '黒鹿毛': '#3E2A1C', '青鹿毛': '#2A1F1A', '青毛': '#141110', '栗毛': '#A9592A', '芦毛': '#B9B7B0', '白毛': '#F3F1EA' };

const LINES = {
  // 三大始祖と、そこから分かれた古い系統（祖の馬は下の LINE_HEAD。父系はエクリプス・ヘロド・マッチェムのどれかを通って三大始祖に届く）
  darley: { nm: 'ダーレーアラビアン系', p: null }, byerley: { nm: 'バイアリーターク系', p: null }, godolphin: { nm: 'ゴドルフィンアラビアン系', p: null },
  eclipse: { nm: 'エクリプス系', p: 'darley' }, herod: { nm: 'ヘロド系', p: 'byerley' }, matchem: { nm: 'マッチェム系', p: 'godolphin' },
  kingfergus: { nm: 'キングファーガス系', p: 'eclipse' }, stsimon: { nm: 'セントサイモン系', p: 'kingfergus' },
  touchstone: { nm: 'タッチストン系', p: 'eclipse' }, hampton: { nm: 'ハンプトン系', p: 'touchstone' }, himyar: { nm: 'ヒムヤー系', p: 'touchstone' },
  birdcatcher: { nm: 'バードキャッチャー系', p: 'eclipse' }, stockwell: { nm: 'ストックウェル系', p: 'birdcatcher' }, bendor: { nm: 'ベンドア系', p: 'stockwell' }, teddy: { nm: 'テディ系', p: 'bendor' },
  isonomy: { nm: 'アイソノミー系', p: 'birdcatcher' },
  nearco: { nm: 'ネアルコ系', p: null }, nasrullah: { nm: 'ナスルーラ系', p: 'nearco' }, greysov: { nm: 'グレイソヴリン系', p: 'nasrullah' }, boldruler: { nm: 'ボールドルーラー系', p: 'nasrullah' },
  royalcharger: { nm: 'ロイヤルチャージャー系', p: 'nearco' }, hailtoreason: { nm: 'ヘイルトゥリーズン系', p: 'royalcharger' }, roberto: { nm: 'ロベルト系', p: 'hailtoreason' },
  halo: { nm: 'ヘイロー系', p: 'hailtoreason' }, sunday: { nm: 'サンデーサイレンス系', p: 'halo' }, deep: { nm: 'ディープインパクト系', p: 'sunday' }, staygold: { nm: 'ステイゴールド系', p: 'sunday' },
  ndancer: { nm: 'ノーザンダンサー系', p: 'nearco' }, nijinsky: { nm: 'ニジンスキー系', p: 'ndancer' }, lyphard: { nm: 'リファール系', p: 'ndancer' }, danzig: { nm: 'ダンジグ系', p: 'ndancer' },
  sadlers: { nm: 'サドラーズウェルズ系', p: 'ndancer' }, stormbird: { nm: 'ストームバード系', p: 'ndancer' }, nureyev: { nm: 'ヌレイエフ系', p: 'ndancer' }, northerntaste: { nm: 'ノーザンテースト系', p: 'ndancer' }, deputy: { nm: 'デピュティミニスター系', p: 'ndancer' },
  nativedancer: { nm: 'ネイティヴダンサー系', p: null }, mrp: { nm: 'ミスタープロスペクター系', p: 'nativedancer' }, kingmambo: { nm: 'キングマンボ系', p: 'mrp' }, kingkame: { nm: 'キングカメハメハ系', p: 'kingmambo' },
  partholon: { nm: 'パーソロン系', p: null }, princequillo: { nm: 'プリンスキロ系', p: null },
};

// 細かい系統（日本語版ウィキペディアの系統の分け方に沿って、2026年の種牡馬が分かれるように足したもの。父系は JBIS・netkeiba の血統表でたどった）。
// [祖の名前（血統表の馬名）, 系統名, 親の系統（LINES の key か祖の名前）]。読み込むときに祖を血統表の id にする（js/core/pedigree.js）。
// すでに LINES にある祖を書くと、親の系統だけを付け替える（デピュティミニスターをヴァイスリージェント系の下に）
const LINE_ADD = [
  ['ハーツクライ', 'ハーツクライ系', 'sunday'], ['ブラックタイド', 'ブラックタイド（キタサンブラック）系', 'sunday'], ['ゴールドアリュール', 'ゴールドアリュール系', 'sunday'],
  ['ダイワメジャー', 'ダイワメジャー系', 'sunday'], ['フジキセキ', 'フジキセキ系', 'sunday'], ['アグネスタキオン', 'アグネスタキオン系', 'sunday'], ['オルフェーヴル', 'オルフェーヴル系', 'staygold'],
  ['シルヴァーホーク', 'シルヴァーホーク（グラスワンダー）系', 'roberto'], ['シンボリクリスエス', 'エピファネイア（シンボリクリスエス）系', 'roberto'],
  ['ロードカナロア', 'ロードカナロア系', 'kingkame'], ['ルーラーシップ', 'ルーラーシップ系', 'kingkame'],
  ['フォーティナイナー', 'フォーティナイナー系', 'mrp'], ['アンブライドルド', 'アンブライドルド系', 'mrp'], ['Gone West', 'ゴーンウェスト系', 'mrp'], ['シーキングザゴールド', 'シーキングザゴールド系', 'mrp'],
  ['ストームキャット', 'ストームキャット系', 'stormbird'], ['ヘネシー', 'ヘネシー系', 'ストームキャット'], ['ハーランズホリデー', 'ハーランズホリデー系', 'ストームキャット'],
  ['デインヒル', 'デインヒル系', 'danzig'], ['グリーンデザート', 'グリーンデザート系', 'danzig'], ['ガリレオ', 'ガリレオ系', 'sadlers'], ['フランケル', 'フランケル系', 'ガリレオ'],
  ['Vice Regent', 'ヴァイスリージェント系', 'ndancer'], ['Deputy Minister', 'デピュティミニスター系', 'Vice Regent'], ['ダンシングブレーヴ', 'ダンシングブレーヴ系', 'lyphard'], ['トライマイベスト', 'トライマイベスト系', 'ndancer'],
  ['エーピーインディ', 'エーピーインディ系', 'boldruler'], ['テスコボーイ', 'テスコボーイ系', 'nasrullah'], ['トニービン', 'トニービン系', 'greysov'],
  ['Tourbillon', 'トウルビヨン系', 'herod'], ['Hyperion', 'ハイペリオン系', 'hampton'],
];
// 上の血筋（ネアルコ系の親をファラリス系になど）と古い大系統の中の系統。書き方は LINE_ADD と同じ。どれも、いまの系統の馬の系統は変えない（その他だった馬だけが入る）。
// ここで新しくできた系統と LINE_X は、前のセーブの自家ニックス（S.nicks）を引くときはないものとする（js/core/pedigree.js の oldLineOf）
const LINE_UP = [
  ['Phalaris', 'ファラリス系', 'bendor'], ['nearco', 'ネアルコ系', 'Phalaris'], ['nativedancer', 'ネイティヴダンサー系', 'Phalaris'], ['Swynford', 'スインフォード系', 'isonomy'],
  ['partholon', 'パーソロン系', 'Tourbillon'], ['Prince Rose', 'プリンスローズ系', 'stsimon'], ['princequillo', 'プリンスキロ系', 'Prince Rose'], ['Ribot', 'リボー系', 'stsimon'], ["Man o'War", 'マンノウォー系', 'matchem'],
];
// 父系の記録が途切れる祖（血統表に父がいない馬）と、系統の始まりの馬（テディ）の系統。{ 系統（LINES の key か祖の名前）: [馬名] }。
// 読み込むときに x（系統の key）にする（js/core/pedigree.js）。父系は JBIS・netkeiba の血統表と各国の種牡馬録から。同じ名前の馬が何頭かいるときは id で書く（Roi Herode）
// （サーギャラハッドは js/data/stock.js の生年を推した行で父がいなかった。js/data/pedfill.js の ID_ALIAS で Sir Gallahad（1920、Teddy の仔）にまとめたので外した）
const LINE_X = {
  Hyperion: ['Owen Tudor', 'Heliopolis', 'Swaps', 'Will Somers', 'Henry the Seventh', 'ヴィエナ', 'アックアック', 'Biscay', 'Formidable', 'シェリフズスター'],
  hampton: ['Bayardo', 'Dark Ronald', 'Winalot', "Artist's Proof", 'Alchimist', 'Literat', 'Vandale', 'Grey Dawn', 'シーホーク'],
  stsimon: ['Persimmon', 'Rabelais', 'Chaucer', 'Rialto', 'Vatout', 'Migoli', 'Bellini', "Charles O'Malley"], 'Prince Rose': ['Sicambre'], princequillo: ['Verbatim', 'Poker'],
  teddy: ['Teddy', 'Asterus', 'Brumeux', 'Deux-Pour-Cent', 'Gallant Fox', 'Sun Again', 'Sunglow', 'Timeless Moment'],
  herod: ['j334799', 'w590d94db', 'The Tetrarch', 'Tetratema', 'Ksar', 'セフト', 'Royal Minstrel'], Tourbillon: ['Klairon', 'Luthier', 'Crozier'],
  matchem: ['Fair Play', 'Bunty Lawless', 'Marcovil', 'Hurry On', 'Chamossaire', 'シェシューン'], "Man o'War": ['Intent', 'レリック', 'Buisson Ardent', 'Olden Times', 'シルバーシャーク', 'Skywalker', 'Coastal Traffic'],
  himyar: ['Disguise', 'Black Servant', 'Balladier', 'Double Jay', 'Equipoise', 'Equestrian', 'Minnesota Mac', 'Dr. Fager'],
  Phalaris: ['Fairway', 'Wilkes', 'ピットカーン', 'Blue Peter', 'General'], Swynford: ['St. Germans', 'Big Game', 'Vieux Manoir', 'Tamerlane', 'Al Hattab', 'バスティノ', 'Vertex', 'Brantome', 'The Axe', 'Mr. Trouble'],
  nearco: ['デリングドゥ', 'トップヴィル', 'Mossborough'], nasrullah: ['Naskra', 'ラインゴールド', 'Elegant Air'], greysov: ['フォルティノ', 'シービークロス', 'シベリアンエクスプレス', 'ケンマール'],
  boldruler: ['What a Pleasure', 'Bold Bidder', 'Cornish Prince', 'Boldnesian', 'Bold Ruckus', 'ダストコマンダー', 'Well Decorated'],
  royalcharger: ['First Landing', 'Cyane', "Captain's Gig", 'Best Turn'], hailtoreason: ['Mr. Leader'],
  nativedancer: ['エタン', 'Dan Cupid', 'イクスクルーシヴネイティヴ', 'アークティックターン'], mrp: ['Northern Prospect', 'Two Punch'], ndancer: ["Hero's Honor"], nijinsky: ['Whiskey Road', 'Hostage'], nureyev: ['ソヴィエトスター'],
};
// 系統の祖の馬（{ 系統の key: 馬名か id }）。血統表にこの馬がいれば、父系はここで止まってこの系統になる（父が血統表にいても、ここが系統の始まり）。
// 三大始祖と、そこから分かれた古い系統の祖。tools/sirefill は、血統表のどの馬もこの馬か系統の祖に届くまで父をたどって足す（js/data/sirefill.js）
const LINE_HEAD = {
  darley: 'Darley Arabian', byerley: 'Byerley Turk', godolphin: 'Godolphin Arabian', eclipse: 'Eclipse', herod: 'Herod', matchem: 'Matchem',
  kingfergus: 'King Fergus', touchstone: 'Touchstone', birdcatcher: 'Birdcatcher', stockwell: 'Stockwell', bendor: 'Bend Or', isonomy: 'Isonomy',
  hampton: 'Hampton', himyar: 'Himyar', stsimon: 'St. Simon',
};
// 大系統（系譜タブの系統図の見出しと、血統表の色分け）。k は系統の key（祖の名前でもよい。読み込むときに id にする）、f は三大始祖（FOUNDERS の k。書かなければダーレーアラビアン）、
// c は色（css の --lg-*）、up は上の血筋（1つの矢印が1代。三大始祖まで）、alt はこの大系統に入れる上の系統（三大始祖そのもの）。
// 系統の木をたどって最初に当たったものになる。父系は三大始祖のどれかに届くので、どの系統もどれかの大系統に入る（父系が血統表で途切れた馬だけ「父系不明」）。
// old は古い大系統（血統表では斜線の淡い色）。いまの主な5つ（サンデー・ロイヤルチャージャー・ノーザンダンサー・ナスルーラ・ミスプロ）だけ斜線なし
const LINE_GROUPS = [
  { k: 'sunday', nm: 'サンデーサイレンス系', c: 'sunday', up: 'ヘイロー ← ヘイルトゥリーズン ← ターントゥ ← ロイヤルチャージャー ← ネアルコ ← ファロス ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'royalcharger', nm: 'ロイヤルチャージャー系', c: 'royal', up: 'ネアルコ ← ファロス ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'ndancer', nm: 'ノーザンダンサー系', c: 'ndancer', up: 'ニアークティック ← ネアルコ ← ファロス ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'nasrullah', nm: 'ナスルーラ系', c: 'nasrullah', up: 'ネアルコ ← ファロス ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'mrp', nm: 'ミスタープロスペクター系', c: 'mrp', up: 'レイズアネイティヴ ← ネイティヴダンサー ← ポリネシアン ← アンブレイカブル ← シックル ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'nativedancer', nm: 'ネイティヴダンサー系', c: 'native', old: true, up: 'ポリネシアン ← アンブレイカブル ← シックル ← ファラリス ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'Phalaris', nm: 'ファラリス系', c: 'phalaris', old: true, up: 'ポリメラス ← シリーン ← ボナヴィスタ ← ベンドア ← ドンカスター ← ストックウェル ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'hampton', nm: 'ハンプトン系', c: 'hampton', old: true, up: 'ロードクリフデン ← ニューミンスター ← タッチストン ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'stsimon', nm: 'セントサイモン系', c: 'stsimon', old: true, up: 'ガロピン ← ヴェデット ← ヴォルティジュール ← … ← キングファーガス ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'teddy', nm: 'テディ系', c: 'teddy', old: true, up: 'アジャックス ← フライングフォックス ← オーム ← オーモンド ← ベンドア ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'Swynford', nm: 'スインフォード系', c: 'swynford', old: true, up: 'ジョンオゴーント ← アイシングラス ← アイソノミー ← スターリング ← オックスフォード ← バードキャッチャー ← … ← エクリプス ← … ← ダーレーアラビアン' },
  { k: 'eclipse', alt: ['darley'], nm: 'エクリプス系', c: 'eclipse', old: true, up: 'マースク ← スクァート ← バートレッツチルダーズ ← ダーレーアラビアン' },
  { k: 'herod', f: 'byerley', alt: ['byerley'], nm: 'ヘロド系', c: 'herod', old: true, up: 'ターター ← パートナー ← ジグ ← バイアリーターク' },
  { k: 'matchem', f: 'godolphin', alt: ['godolphin'], nm: 'マッチェム系', c: 'matchem', old: true, up: 'ケード ← ゴドルフィンアラビアン' },
];
// 三大始祖（系統図のいちばん上）。エクリプス・ヘロド・マッチェムはその子孫で、いまの父系はみなこの3頭を通る（三大系統）
const FOUNDERS = [{ k: 'darley', nm: 'ダーレーアラビアン', y: 1700 }, { k: 'byerley', nm: 'バイアリーターク', y: 1680 }, { k: 'godolphin', nm: 'ゴドルフィンアラビアン', y: 1724 }];
// 種付けタブの絞り込みの大系統（この下の系統が小系統になる）
const BIG_LINES = ['sunday', 'roberto', 'ndancer', 'mrp', 'nasrullah'];

const NICKS = [
  { s: 'staygold', ds: 'mcqueen', nm: '黄金配合（ステイゴールド×メジロマックイーン）', b: { sta: 4, gut: 3 } },
  { s: 'deep', ds: 'stormcat', nm: 'ディープインパクト×ストームキャット', b: { spd: 3, qui: 3 } },
  { s: 'kingkame', ds: 'sunday', nm: 'キングカメハメハ×サンデーサイレンス系', b: { pow: 3, qui: 2 } },
  { s: 'roberto', ds: 'sunday', nm: 'ロベルト系×サンデーサイレンス系', b: { pow: 3, sta: 2 } },
  { s: 'sunday', ds: 'greysov', nm: 'サンデーサイレンス系×トニービン', b: { sta: 3, qui: 2 } },
  { s: 'sunday', ds: 'ndancer', nm: 'サンデーサイレンス系×ノーザンダンサー系', b: { spd: 2, qui: 2 } },
  { s: 'mrp', ds: 'ndancer', nm: 'ミスタープロスペクター系×ノーザンダンサー系', b: { spd: 3, pow: 2 } },
  { s: 'sadlers', ds: 'danzig', nm: 'サドラーズウェルズ系×ダンジグ系', b: { sta: 2, spd: 2 } },
  { s: 'ndancer', ds: 'mrp', nm: 'ノーザンダンサー系×ミスタープロスペクター系', b: { pow: 2, spd: 2 } },
];
