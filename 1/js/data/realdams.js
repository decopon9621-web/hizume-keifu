// 常駐ライバル（js/data/rivals.js の RIVAL_SEED）の実際の牝系。netkeiba の5代血統表（db.netkeiba.com/horse/ped/<id>/、2026-11-23 に取得）から、母・2代母・3代母・4代母・5代母の実名と生年・その父を取った。tools/realdams で再生成する（手で直さない）
// 牝馬は実名のまま（名牝・種牡馬と同じ）。付け直すのはライバルの馬だけ（キーはライバルのゲームでの名前）。5代母は表に名前しか無い（生年・父が無い）
'use strict';

// ライバルの名前 → [[母の生年|null, 母の父の id, 母の名前], [2代母…], [3代母…], [4代母…], [null, null, 5代母の名前]]（父の id は REAL か下の PED_ADD2）
const REAL_DAMS = {
  'アサヒフラッグ': [[2012, 'w3a3ec4a3', 'トレジャーステイト'], [2001, 'sadlers', 'ワイオラ'], [1996, 'wd26ec598', 'Rubies From Burma'], [1982, 'wcbdd7cb8', 'Perfect Example'], [null, null, 'Bold Example']],
  'フユノバロン': [[2016, 'kanaloa', 'カレンモエ'], [2007, 'kurofune', 'カレンチャン'], [1997, 'tonybin', 'スプリングチケット'], [1984, 'maruzensky', 'カズミハルコマ'], [null, null, 'センシユータカラ']],
  'ハルノステラ': [[2014, 'wda8497f0', 'ネオフレグランス'], [2005, 'wb7399648', 'シャンスイ'], [1983, 'northerntaste', 'ダイナチャイナ'], [1976, 'n000a00040e', 'アスコツトラップ'], [null, null, 'ディープデイーン']],
  'ナツノソング': [[2015, 'n000a012b10', 'トゥウィンクルベリー'], [2005, 'n000a001e13', 'Beatrix Potter'], [1996, 'n000a001f34', 'Great Joy'], [1983, 'wbe239519', 'Cheese Soup'], [null, null, 'Avum']],
  'コガネバロン': [[2014, 'wa1243946', 'ベルカプリ'], [2005, 'w53e2b816', 'ボランス'], [1994, 'n000a002012', 'エクソセット'], [1988, 'w7bf3550e', 'Parliament House'], [null, null, 'Welsh Garden']],
  'ナツノドリーム': [[2017, 'we699f6af', 'アリーハー'], [2010, 'wb48cd137', 'Ashaaqah'], [2005, 'n000a000271', 'Kareemah'], [1996, 'wca174f3f', 'Rahayeb'], [null, null, 'Bashayer']],
  'ハルノグロウ': [[2016, 'deep', 'エレベル'], [2007, 'w9ca9abda', 'オンヴェラ'], [1996, 'n000a001fe1', 'Karmifira'], [1984, 'n000a00198f', 'Karmiska'], [null, null, 'Karmisyn']],
  'カゼノオペラ': [[2009, 'deep', 'モルトフェリーチェ'], [2000, 'wab99e434', 'レンドフェリーチェ'], [1995, 'n000a001de3', 'レンII'], [1985, 'j336769', 'In The Rigging'], [null, null, 'Love\'s Dream']],
  'アオバサーガ': [[2017, 'n000a019850', 'ファッチョイオ'], [2009, 'n000a0114b8', 'Fularmada'], [2001, 'n000a0022c1', 'Step Danzer'], [1994, 'w517545e4', 'Salsa Sound'], [null, null, 'Stua']],
  'フユノハート': [[2009, 'heartscry', 'ジャストザハピネス'], [2002, 'wa43ea8cb', 'エレガントトーク'], [1990, 'n000a002192', 'Sheena\'s Gold'], [1969, 'w3918ece1', 'Afasheen'], [null, null, 'Aimee']],
  'カゼノヤマト': [[2019, 'galileo', 'リヴィア'], [2013, 'w2079081', 'リプリートII'], [1998, 'danehill', 'Banks Hill'], [1991, 'w3d96e729', 'Hasili'], [null, null, 'Kerali']],
  'ルリイロホマレ': [[2012, 'waa7754b0', 'トウシンハンター'], [2008, 'w88359e4f', 'トレンドハンター'], [2000, 'brianstime', 'ロイヤルペルラ'], [1994, 'stormcat', 'スターマイライフ'], [null, null, 'Great Lady M.']],
  'シロガネカノン': [[2015, 'kingkame', 'シーリア'], [2002, 'specialweek', 'シーザリオ'], [1990, 'sadlers', 'キロフプリミエール'], [1975, 'j334285', 'Querida'], [null, null, 'Principia']],
  'コガネブレイズ': [[2019, 'wc9fe5b61', 'トニトーズ'], [2012, 'w7f8baef4', 'Cry Value'], [2005, 'apindy', 'Value Stream'], [1995, 'stormcat', 'Storm Beauty'], [null, null, 'Stick to Beauty']],
  'アオバアロー': [[2008, 'deep', 'グルヴェイグ'], [1993, 'tonybin', 'エアグルーヴ'], [1980, 'northerntaste', 'ダイナカール'], [1973, 'j333243', 'シャダイフェザー'], [null, null, 'パロクサイド']],
  'ホシノギフト': [[2016, 'w3aa245e5', 'Yako'], [2000, 'wd8494ba3', 'Most Awesome'], [1993, 'n000a0017cf', 'Ms. Mostly'], [1985, 'w5b544241', 'Mostly Misty'], [null, null, 'Tappahannock']],
  'タカネホマレ': [[2012, 'deep', 'クルミナル'], [2002, 'wb62bd932', 'クルソラ'], [1995, 'n000a002216', 'Calorica'], [1989, 'n000a0103ce', 'Canchera'], [null, null, 'Cargada']],
  'コガネディーヴァ': [[2014, 'n000a012d4d', 'アイスパステル'], [1998, 'sunday', 'ミリオンギフト'], [1985, 'nijinsky', 'メイプルジンスキー'], [1979, 'mrp', 'Gold Beauty'], [null, null, 'Stick to Beauty']],
  'ミドリノアカツキ': [[2019, 'n000a012c85', 'タングリトナ'], [2013, 'n000a011c99', 'Sallustiana'], [2007, 'n000a01fbca', 'Skympy'], [2001, 'n000a001ea6', 'Sky Cat'], [null, null, 'Super Cat']],
  'ルリイロミラージュ': [[2015, 'wa847d7cc', 'Ferdinanda'], [2005, 'w37b1274e', 'My Mammy'], [1995, 'w17ba6191', 'Divine Dixie'], [1987, 'seattleslew', 'Hail Atlantis'], [null, null, 'Flippers']],
  'ユウヒキセキ': [[2015, 'n000a012d51', 'ハナオウギ'], [2010, 'n000a01239c', 'インターリム'], [2003, 'w91256b96', 'ジョコンダII'], [1999, 'wcbac3111', 'La Joconde'], [null, null, 'Lust']],
  'カゼノサクヤ': [[2014, 'w71e83c4c', 'スノースター'], [2009, 'n000a00fe93', 'Central Line'], [2003, 'wa847d7cc', 'Causeway Lass'], [1982, 'n000a001af0', 'Canny Lass'], [null, null, 'Jesmond Lass']],
  'ハルノゼファー': [[2006, 'wdaf692b0', 'ユキノクイーン'], [1994, 'n1979101459', 'ラスターゲイン'], [1980, 'j335203', 'カランボラ'], [1968, 'wf26a5e6c', 'Dusk'], [null, null, 'Tropic Star']],
  'ミナトアロー': [[2011, 'kurofune', 'シーヴァージア'], [1994, 'brianstime', 'フラワータテヤマ'], [1985, 'northerntaste', 'ワンボールドビッド'], [1976, 'n000a00040e', 'アスコツトラップ'], [null, null, 'ディープデイーン']],
  'ナツノクラウン': [[2012, 'wa418d229', 'アースエンジェル'], [2004, 'n000a00fd81', 'スズカエンジェル'], [1998, 'n000a0021d9', 'イルグンスエンジェル'], [1991, 'w4e901395', 'November Morn'], [null, null, 'Roving Girl']],
  'ハヤセグロウ': [[2010, 'n2000101561', 'ボンジュールココロ'], [1997, 'danehill', 'レディネス'], [1990, 'j336305', 'シュミーダー'], [1978, 'nijinsky', 'Shimmy'], [null, null, 'Amalesian']],
  'ホシノルーチェ': [[2017, 'wa1243946', 'ケープコッド'], [2010, 'wfe8d62ea', 'ハーロンベイ'], [2005, 'stormcat', 'コージーベイ'], [2000, 'w3a0991c8', 'Composure'], [null, null, 'Party Cited']],
  'タカネウイング': [[2015, 'w7f8baef4', 'ビューティフルストリート'], [2009, 'n000a010a66', 'Sky Dreamer'], [2004, 'n000a010b7e', 'To Dream About'], [1995, 'n000a0107d8', 'Beautiful Pleasure'], [null, null, 'Beautiful Bid']],
  'アキノベル': [[2008, 'heartscry', 'エカルラート'], [1987, 'northerntaste', 'スカーレットローズ'], [1971, 'j333950', 'スカーレットインク'], [1962, 'j335402', 'Consentida'], [null, null, 'La Menina']],
  'フユノディーヴァ': [[2014, 'frankel', 'インラグジュアリー'], [2009, 'waa7754b0', 'インランジェリー'], [1998, 'stormcat', 'Cat Chat'], [1991, 'w854714ab', 'Phone Chatter'], [null, null, 'Passing My Way']],
  'ホシノソレイユ': [[2018, 'w3253326', 'グルーヴライン'], [2008, 'kingkame', 'グルーヴィクイーン'], [2001, 'sunday', 'イントゥザグルーヴ'], [1993, 'tonybin', 'エアグルーヴ'], [null, null, 'ダイナカール']],
  'ホシノコハク': [[2008, 'stormcat', 'イマーキュレイトキャット'], [1997, 'mrp', 'Myhrr'], [1984, 'nureyev', 'Miesque'], [1979, 'j336323', 'Pasadoble'], [null, null, 'Santa Quilla']],
  'カゼノレガシー': [[2015, 'deep', 'エバーミランダ'], [2006, 'n000a001c66', 'シリアスアティテュード'], [2001, 'capecross', 'ザミリア'], [1990, 'n000a0016ba', 'Angelic Sounds'], [null, null, 'Twany Angel']],
  'カゼノワルツ': [[2013, 'kurofune', 'チカリータ'], [2005, 'w88359e4f', 'サルスエラ'], [1996, 'nureyev', 'ハルーワソング'], [1988, 'j335274', 'Morn of Song'], [null, null, 'Glorious Song']],
  'ナギサジェット': [[2016, 'wf85b69da', 'フィリアプーラ'], [2001, 'sunday', 'プリンセスカメリア'], [1994, 'sakurayutaka', 'ラトラヴィアータ'], [1984, 'northerntaste', 'サクラハゴロモ'], [null, null, 'クリアアンバー']],
  'コガネアロー': [[2015, 'kingkame', 'レジーナドーロ'], [2005, 'frenchdeputy', 'レジネッタ'], [1997, 'sunday', 'アスペンリーフ'], [1992, 'n000a000076', 'マクダヴィア'], [null, null, 'Northern Aspen']],
  'アキノバロン': [[2012, 'w2079081', 'スターズアンドクラウズ'], [1998, 'n000a00212d', 'Ventura'], [1987, 'n000a0018c5', 'Wedding Bouquet'], [1981, 'w71be883e', 'Doff the Derby'], [null, null, 'Margarethen']],
  'アオバスパーク': [[2012, 'deep', 'ディープジュエリー'], [2002, 'wa847d7cc', 'ジュエルオブザナイト'], [1997, 'wa4b43ce9', 'Jeweled Lady'], [1986, 'w6314860c', 'Excellent Lady'], [null, null, 'Northern Sea']],
  'カゼノアトラス': [[2014, 'n2005190007', 'コーステッド'], [2007, 'n000a010c8e', 'Malibu Pier'], [1997, 'w02064676', 'Blue Moon'], [1991, 'rainbowquest', 'To the Rainbow'], [null, null, 'Trelex']],
  'スイセイレイ': [[2012, 'kinghalo', 'スルターナ'], [2000, 'w954a5767', 'ラヴァーズレーン'], [1992, 'w9418ec1a', 'モガミヒメ'], [1985, 'maruzensky', 'モガミポイント'], [null, null, 'ポイントメーカー']],
  'タカネランナー': [[2017, 'wa418d229', 'アロハヌイロア'], [2007, 'w7beaa797', 'ヴィアメディチ'], [2001, 'w4615b4c9', 'Via Milano'], [1993, 'we90606ae', 'Salvinaxia'], [null, null, 'Salve']],
  'ツキミリーフ': [[2013, 'wa1243946', 'ヒルダ'], [2004, 'w2f9f4bc2', 'バロネスサッチャー'], [1993, 'w3a405c59', 'Natkeeta'], [1989, 'j334720', 'Orchesis'], [null, null, 'Graceful Gal']],
  'アオバリーフ': [[2019, 'kingkame', 'レイアリイ'], [2001, 'w19dd00fc', 'ネックレス'], [1996, 'n000a000054', 'Spinning The Yarn'], [1983, 'w1cba2443', 'Colorspin'], [null, null, 'Reprocolor']],
  'ミナトバロン': [[2017, 'n2007102923', 'パフェムリ'], [2008, 'w2da25849', 'タイヨウパフューム'], [1995, 'northerntaste', 'ノーザンヴィーナス'], [1990, 'seattleslew', 'ダボナアンビション'], [null, null, 'ダボナゴールド']],
  'ミナトイリス': [[2019, 'n000a012185', 'サバンナチャンス'], [2010, 'n2002100996', 'ジョディーズロマン'], [1993, 'w4ff88baf', 'ジョディーディア'], [1986, 'j336132', 'Graceful Jody'], [null, null, 'Graceful Touch']],
  'ユウヒアトラス': [[2011, 'sakurabakushin', 'キャレモンショコラ'], [1998, 'n000a0001aa', 'スウィートダンス'], [1988, 'lyphard', 'スウィートステップ'], [1975, 'secretariat', 'Feuille d\'Erable'], [null, null, 'Arctic Dancer']],
  'シロガネセイル': [[2008, 'tachyon', 'ボムガール'], [1998, 'seattleslew', 'ポニーガール'], [1993, 'deputy', 'ルーズブルーマーズ'], [1974, 'j334503', 'Late Bloomer'], [null, null, 'Dunce Cap']],
  'アオバロマン': [[2017, 'epiphaneia', 'ファートゥア'], [2009, 'kingkame', 'アロマティコ'], [2003, 'sunday', 'ナスカ'], [1986, 'northerntaste', 'アンデスレディー'], [null, null, 'ペルースポート']],
  'ナツノソナタ': [[2014, 'deep', 'パールズシャイン'], [1998, 'weae706e9', 'スペリオルパール'], [1981, 'ndancer', 'パシフィカス'], [1973, 'j334660', 'Pacific Princess'], [null, null, 'Fiji']],
  'ユウヒバロン': [[2017, 'n000a01bc27', 'スピーチ'], [2010, 'wb05f6864', 'Scribbling Sarah'], [2000, 'n000a002187', 'Plinking'], [1993, 'w52fb690a', 'Holy Wish'], [null, null, 'Holy Moly']],
  'ハヤセシリウス': [[2009, 'deep', 'オリーブジュエル'], [1997, 'w1d04ccc0', 'オリーブクラウン'], [1985, 'nureyev', 'ベリアーニ'], [1970, 'j335132', 'Eleven Pleasures'], [null, null, 'Eleven Keys']],
  'ハルノルーチェ': [[2018, 'galileo', 'ベルオロール'], [2008, 'n000a010687', 'Turbulent Descent'], [2001, 'wf699ed44', 'ロジャーズスー'], [1995, 'wafc62124', 'Fabulous'], [null, null, 'Gorgeous']],
  'アサヒハヤテ': [[2011, 'n2002102324', 'コスモメリー'], [1999, 'rudolf', 'ダンシングメリー'], [1986, 'n000a000b10', 'フジノダンサー'], [1978, 'j333374', 'フジノトルス'], [null, null, 'ボンドセブン']],
  'ナツノギフト': [[2016, 'n000a013951', 'ヴァイブランス'], [2004, 'n000a001dd9', 'Block'], [1995, 'danzig', 'Rim'], [1978, 'j334660', 'Edge'], [null, null, 'Ponte Vecchio']],
  'ミナトゼファー': [[2004, 'n000a001dd9', 'ルシルク'], [1997, 'frenchdeputy', 'キュー'], [1989, 'n000a001b29', 'P J Floral'], [1983, 'j335132', 'Peroxide Princess'], [null, null, 'Shanghai Mary']],
  'シロガネカイザー': [[2013, 'n000a012053', 'サンタメテ'], [2007, 'wfb4da690', 'ウェイクミーアップ'], [1999, 'w854714ab', 'Hymn of the Dawn'], [1994, 'w85cd1169', 'Colonial Debut'], [null, null, 'Kittihawk Miss']],
  'ルリイロステラ': [[2007, 'kurofune', 'ミッキーオリーブ'], [1997, 'sunday', 'インディスユニゾン'], [1990, 'mrp', 'ラスティックベル'], [1973, 'j334264', 'Ragtime Girl'], [null, null, 'Swinging Doll']],
  'コガネネクサス': [[2011, 'n000a011f19', 'スカイランダーガール'], [1995, 'n000a014311', 'Heliotrope'], [1987, 'n000a001999', 'Keadeen'], [1973, 'n000a014313', 'Twice a Month'], [null, null, 'Twice Shy']],
  'タカネスパーク': [[2016, 'frankel', 'イースト'], [2004, 'w2182beff', 'Vital Statistics'], [1997, 'greendesert', 'Emerald Peace'], [1992, 'w356325c0', 'Puck\'s Castle'], [null, null, 'Pass the Peace']],
  'ハルノトキメキ': [[2014, 'w3bd607f2', 'アップトゥユー'], [2008, 'n1995100385', 'ファーストレディ'], [1993, 'n000a000d66', 'ラストヒット'], [1981, 'wea4c5e4e', 'ゲートアンドフライ'], [null, null, 'ヤマノコトブキ']],
  'ルリイロティアラ': [[2006, 'wa0a0256a', 'ポールポジションII'], [1998, 'danehill', 'Danehurst'], [1992, 'miswaki', 'Miswaki Belle'], [1985, 'j335164', 'Belle Et Deluree'], [null, null, 'Sophisticated Girl']],
  'ユウヒルーチェ': [[2015, 'n2009105084', 'サテラノサト'], [2008, 'symbolikriss', 'ウアジェト'], [2001, 'n000a00fc47', 'リーチトゥピース'], [1987, 'miswaki', 'Waki Betty'], [null, null, 'Auntie Betty']],
  'ハルノカイザー': [[2012, 'wf85b69da', 'ダイワミランダ'], [2004, 'tachyon', 'ダイワスカーレット'], [1988, 'northerntaste', 'スカーレットブーケ'], [1971, 'j333950', 'スカーレットインク'], [null, null, 'Consentida']],
  'クレナイレガシー': [[2008, 'wb995aa76', 'ポロンナルワ'], [2002, 'w4615b4c9', 'シンハリーズ'], [1993, 'w3e3abcf3', 'Baize'], [1988, 'w5fb67924', 'Bayonne'], [null, null, 'Lambay']],
  'アオバティアラ': [[2010, 'w79a138e5', 'ヴァニティールールズ'], [1999, 'danehill', 'Miss Pinkerton'], [1994, 'wa43ea8cb', 'Rebecca Sharp'], [1984, 'nureyev', 'Nuryana'], [null, null, 'Loralane']],
  'シロガネロマン': [[2012, 'w4add54af', 'ココ'], [1997, 'j337563', 'シルバーベル'], [1990, 'danzig', 'ノベンバーサンライズ'], [1973, 'n000a001fd5', 'Timely Roman'], [null, null, 'Timely Tammy']],
  'カゼノフラッグ': [[2017, 'wc9fe5b61', 'アイノア'], [2010, 'wfbdef477', 'Summer On the Lawn'], [2001, 'n000a000d87', 'Summer Exhibition'], [1980, 'n000a0010e1', 'Dewan\'s Flag'], [null, null, 'Against all Flags']],
  'カゼノホマレ': [[2014, 'n2003104570', 'エンゲルヘン'], [1998, 'wb995aa76', 'ゲイリーピクシー'], [1982, 'northerntaste', 'ファイブフランス'], [1974, 'n000a000079', 'セーヌスポート'], [null, null, 'タミアナ']],
  'ホシノオーラ': [[2014, 'n000a012b10', 'Kodiac Gal'], [2009, 'w05e76a70', 'Leenavesta'], [1994, 'n000a001815', 'Shoshaloza'], [1988, 'j336070', 'Martha Sophia'], [null, null, 'Pharlette']],
  'フユノタクト': [[2018, 'heartscry', 'ルナベイル'], [2005, 'unbridledssong', 'ピラミマ'], [1995, 'wa4b43ce9', 'キャリアコレクション'], [1983, 'j335664', 'River of Stars'], [null, null, 'Star Fortune']],
  'フユノツバサ': [[2018, 'wa1243946', 'サルビア'], [2008, 'n000a011cde', 'リップスポイズン'], [2000, 'n000a002090', 'Lips Plane'], [1995, 'n000a000d87', 'Royal House'], [null, null, 'Reine Caroline']],
  'ハルノディーヴァ': [[2016, 'deep', 'スマートランウェイ'], [2006, 'kurofune', 'スマートパルス'], [1992, 'northerntaste', 'ファッションショー'], [1981, 'seattleslew', 'サニースルー'], [null, null, 'Wisp o\'Will']],
  'アキノアカツキ': [[2016, 'wd7e4e9ee', 'キャーントストップ'], [1996, 'unbridled', 'レッドチリペッパー'], [1990, 'n000a001992', 'Raise a Carter'], [1983, 'raisenative', 'Raise an Heiress'], [null, null, 'Mellow Marsh']],
  'アサヒヤマト': [[2017, 'orfevre', 'ホウオウピースフル'], [2008, 'kingkame', 'ツルマルワンピース'], [1999, 'w364709a0', 'ツルマルグラマー'], [1990, 'j336924', 'エラティス'], [null, null, 'Summer Review']],
  'ルリイロカノン': [[2009, 'symbolikriss', 'スパークオンアイス'], [2004, 'kurofune', 'アゲヒバリ'], [1996, 'sunday', 'トゥザヴィクトリー'], [1991, 'nureyev', 'フェアリードール'], [null, null, 'Dream Deal']],
  'アオバマーチ': [[2017, 'w3821621', 'アルヴェント'], [2011, 'wb5e8f7eb', 'ヴァゼム'], [1993, 'nureyev', 'ニキーヤ'], [1986, 'we0f4432f', 'Reluctant Guest'], [null, null, 'Vaguely Royal']],
  'フユノレイ': [[2016, 'n2007102923', 'クラークスデール'], [2001, 'capecross', 'アコースティクス'], [1996, 'wa43ea8cb', 'ソニンク'], [1983, 'nureyev', 'Sonic Lady'], [null, null, 'Stumped']],
  'アオバヴェール': [[2011, 'wa1243946', 'ガルデルスリール'], [2003, 'n000a001f34', 'バシマー'], [1992, 'w2d77a217', 'Bella Vitessa'], [1977, 'busted', 'Burghclere'], [null, null, 'Highclere']],
  'ハヤセヴェール': [[2018, 'w2482406', 'ファイアリーラヴ'], [2009, 'wc95c6109', 'アフェクショネット'], [2000, 'seattleslew', 'Loving Kindness'], [1991, 'mrp', 'Coup de Genie'], [null, null, 'Coup de Folie']],
  'クレナイサーガ': [[2012, 'w88359e4f', 'アースライズ'], [2003, 'capecross', 'ライジングクロス'], [1992, 'n000a00205e', 'Woodrising'], [1978, 'w5d9dc30d', 'Bodham'], [null, null, 'Cley']],
  'ミドリノレガシー': [[2018, 'frankel', 'ライトオブマイアイズ'], [2002, 'kingmambo', 'Divine Proportions'], [1986, 'sadlers', 'Myth to Reality'], [1977, 'j334047', 'Millieme'], [null, null, 'Hardiemma']],
  'ミナトギフト': [[2016, 'w3694805', 'ゴーインピース'], [2009, 'wa1243946', 'ピースオブアイ'], [1995, 'wea97da76', 'シルバーコースト'], [1986, 'n000a00163c', 'Diamond Coast'], [null, null, 'Tiffany Tam']],
  'フユノジェット': [[2010, 'deep', 'スマートレイアー'], [1999, 'we9437611', 'スノースタイル'], [1993, 'n000a000162', 'シャルムダンサー'], [1988, 'wbe239519', 'ダムスペクタキュラー'], [null, null, 'Damascening']],
  'ナツノレガシー': [[2014, 'kingkame', 'クインアマランサス'], [2006, 'tachyon', 'ヒカルアマランサス'], [1998, 'apindy', 'スターミー'], [1988, 'caerleon', 'Caerlina'], [null, null, 'Dinalina']],
  'カゼノオリオン': [[2012, 'n000a0127e6', 'ジペッサ'], [2004, 'n000a00fa46', 'Precious Princess'], [1996, 'w17ba6191', 'Dootsie'], [1991, 'n000a00197d', 'Skybox'], [null, null, 'A Status Symbol']],
  'アキノキセキ': [[2014, 'kurofune', 'ジューヌエコール'], [2003, 'tachyon', 'ルミナスポイント'], [1996, 'wa43ea8cb', 'ソニンク'], [1983, 'nureyev', 'Sonic Lady'], [null, null, 'Stumped']],
  'カゼノバンガード': [[2012, 'deep', 'ディープビヨンド'], [2002, 'n000a000d6b', 'カシマフラワー'], [1992, 'n000a000d5b', 'フラワーブリーズ'], [1984, 'n000a000255', 'ノーザンフェロー'], [null, null, 'エリモローズ']],
  'ツキミライジン': [[2014, 'heartscry', 'リスグラシュー'], [2007, 'wcc728dde', 'リリサイド'], [1988, 'w538bfff1', 'Miller\'s Lily'], [1978, 'lyphard', 'Lymara'], [null, null, 'Maradadi']],
  'アキノティアラ': [[2016, 'w3a3ec4a3', 'ツキノサバク'], [2010, 'wcf105a5a', 'ダンサーデスティネイション'], [1996, 'w95b01ffa', 'Mara Dancer'], [1989, 'n000a001bc2', 'Cu Na Mara'], [null, null, 'Sound of the Sea']],
  'ハルノヴェール': [[2009, 'wa1243946', 'トーセンベニザクラ'], [2003, 'we9437611', 'トーセンブリリアン'], [1991, 'wce5f7aaf', 'パルセイト'], [1984, 'danzig', 'サウンド'], [null, null, 'Din']],
  'コガネセイル': [[2016, 'w2086440', 'ロマンチックキス'], [1998, 'sunday', 'スターリーロマンス'], [1983, 'j334064', 'ミルレーサー'], [1975, 'j334720', 'Marston\'s Mill'], [null, null, 'Millicent']],
  'アサヒトキメキ': [[2019, 'frankel', 'キュルキュマ'], [2011, 'heartscry', 'ヌーヴォレコルト'], [2001, 'wbca92ed6', 'オメガスピリット'], [1990, 'w14f2c830', 'ファーガーズプロスペクト'], [null, null, 'Fager\'s Glory']],
  'ユウヒエース': [[2018, 'wa418d229', 'ラトゥールレディー'], [2004, 'wb05f6864', 'クイックリトルミス'], [1997, 'unbridled', 'Swift Girl'], [1985, 'w7bf3550e', 'Gather The Clan'], [null, null, 'What a Summer']],
  'ナツノセイル': [[2015, 'w2086440', 'ヴィオローネ'], [2008, 'we9437611', 'フレンチボウ'], [2002, 'specialweek', 'マニフィカート'], [1992, 'sadlers', 'ミュンシー'], [null, null, 'Martingale']],
  'ホシノヴェール': [[2017, 'n000a01316c', 'Ask Bailey'], [1996, 'kriss', 'Puype\'s Dream'], [1989, 'fappiano', 'Another Moment'], [1979, 'n000a001e44', 'Moment\'s Prayer'], [null, null, 'Prayer Cap']],
  'ミドリノディーヴァ': [[2012, 'n000a0109d3', 'マニーズオンシャーロット'], [1997, 'n000a002117', 'Something Wicked'], [1985, 'n000a00214e', 'N. C. Goldust'], [1980, 'n000a000c2b', 'Arraign'], [null, null, 'Renounce']],
  'タカネイリス': [[2014, 'n000a011a7f', 'コイヲダキシメヨウ'], [2000, 'sunday', 'トゥハーモニー'], [1994, 'n1983109000', 'エアレジェーロ'], [1983, 'stormbird', 'アルパインスウィフト'], [null, null, 'La Dame Du Lac']],
  'コガネワルツ': [[2012, 'wa418d229', 'エナチャン'], [2001, 'wd03e7423', 'エンジェルシード'], [1985, 'n000a002040', 'Fara\'s Team'], [1980, 'n000a001c64', 'Specialization'], [null, null, 'Special Vintage']],
  'ミナトティアラ': [[2016, 'kingkame', 'モアナアネラ'], [2009, 'deep', 'ジェンティルドンナ'], [2003, 'bertolini', 'ドナブリーニ'], [1988, 'j333796', 'Cal Norma\'s Lady'], [null, null, 'June Darling']],
  'コガネエース': [[2012, 'wa1243946', 'ウエバフラッシュ'], [1995, 'w9349960d', 'ダイアモンドコア'], [1983, 'n000a000c06', 'ライフポート'], [1974, 'wcfad0b06', 'マリーノビーチ'], [null, null, 'ヒツトザビーチ']],
  'コガネカイザー': [[2014, 'n2005190007', 'コーステッド'], [2007, 'n000a010c8e', 'Malibu Pier'], [1997, 'w02064676', 'Blue Moon'], [1991, 'rainbowquest', 'To the Rainbow'], [null, null, 'Trelex']],
  'フユノセイル': [[2012, 'n000a010eaa', 'ビバリーヒルズ'], [1990, 'northerntaste', 'ブリリアントベリー'], [1985, 'w24d49acc', 'クラフテイワイフ'], [1979, 'secretariat', 'Wife Mistress'], [null, null, 'Political Payoff']],
  'ナツノネクサス': [[2009, 'wa1243946', 'エピセアローム'], [1999, 'wab99e434', 'ラタフィア'], [1990, 'n000a0016db', 'Sakura Fabulous'], [1985, 'w744ca7b1', 'ローラローラ'], [null, null, 'Bold Lady']],
  'アオバルーチェ': [[2015, 'n000a012639', 'アンフィトリテII'], [2006, 'n000a00fe93', 'Ocean Dream'], [1987, 'n000a001d11', 'Joolzy'], [1981, 'n000a001bf5', 'Bon et Vite'], [null, null, 'Mellay Vite']],
  'カゼノイリス': [[2011, 'frenchdeputy', 'スターアクトレス'], [2003, 'sunday', 'マザーリーフ'], [1994, 'tonybin', 'スカラシップ'], [1981, 'maruzensky', 'パワフルレディ'], [null, null, 'ロッチテスコ']],
  'コガネフォルテ': [[2015, 'wf85b69da', 'ノームコア'], [2003, 'kurofune', 'クロノロジスト'], [1997, 'sunday', 'インディスユニゾン'], [1990, 'mrp', 'ラスティックベル'], [null, null, 'Ragtime Girl']],
  'ハヤセゼファー': [[2018, 'wd7e4e9ee', 'サウンドルチア'], [2010, 'w37b1274e', 'サウンドリアーナ'], [1999, 'dancingbrave', 'オテンバコマチ'], [1983, 'n000a00004d', 'ボールドワン'], [null, null, 'トシオカンノン']],
  'カゼノリーフ': [[2009, 'deep', 'エンドレスノット'], [2004, 'frenchdeputy', 'ウィキウィキ'], [1997, 'w9b30e001', 'リアルナンバー'], [1989, 'w87386d06', 'Numeraria'], [null, null, 'Numismatica']],
  'ミナトレイ': [[2010, 'tapit', 'ゴーイントゥザウィンドウ'], [2004, 'wfbeb18fd', 'Queens Full'], [1994, 'wd26ec598', 'Puestera'], [1979, 'j335274', 'Too Chic'], [null, null, 'Remedia']],
  'ナツノライジン': [[2011, 'n000a011fef', 'レキシールー'], [2000, 'w8216903b', 'Oneexcessivenite'], [1992, 'n000a013dc7', 'Favored One'], [1976, 'n000a013dc8', 'Highly Favored'], [null, null, 'Minie Ball']],
  'ナツノブレイブ': [[2010, 'n000a012f1d', 'キラモサ'], [2000, 'n000a012f1e', 'Freyja'], [1985, 'n000a001b65', 'Olga\'s Pal'], [1973, 'n000a0014cb', 'Tinawin'], [null, null, 'Honeybunch']],
  'アサヒステラ': [[2012, 'kingkame', 'バンゴール'], [2005, 'kurofune', 'ローザブランカ'], [1998, 'sunday', 'ローズバド'], [1993, 'w356325c0', 'ロゼカラー'], [null, null, 'ローザネイ']],
  'ユウヒコハク': [[2009, 'w2da25849', 'プレノタート'], [2001, 'w2740d43e', 'セクシーココナッツ'], [1992, 'n000a000162', 'ココパシオン'], [1987, 'webe5df9f', 'ゲートドクール'], [null, null, 'Gay Apparel']],
  'アキノフォルテ': [[2014, 'n000a012469', 'ラフォルス'], [2007, 'n000a011ccf', 'La Miraculeuse'], [1993, 'n000a001be4', 'L\'Heure Bleue'], [1988, 'w8e28b1c8', 'Loire Princesse'], [null, null, 'Admit']],
  'ナツノベル': [[2013, 'wa847d7cc', 'ソングライティング'], [2007, 'unbridledssong', 'Embur\'s Song'], [1993, 'w2a60f5c8', 'Embur Sunshine'], [1984, 'j335164', 'Vevila'], [null, null, 'Bon Debarras']],
  'スイセイハート': [[2016, 'n000a01132a', 'デザートライド'], [2011, 'wc95c6109', 'Fun in the Desert'], [2001, 'w9ca9abda', 'Eye of the Sphynx'], [1982, 'j336132', 'Queen of Egypt'], [null, null, 'Forleana']],
  'カゼノブレイブ': [[2016, 'n000a011a7f', 'フラル'], [2009, 'tachyon', 'アワーグラス'], [1995, 'brianstime', 'ファレノプシス'], [1990, 'stormcat', 'キャットクイル'], [null, null, 'Pacific Princess']],
  'ミドリノハート': [[2014, 'w91d779ed', 'ルパンII'], [2004, 'danehill', 'Promising Lead'], [1998, 'w3d96e729', 'Arrive'], [1984, 'w7a486fea', 'Kerali'], [null, null, 'Sookera']],
  'ハヤセネクサス': [[2017, 'wa1243946', 'マスターワーク'], [2002, 'silverhawk', 'イグジビットワン'], [1996, 'sadlers', 'Tsar\'s Pride'], [1992, 'w0776263c', 'Bold Empress'], [null, null, 'Zaizafon']],
  'カゼノボルト': [[2015, 'w2086440', 'リリーノーブル'], [2006, 'kurofune', 'ピュアチャプレット'], [1995, 'sunday', 'バプティスタ'], [1987, 'w63c3b791', 'ビーバップ'], [null, null, 'ビバールクイン']],
  'ミナトグラン': [[2011, 'heartscry', 'クライリング'], [2004, 'wb7399648', 'リングジアラーム'], [1989, 'n000a001e99', 'ターンバックジアラーム'], [1978, 'n000a001fda', 'Boomie\'s Girl E.'], [null, null, 'Counter Call']],
  'ハヤセセイル': [[2008, 'n000a010541', 'マンビア'], [1998, 'w55bb979d', 'Algoa'], [1992, 'nureyev', 'Atlantic Blue'], [1987, 'seattleslew', 'Hail Atlantis'], [null, null, 'Flippers']],
  'ナツノマーチ': [[2010, 'wc95c6109', 'アメリ'], [1998, 'n000a0001a6', 'アゼリ'], [1989, 'j336322', 'Zodiac Miss'], [1983, 'trymybest', 'Capricornia'], [null, null, 'Franconia']],
  'カゼノパレード': [[2014, 'w88359e4f', 'ハニートリップ'], [2002, 'wdaf692b0', 'ネヴァーピリオド'], [1997, 'danehill', 'フューチャハッピー'], [1988, 'wf0cb2419', 'タイセイカグラ'], [null, null, 'ミリーバード']],
  'アサヒロマン': [[2016, 'deep', 'クルミネイト'], [2002, 'wb62bd932', 'クルソラ'], [1995, 'n000a002216', 'Calorica'], [1989, 'n000a0103ce', 'Canchera'], [null, null, 'Cargada']],
  'ハルノドリーム': [[2011, 'wb5e8f7eb', 'ハッピーヴァリュー'], [1998, 'w43b95bce', 'ネームヴァリュー'], [1991, 'seattleslew', 'マジソンカウンティ'], [1983, 'j334999', 'Steal a Kiss'], [null, null, 'Queen\'s Paradise']],
  'ミナトユメ': [[2012, 'w2da25849', 'メメクザリアーナ'], [2004, 'w364709a0', 'ピエナビーナス'], [1995, 'caerleon', 'オープニングタイトル'], [1981, 'j337142', 'Maiden Concert'], [null, null, 'Merdemain']],
  'スイセイエトワール': [[2015, 'kingkame', 'デサフィアンテ'], [2008, 'w2da25849', 'アヴェンチュラ'], [1995, 'sunday', 'アドマイヤサンデー'], [1986, 'j336924', 'ムーンインディゴ'], [null, null, 'Madelia']],
  'アオバヒカリ': [[2015, 'deep', 'ショウナンバーチ'], [2005, 'kurofune', 'ショウナンマライア'], [1992, 'w9349960d', 'ショウナンアイドル'], [1986, 'wce5f7aaf', 'オープニングナイト'], [null, null, 'シャダイコスモス']],
  'アオバドリーム': [[2013, 'n000a019851', 'ジェットセッティング'], [2006, 'w2f9f4bc2', 'Mean Lae'], [2000, 'wa0a0256a', 'Plume Rouge'], [1994, 'wd87d49a4', 'Classic Fan'], [null, null, 'Miss Boniface']],
  'アオバホマレ': [[2014, 'n000a014006', 'ピノ'], [2001, 'w64f85cc9', 'Dizelle'], [1995, 'danehill', 'Danelagh'], [1989, 'n000a001865', 'Palatious'], [null, null, 'Delicious Blue']],
  'ミナトコハク': [[2017, 'wa6a88dc1', 'レディアンジェラ'], [2008, 'wd0b44d7a', 'Marlinka'], [1999, 'n000a000054', 'Baralinka'], [1994, 'w7e30b99a', 'Kalinka'], [null, null, 'Tralthee']],
  'クレナイフォルテ': [[2017, 'w2870082', 'ナスノフォルテ'], [2009, 'unbridledssong', 'ナスノシベリウス'], [1999, 'n000a001ea3', 'Cradlesong'], [1995, 'apindy', 'Happy Tune'], [null, null, 'Hum Along']],
  'ユウヒグロウ': [[2012, 'n000a0127e6', 'ジペッサ'], [2004, 'n000a00fa46', 'Precious Princess'], [1996, 'w17ba6191', 'Dootsie'], [1991, 'n000a00197d', 'Skybox'], [null, null, 'A Status Symbol']],
  'ミドリノベル': [[2016, 'orfevre', 'プレミアムギフト'], [2005, 'wa3977cfb', 'インディアナギャル'], [1992, 'danehill', 'Genial Jenny'], [1981, 'wfb1e5853', 'Joma Kaanem'], [null, null, 'Ash Lawn']],
  'カゼノユメ': [[2014, 'staygold', 'レッドミラベル'], [1999, 'n000a00185c', 'ダンスーズデトワール'], [1991, 'dancingbrave', 'Latifolia'], [1983, 'w2b383abc', 'ラストカマー'], [null, null, 'Hatter\'s Dream']],
  'スイセイアトラス': [[2017, 'wd7e4e9ee', 'デジマノハナ'], [2007, 'n000a000006', 'カザリムスビ'], [1996, 'sunday', 'ニフティディード'], [1987, 'raisenative', 'ニフティニース'], [null, null, 'ニフテイアンドニート']],
  'ナツノユメ': [[2018, 'kingkame', 'エリカブライト'], [2010, 'n000a0136f4', 'テーブルロンド'], [1994, 'alzao', 'Tanzania'], [1987, 'j335664', 'Triple Couronne'], [null, null, 'Trillion']],
  'ミナトオペラ': [[2012, 'seathestars', 'シヴォリエール'], [2005, 'kingmambo', 'Sefroua'], [1999, 'stormcat', 'Sophisticat'], [1992, 'wb995aa76', 'Serena\'s Song'], [null, null, 'Imagining']],
  'フユノシリウス': [[2013, 'we9437611', 'アームズレングス'], [2002, 'w3bd69bb8', 'ノットユアビジネス'], [1996, 'sunday', 'ニフティディード'], [1987, 'raisenative', 'ニフティニース'], [null, null, 'ニフテイアンドニート']],
  'アキノレガシー': [[2014, 'wf85b69da', 'サンティール'], [2003, 'sunday', 'サンヴィクトワール'], [1994, 'w1d04ccc0', 'ヴィクトリーバンク'], [1980, 'j334060', 'ライトバンク'], [null, null, 'Ask Gloria']],
  'ミナトベル': [[2017, 'heartscry', 'ロジアイリッシュ'], [2012, 'w0b9178cd', 'クイーンビーII'], [2006, 'n000a010cba', 'Pan Tadeus'], [1994, 'danzig', 'Polish Romance'], [null, null, 'サムロマンス']],
  'カゼノグロウ': [[2019, 'wa6a88dc1', 'ピースエンジェル'], [2010, 'n000a01260d', 'ピースバーグ'], [1996, 'sadlers', 'Peace Talk'], [1981, 'n000a001acd', 'Pampa Bella'], [null, null, 'Kendie']],
  'カゼノジェット': [[2010, 'w364709a0', 'フロアクラフト'], [2000, 'n000a002075', 'リッチダンサー'], [1995, 'wd32fb397', 'Fairy Flight'], [1978, 'n000a0002a9', 'Rising Tide'], [null, null, 'Naiad Queen']],
  'ユウヒフラッグ': [[2016, 'w45e7b8ff', 'キャントバイミーラヴ'], [2008, 'galileo', 'Together'], [2002, 'w714431f3', 'Shadow Song'], [1982, 'n000a001a78', 'イブニングエアー'], [null, null, 'Nellie Forbes']],
  'アオバオペラ': [[2017, 'n000a012701', 'デイトライン'], [2010, 'w4615b4c9', 'パシフィックリム'], [1996, 'wca174f3f', 'Prairie Runner'], [1989, 'n000a0016db', 'Paix Blanche'], [null, null, 'Alma Ata']],
  'ユウヒハヤテ': [[2015, 'kingkame', 'ブルーメンクローネ'], [2003, 'wfc73eaa7', 'ブルーメンブラット'], [1986, 'j336769', 'マイワイルドフラワー'], [1965, 'j335850', 'Wildwook'], [null, null, 'Blue Canoe']],
  'アキノノヴァ': [[2015, 'w4fe8b7b8', 'プリディカメント'], [2002, 'n000a001e13', 'ジェネラスオプション'], [1992, 'n000a010cff', 'Easy Option'], [1975, 'n000a0003dd', 'Brazen Faced'], [null, null, 'Maurine']],
  'ナギサオペラ': [[2005, 'n1997110025', 'アモーレヴォレ'], [1999, 'w2740d43e', 'ダンシングハピネス'], [1994, 'n000a0000c0', 'メイショウサチカゼ'], [1984, 'n000a000255', 'シアトルダンサー'], [null, null, 'サイレージ']],
  'ミナトドリーム': [[2015, 'n2004106867', 'ドナプリモ'], [2004, 'specialweek', 'ドナビジュー'], [1988, 'danzig', 'ダンジグダンザグ'], [1979, 'j334999', 'Thatsallshewrote'], [null, null, 'Dinner Partner']],
  'ルリイロネクサス': [[2017, 'w0d523384', 'セカンダリーマーケット'], [2007, 'w6cf9c377', 'Starspangledbertie'], [1997, 'n000a001fe3', 'De Bertie'], [1990, 'j336769', 'Pigeon Pea'], [null, null, 'Run Come See']],
  'アオバミライ': [[2011, 'w88359e4f', 'トリニティプレイス'], [1998, 'caerleon', 'カーラパワー'], [1991, 'w356325c0', 'Jabali'], [1979, 'n000a002195', 'Toute Cy'], [null, null, 'Adele Toumignon']],
  'アサヒユメ': [[2011, 'heartscry', 'ヌーヴォレコルト'], [2001, 'wbca92ed6', 'オメガスピリット'], [1990, 'w14f2c830', 'ファーガーズプロスペクト'], [1976, 'mrp', 'Fager\'s Glory'], [null, null, 'Street\'s Glory']],
  'クレナイウイング': [[2014, 'kurofune', 'ハッピーパーティー'], [2007, 'tachyon', 'ハッピーディレンマ'], [2000, 'n000a0105b4', 'ハンターズマーク'], [1991, 'lasttycoon', 'マンファス'], [null, null, 'Pilot Bird']],
  'コガネナイト': [[2012, 'deep', 'ミッキークイーン'], [2002, 'wa1afa1ac', 'ミュージカルウェイ'], [1987, 'w31592782', 'Mulika'], [1981, 'j334747', 'Gazelia'], [null, null, 'Dols Jaminque']],
  'ユウヒカイザー': [[2013, 'kingkame', 'チェッキーノ'], [1998, 'sunday', 'ハッピーパス'], [1984, 'n000a00028a', 'ハッピートレイルズ'], [1975, 'w1cba2443', 'ロイコン'], [null, null, 'Madelon']],
  'ミナトヤマト': [[2005, 'w4615b4c9', 'シンバルII'], [1991, 'w19dd00fc', 'Valdara'], [1984, 'w882f27e7', 'Valverda'], [1973, 'n000a0010f4', 'Via Venise'], [null, null, 'Vassilissa']],
  'ナツノイリス': [[2014, 'kingkame', 'ナニアヒアヒ'], [2004, 'frenchdeputy', 'ウィキウィキ'], [1997, 'w9b30e001', 'リアルナンバー'], [1989, 'w87386d06', 'Numeraria'], [null, null, 'Numismatica']],
  'スイセイゼファー': [[2011, 'n1997110025', 'ハッピーベリンダ'], [2001, 'elcondor', 'エイシンベリンダ'], [1992, 'n000a0017b3', 'エイシンララミー'], [1976, 'n000a0010ff', 'Gander Crude'], [null, null, 'Grey Oil']],
  'タカネパレード': [[2015, 'deep', 'エリスライト'], [2002, 'elcondor', 'クリソプレーズ'], [1987, 'j335664', 'キャサリーンパー'], [1969, 'j334457', 'Regal Exception'], [null, null, 'Rajput Princess']],
  'アオバエール': [[2016, 'galileo', 'デルフィニアII'], [2006, 'w843e6e83', 'Again'], [1993, 'w3d96e729', 'Cumbres'], [1985, 'wda516385', 'Floripedes'], [null, null, 'Toute Cy']],
  'ミドリノギフト': [[2016, 'w2086440', 'ジュルビアン'], [2010, 'wda8497f0', 'アウトシャイン'], [1996, 'stormcat', 'レディブラッサム'], [1989, 'j336340', 'サラトガデュー'], [null, null, 'Super Luna']],
  'アオバランナー': [[2018, 'w2939572', 'ミニーアイル'], [2000, 'n000a0021de', 'アイランドファッション'], [1988, 'n000a0114f9', 'Danzigs Fashion'], [1983, 'n000a0021ec', 'High View Fashion'], [null, null, 'Fleet Fashion']],
  'ミドリノヴェール': [[2012, 'deep', 'ペブルガーデン'], [1996, 'n000a002245', 'ワシントンシティ'], [1988, 'n000a002257', 'Tallahassee'], [1973, 'n000a002258', 'Meditada'], [null, null, 'Miss Pazuko']],
  'タカネヤマト': [[2016, 'n2007102923', 'サムシングジャスト'], [2002, 'wdaf692b0', 'ツルマルオトメ'], [1992, 'stormcat', 'メモリーズオブロニー'], [1971, 'n000a00207f', 'Pass Away'], [null, null, 'Reelaway']],
  'ツキミソナタ': [[2003, 'capecross', 'ライジングクロス'], [1992, 'n000a00205e', 'Woodrising'], [1978, 'w5d9dc30d', 'Bodham'], [1971, 'n000a000efd', 'Cley'], [null, null, 'Windmill Girl']],
  'ナツノリーフ': [[2013, 'deep', 'ルールブリタニア'], [2002, 'wa1afa1ac', 'ミュージカルウェイ'], [1987, 'w31592782', 'Mulika'], [1981, 'j334747', 'Gazelia'], [null, null, 'Dols Jaminque']],
  'ユウヒマーチ': [[2011, 'n000a01132a', 'シュガーショック'], [2007, 'wc95c6109', 'Enthusiastically'], [1994, 'unbridled', 'Unbridled Hope'], [1984, 'n000a001c2f', 'D\'Youville Nurse'], [null, null, 'Field Point Road']],
  'ツキミレガシー': [[2013, 'deep', 'エイシンジルコン'], [2005, 'n000a001dd9', 'エーシンコンファー'], [1995, 'stormcat', 'エイシンシンシアナ'], [1984, 'n000a0016d5', 'By Land by Sea'], [null, null, 'Like a Train']],
  'ユウヒスパーク': [[2010, 'w2998d2b1', 'マラコスタムブラダ'], [2002, 'we47de73f', 'Mapul Wells'], [1987, 'n000a0129bc', 'Pulma'], [1971, 'n000a0129bd', 'Pulina'], [null, null, 'Pulidez']],
  'ナツノバンガード': [[2007, 'n1997101264', 'セラドン'], [1995, 'w19dd00fc', 'シャルナ'], [1979, 'j334285', 'Chalon'], [1968, 'n000a000f55', 'Areola'], [null, null, 'Alive Alivo']],
  'ハルノタクト': [[2012, 'n000a011135', 'ラダームブランシェ'], [2007, 'tachyon', 'アーデルハイト'], [1993, 'caerleon', 'ビワハイジ'], [1985, 'j334343', 'アグサン'], [null, null, 'Santa Luciana']],
  'ナツノナイト': [[2011, 'n000a013be7', 'ザガールインザットソング'], [1997, 'w17ba6191', 'Belle of the Band'], [1989, 'j336305', 'Alysbelle'], [1970, 'j334661', 'Bel Sheba'], [null, null, 'Belthazar']],
  'アオバライジン': [[2007, 'symbolikriss', 'ブルーミングアレー'], [1995, 'w1e66e84d', 'プリンセスオリビア'], [1990, 'sadlers', 'Dance Image'], [1977, 'w778c4364', 'Diamond Spring'], [null, null, 'Dumfries']],
  'ユウヒイリス': [[2007, 'n000a01053b', 'ヴィヤダーナ'], [1989, 'mrp', 'Visor'], [1984, 'wbe239519', 'Look'], [1970, 'forli', 'Tuerta'], [null, null, 'Continue']],
  'ナギサミライ': [[2009, 'heartscry', 'ネヴァーハーツ'], [2001, 'wbca92ed6', 'リスティアアスリー'], [1984, 'j333299', 'エリモシューテング'], [1974, 'w778c4364', 'デプグリーフ'], [null, null, 'デプス']],
  'ミナトナイト': [[2015, 'n2003102542', 'フラミンゴ'], [2004, 'wab99e434', 'エーシンアクセント'], [1988, 'w71be883e', 'Above the Salt'], [1983, 'n000a001c2f', 'Salt In My Stew'], [null, null, 'Cream in My Coffee']],
  'ユウヒブレイブ': [[2013, 'wfb4da690', 'ジングルベルロック'], [2004, 'w1afb524b', 'Puggy'], [1999, 'wa43ea8cb', 'Jakarta'], [1993, 'w7e30b99a', 'Lunda'], [null, null, 'Lucayan Princess']],
  'ハヤセアロー': [[2014, 'wedecb98f', 'エクセレントデザイン'], [2006, 'w64f85cc9', 'Dezign'], [1998, 'n1991190007', 'Elegant Fashion'], [1988, 'w3479fa10', 'Wily Trick'], [null, null, 'Highclere']],
  'クレナイワルツ': [[2012, 'n2000102261', 'ペロチャン'], [1991, 'j61253', 'ジョウノエンジェル'], [1985, 'northerntaste', 'ザンベージ'], [1975, 'n000a00040e', 'ヨドセンリョウ'], [null, null, 'リリーオブザナイル']],
  'カゼノグラン': [[2012, 'galileo', 'モヒニ'], [2001, 'stormcat', 'デネボラ'], [1991, 'mrp', 'Coup de Genie'], [1982, 'halo', 'Coup de Folie'], [null, null, 'Raise the Standard']],
  'ユウヒベル': [[2012, 'wc9fe5b61', 'ミスエリカ'], [2004, 'n000a0000b5', 'Le Relais'], [1988, 'n000a000dac', 'Malbay'], [1983, 'j336404', 'Sawmill Lady'], [null, null, 'Bobisque']],
  'ルリイロバロン': [[2016, 'frankel', 'ドーバーブリーズ'], [2010, 'wf5d6c32d', 'Household Name'], [1994, 'sadlers', 'Coraline'], [1985, 'j334047', 'Bahamian'], [null, null, 'Sorbus']],
  'ナギサノヴァ': [[2015, 'n000a014231', 'シーブルック'], [2008, 'n000a01a959', 'Midnight Revels'], [2001, 'n000a00208b', 'Midnight Rock'], [1997, 'danehill', 'Tennessee Midnight'], [null, null, 'Tennessee Morn']],
  'コガネヒビキ': [[2013, 'wf85b69da', 'ラブミーリル'], [2006, 'w88359e4f', 'グッデーコパ'], [2000, 'tonybin', 'ウェディングオーク'], [1987, 'n1979101744', 'ヘイアンマーチ'], [null, null, 'ウエスパーリンドー']],
  'フユノルーチェ': [[2012, 'wf85b69da', 'ヴァフラーム'], [2004, 'w2da25849', 'ファーストチェア'], [1998, 'sunday', 'マイケイティーズ'], [1987, 'w2b383abc', 'ケイティーズファースト'], [null, null, 'Katies']],
  'カゼノステラ': [[2008, 'n000a010601', 'モシーン'], [2002, 'n000a00fa41', 'Sumehra'], [1991, 'n000a001c37', 'Miss Priority'], [1985, 'n000a010e9c', 'Benediction'], [null, null, 'Cathedra']],
  'フユノカノン': [[2010, 'deep', 'スマートレイアー'], [1999, 'we9437611', 'スノースタイル'], [1993, 'n000a000162', 'シャルムダンサー'], [1988, 'wbe239519', 'ダムスペクタキュラー'], [null, null, 'Damascening']],
  'コガネブレイブ': [[2016, 'n000a01368e', 'Baby Sister'], [2006, 'n000a0105b8', 'Western Tornado'], [2001, 'n000a00fc4b', 'Critical Cat'], [1991, 'n000a001c2f', 'Critical Crew'], [null, null, 'Sounding Off']],
  'ミドリノタクト': [[2013, 'n000a0113a1', 'フラワーバレイ'], [1996, 'unbridled', 'Boom Town Girl'], [1985, 'raisenative', 'Once to Often'], [1976, 'n000a001e9b', 'One Is Enough'], [null, null, 'Trim Turn']],
  'ホシノオリオン': [[2006, 'n1998101457', 'メジロマリアン'], [1996, 'mcqueen', 'メジロサンドラ'], [1990, 'sadlers', 'カンパナ'], [1970, 'j345057', 'Two Rings'], [null, null, 'Allofthem']],
  'ルリイロリーフ': [[2011, 'n000a0122be', 'フィオドラ'], [1994, 'n000a001997', 'Forever Nice'], [1989, 'n000a0017d1', 'Fox for Gold'], [1982, 'j334707', 'Little Bittern'], [null, null, 'Spray']],
  'ミナトタクト': [[2010, 'n000a011773', 'ハーフムーンII'], [1999, 'sadlers', 'Quarter Moon'], [1994, 'w19dd00fc', 'Jude'], [1983, 'j333732', 'Alruccaba'], [null, null, 'Allara']],
  'ユウヒバンガード': [[2015, 'deep', 'ノチェブランカ'], [2006, 'n000a01196d', 'ナイトマジック'], [1998, 'wb6803a9b', 'Night Woman'], [1987, 'n000a001e07', 'Noveka'], [null, null, 'Novelle']],
  'カゼノヒビキ': [[2014, 'galileo', 'アイリッシュシー'], [2009, 'wb48cd137', 'Fire Lily'], [2004, 'wa0a0256a', 'Beauty Is Truth'], [1995, 'w69ea4a05', 'Zelding'], [null, null, 'Zelda']],
  'ハヤセトキメキ': [[2016, 'orfevre', 'アンドラステ'], [2009, 'n000a001dd9', 'ヴァリディオル'], [2001, 'wb6803a9b', 'ヴァレラ'], [1991, 'n000a010a77', 'Val d\'Etoile'], [null, null, 'Vilette']],
  'ユウヒオペラ': [[2012, 'w88359e4f', 'クライミングローズ'], [1995, 'brianstime', 'ファレノプシス'], [1990, 'stormcat', 'キャットクイル'], [1973, 'j334660', 'Pacific Princess'], [null, null, 'Fiji']],
  'アサヒバンガード': [[2013, 'frenchdeputy', 'タガノバトラ'], [2002, 'sunday', 'ホワイトペッパー'], [1996, 'unbridled', 'レッドチリペッパー'], [1990, 'n000a001992', 'Raise a Carter'], [null, null, 'Raise an Heiress']],
  'ホシノクレスト': [[2014, 'n000a011157', 'Saucy Symphony'], [2008, 'n000a01069b', 'Celtic Chant'], [2001, 'j337432', 'Currane'], [1986, 'j336924', 'Escrow Agent'], [null, null, 'Viva Sec']],
  'ナツノシエル': [[2012, 'kurofune', 'トーコーヴィーナス'], [1994, 'sunday', 'ホーネットピアス'], [1982, 'northerntaste', 'ダイナシュート'], [1973, 'wda78f5fa', 'シヤダイマイン'], [null, null, 'ファンシミン']],
  'ハヤセエトワール': [[2003, 'capecross', 'ライジングクロス'], [1992, 'n000a00205e', 'Woodrising'], [1978, 'w5d9dc30d', 'Bodham'], [1971, 'n000a000efd', 'Cley'], [null, null, 'Windmill Girl']],
  'アオバオリオン': [[2011, 'sakurabakushin', 'ダンスアミーガ'], [2003, 'elcondor', 'ダンスオールナイト'], [1992, 'sunday', 'ダンスパートナー'], [1983, 'nijinsky', 'ダンシングキイ'], [null, null, 'Key Partner']],
  'ハヤセブレイブ': [[2013, 'kurofune', 'ロッテンマイヤー'], [2007, 'tachyon', 'アーデルハイト'], [1993, 'caerleon', 'ビワハイジ'], [1985, 'j334343', 'アグサン'], [null, null, 'Santa Luciana']],
  'カゼノソング': [[2009, 'deep', 'マスクオフ'], [1996, 'we9437611', 'ビハインドザマスク'], [1979, 'mrp', 'ヴアインゴールド'], [1973, 'boldreason', 'Chancy Dance'], [null, null, 'Hasty Hitter']],
  'カゼノストーム': [[2007, 'wcc728dde', 'リリサイド'], [1988, 'w538bfff1', 'Miller\'s Lily'], [1978, 'lyphard', 'Lymara'], [1969, 'n000a002214', 'Maradadi'], [null, null, 'Dilly-Dally']],
  'ツキミエース': [[2008, 'sakurabakushin', 'ナイキトリック'], [2000, 'n000a0022fb', 'ナイキフェイバー'], [1994, 'n000a0019a8', 'Sixy Chic'], [1975, 'n000a001a39', 'Millie and Me'], [null, null, 'Controlled Landing']],
  'ルリイロソナタ': [[2010, 'w37b1274e', 'サウンドリアーナ'], [1999, 'dancingbrave', 'オテンバコマチ'], [1983, 'n000a00004d', 'ボールドワン'], [1977, 'n000a0003e0', 'トシオカンノン'], [null, null, 'メジロカンノン']],
  'スイセイスター': [[2012, 'w88359e4f', 'アルギュロス'], [2001, 'silverhawk', 'シルヴァースカヤ'], [1987, 'w1e9e7fce', 'Boubskaia'], [1973, 'w221e9350', 'Frenetique'], [null, null, 'Femina']],
  'アキノフラッグ': [[2009, 'heartscry', 'ケイティーズハート'], [1987, 'w2b383abc', 'ケイティーズファースト'], [1981, 'w249162c8', 'Katies'], [1969, 'w63ff6f3b', 'Mortefontaine'], [null, null, 'Brabantia']],
  'ナツノアトラス': [[2016, 'galileo', 'エンタイスド'], [2007, 'w643cca07', 'Dialafara'], [1998, 'we90606ae', 'Diamilina'], [1990, 'n000a001770', 'Diamonaka'], [null, null, 'Diamond Seal']],
  'ミドリノミラージュ': [[2016, 'n2007102923', 'クラークスデール'], [2001, 'capecross', 'アコースティクス'], [1996, 'wa43ea8cb', 'ソニンク'], [1983, 'nureyev', 'Sonic Lady'], [null, null, 'Stumped']],
  'コガネクレスト': [[2006, 'symbolikriss', 'サクラレーヌ'], [1987, 'maruzensky', 'セダンフォーエバー'], [1972, 'n000a000a0b', 'サクラセダン'], [1960, 'greysov', 'スワンズウッドグローヴ'], [null, null, 'Fakhry']],
  'スイセイパレード': [[2009, 'wda8497f0', 'チャーチクワイア'], [2003, 'frenchdeputy', 'ロレットチャペル'], [1994, 'northerntaste', 'サンタフェトレイル'], [1984, 'w239a0609', 'ハッピートレイルズ'], [null, null, 'ロイコン']],
  'ナツノノヴァ': [[2008, 'n000a0111b5', 'ベアフットレディ'], [1996, 'n000a000354', 'Lady Angharad'], [1989, 'n000a000839', 'Lavezzola'], [1983, 'w2d77a217', 'Luvi Ullmann'], [null, null, 'リゾルヴ']],
  'ナツノステラ': [[2016, 'wc95c6109', 'レディマドンナ'], [2009, 'w8b36f0f0', 'ドリームライター'], [2000, 'unbridledssong', 'Rebridled Dreams'], [1993, 'n000a012e6f', 'Key Cents'], [null, null, 'Centimeter']],
  'アオバワルツ': [[2009, 'heartscry', 'ダイワズーム'], [1996, 'w4e901395', 'フォルナリーナ'], [1986, 'we7fa2621', 'プレイヤーホイール'], [1980, 'halo', 'Halo Reply'], [null, null, 'Cold Reply']],
  'ハルノエール': [[2010, 'n000a013729', 'シアードラマ'], [1994, 'w1fc3a5f1', 'Riveting Drama'], [1986, 'n000a0017ff', 'Special Token'], [1977, 'n000a0016aa', 'Accept My Token'], [null, null, 'Betoken']],
  'アオバオーラ': [[2016, 'orfevre', 'オーロトラジェ'], [2002, 'wa1afa1ac', 'ミュージカルウェイ'], [1987, 'w31592782', 'Mulika'], [1981, 'j334747', 'Gazelia'], [null, null, 'Dols Jaminque']],
  'ミナトディーヴァ': [[2013, 'waa7754b0', 'アンナトルテ'], [2004, 'n1994109361', 'クーヴェルチュール'], [1995, 'n000a000465', 'ヒカリクリスタル'], [1989, 'n000a000210', 'コステューム'], [null, null, 'テンプルバンブー']],
  'スイセイサーガ': [[2012, 'n000a011594', 'パラダイスガーデン'], [2007, 'n000a0122fc', 'Forbidden Paradise'], [1996, 'n000a01074c', 'Villa Nova'], [1986, 'wda516385', 'Yashville'], [null, null, 'Yashina']],
  'アオバサクヤ': [[2011, 'w88359e4f', 'カウニスクッカ'], [2003, 'n000a010b7e', 'マネーペニー'], [1998, 'n000a0116ff', 'My White Corvette'], [1992, 'n000a001f98', 'Wind Chime'], [null, null, 'Belles Native']],
  'ツキミブレイブ': [[2015, 'heartscry', 'ダンサール'], [2008, 'n000a011fae', 'バラダセール'], [1999, 'n000a01176c', 'La Balada'], [1990, 'n000a0017bc', 'La Baraca'], [null, null, 'La Bambuca']],
  'ルリイロクラウン': [[2008, 'deep', 'ディープインアスク'], [1997, 'danehill', 'マーズプリンセス'], [1987, 'roberto', 'ディアーミミ'], [1974, 'j334435', 'Carnival Princess'], [null, null, 'Carnival Queen']],
  'ハヤセクラウン': [[2012, 'n000a010906', 'インクルードベティ'], [2000, 'n000a0114fa', 'Betty\'s Solutions'], [1985, 'n000a001786', 'Betty Lobelia'], [1978, 'w50fb6f9b', 'Fair Rosalind'], [null, null, 'Thirty Years']],
  'フユノカイザー': [[2004, 'we9b867be', 'ミスティックリップス'], [1994, 'w29e7c8df', 'Majorata'], [1984, 'w3ecb0ae7', 'Majoritat'], [1974, 'n000a00fcdb', 'Monacchia'], [null, null, 'Monacensia']],
  'ホシノロマン': [[2013, 'waa7754b0', 'トーコーディオーネ'], [1997, 'n000a0000c7', 'タイキメビウス'], [1993, 'n000a00176e', 'タイキミステリー'], [1985, 'w3bd3442c', 'Certain Secret'], [null, null, 'フリーズザシークレット']],
  'ミドリノワルツ': [[2006, 'kurofune', 'パールシャドウ'], [1995, 'w4ff88baf', 'ピュアティー'], [1987, 'w00190fd7', 'L\'Extra Honor'], [1973, 'j334064', 'L\'Extravagante'], [null, null, 'Fanfreluche']],
  'コガネハート': [[2015, 'orfevre', 'マルケッサ'], [2006, 'w2c4b51e2', 'マルペンサ'], [1997, 'w87386d06', 'Marsella'], [1978, 'w27ba870d', 'Riviere'], [null, null, 'Talonada']],
  'カゼノキセキ': [[2013, 'seathestars', 'キープセイク'], [2004, 'wb6803a9b', 'Suisun'], [1990, 'w38b722ef', 'Suivez'], [1980, 'n000a0012c3', 'Sea Symphony'], [null, null, 'Southern Seas']],
  'カゼノソレイユ': [[2014, 'wa1243946', 'メイショウミハル'], [1999, 'kriss', 'アルペンローズ'], [1992, 'wd26ec598', 'Amizette'], [1968, 'j334001', 'Courtly Dee'], [null, null, 'Tulle']],
  'コガネギフト': [[2006, 'wfab37f2d', 'Mary\'s Follies'], [1999, 'miswaki', 'Catch the Queen'], [1986, 'wd2370595', 'Wave to the Queen'], [1979, 'j334720', 'Blue Ankle'], [null, null, 'Queen Ivor']],
  'ハヤセロマン': [[2009, 'tachyon', 'ハギノウィッシュ'], [2001, 'n000a00217e', 'アヴェニューズレディ'], [1980, 'n000a0016d5', 'Lady Sauce Boat'], [1970, 'n000a000e78', 'Lady Barbizon'], [null, null, 'Cancelada']],
  'アサヒオーラ': [[2014, 'n2003104570', 'エントリーチケット'], [2004, 'n1988109108', 'コスモエンドレス'], [1992, 'w4cfab987', 'マイネエクセル'], [1975, 'n000a000246', 'オカノブルー'], [null, null, 'ヒンドバース']],
  'タカネブレイズ': [[2011, 'n000a010c92', 'リトルシャンブルズ'], [1997, 'danzig', 'Meiosis'], [1986, 'n000a0019ac', 'Golden Opinion'], [1981, 'mrp', 'Optimistic Lass'], [null, null, 'Loveliest']],
  'カゼノドリーム': [[2010, 'n000a011e56', 'アイムオールレディセクシー'], [1997, 'w4f851b35', 'Klohho'], [1987, 'w7891cc78', 'Dintel'], [1970, 'j334999', 'Din Again'], [null, null, 'Patrina']],
  'クレナイヒカリ': [[2014, 'symbolikriss', 'フィルムフランセ'], [2005, 'frenchdeputy', 'フレンチノワール'], [1996, 'w364709a0', 'パープルホワイト'], [1990, 'wad780efc', 'カノープス'], [null, null, 'Heather Bee']],
  'ユウヒミラージュ': [[2009, 'wb5e8f7eb', 'イチオクノホシ'], [1999, 'n000a001be4', 'レディイン'], [1992, 'w4abf02cd', 'Super Vite'], [1985, 'w882f27e7', 'Erin On Your Toes'], [null, null, 'Lady Northcraft']],
  'ユウヒラピス': [[2010, 'deep', 'ラキシス'], [1999, 'stormcat', 'マジックストーム'], [1990, 'fappiano', 'Foppy Dancer'], [1977, 'nijinsky', 'Water Dance'], [null, null, 'Luiana']],
  'タカネラピス': [[2013, 'n1998190003', 'ルージュノアール'], [2002, 'frenchdeputy', 'フェアリーブレス'], [1994, 'caerleon', 'スイートマイハート'], [1987, 'wdc464c3f', 'All My Heart'], [null, null, 'Red Comes Up']],
  'アサヒヒカリ': [[2015, 'n000a015fd3', 'ジョイニキータ'], [2005, 'n000a01a7ca', 'Dale Ninera'], [1997, 'w87386d06', 'South Nina'], [1982, 'n000a015fd4', 'Nipona'], [null, null, 'Mauritana']],
  'ミナトスパーク': [[2010, 'kingkame', 'コナブリュワーズ'], [2002, 'frenchdeputy', 'アンブロワーズ'], [1996, 'sunday', 'フサイチミニヨン'], [1988, 'sadlers', 'バレークイーン'], [null, null, 'Sun Princess']],
  'コガネフラッグ': [[2010, 'heartscry', 'カラフルブラッサム'], [1998, 'w3dd5fa80', 'トロピカルブラッサム'], [1984, 'n000a001341', 'Barbara Sue'], [1976, 'wc50ed4aa', 'Maytide'], [null, null, 'Melody Tree']],
  'カゼノネクサス': [[2016, 'n000a015fd3', 'ジョイカネラ'], [2006, 'wbe6d0fdd', 'Stormy Catlike'], [1998, 'w75a787d2', 'Forty Miau'], [1984, 'n000a013a57', 'Ma Gatte'], [null, null, 'Guendante']],
  'ルリイロミライ': [[2014, 'deep', 'レッドオルガ'], [1998, 'dancingbrave', 'エリモピクシー'], [1984, 'j333299', 'エリモシューテング'], [1974, 'w778c4364', 'デプグリーフ'], [null, null, 'デプス']],
  'ナツノミラージュ': [[2008, 'symbolikriss', 'ウアジェト'], [2001, 'n000a00fc47', 'リーチトゥピース'], [1987, 'miswaki', 'Waki Betty'], [1981, 'n000a0012c3', 'Auntie Betty'], [null, null, 'Manchester Miss']],
  'ホシノセイル': [[2011, 'n000a01291d', 'エストレチャダ'], [2001, 'n000a00226b', 'Escayola'], [1990, 'n000a0017bc', 'Escalada'], [1981, 'n000a01430e', 'Escola do Samba'], [null, null, 'Escolastica']],
  'ハルノソレイユ': [[2010, 'kingkame', 'ベルミュール'], [2004, 'tachyon', 'ショウナンタレント'], [1993, 'n000a002116', 'シャンラン'], [1980, 'n000a001354', 'Down the Line'], [null, null, 'Sizzler']],
  'フユノスパーク': [[2016, 'w2870082', 'ファナティック'], [1997, 'n000a00196b', 'グレイトフィーヴァー'], [1986, 'n000a0020d3', 'My Great Hope'], [1975, 'j334060', 'Martingale'], [null, null, 'Moonmadness']],
  'ハルノスター': [[2010, 'tachyon', 'ウンベラータ'], [1999, 'n000a0104d4', 'オンブルリジェール'], [1991, 'rainbowquest', 'Flawlessly'], [1978, 'n000a001362', 'Pauvresse'], [null, null, 'Misoptimist']],
  'ハヤセクレスト': [[2013, 'kinghalo', 'ダイアナヘイロー'], [2007, 'grasswonder', 'ヤマカツセイレーン'], [2001, 'w364709a0', 'ヤマカツサクラ'], [1995, 'w1d04ccc0', 'ローズサッシュ'], [null, null, 'ゴールデンサッシュ']],
  'フユノオリオン': [[2011, 'sakurabakushin', 'ベルカント'], [2004, 'n000a00007c', 'セレブラール'], [1989, 'n000a00184f', 'モンローウォーク'], [1983, 'j336305', 'Amarissa'], [null, null, 'Amaranda']],
  'ナツノウイング': [[2012, 'n000a013be8', 'スウィーティーガール'], [2002, 'n000a0021b5', 'Santiaga'], [1997, 'j337275', 'Santiago Blue'], [1992, 'w3a405c59', 'Balenciaga'], [null, null, 'Sacahuista']],
  'アオバレイ': [[2014, 'n000a01423f', 'マダムダンスアロット'], [1999, 'danehill', 'Sisal'], [1990, 'n000a001c60', 'Ship\'s Twine'], [1981, 'w2d77a217', 'Twine'], [null, null, 'House Tie']],
  'ハヤセヤマト': [[2008, 'deep', 'ドナウブルー'], [2003, 'bertolini', 'ドナブリーニ'], [1988, 'j333796', 'Cal Norma\'s Lady'], [1983, 'j333726', 'June Darling'], [null, null, 'Beau Darling']],
  'アサヒアロー': [[2009, 'w9ca9abda', 'Caramel Snap'], [2000, 'deputy', 'Fast Cookie'], [1994, 'n000a00217e', 'Fleet Lady'], [1987, 'roberto', 'ディアーミミ'], [null, null, 'Carnival Princess']],
  'ナツノグラン': [[2004, 'frenchdeputy', 'キューティゴールド'], [1988, 'dictus', 'ゴールデンサッシュ'], [1979, 'northerntaste', 'ダイナサッシュ'], [1966, 'j334436', 'ロイヤルサッシュ'], [null, null, 'Sash of Honour']],
  'ユウヒレガシー': [[2006, 'weae706e9', 'シルクヴィーナス'], [1995, 'danzig', 'シルクフレアー'], [1988, 'j336305', 'Jet Route'], [1981, 'w249162c8', 'Katies'], [null, null, 'Mortefontaine']],
  'タカネオペラ': [[2013, 'w4add54af', 'ローゼンタール'], [2001, 'brianstime', 'タニノエクセレント'], [1993, 'rousillon', 'タニノシスター'], [1987, 'j61253', 'エナジートウショウ'], [null, null, 'コーニストウショウ']],
  'ツキミラピス': [[2014, 'n000a0122f9', 'Bonita Mia'], [1998, 'w87386d06', 'Miss Simpatia'], [1988, 'n000a010680', 'Miss Peggy'], [1979, 'n000a011658', 'Miss Bimba'], [null, null, 'Miss Venecia']],
  'ナツノエトワール': [[2011, 'kingkame', 'ベルプラージュ'], [2004, 'tachyon', 'ベルフィーチャー'], [1996, 'apindy', 'ベルクラシック'], [1991, 'fappiano', 'ベルピアノ'], [null, null, 'Bel Sheba']],
  'アサヒカイザー': [[2011, 'n000a0122be', 'フィオドラ'], [1994, 'n000a001997', 'Forever Nice'], [1989, 'n000a0017d1', 'Fox for Gold'], [1982, 'j334707', 'Little Bittern'], [null, null, 'Spray']],
  'スイセイグロウ': [[2013, 'w3bd607f2', 'ワイズアンサー'], [2000, 'lasttycoon', 'ニューウインド'], [1987, 'j335274', 'ナジーバ'], [1981, 'w2fde6dee', 'La Noblesse'], [null, null, 'Our Lady Queen']],
  'アオバツバサ': [[2015, 'n000a01132a', 'オリーズキャンディ'], [2006, 'n000a011f19', 'Afternoon Stroll'], [1995, 'n000a001968', 'Gertie'], [1989, 'w2fde6dee', 'Granny Ruth'], [null, null, 'Best of My Love']],
  'ハルノヤマト': [[2013, 'wa1243946', 'スミレ'], [2004, 'wbe6d0fdd', 'ラリズ'], [1995, 'w9b30e001', 'La Marlene'], [1990, 'w87386d06', 'La Cardinale'], [null, null, 'La Bozan']],
  'ミナトステラ': [[2016, 'heartscry', 'アゴベイ'], [2005, 'stormcat', 'コージーベイ'], [2000, 'w3a0991c8', 'Composure'], [1989, 'j335203', 'Party Cited'], [null, null, 'Dream Play']],
  'タカネスター': [[2012, 'heartscry', 'コートシャルマン'], [1998, 'w9ca9abda', 'コートアウト'], [1991, 'nijinsky', 'アザール'], [1979, 'w778c4364', 'Smart Heiress'], [null, null, 'Smartaire']],
  'アサヒギフト': [[2013, 'n000a012464', 'キャンプロック'], [1993, 'sadlers', 'Camporese'], [1988, 'j335203', 'Campestral'], [1981, 'n000a000e05', 'Field Dancer'], [null, null, 'Sookera']],
  'ツキミバンガード': [[2015, 'deep', 'コスモダリア'], [2007, 'brianstime', 'レインボーダリア'], [1990, 'northerntaste', 'アローム'], [1983, 'j335664', 'ストロークト'], [null, null, 'Her B.']],
  'フユノエース': [[2004, 'kurofune', 'ヒカルアモーレ'], [1997, 'n000a00196b', 'グレイトフィーヴァー'], [1986, 'n000a0020d3', 'My Great Hope'], [1975, 'j334060', 'Martingale'], [null, null, 'Moonmadness']],
  'ミナトネクサス': [[2011, 'wa1243946', 'ヴェルメンティーノ'], [2001, 'n000a0104d9', 'ドメーヌ'], [1988, 'n000a010dc0', 'Walkabout'], [1982, 'n000a010dbf', 'North Beach'], [null, null, 'Sea Cap']],
  'ユウヒナイト': [[2013, 'wa418d229', 'ピュアコンチェルト'], [2001, 'n000a01109b', 'ミスコンチェルト'], [1984, 'n000a0015cb', 'Miss Gaybeddard'], [1974, 'n000a002288', 'Lady Beddard'], [null, null, 'Lady King']],
  'ハヤセコハク': [[2012, 'deep', 'クルミナル'], [2002, 'wb62bd932', 'クルソラ'], [1995, 'n000a002216', 'Calorica'], [1989, 'n000a0103ce', 'Canchera'], [null, null, 'Cargada']],
  'コガネリーフ': [[2014, 'wa1243946', 'マンハイム'], [2000, 'w29e7c8df', 'マンデラ'], [1994, 'w1b4285fd', 'Mandellicht'], [1989, 'w17ff9646', 'Mandelauge'], [null, null, 'Mandriale']],
  'ナツノラピス': [[2004, 'wb05f6864', 'クイックリトルミス'], [1997, 'unbridled', 'Swift Girl'], [1985, 'w7bf3550e', 'Gather The Clan'], [1973, 'n000a001b1a', 'What a Summer'], [null, null, 'Summer Classic']],
  'スイセイソング': [[2013, 'w2575024', 'レイズアスマイル'], [2003, 'we2beb800', 'ダノンスイショウ'], [1991, 'n000a00032c', 'ドナスター'], [1984, 'mrp', 'Prospector\'s Star'], [null, null, 'Astrious']],
  'アオバイリス': [[2013, 'n000a0003a1', 'トリプライト'], [2000, 'sunday', 'タンザナイト'], [1987, 'j335664', 'キャサリーンパー'], [1969, 'j334457', 'Regal Exception'], [null, null, 'Rajput Princess']],
  'ナツノレイ': [[2016, 'n000a012919', 'シャンブルドット'], [1998, 'rainbowquest', 'Multicolour Wave'], [1987, 'w1e9e7fce', 'Echoes'], [1974, 'j345057', 'Equal Honor'], [null, null, 'Bold Honor']],
  'フユノアロー': [[2017, 'tapit', 'メイディーン'], [2011, 'w05e76a70', 'Summer Solo'], [1997, 'caerleon', 'Summer Solstice'], [1991, 'n000a00004c', 'Summer Sonnet'], [null, null, 'ノエシス']],
  'カゼノスター': [[2011, 'specialweek', 'ローゼクヴァルツ'], [2002, 'n000a010a17', 'ヴィアンローズ'], [1995, 'n000a00196b', 'Princesse de Viane'], [1991, 'n000a01019c', 'Life On The Road'], [null, null, 'Arkova']],
  'カゼノナイト': [[2008, 'w88359e4f', 'トレンドハンター'], [2000, 'brianstime', 'ロイヤルペルラ'], [1994, 'stormcat', 'スターマイライフ'], [1975, 'j334747', 'Great Lady M.'], [null, null, 'Sovereign Lady']],
  'フユノサクヤ': [[2014, 'frankel', 'ミスエルテ'], [2007, 'pulpit', 'ミスエーニョ'], [2001, 'w1aeb921b', 'Madcap Escapade'], [1992, 'n000a0019a8', 'Sassy Pants'], [null, null, 'Special Portion']],
  'フユノオペラ': [[2012, 'waa7754b0', 'ホウライマツリ'], [2005, 'w364709a0', 'ナリタフリッカ'], [1995, 'wd32fb397', 'フェアリーテールタイム'], [1975, 'j333957', 'Minnie Hauk'], [null, null, 'Best in Show']],
  'ハヤセウイング': [[2008, 'stormcat', 'サンクイーンII'], [2002, 'kriss', 'Fountain of Peace'], [1991, 'mrp', 'Coup de Genie'], [1982, 'halo', 'Coup de Folie'], [null, null, 'Raise the Standard']],
  'ツキミティアラ': [[2013, 'w653385e1', 'ゼットガガ'], [2008, 'wda8497f0', 'ネオシルヴィア'], [2000, 'w3dd5fa80', 'トレヴィサンライズ'], [1992, 'stormcat', 'メモリーズオブロニー'], [null, null, 'Pass Away']],
  'ユウヒハート': [[2014, 'n000a014edb', 'グローバルビューティ'], [2005, 'n000a00fa41', 'Kiwi Girl'], [1997, 'wd32fb397', 'Starlyte Girl'], [1989, 'j335274', 'ブラッシングストーム'], [null, null, 'ウイットワタースランド']],
  'ハルノアトラス': [[2013, 'w047ea053', 'ニシノケイト'], [2004, 'wdaf692b0', 'アブソリューション'], [1999, 'unbridled', 'フリーフォーギブン'], [1986, 'w17ba6191', 'Redeemer'], [null, null, 'Printing Press']],
  'ユウヒボルト': [[2012, 'w91d779ed', 'Seoul Gold'], [1996, 'halo', 'Taegu'], [1984, 'n000a000e06', 'Nomo Robbery'], [1973, 'j334012', 'Pass the Basket'], [null, null, 'Royal Picnic']],
  'アオバキセキ': [[2015, 'waa7754b0', 'ローザフェリーチェ'], [1998, 'sunday', 'ローズバド'], [1993, 'w356325c0', 'ロゼカラー'], [1988, 'lyphard', 'ローザネイ'], [null, null, 'Riviere Doree']],
  'ナツノジェット': [[2007, 'kingkame', 'アパパネ'], [2000, 'wa8ba4edb', 'ソルティビッド'], [1987, 'wbe239519', 'Piper Piper'], [1973, 'w65bc6768', 'Alvarada'], [null, null, 'Easterborn']],
  'カゼノバロン': [[2016, 'kanaloa', 'レーヴドゥラメール'], [2008, 'tachyon', 'レーヴディソール'], [1997, 'n000a00185c', 'レーヴドスカー'], [1988, 'n000a00004c', 'Numidie'], [null, null, 'Yamuna']],
  'ハルノストーム': [[2015, 'we3080404', 'レッドアネラ'], [2007, 'n000a00fa41', 'ウォンビーロング'], [1994, 'sunday', 'タイフウジョオー'], [1987, 'n000a000465', 'ラッキーゲスト'], [null, null, 'ハッピートウメイ']],
  'ユウヒサーガ': [[2016, 'kanaloa', 'ベイコート'], [1997, 'unbridled', 'レディバラード'], [1988, 'halo', 'Angelic Song'], [1972, 'j334293', 'Ballade'], [null, null, 'Miss Swapsco']],
  'シロガネスパーク': [[2016, 'kanaloa', 'パロネラ'], [2008, 'n000a010601', 'モシーン'], [2002, 'n000a00fa41', 'Sumehra'], [1991, 'n000a001c37', 'Miss Priority'], [null, null, 'Benediction']],
  'アサヒソナタ': [[2014, 'w7384f63f', 'イリリア'], [2008, 'wbdbaa419', 'シーザシー'], [1996, 'wd03e7423', 'Magic Broad'], [1987, 'w6eb010e6', 'Illeria'], [null, null, 'Baldski\'s Holiday']],
  'アオバヤマト': [[2011, 'kingkame', 'ウルティマミューズ'], [2001, 'n000a0021d8', 'ディトナイト'], [1986, 'n000a000daa', 'Bay Magic'], [1981, 'n000a0016bf', 'Lucy Gayheart'], [null, null, 'Dancing Cindy']],
  'ホシノハート': [[2012, 'n000a01132a', 'アーチョコレート'], [2007, 'w4e29c6a9', 'Ahh'], [1995, 'deputy', 'Ministrada'], [1983, 'fappiano', 'Funistrada'], [null, null, 'Mesabi']],
  'コガネボルト': [[2015, 'n000a0152c5', 'スパイスドパーフェクション'], [2006, 'n000a01052f', 'Perfect Feat'], [1997, 'w4e901395', 'Bold Feat'], [1990, 'w4f1c42a4', 'Afleet Francais'], [null, null, 'Kazadancoa']],
  'ハルノエトワール': [[2013, 'waa7754b0', 'ミュゲプリンセス'], [2003, 'kinghalo', 'カワカミプリンセス'], [1996, 'seattleslew', 'タカノセクレタリー'], [1985, 'secretariat', 'Summer Secretary'], [null, null, 'Golden Summer']],
  'ツキミナイト': [[2009, 'wa1243946', 'ダイワベスパー'], [1995, 'j337432', 'ダイワリプルス'], [1985, 'roberto', 'Silken Ripples'], [1967, 'waf7d10c3', 'Minnetonka'], [null, null, 'Heliolight']],
  'ミナトフラッグ': [[2016, 'kanaloa', 'ブルーエクセル'], [2011, 'wc26bd210', 'ピュアエクセル'], [1995, 'n000a000d71', 'エリモエクセル'], [1986, 'j335664', 'エリモファンタジー'], [null, null, 'Share the Fantasy']],
  'アサヒブレイブ': [[2012, 'n000a010687', 'トップデサイル'], [2004, 'wf699ed44', 'Sequoia Queen'], [1995, 'n000a001dd9', 'Barefoot Dyana'], [1982, 'n000a001e68', 'Spankey\'s Seconds'], [null, null, 'Rain a Little']],
  'カゼノライジン': [[2010, 'frenchdeputy', 'メイショウツバクロ'], [1999, 'w2740d43e', 'ダンシングハピネス'], [1994, 'n000a0000c0', 'メイショウサチカゼ'], [1984, 'n000a000255', 'シアトルダンサー'], [null, null, 'サイレージ']],
  'ナギサベル': [[2012, 'wf85b69da', 'ロカ'], [2006, 'w2740d43e', 'ランズエッジ'], [1991, 'alzao', 'ウインドインハーヘア'], [1977, 'busted', 'Burghclere'], [null, null, 'Highclere']],
  'アオバノヴァ': [[2014, 'heartscry', 'アドマイヤミヤビ'], [2007, 'kurofune', 'レディスキッパー'], [2000, 'danehill', 'ライクザウインド'], [1991, 'alzao', 'ウインドインハーヘア'], [null, null, 'Burghclere']],
  'コガネスター': [[2014, 'deep', 'エイプリルミスト'], [2006, 'tapit', 'スターダムバウンド'], [1998, 'n000a0116ff', 'My White Corvette'], [1992, 'n000a001f98', 'Wind Chime'], [null, null, 'Belles Native']],
  'アオバシエル': [[2009, 'w4add54af', 'マイネヒメル'], [2003, 'we2beb800', 'コスモチェーロ'], [1983, 'wf675f672', 'Shorwon'], [1959, 'w9075294f', 'April Wonder'], [null, null, 'April Flower']],
  'ハルノエース': [[2011, 'n000a01132a', 'シュガーショック'], [2007, 'wc95c6109', 'Enthusiastically'], [1994, 'unbridled', 'Unbridled Hope'], [1984, 'n000a001c2f', 'D\'Youville Nurse'], [null, null, 'Field Point Road']],
  'アサヒアカツキ': [[2013, 'deep', 'メジェルダ'], [2006, 'frenchdeputy', 'メリュジーヌ'], [1997, 'w76890ec8', 'メジェール'], [1992, 'wafc62124', 'カスパースカイゴールド'], [null, null, 'ビベ']],
  'アサヒクラウン': [[2010, 'heartscry', 'タガノミューチャン'], [2001, 'wbca92ed6', 'エイシンミュー'], [1994, 'unbridled', 'エイシンブライドル'], [1989, 'stormcat', 'Cahooters'], [null, null, 'Puss in Cahoots']],
  'アキノソング': [[2007, 'kingmambo', 'ローズトレイル'], [1997, 'danehill', 'Mannington'], [1990, 'w686bb2ae', 'Bint Marscay'], [1982, 'n000a00184f', 'Eau d\'Etoile'], [null, null, 'Fille d\'Etoile']],
  'シロガネヒカリ': [[2011, 'wb5e8f7eb', 'リラヴァティ'], [2002, 'w4615b4c9', 'シンハリーズ'], [1993, 'w3e3abcf3', 'Baize'], [1988, 'w5fb67924', 'Bayonne'], [null, null, 'Lambay']],
  'ルリイロバンガード': [[2010, 'symbolikriss', 'アドマイヤサブリナ'], [2001, 'sunday', 'ツィンクルヴェール'], [1991, 'lyphard', 'ツィンクルブライド'], [1984, 'j334731', 'デビルズブライド'], [null, null, 'Satan\'s Pride']],
  'ナギサタクト': [[2013, 'staygold', 'コルコバード'], [2001, 'w3bd69bb8', 'エンシェントヒル'], [1990, 'n000a001e62', 'アズテックヒル'], [1984, 'w70acaae4', 'Tribal Hill'], [null, null, 'Cypress Bearer']],
  'コガネオリオン': [[2010, 'brianstime', 'リラコサージュ'], [2000, 'kingmambo', 'サッカーマム'], [1990, 'halo', 'Traverse City'], [1982, 'n000a00163c', 'Cherry Jubilee'], [null, null, 'Cherry Willow']],
  'スイセイブレイブ': [[2014, 'w2575024', 'ゴッドパイレーツ'], [1996, 'n000a0000b0', 'ゴッドインチーフ'], [1990, 'w14f2c830', 'ファーガーズプロスペクト'], [1976, 'mrp', 'Fager\'s Glory'], [null, null, 'Street\'s Glory']],
  'アオバグロウ': [[2008, 'n000a011fae', 'ライフフォーセール'], [2001, 'n000a002241', 'Doubt Fire'], [1990, 'n000a011e97', 'My Little Life'], [1982, 'n000a012058', 'Dimane'], [null, null, 'Oscilacao']],
  'ハヤセハヤテ': [[2011, 'waffd8f68', 'ウェイヴェルアベニュー'], [2004, 'wea97da76', 'Lucas Street'], [1997, 'w2a60f5c8', 'Ruby Park'], [1988, 'n000a001e3e', 'Katebyrne'], [null, null, 'Bar Tea H.']],
  'ナギサグラン': [[2016, 'w0f2c49ad', 'Latharna Skies'], [1999, 'danehill', 'Firth of Lorne'], [1986, 'n000a001815', 'Kerrera'], [1976, 'w2d674c47', 'Rimosa\'s Pet'], [null, null, 'Rimosa']],
  'ツキミタクト': [[2009, 'galileo', 'Starlet\'s Sister'], [1997, 'w4c82cde7', 'Premiere Creation'], [1990, 'miswaki', 'Allwaki'], [1981, 'n000a001606', 'Alloy'], [null, null, 'Alea']],
  'ミドリノヒビキ': [[2007, 'n000a011132', 'サザンスピード'], [2000, 'w64f85cc9', 'Golden Eagle'], [1995, 'danehill', 'Rising Eagle'], [1985, 'n000a00208a', 'Very Droll'], [null, null, 'Rory\'s Girl']],
  'カゼノクレスト': [[2013, 'w047ea053', 'ネフェルティティ'], [2006, 'unbridledssong', 'ラヴェリータ'], [1996, 'j337432', 'Go Classic'], [1991, 'seattleslew', 'Seattle Classic'], [null, null, 'Classy \'n Smart']],
  'タカネシリウス': [[2012, 'staygold', 'ゴールデンハープ'], [2004, 'kurofune', 'ケルティックハープ'], [1994, 'caerleon', 'アイリッシュカーリ'], [1979, 'w364ced6a', 'Enthraller'], [null, null, 'Goofed']],
  'ユウヒエール': [[2010, 'deep', 'ミラクルアスク'], [1997, 'n000a000d87', 'イルバチオ'], [1988, 'wecfed8b7', 'サーファーガール'], [1972, 'j334192', 'マテイネラ'], [null, null, 'マタテイナ']],
  'カゼノサーガ': [[2012, 'wc26bd210', 'ケンブリッジヒカリ'], [1999, 'j347622', 'ドバイソプラノ'], [1993, 'sadlers', 'Ring of Music'], [1976, 'halo', 'Glorious Song'], [null, null, 'Ballade']],
  'アキノホマレ': [[2016, 'waa7754b0', 'シャルマント'], [2007, 'specialweek', 'ライツェント'], [1996, 'wa43ea8cb', 'ソニンク'], [1983, 'nureyev', 'Sonic Lady'], [null, null, 'Stumped']],
  'カゼノタクト': [[2013, 'n2007102923', 'ウォーターピオニー'], [2005, 'sakurabakushin', 'マチカネハヤテ'], [1991, 'n000a000065', 'ベルセゾン'], [1979, 'mrp', 'ヴアインゴールド'], [null, null, 'Chancy Dance']],
  'カゼノゼファー': [[2014, 'n2005190007', 'コーステッド'], [2007, 'n000a010c8e', 'Malibu Pier'], [1997, 'w02064676', 'Blue Moon'], [1991, 'rainbowquest', 'To the Rainbow'], [null, null, 'Trelex']],
  'ルリイロハヤテ': [[2011, 'w7f8baef4', 'トータルヒート'], [2005, 'n000a0118fe', 'リーサルヒート'], [1991, 'n000a011cfe', 'Lethal Leta'], [1980, 'n000a0002f7', 'Tiptopper'], [null, null, 'Out Draw']],
  'ナギサストーム': [[2010, 'w88359e4f', 'フェリーチェレガロ'], [1995, 'n000a0001f5', 'チャッターリップス'], [1987, 'n000a000351', 'チャッターボックス'], [1980, 'northerntaste', 'シャダイチャッター'], [null, null, 'ペルースポート']],
  'ミナトシリウス': [[2014, 'n2005190006', 'ニシノアモーレ'], [2004, 'tachyon', 'ニシノマナムスメ'], [1989, 'w5f9cbb26', 'ニシノフラワー'], [1985, 'danzig', 'デユプリシト'], [null, null, 'Fabulous Fraud']],
  'コガネグロウ': [[2013, 'n000a01316b', 'フィンレイズラッキーチャーム'], [2005, 'n000a0022d4', 'Day of Victory'], [1996, 'w93477292', 'Gather the Day'], [1985, 'w7bf3550e', 'Gather The Clan'], [null, null, 'What a Summer']],
  'シロガネディーヴァ': [[2007, 'galileo', 'プリオバーン'], [1990, 'webe5df9f', 'Tropical Lake'], [1983, 'n000a001834', 'Star Cream'], [1971, 'wf2e7f48c', 'Tropical Cream'], [null, null, 'Tropic Star']],
  'コガネシエル': [[2008, 'n000a0111b5', 'ベアフットレディ'], [1996, 'n000a000354', 'Lady Angharad'], [1989, 'n000a000839', 'Lavezzola'], [1983, 'w2d77a217', 'Luvi Ullmann'], [null, null, 'リゾルヴ']],
  'ルリイロシエル': [[2006, 'tachyon', 'ワイドサファイア'], [1992, 'northerntaste', 'クイーンソネット'], [1981, 'n000a0010ca', 'エイプリルソネット'], [1977, 'n000a001a9c', 'Pass Me'], [null, null, 'Schooner']],
  'ミドリノクレスト': [[2009, 'kingkame', 'シャンボールフィズ'], [2001, 'sunday', 'マンハッタンフィズ'], [1988, 'w517545e4', 'サトルチェンジ'], [1973, 'j335281', 'Santa Luciana'], [null, null, 'Suleika']],
  'ナツノルーチェ': [[2014, 'w2086440', 'ブルークランズ'], [2006, 'w2740d43e', 'ランズエッジ'], [1991, 'alzao', 'ウインドインハーヘア'], [1977, 'busted', 'Burghclere'], [null, null, 'Highclere']],
  'ユウヒソレイユ': [[2014, 'waa7754b0', 'ラユロット'], [2003, 'w47adbd1a', 'ユメノオーラ'], [1997, 'sunday', 'レッダンゴールド'], [1993, 'wbe154118', 'ホクトペンダント'], [null, null, 'ホクトビーナス']],
  'ナギササーガ': [[2013, 'kingkame', 'チェッキーノ'], [1998, 'sunday', 'ハッピーパス'], [1984, 'n000a00028a', 'ハッピートレイルズ'], [1975, 'w1cba2443', 'ロイコン'], [null, null, 'Madelon']],
  'ハルノリーフ': [[2005, 'n1997110025', 'マイネランデブー'], [1988, 'northerntaste', 'ノーザンドライバー'], [1981, 'n000a000444', 'ダイナドライブ'], [1967, 'j334030', 'ロードマップ'], [null, null, 'Let\'s Face It']],
  'ルリイロエトワール': [[2012, 'galileo', 'Lap of Luxury'], [1999, 'n000a00212d', 'Halland Park Lass'], [1990, 'n000a0121d4', 'Palacegate Episode'], [1983, 'wd6dab540', 'Pasadena Lady'], [null, null, 'Gliding Gay']],
  'ハヤセエール': [[2006, 'kingkame', 'タガノレヴェントン'], [2000, 'tonybin', 'フィバリッシュ'], [1987, 'nureyev', 'ヘバ'], [1974, 'w112048e8', 'Likely Exchange'], [null, null, 'Likely Swap']],
  'ミナトカイザー': [[2012, 'deep', 'クイーンズターフ'], [2007, 'brianstime', 'フラッテローザ'], [1995, 'mrp', 'ファーザ'], [1990, 'nureyev', 'Baya'], [null, null, 'Barger']],
  'フユノクラウン': [[2010, 'kingkame', 'テーオーレイチェル'], [2000, 'n000a0022fb', 'ナイキフェイバー'], [1994, 'n000a0019a8', 'Sixy Chic'], [1975, 'n000a001a39', 'Millie and Me'], [null, null, 'Controlled Landing']],
  'フユノマーチ': [[2013, 'deep', 'レッドアヴァンセ'], [1998, 'dancingbrave', 'エリモピクシー'], [1984, 'j333299', 'エリモシューテング'], [1974, 'w778c4364', 'デプグリーフ'], [null, null, 'デプス']],
  'ハルノワルツ': [[2005, 'sakurabakushin', 'シュガーハート'], [1990, 'j333822', 'オトメゴコロ'], [1981, 'lyphard', 'テイズリー'], [1969, 'j336755', 'Tizna'], [null, null, 'Noris']],
  'ユウヒブレイズ': [[2007, 'pulpit', 'ミスエーニョ'], [2001, 'w1aeb921b', 'Madcap Escapade'], [1992, 'n000a0019a8', 'Sassy Pants'], [1985, 'n000a00184a', 'Special Portion'], [null, null, 'Generous Portion']],
  'アオバスター': [[2012, 'wb5e8f7eb', 'シャルール'], [1997, 'n000a00196b', 'グレイトフィーヴァー'], [1986, 'n000a0020d3', 'My Great Hope'], [1975, 'j334060', 'Martingale'], [null, null, 'Moonmadness']],
  'ハルノサーガ': [[2014, 'frankel', 'ファヴォーラ'], [2003, 'n000a002169', 'グッドウッドマーチ'], [1991, 'wa483d536', 'Military Tune'], [1975, 'j334060', 'Martingale'], [null, null, 'Moonmadness']],
  'ルリイロエース': [[2009, 'n000a011ab8', 'ホームカミングクイーン'], [1989, 'n000a001815', 'Lagrion'], [1979, 'n000a000e2c', 'Wrap It Up'], [1963, 'j334264', 'Doc Nan'], [null, null, 'Betty W.']],
  'ミナトストーム': [[2016, 'deep', 'オーサムウインド'], [2008, 'n000a0123ea', 'オーサムフェザー'], [1997, 'j337432', 'Precious Feather'], [1979, 'w778c4364', 'Last Feather'], [null, null, 'Quill']],
  'ミナトハルカ': [[2007, 'n000a011ff4', 'ミュージカルロマンス'], [2002, 'n000a011ff5', 'Candlelightdinner'], [1989, 'n000a011ff6', 'Romantic Dinner'], [1980, 'n000a00160d', 'Victorious Meg'], [null, null, 'Cricket Club']],
  'ミナトシエル': [[2012, 'w2da25849', 'ジャポニカーラ'], [2005, 'frenchdeputy', 'グリッターカーラ'], [1996, 'sunday', 'フサイチエアデール'], [1990, 'mrp', 'ラスティックベル'], [null, null, 'Ragtime Girl']],
  'ミドリノラピス': [[2013, 'n000a0126fd', 'ノッテビアンカ'], [2007, 'w176d692a', 'Biancarosa'], [1998, 'w02064676', 'Rosa di Brema'], [1991, 'danehill', 'Oshima'], [null, null, 'Orangerie']],
  'コガネソング': [[2008, 'n000a010601', 'モシーン'], [2002, 'n000a00fa41', 'Sumehra'], [1991, 'n000a001c37', 'Miss Priority'], [1985, 'n000a010e9c', 'Benediction'], [null, null, 'Cathedra']],
  'フユノボルト': [[2016, 'w047ea053', 'カメリアテソーロ'], [2006, 'w4615b4c9', 'クイーンオブハルカ'], [2001, 'greendesert', 'クイーンオブスターズ'], [1995, 'wa43ea8cb', 'Queen Catherine'], [null, null, 'Russian Royal']],
  'ハヤセアトラス': [[2008, 'wb7399648', 'ヤマニンパピオネ'], [1996, 'w9349960d', 'ヤマニンメルティ'], [1986, 'danzig', 'ワンオブアクライン'], [1969, 'wf2e7f48c', 'Barely Even'], [null, null, 'Dodge Me']],
  'ハヤセソング': [[2012, 'specialweek', 'アンジュデトワール'], [1997, 'n1988109108', 'エンゼルカロ'], [1986, 'w18320473', 'ヤマフノーザリー'], [1977, 'j333299', 'テスコエンゼル'], [null, null, 'キタノリュウ']],
  'ミナトウイング': [[2011, 'sakurabakushin', 'ダンスアミーガ'], [2003, 'elcondor', 'ダンスオールナイト'], [1992, 'sunday', 'ダンスパートナー'], [1983, 'nijinsky', 'ダンシングキイ'], [null, null, 'Key Partner']],
  'ホシノウイング': [[2010, 'w2740d43e', 'ウインクルキラリ'], [2002, 'grasswonder', 'ウインクルグラス'], [1989, 'w2a60f5c8', 'ポーサー'], [1973, 'j334660', 'Pacific Princess'], [null, null, 'Fiji']],
  'アオバナイト': [[2016, 'w45e7b8ff', 'イトワズマジック'], [2008, 'galileo', 'Misty For Me'], [2001, 'stormcat', 'Butterfly Cove'], [1993, 'mrp', 'Mr. P\'s Princess'], [null, null, 'Anne Campbell']],
  'ミドリノクラウン': [[2014, 'wfab37f2d', 'ノーブルレディ'], [2002, 'kriss', 'Aristocratic Lady'], [1994, 'w623e9e30', 'American Dynasty'], [1984, 'n000a001700', 'Northern Dynasty'], [null, null, 'Savage Bunny']],
  'フユノグロウ': [[2011, 'sakurabakushin', 'フルールシチー'], [2003, 'tachyon', 'ブーケティアラ'], [1990, 'wad780efc', 'シンフォニーレディ'], [1981, 'n000a0021a3', 'Nettie Cometti'], [null, null, 'Istrouma']],
  'スイセイユメ': [[2011, 'n000a0111fe', 'ヒシサブリナ'], [2002, 'wabdc1c46', 'ヒシカツバラード'], [1991, 'j336132', 'Twice the Vice'], [1975, 'n000a0014cb', 'Double Set'], [null, null, 'Doublene']],
  'タカネハヤテ': [[2014, 'w88359e4f', 'デアレガーロ'], [2002, 'n000a00fc4e', 'スーヴェニアギフト'], [1994, 'j335203', 'Alleged Gift'], [1987, 'seattleslew', 'エクセレントギフト'], [null, null, 'Rose Red']],
  'ミナトライジン': [[2011, 'n1997110025', 'ネイティヴコード'], [2004, 'w2740d43e', 'クラックコード'], [1995, 'n000a001d39', 'マジックコード'], [1985, 'w0ac30150', 'Beautiful Pet'], [null, null, 'Album']],
  'ナツノワルツ': [[2014, 'n000a0124d5', 'ユーヴェットシー'], [2006, 'we9590e02', 'Mother Ruth'], [1998, 'n000a0000ae', 'Seven Four Seven'], [1981, 'j336425', 'Yettajet'], [null, null, 'Three Up']],
  'カゼノレイ': [[2005, 'grasswonder', 'ステラーホープ'], [1993, 'sunday', 'サンデーワールド'], [1989, 'nijinsky', 'シャドーワールド'], [1978, 'w2fde6dee', 'Rare Mint'], [null, null, 'Another Treat']],
  'ルリイロブレイブ': [[2005, 'n000a0118fe', 'ゴールデンドックエー'], [1994, 'n000a001c4d', 'Penpont'], [1981, 'n000a001bf5', 'Imposing Star'], [1971, 'n000a000dee', 'Black Willow'], [null, null, 'Kathleigh']],
  'アサヒボルト': [[2013, 'wa1243946', 'ブライトガーランド'], [2006, 'kingkame', 'ブリリアントレイ'], [1986, 'roberto', 'ブラダマンテ'], [1980, 'ndancer', 'Sulemeif'], [null, null, 'Barely Even']],
  'クレナイブレイズ': [[2013, 'n000a011a7f', 'クィーンズベスト'], [2007, 'w364709a0', 'ラスティングソング'], [1996, 'nureyev', 'ハルーワソング'], [1988, 'j335274', 'Morn of Song'], [null, null, 'Glorious Song']],
  'スイセイヴェール': [[2009, 'n000a011252', 'キャンディネバダ'], [2000, 'wb62bd932', 'Candy Sola'], [1995, 'n000a011e97', 'Super Sola'], [1981, 'n000a000330', 'Bella Sola'], [null, null, 'Dowerless']],
  'ミナトハヤテ': [[2009, 'w88359e4f', 'ギャラクティコ'], [1997, 'n1985103538', 'ティコティコタック'], [1991, 'brianstime', 'ワンアイドバンブー'], [1984, 'n000a00042b', 'ドロレスバンブー'], [null, null, 'シエンバンブー']],
  'ナツノカノン': [[2013, 'kingkame', 'エンジェルフェイス'], [1999, 'n000a010a79', 'ワンフォーローズ'], [1989, 'n000a0015cb', 'Saucyladygaylord'], [1980, 'n000a0016d5', 'Lady Sauce Boat'], [null, null, 'Lady Barbizon']],
  'ホシノミラージュ': [[2013, 'wf85b69da', 'デルマオギン'], [2006, 'wb7399648', 'センターステージ'], [1993, 'sunday', 'ランニングヒロイン'], [1983, 'northerntaste', 'ダイナアクトレス'], [null, null, 'モデルスポート']],
  'ナツノティアラ': [[2013, 'n000a0119b2', 'フリアアステカ'], [2004, 'w1aeb921b', 'Five o\'Clock Angie'], [1999, 'n000a0021a6', 'Rockley'], [1984, 'nijinsky', 'Dancing All Night'], [null, null, 'Blitey']],
  'タカネミライ': [[2014, 'n000a00fc4c', 'ミスミーチャン'], [2004, 'tachyon', 'レディセラヴィ'], [1999, 'brianstime', 'レディセラフィム'], [1985, 'nijinsky', 'メイプルジンスキー'], [null, null, 'Gold Beauty']],
  'フユノアトラス': [[2005, 'symbolikriss', 'ソーマジック'], [1997, 'wd32fb397', 'スーア'], [1987, 'n000a0020d1', 'Bold Starlet'], [1980, 'w961736d5', 'Cadasi'], [null, null, 'Beau Darling']],
  'ハルノネクサス': [[2008, 'kinghalo', 'ジョーアラマート'], [1993, 'j336769', 'タイキフレグランス'], [1986, 'w3bd3442c', 'Sudden Flash'], [1979, 'n000a001343', 'Spark of Fire'], [null, null, 'Sparkalark']],
  'ホシノユメ': [[2013, 'n2004103163', 'ダウンタウンブギ'], [1993, 'n000a001b4c', 'スマラ'], [1988, 'n000a0016db', 'Small Partie'], [1982, 'w778c4364', 'Summer Parties'], [null, null, 'Selerina']],
  'アキノカグラ': [[2012, 'heartscry', 'エバーシャルマン'], [2006, 'n000a011798', 'ラシャルマンテ'], [1998, 'n000a00fdbc', 'La Magie'], [1992, 'n000a011799', 'La Endemoniada'], [null, null, 'La Endiablada']],
  'アオババンガード': [[2015, 'n000a0123ee', 'エスキモーキセス'], [2007, 'w6bdfe16c', 'Silver Colors'], [1985, 'j334731', 'Winning Colors'], [1973, 'w7314710d', 'All Rainbows'], [null, null, 'Miss Carmie']],
  'ホシノエール': [[2015, 'w2f9f4bc2', 'ナムラストロベリー'], [2008, 'w88359e4f', 'ナムラチアーズ'], [1987, 'raisenative', 'ニフティニース'], [1981, 'w128da17c', 'ニフテイアンドニート'], [null, null, 'Haleallah']],
  'ハヤセステラ': [[2016, 'galileo', 'デルフィニアII'], [2006, 'w843e6e83', 'Again'], [1993, 'w3d96e729', 'Cumbres'], [1985, 'wda516385', 'Floripedes'], [null, null, 'Toute Cy']],
  'ホシノディーヴァ': [[2011, 'deep', 'アルマミーア'], [1999, 'stormcat', 'ライヴ'], [1984, 'we03990d0', 'Bint Pasha'], [1979, 'j334999', 'Icely Polite'], [null, null, 'Royal Kin']],
  'アオバヒビキ': [[2013, 'wa1243946', 'アッラサルーテ'], [1999, 'wab99e434', 'ラタフィア'], [1990, 'n000a0016db', 'Sakura Fabulous'], [1985, 'w744ca7b1', 'ローラローラ'], [null, null, 'Bold Lady']],
  'クレナイサクヤ': [[2016, 'w2086440', 'ブラックモリオン'], [2006, 'n1997110025', 'モルガナイト'], [2000, 'sunday', 'タンザナイト'], [1987, 'j335664', 'キャサリーンパー'], [null, null, 'Regal Exception']],
  'ナギサワルツ': [[2006, 'kingkame', 'プティプランセス'], [1998, 'apindy', 'クリアーパス'], [1988, 'n000a001a85', 'Masake'], [1969, 'ndancer', 'Northern Lake'], [null, null, 'Willow Lake']],
  'シロガネルーチェ': [[2009, 'w02064676', 'サロミナ'], [2001, 'wf695f355', 'Saldentigerin'], [1992, 'w18e80682', 'Salde'], [1978, 'n000a012177', 'Saite'], [null, null, 'Salesiana']],
  'カゼノアカツキ': [[2014, 'wf85b69da', 'チカノワール'], [2003, 'elcondor', 'フレアキャスケード'], [1995, 'sunday', 'ダンツプリンセス'], [1990, 'northerntaste', 'ミラクルミユキ'], [null, null, 'タニノベンチヤ']],
  'ユウヒパレード': [[2012, 'w88359e4f', 'アースライズ'], [2003, 'capecross', 'ライジングクロス'], [1992, 'n000a00205e', 'Woodrising'], [1978, 'w5d9dc30d', 'Bodham'], [null, null, 'Cley']],
  'ハルノロマン': [[2006, 'kingkame', 'タイキオードリー'], [1999, 'n000a00fd49', 'エスカニア'], [1987, 'n000a00fd4a', 'Carezza'], [1979, 'n000a00fd4b', 'Romantica'], [null, null, 'Fanatica']],
  'フユノイリス': [[2010, 'deep', 'スマートレイアー'], [1999, 'we9437611', 'スノースタイル'], [1993, 'n000a000162', 'シャルムダンサー'], [1988, 'wbe239519', 'ダムスペクタキュラー'], [null, null, 'Damascening']],
  'ホシノホマレ': [[2011, 'w4536ade6', 'マサノジュエリー'], [2001, 'elcondor', 'パルティシオン'], [1988, 'n000a001e48', 'ポーラリヴァール'], [1981, 'j335413', 'Dodie'], [null, null, 'Rhodie']],
  'アサヒハート': [[2015, 'kurofune', 'ララプリムヴェール'], [2001, 'specialweek', 'マチカネハナサソウ'], [1995, 'wb156a86e', 'マチカネハツシマダ'], [1989, 'danzig', 'Yousefia'], [null, null, 'Foreign Courier']],
  'ユウヒセイル': [[2007, 'specialweek', 'スイングサンデー'], [1996, 'we2ddf9a0', 'スイングバイ'], [1983, 'n000a000453', 'オギアルバンシア'], [1977, 'n000a000abb', 'アルバンシア'], [null, null, 'マイシュンレイ']],
  'ツキミシリウス': [[2013, 'kingkame', 'スクラッタ'], [2004, 'tachyon', 'エミーズスマイル'], [1996, 'we9437611', 'エミスフェール'], [1990, 'tonybin', 'グレイエミネンス'], [null, null, 'グレイキル']],
  'ホシノソング': [[2015, 'wa6a88dc1', 'ナイトドライヴ'], [2002, 'n000a002110', 'Swallow Falls'], [1996, 'n000a000288', 'Common Cause'], [1991, 'n000a001c60', 'Alongside'], [null, null, 'Kamkova']],
  'アオバユメ': [[2001, 'wbca92ed6', 'ビーウインド'], [1989, 'n1979101247', 'ビクトリーマッハ'], [1984, 'j335274', 'ワンスウエド'], [1978, 'w6d07df08', 'Noura'], [null, null, 'River Guide']],
  'ツキミアカツキ': [[2010, 'n000a0123e7', 'ソーメニーウェイズ'], [1999, 'w7d6dfa34', 'Happy Scene'], [1994, 'n000a00217e', 'リアリーハッピー'], [1981, 'n000a0016ed', 'Dear Laura'], [null, null, 'Six Months Long']],
  'ナギサギフト': [[2010, 'n000a00fa35', 'シンハディーパ'], [2002, 'w4615b4c9', 'シンハリーズ'], [1993, 'w3e3abcf3', 'Baize'], [1988, 'w5fb67924', 'Bayonne'], [null, null, 'Lambay']],
  'アサヒヒビキ': [[2001, 'n000a00223f', 'ルンバロッカ'], [1994, 'n000a0016db', 'Rumba Azul'], [1983, 'n000a001bfc', 'Rare Sound'], [1972, 'j334343', 'Haunting'], [null, null, 'Grey Fleck']],
  'アオバハルカ': [[2007, 'kingkame', 'ルアーズストリート'], [1994, 'wab99e434', 'フィラストリート'], [1978, 'lyphard', 'Phydilla'], [1972, 'n000a001cfb', 'Godzilla'], [null, null, 'Gently']],
  'コガネソレイユ': [[2007, 'teio', 'トウカイライフ'], [1996, 'wce5f7aaf', 'ファヴォリ'], [1987, 'n000a000351', 'ベイリーフスイータ'], [1981, 'n000a00044f', 'マギーサンイツ'], [null, null, 'マギージグス']],
  'ハルノボルト': [[2007, 'w4add54af', 'マイネテレジア'], [2000, 'brianstime', 'マイネヌーヴェル'], [1995, 'w64f85cc9', 'マイネプリテンダー'], [1986, 'j334047', 'Giladah'], [null, null, 'Nouvelle Star']],
  'ルリイロヴェール': [[2003, 'frenchdeputy', 'マルカアイチャン'], [1995, 'sunday', 'マルカコマチ'], [1986, 'dictus', 'ナショナルフラッグ'], [1980, 'n000a000444', 'ダイナワールド'], [null, null, 'ハニードリーマー']],
  'アオバエース': [[2010, 'w364709a0', 'ソフトライム'], [2002, 'elcondor', 'アスピリンスノー'], [1990, 'lyphard', 'スキーパラダイス'], [1980, 'royalski', 'Ski Goggle'], [null, null, 'Mississippi Siren']],
  'ナツノフラッグ': [[2012, 'w79a138e5', 'アタブ'], [1999, 'stormcat', 'Moon\'s Whisper'], [1991, 'wb156a86e', 'East of the Moon'], [1984, 'nureyev', 'Miesque'], [null, null, 'Pasadoble']],
  'ユウヒオーラ': [[2012, 'n2004100933', 'アイライン'], [1997, 'n000a0000b0', 'ローレルシャイン'], [1992, 'n000a000d46', 'アラマサゴールド'], [1985, 'j61253', 'アラホウトク'], [null, null, 'ビンゴモレロ']],
  'ナツノアロー': [[2007, 'brianstime', 'ショウナンカラット'], [1989, 'j336450', 'ニュースヴァリュー'], [1979, 'ndancer', 'アンティックヴァリュー'], [1967, 'j334545', 'Moonscape'], [null, null, 'Brazen']],
  'ユウヒランナー': [[2001, 'w3bd69bb8', 'スイープトウショウ'], [1993, 'dancingbrave', 'タバサトウショウ'], [1985, 'j61253', 'サマンサトウショウ'], [1978, 'j333545', 'マーブルトウショウ'], [null, null, 'チヤイナトウショウ']],
  'ハヤセシエル': [[2015, 'n000a0136f5', 'メモリアルライフ'], [2004, 'w8b36f0f0', 'Baldovina'], [1998, 'n000a010a16', 'バルドウィナ'], [1985, 'n000a00189b', 'Balioka'], [null, null, 'Bangalore']],
  'アキノマーチ': [[2003, 'we90606ae', 'マンバラ'], [1998, 'kingmambo', 'Do the Mambo'], [1991, 'w2b383abc', 'Garza'], [1985, 'j334731', 'Gabina'], [null, null, 'Gold Bird']],
  'ルリイロキセキ': [[2007, 'n1998190001', 'Missunited'], [1995, 'n000a001b9e', 'Lets Clic Together'], [1974, 'j334343', 'Mombones'], [1966, 'n000a000df0', 'Ride'], [null, null, 'Turf']],
  'アキノリーフ': [[2011, 'n2005190006', 'マルーンドロップ'], [1995, 'n1975102626', 'ザラストドロップ'], [1989, 'sakurayutaka', 'カーペディエム'], [1982, 'northerntaste', 'スカーレットブルー'], [null, null, 'スカーレットインク']],
  'ナツノオリオン': [[2013, 'n000a012550', 'アンナペレンナ'], [2004, 'n000a002285', 'Maria\'s Storm'], [1998, 'stormcat', 'バイユーストーム'], [1991, 'wafc62124', 'At the Half'], [null, null, 'Knitted Gloves']],
  'アオバクラウン': [[2014, 'heartscry', 'クリスプウインド'], [1995, 'stormcat', 'ストームティグレス'], [1980, 'w50fb6f9b', 'アンファンテ'], [1966, 'j334001', 'Keep a Secret'], [null, null, 'Secret Story']],
  'ツキミキセキ': [[2008, 'wda8497f0', 'ネオシルヴィア'], [2000, 'w3dd5fa80', 'トレヴィサンライズ'], [1992, 'stormcat', 'メモリーズオブロニー'], [1971, 'n000a00207f', 'Pass Away'], [null, null, 'Reelaway']],
  'ハルノアロー': [[2002, 'w4615b4c9', 'ジュピターズビコー'], [1986, 'n000a001cca', 'Willow Gold'], [1971, 'n000a0010c1', 'Gold Mistral'], [1949, 'n000a001c8c', 'French Garland'], [null, null, 'Zena']],
  'ハヤセルーチェ': [[2009, 'symbolikriss', 'アルティメイトラブ'], [2003, 'w364709a0', 'コイウタ'], [1997, 'w1d04ccc0', 'ヴァイオレットラブ'], [1979, 'mrp', 'ヴアインゴールド'], [null, null, 'Chancy Dance']],
  'アサヒグロウ': [[2015, 'wf85b69da', 'スタートアップ'], [2010, 'wda8497f0', 'アスタラビクトリア'], [1993, 'wa43ea8cb', 'ホワイトウォーターアフェア'], [1982, 'w5d9dc30d', 'Much Too Risky'], [null, null, 'Short Rations']],
  'コガネレイ': [[2009, 'n000a011591', 'キラーグレイシス'], [2003, 'w6b694901', 'Heatherdoesntbluff'], [1994, 'w6d4331d5', 'Michigan Bluff'], [1988, 'wbbfac91e', 'ミドルフォークラピッヅ'], [null, null, 'Gleaming Water']],
  'ユウヒユメ': [[2012, 'n1997110025', 'トゥルーロマンス'], [1997, 'weae706e9', 'ロマンスプレゼント'], [1986, 'w249162c8', 'ビューチフルロマン'], [1979, 'j333374', 'ビクトリアクラウン'], [null, null, 'ワールドハヤブサ']],
  'ハルノグラン': [[2011, 'kingkame', 'サンソヴール'], [2003, 'sunday', 'サンヴィクトワール'], [1994, 'w1d04ccc0', 'ヴィクトリーバンク'], [1980, 'j334060', 'ライトバンク'], [null, null, 'Ask Gloria']],
  'アオバギフト': [[2001, 'wa43ea8cb', 'ハルーワスウィート'], [1996, 'nureyev', 'ハルーワソング'], [1988, 'j335274', 'Morn of Song'], [1976, 'halo', 'Glorious Song'], [null, null, 'Ballade']],
  'コガネハヤテ': [[2014, 'w3821621', 'Warrior Kat'], [1997, 'n000a001b43', 'Katina K'], [1977, 'n000a001bb1', 'Darlin Momma'], [1972, 'n000a01426b', 'Donna\'s Darlin'], [null, null, 'Perfect Friday']],
  'アキノカイザー': [[2005, 'wc0015125', 'シンメイミヤビ'], [1996, 'j337563', 'ドーンランサム'], [1981, 'j334660', 'Eastern Dawn'], [1975, 'nijinsky', 'Euryanthe'], [null, null, 'Quill']],
  'ミナトエトワール': [[2013, 'w4add54af', 'ゲッカコウ'], [2006, 'symbolikriss', 'チューベローズ'], [2000, 'sunday', 'チューニー'], [1991, 'w2b383abc', 'フロムビヨンド'], [null, null, 'Magic of Life']],
  'ホシノネクサス': [[2009, 'n2000190010', 'スタリア'], [2000, 'w19dd00fc', 'ダイアゴネル'], [1987, 'sadlers', 'Dance of Leaves'], [1976, 'w5c156184', 'Fall Aspen'], [null, null, 'Change Water']],
  'アオバベル': [[2008, 'w364709a0', 'アカンサス'], [2002, 'unbridledssong', 'センスオブアート'], [1993, 'lyphard', 'Bishop\'s Mate'], [1981, 'n000a001942', 'Possible Mate'], [null, null, 'Execution']],
  'ルリイロイリス': [[2004, 'brianstime', 'ゴッドビラブドミー'], [1996, 'n000a0000b0', 'ゴッドインチーフ'], [1990, 'w14f2c830', 'ファーガーズプロスペクト'], [1976, 'mrp', 'Fager\'s Glory'], [null, null, 'Street\'s Glory']],
  'ツキミハヤテ': [[2015, 'w2086440', 'ホウオウサブリナ'], [2009, 'deep', 'トラヴェシーア'], [1991, 'lasttycoon', 'マンファス'], [1983, 'j335413', 'Pilot Bird'], [null, null, 'The Dancer']],
  'アオバブレイブ': [[2015, 'orfevre', 'ハーズシャドウ'], [2002, 'elcondor', 'アスピリンスノー'], [1990, 'lyphard', 'スキーパラダイス'], [1980, 'royalski', 'Ski Goggle'], [null, null, 'Mississippi Siren']],
  'クレナイカノン': [[2009, 'unbridledssong', 'ナスノシベリウス'], [1999, 'n000a001ea3', 'Cradlesong'], [1995, 'apindy', 'Happy Tune'], [1989, 'fappiano', 'Hum Along'], [null, null, 'Minstress']],
  'ナギサドリーム': [[2013, 'wa1243946', 'リリカルホワイト'], [2005, 'kurofune', 'リリウム'], [1983, 'n000a000718', 'ベゴニア'], [1970, 'w778c4364', 'Dahlia'], [null, null, 'Charming Alibi']],
  'カゼノエトワール': [[2015, 'w2086440', 'キョウエイポズナン'], [2007, 'wb5e8f7eb', 'エバーシャイニング'], [2000, 'alzao', 'ルヴァーガール'], [1993, 'wd0b44d7a', 'Girl of My Dreams'], [null, null, 'Stylish Girl']],
  'ユウヒフォルテ': [[2016, 'wa847d7cc', 'フォローアドリーム'], [1999, 'n000a01162b', 'Dream of Summer'], [1990, 'w6d4331d5', 'Mary\'s Dream'], [1983, 'n000a01162c', 'Proper Mary'], [null, null, 'My Mary']],
  'ミドリノオーラ': [[2008, 'wa0a0256a', 'ドリームオブジェニー'], [1999, 'apindy', 'Glia'], [1991, 'mrp', 'Coup de Genie'], [1982, 'halo', 'Coup de Folie'], [null, null, 'Raise the Standard']],
  'ミナトフォルテ': [[2013, 'w3694805', 'キニナルーイ'], [1992, 'we03990d0', 'レミニセントリー'], [1988, 'lyphard', 'エンディアーリングリー'], [1978, 'raisenative', 'So Endearing'], [null, null, 'Straight Deal']],
  'ナツノバロン': [[2014, 'n000a012045', 'ハギノエスカーダ'], [2009, 'tachyon', 'ルミナスグルーヴ'], [2003, 'frenchdeputy', 'ソニックグルーヴ'], [1993, 'tonybin', 'エアグルーヴ'], [null, null, 'ダイナカール']],
  'ナギサスパーク': [[2005, 'taninogimlet', 'メイショウジェイ'], [1998, 'we03990d0', 'サルガソシー'], [1992, 'nijinsky', 'Reverie'], [1977, 'j334012', 'Sleep On It'], [null, null, 'Go to Bed']],
  'フユノスター': [[2011, 'w88359e4f', 'トリニティプレイス'], [1998, 'caerleon', 'カーラパワー'], [1991, 'w356325c0', 'Jabali'], [1979, 'n000a002195', 'Toute Cy'], [null, null, 'Adele Toumignon']],
  'ルリイロウイング': [[2010, 'n000a01239c', 'シティイメージ'], [2005, 'n000a0130b0', 'Photophore'], [1998, 'rainbowquest', 'Multicolour Wave'], [1987, 'w1e9e7fce', 'Echoes'], [null, null, 'Equal Honor']],
  'クレナイハート': [[2007, 'w1ef0c963', 'ハイドバウンド'], [1992, 'w7e30b99a', 'Hidden Dreams'], [1977, 'j334999', 'Secret Asset'], [1969, 'j334012', 'Numbered Account'], [null, null, 'Intriguing']],
  'タカネノヴァ': [[2013, 'deep', 'カフジビーナス'], [2002, 'n000a000354', 'タッソーニー'], [1991, 'sakurayutaka', 'プリヴィレッジ'], [1980, 'j333545', 'シュアンス'], [null, null, 'スタームーン']],
  'ミナトヒカリ': [[2007, 'specialweek', 'ライツェント'], [1996, 'wa43ea8cb', 'ソニンク'], [1983, 'nureyev', 'Sonic Lady'], [1977, 'n000a00166b', 'Stumped'], [null, null, 'Luckhurst']],
  'ツキミヒカリ': [[2011, 'w8452ee37', 'ディルガ'], [2003, 'n000a000d87', 'Baghdaria'], [1997, 'unbridled', 'Oatsee'], [1991, 'wd87d49a4', 'With Every Wish'], [null, null, 'Amo']],
  'ハルノシリウス': [[2013, 'heartscry', 'エマノン'], [2005, 'unbridledssong', 'ピラミマ'], [1995, 'wa4b43ce9', 'キャリアコレクション'], [1983, 'j335664', 'River of Stars'], [null, null, 'Star Fortune']],
  'ホシノラピス': [[2012, 'kingkame', 'ランウェイ'], [1996, 'sadlers', 'ファーストナイト'], [1982, 'we03990d0', 'Morning Devotion'], [1974, 'j334435', 'Morning Has Broken'], [null, null, 'A Wind Is Rising']],
  'ユウヒソング': [[2006, 'n1997110152', 'オールブランニュー'], [1991, 'j337432', 'ニューデイダウニング'], [1983, 'roberto', 'コートネイズデイ'], [1977, 'j334999', 'Kelley\'s Day'], [null, null, 'Golden Trail']],
  'タカネネクサス': [[2012, 'w2da25849', 'カシシ'], [1997, 'northerntaste', 'エヴリウィスパー'], [1985, 'w24d49acc', 'クラフテイワイフ'], [1979, 'secretariat', 'Wife Mistress'], [null, null, 'Political Payoff']],
  'アオバアカツキ': [[2010, 'w3694805', 'エリモフェザー'], [2001, 'n000a000006', 'リトルマーメード'], [1995, 'brianstime', 'エリモドリーム'], [1990, 'maruzensky', 'エリモキリコ'], [null, null, 'サニーエンゼル']],
  'スイセイアカツキ': [[2014, 'wc26bd210', 'アプト'], [2003, 'wb77a4880', 'フェリシタス'], [1995, 'n000a001e13', 'Embassy'], [1986, 'alzao', 'Pass the Peace'], [null, null, 'Lover\'s Rose']],
  'ユウヒノヴァ': [[2005, 'kurofune', 'ファイブスター'], [1998, 'sunday', 'スターリーロマンス'], [1983, 'j334064', 'ミルレーサー'], [1975, 'j334720', 'Marston\'s Mill'], [null, null, 'Millicent']],
  'ルリイロオペラ': [[2012, 'blacktide', 'タマモイヤリング'], [2007, 'kingkame', 'タマモピアス'], [1995, 'sakurayutaka', 'ダイヤモンドピアス'], [1986, 'we2ddf9a0', 'タマモダイヤモンド'], [null, null, 'タマモコトブキ']],
  'アサヒウイング': [[2010, 'w364709a0', 'ショウナンバーキン'], [2005, 'kurofune', 'ショウナンマライア'], [1992, 'w9349960d', 'ショウナンアイドル'], [1986, 'wce5f7aaf', 'オープニングナイト'], [null, null, 'シャダイコスモス']],
  'タカネグロウ': [[2011, 'wa362802a', 'ザマンダ'], [2001, 'capecross', 'ザミリア'], [1990, 'n000a0016ba', 'Angelic Sounds'], [1981, 'wfb1e5853', 'Twany Angel'], [null, null, 'Athy Angel']],
  'ミドリノバロン': [[2012, 'w047ea053', 'グラッブユアコート'], [2000, 'n000a0021b5', 'グラッブユアハート'], [1988, 'n000a001999', 'Kelly Amber'], [1983, 'j336555', 'Pamela Kay'], [null, null, 'Proven Right']],
  'ホシノステラ': [[2012, 'wa847d7cc', 'Foolish Cause'], [2000, 'n000a01532a', 'Foolish Gal'], [1986, 'wcbdd7cb8', 'Galaxy North'], [1978, 'n000a000dac', 'Hayley Nicole'], [null, null, 'Amerigo\'s Fancy']],
  'クレナイグロウ': [[2014, 'n2005190006', 'ニシノアモーレ'], [2004, 'tachyon', 'ニシノマナムスメ'], [1989, 'w5f9cbb26', 'ニシノフラワー'], [1985, 'danzig', 'デユプリシト'], [null, null, 'Fabulous Fraud']],
  'ミナトルーチェ': [[2012, 'n000a010eaa', 'テイケイラピッド'], [1997, 'w52fb690a', 'ラプーマ'], [1977, 'j336404', 'Raise a Holme'], [1965, 'n000a000f97', 'Nolene'], [null, null, 'Nilene']],
  'ホシノジェット': [[2009, 'w88359e4f', 'チェインブラッド'], [1995, 'wa483d536', 'ナスキ'], [1989, 'w903b13aa', 'Calpella'], [1977, 'j333957', 'Calandra'], [null, null, 'Intrepid Lady']],
  'カゼノセイル': [[2004, 'n000a000d9d', 'オーミチェリッシュ'], [1989, 'n1983104089', 'メイショウユキカゼ'], [1984, 'partholon', 'セブンレットウ'], [1976, 'n000a0004e7', 'ホクセーミドリ'], [null, null, 'フェアリーテイル']],
  'ミナトエール': [[2008, 'n000a0021de', 'ジェラスガール'], [2002, 'wab99e434', 'イスラコジーン'], [1995, 'w24d49acc', 'Isla Mujeres'], [1980, 'wcbdd7cb8', 'Lido Isle'], [null, null, 'She Is Gorgeous']],
  'アサヒカグラ': [[2010, 'wedecb98f', 'オリジンファースト'], [2000, 'j337432', 'Westphalia'], [1990, 'sadlers', 'Intrepidity'], [1970, 'boldruler', 'Intrepid Lady'], [null, null, 'Stepping Stone']],
  'ミドリノカグラ': [[2012, 'kingkame', 'ショウナンカサロ'], [2003, 'sunday', 'ショウナンアルス'], [1995, 'kriss', 'ショウナンハピネス'], [1989, 'j336340', 'Rambling Barb'], [null, null, 'Bouncy Barb']],
  'アキノタクト': [[2004, 'n000a00fffc', 'Noyelles'], [1986, 'n000a000065', 'Bellarida'], [1978, 'j335664', 'Lerida'], [1967, 'j334064', 'Lalika'], [null, null, 'Kalila']],
  'カゼノハート': [[2009, 'brianstime', 'ダノンエレガント'], [1998, 'w954a5767', 'ドリームカムカム'], [1989, 'webe5df9f', 'ドリーミングガール'], [1976, 'n000a000439', 'デユネット'], [null, null, 'Pram']],
  'ハヤセミライ': [[2008, 'n000a00fe93', 'ペニーブラック'], [1996, 'w364709a0', 'ジェイズミラクル'], [1987, 'n000a001786', 'アサーション'], [1976, 'n000a000e2c', 'Yes Please'], [null, null, 'Thankfull']],
  'ユウヒタクト': [[2008, 'w3bd607f2', 'サンバホイッスル'], [2001, 'w4790960e', 'チャームカーニバル'], [1986, 'n000a0003e8', 'リップスティック'], [1974, 'w0b79a7dc', 'イスズアロー'], [null, null, 'イスズヒメ']],
  'ハヤセバンガード': [[2010, 'n000a0136f4', 'テーブルロンド'], [1994, 'alzao', 'Tanzania'], [1987, 'j335664', 'Triple Couronne'], [1974, 'hailtoreason', 'Trillion'], [null, null, 'Margarethen']],
  'シロガネオリオン': [[2007, 'specialweek', 'グリューネワルト'], [1999, 'n1993190001', 'シェーンクライト'], [1988, 'j334731', 'カロギャル'], [1969, 'n000a001e45', 'Delso'], [null, null, 'Ridell']],
  'ルリイロゼファー': [[2013, 'deep', 'アッフィラート'], [2003, 'n000a0114fc', 'レディオブヴェニス'], [1991, 'wd26ec598', 'Lacewings'], [1985, 'lyphard', 'リフカ'], [null, null, 'Veruschka']],
  'タカネリーフ': [[2011, 'n1993109569', 'クラウンデュナミス'], [2001, 'brianstime', 'シルクドレスアップ'], [1988, 'j335164', 'ノンダムール'], [1968, 'j334079', 'Pas de Nom'], [null, null, 'Petitioner']],
  'アキノクラウン': [[2016, 'kanaloa', 'スマートレグルス'], [2003, 'tachyon', 'ルビーレジェンド'], [1995, 'w2195a72a', 'ルビア'], [1989, 'w17ba6191', 'Dazzling Dixie'], [null, null, 'Solid Copper']],
  'ミナトサーガ': [[2006, 'w47adbd1a', 'コスモクリスタル'], [1993, 'n000a001e13', 'クリスチャンネーム'], [1986, 'w356325c0', 'Colorvista'], [1976, 'n000a001683', 'Reprocolor'], [null, null, 'Blue Queen']],
  'ミナトオーラ': [[2001, 'w86aa049f', 'ティッカーテープ'], [1996, 'silverhawk', 'Argent Du Bois'], [1992, 'w4ff88baf', 'Wiener Wald'], [1984, 'ndancer', 'Chapel of Dreams'], [null, null, 'Terlingua']],
  'スイセイヒビキ': [[2003, 'brianstime', 'ダイシンパーティー'], [1996, 'w7d6dfa34', 'ダイシンシルビア'], [1984, 'wdc464c3f', 'Castle Creek'], [1976, 'j333957', 'Godetia'], [null, null, 'Native Glitter']],
  'ミドリノヒカリ': [[2010, 'n000a010c92', 'ビーコンターン'], [1993, 'w3e3abcf3', 'Baize'], [1988, 'w5fb67924', 'Bayonne'], [1978, 'j346844', 'Lambay'], [null, null, 'Treasure Island']],
  'タカネアカツキ': [[2008, 'w88359e4f', 'サマーティアラ'], [1999, 'brianstime', 'キョウワノメガミ'], [1991, 'mrp', 'ショウリノメガミ'], [1977, 'secretariat', 'Cinegita'], [null, null, 'Wanika']],
  'シロガネワルツ': [[2014, 'n2004106867', 'ペイシャオブワキア'], [2008, 'w2da25849', 'スズカクエーサー'], [2002, 'sunday', 'スズカグレイス'], [1993, 'n000a0000c7', 'ワキアオブスズカ'], [null, null, 'ワキア']],
  'ホシノバンガード': [[2014, 'n000a012045', 'シャプレドサクレ'], [2006, 'kurofune', 'ピュアチャプレット'], [1995, 'sunday', 'バプティスタ'], [1987, 'w63c3b791', 'ビーバップ'], [null, null, 'ビバールクイン']],
  'ナツノパレード': [[2010, 'w8452ee37', 'カラズマッチポイント'], [2001, 'stormcat', 'Home Court'], [1992, 'w2fde6dee', 'Jewel Princess'], [1985, 'n000a0015c9', 'Jewell Ridge'], [null, null, 'Say What You Mean']],
  'タカネユメ': [[2012, 'wdaf692b0', 'イオ'], [1997, 'w3a405c59', 'クラウンガルチ'], [1991, 'w14f2c830', 'モムズクラウン'], [1982, 'n000a001605', 'Mom\'s Command'], [null, null, 'Star Mommy']],
  'タカネグラン': [[2010, 'kingkame', 'サニーロック'], [2000, 'tonybin', 'サニークラッシック'], [1988, 'n000a0004d6', 'サニースイフト'], [1974, 'j333374', 'サニーロマン'], [null, null, 'ファイナルクイン']],
  'コガネハルカ': [[2007, 'wb6803a9b', 'ラルナデミエル'], [2001, 'n1990109706', 'La Hermana'], [1995, 'alzao', 'La Candela'], [1981, 'w778f716c', 'La Colorada'], [null, null, 'La Dorada']],
  'アサヒワルツ': [[2004, 'n1988109108', 'コスモエンドレス'], [1992, 'w4cfab987', 'マイネエクセル'], [1975, 'n000a000246', 'オカノブルー'], [1968, 'j333190', 'ヒンドバース'], [null, null, 'サンマリノ']],
  'アオバステラ': [[2009, 'wc26bd210', 'ハギノアーク'], [1996, 'n000a000d6b', 'ハギノスプレンダー'], [1988, 'dictus', 'サベージレディ'], [1979, 'northerntaste', 'ダイナサベージ'], [null, null, 'マラベル']],
  'ツキミカノン': [[2008, 'deep', 'マルセリーナ'], [2000, 'wd0b44d7a', 'マルバイユ'], [1994, 'n000a001c67', 'Hambye'], [1986, 'w9fc78783', 'Paglietta Gener'], [null, null, 'Miss Puddleduck']],
  'ハルノフォルテ': [[2012, 'waa7754b0', 'キタサンプリンセス'], [1999, 'kingmambo', 'キタサンオウシャン'], [1992, 'alzao', 'Kitasan Dream'], [1975, 'n000a000e84', 'Better Fantasy'], [null, null, 'Pure Fantasy']],
  'ハルノハート': [[2011, 'n1997110025', 'ジョーヌダンブル'], [2001, 'w6b694901', 'マルターズヒート'], [1996, 'wb3d23e0b', 'Heat Is On'], [1971, 'ndancer', 'Barbs Dancer'], [null, null, 'Periodista']],
  'ミナトアカツキ': [[2012, 'w88359e4f', 'レッドカーラ'], [2005, 'wfe8d62ea', 'シンデレラロマンス'], [2000, 'apindy', 'シンディ'], [1993, 'sadlers', 'Dance Design'], [null, null, 'Elegance in Design']],
  'ナギサアカツキ': [[2014, 'w3821621', 'Runway Doll'], [1998, 'n000a001f36', 'French Line'], [1976, 'w2fde6dee', 'Clef d\'Argent'], [1968, 'j335850', 'Maid of France'], [null, null, 'Marche Lorraine']],
  'カゼノハヤテ': [[2014, 'n2007102923', 'フルオブグレース'], [2006, 'w888ea102', 'エロージュ'], [1995, 'wb995aa76', 'フサイチエレガンス'], [1988, 'stormbird', 'Exclusive Bird'], [null, null, 'Exclusive Moment']],
  'ユウヒスター': [[2013, 'w2575024', 'ゴッドカリビアン'], [2005, 'frenchdeputy', 'オメガカリビアン'], [1996, 'n000a0000b0', 'ゴッドインチーフ'], [1990, 'w14f2c830', 'ファーガーズプロスペクト'], [null, null, 'Fager\'s Glory']],
  'ナツノブレイズ': [[2007, 'kingkame', 'ウィンターコスモス'], [2001, 'w6bdfe16c', 'ミスパスカリ'], [1990, 'j352327', 'ブルーアヴェニュー'], [1983, 'j334747', 'Eliza Blue'], [null, null, 'コレラ']],
  'ハヤセホマレ': [[2011, 'n000a010d7d', 'コスモマイルール'], [1992, 'we2ddf9a0', 'マイリリー'], [1979, 'n000a000bac', 'ラドンナリリー'], [1964, 'j333243', 'ヤマニガーサント'], [null, null, 'イチクニヒメ']],
  'ユウヒカグラ': [[2007, 'wb995aa76', 'Double Date'], [1983, 'j335293', 'Strike a Balance'], [1971, 'n000a00109d', 'Strike a Pose'], [1966, 'j334095', 'Take a Stand'], [null, null, 'Self Control']],
  'ホシノヤマト': [[2008, 'wd577757b', 'フォーミー'], [1997, 'maruzensky', 'アンファテュエ'], [1980, 'j333374', 'バンビファバー'], [1975, 'n000a00007f', 'スイートボルガ'], [null, null, 'スイフトクイン']],
  'カゼノミライ': [[2013, 'waa7754b0', 'バイカターキン'], [2005, 'grasswonder', 'アブラシオ'], [1992, 'maruzensky', 'ジュウジホウセキ'], [1980, 'n000a000444', 'ジュウジターキン'], [null, null, 'シヤダイターキン']],
  'ハルノオリオン': [[2015, 'n000a010601', 'ラスエモーショネス'], [1996, 'kriss', 'Dahlia\'s Krissy'], [1985, 'lyphard', 'Dahlia\'s Image'], [1970, 'w778c4364', 'Dahlia'], [null, null, 'Charming Alibi']],
};

// 型の父（RIVAL_SEED の父は架空に選んだもの）が実際の母父と同じ馬の、実際の父（同じ血統表から）。父と母父が同じ馬（1×2）では実際の母父を使えないので、rvInit で型の父をこれに代える
const REAL_SIRES = { 'フユノバロン': 'n2014105304', 'フユノディーヴァ': 'w2368453', 'アオバロマン': 'w3253326', 'フユノアロー': 'n000a013047', 'シロガネスパーク': 'n2012104759', 'アキノカグラ': 'w3789779', 'ハルノグラン': 'w3789779', 'タカネグラン': 'w3694805' };

// 足す種牡馬（REAL にいない、牝系の父・セールの父・母の父・配合種牡馬と、その父をたどって REAL に届くまで）。並びは PED_SRC と同じ id|馬名|性|生年|父|母|系統
// id は netkeiba の id があれば n＋id、無ければ r＋名前の md5 の8桁。生年が分からない馬は子の生年 − 6（stock.js と同じ）、配合種牡馬だけの馬は 2016（目安）
const PED_ADD2 = `
n000a001c8c|Beau Cheval|M|1943|||
n000a000a0b|セダン|M|1955|j335650||
n000a001211|Neptune|M|1955|||
n000a000df0|Sovereign Path|M|1956|greysov||
n000a000ecb|Crozier|M|1958|j334371||
n000a000f97|Noholme|M|1959|||
n000a000e06|No Robbery|M|1960|j333977||
n000a000e79|Battle Joined|M|1960|||
n000a00188f|Misty Flight|M|1960|||
n000a00004d|ボールドリック|M|1961|j345057||
n000a000246|ネプテューヌス|M|1961|n000a001211||
n000a000f55|Kythnos|M|1962|||
n000a0010c1|Polmak|M|1963|j334050||
n000a001e45|More So|M|1963|||
n000a002214|The Marshal|M|1963|||
n000a000e78|Barbizon|M|1964|||
n000a0015ff|Dancing Moss|M|1964|||
n000a001775|Appiani|M|1964|||
n000a000dee|Sobig|M|1965|||
n000a000efd|Exbury|M|1965|||
n000a00109d|Iron Ruler|M|1965|j334001||
n000a00207f|Swing Pass|M|1965|||
n000a0129bd|Francis U.|M|1965|||
n000a000daa|アックアック|M|1966|n000a000e79||
n000a0010ca|Dike|M|1966|j334293||
n000a001bb1|Night Invader|M|1966|n000a00188f||
n000a001cfb|Gyr|M|1966|||
n000a01426b|Nehoc's Bullet|M|1966|||
n000a000444|ハンターコム|M|1967|w8d06fd55||
n000a0009db|シプリアニ|M|1967|||
n000a0010f4|Shoemaker|M|1967|||
n000a0014cb|Resurgent|M|1967|||
n000a001b1a|What Luck|M|1967|||
n000a001bfc|Rarity|M|1967|j334294||
n000a001fd5|Sette Bello|M|1967|||
n000a002258|Tetracordio|M|1967|||
n000a014313|Jammed Lucky|M|1967|||
n000a000079|ボールドアンドエイブル|M|1968|||
n000a000449|ジムフレンチ|M|1968|j334999|wefd045c9|
n000a000b10|ダンシングキャップ|M|1968|nativedancer||
n000a002288|Beddard|M|1968|||
n000a00fcdb|Bacchus|M|1968|||
n000a00007f|バーボンプリンス|M|1969|||
n000a000158|Good Manners|M|1969|||
n000a0003dd|ボールドアンドフリー|M|1969|||
n000a000e84|Better Boy|M|1969|||
n000a001075|Todman|M|1969|||
n000a001341|Big Spruce|M|1969|j334293||
n000a001a39|Wise Exchange|M|1969|||
n000a000351|ターゴワイス|M|1970|j345057||
n000a00040e|エルセンタウロ|M|1970|||
n000a000439|ハードツービート|M|1970|||
n000a0004e7|ヴェンチア|M|1970|||
n000a0010ff|Quack|M|1970|||
n000a0013a3|Thatch|M|1970|||
n000a0015cb|ロードゲイロード|M|1970|j335850||
n000a001683|Jimmy Reppin|M|1970|||
n000a0017bc|Mariache|M|1970|n000a0015ff||
n000a001834|Star Appeal|M|1970|n000a001775||
n000a001e9b|Three Martinis|M|1970|||
n000a00203e|The Pruner|M|1970|||
n000a013dc8|Favorecidian|M|1970|||
n000a0003e0|ボンモー|M|1971|||
n000a000abb|アラナス|M|1971|||
n000a000bac|キタノカチドキ|M|1971|j333299||
n000a000dac|Apalachee|M|1971|j345057||
n000a000e2c|Mount Hagen|M|1971|w7c74dccd|w097f6a41|
n000a00166b|Owen Anthony|M|1971|||
n000a0016aa|Accipiter|M|1971|||
n000a00184f|Sir Tristram|M|1971|j333957||
n000a001a9c|Pass|M|1971|||
n000a001d11|Noble Bijou|M|1971|w778c4364||
n000a0002a9|レッドアラート|M|1972|||
n000a0004ce|スティールハート|M|1972|j334285||
n000a0010f5|Foolish Pleasure|M|1972|j335132||
n000a001362|Home Guard|M|1972|||
n000a00193e|Valid Appeal|M|1972|j334720|w9ea93798|
n000a001fda|Figonero|M|1972|||
n000a002257|Thornton Hill|M|1972|j333957||
n000a012177|Marduk|M|1972|||
n000a0129bb|New Noble|M|1972|||
n000a0002f7|Shecky Greene|M|1973|||
n000a000c06|ファインポート|M|1973|n000a0009db||
n000a000e00|Native Charger|M|1973|||
n000a001343|Run the Gantlet|M|1973|||
n000a001cca|Francis Bacon|M|1973|n000a000df0||
n000a001e44|For the Moment|M|1973|||
n000a002195|Tennyson|M|1973|||
n000a00fd4b|Rigel|M|1973|||
n000a011658|Our Talisman|M|1973|||
n000a0003e8|キャタオラ|M|1974|j334001||
n000a000465|ラッキーソブリン|M|1974|nijinsky||
n000a000c2b|ジャッジャー|M|1974|||
n000a0010e1|Dewan|M|1974|||
n000a0012c3|Faraway Son|M|1974|||
n000a001354|Brigadier Gerard|M|1974|||
n000a001604|Cox's Ridge|M|1974|w34b944dd|w4b48c32a|
n000a00160d|Soy Numero Uno|M|1974|||
n000a0016a5|Cannonade|M|1974|||
n000a001802|Tumble Wind|M|1974|||
n000a001b29|Baldski|M|1974|nijinsky|wfc967c70|
n000a001c64|Princely Native|M|1974|||
n000a000330|ストラダビンスキー|M|1975|||
n000a00044f|キングオブダービー|M|1975|||
n000a000453|コリムスキー|M|1975|ndancer||
n000a000e05|Northfields|M|1975|||
n000a00134e|Mummy's Pet|M|1975|||
n000a001351|Super Concorde|M|1975|j335859||
n000a001606|Pharly|M|1975|||
n000a0016bf|Golden Ruler|M|1975|||
n000a0016d5|Sauce Boat|M|1975|w2fde6dee|j389326|
n000a0016ed|Youth|M|1975|||
n000a0017f3|Cipayo|M|1975|||
n000a00185b|ケンマール|M|1975|j336161||
n000a001942|King's Bishop|M|1975|||
n000a00196b|Kaldoun|M|1975|j334731||
n000a001acd|Armos|M|1975|||
n000a001bf5|Imposing|M|1975|n000a001075||
n000a001ce3|Jig Time|M|1975|||
n000a0021a3|Giacometti|M|1975|||
n000a002216|Ahmad|M|1975|n000a000158||
n000a01430e|Redtop|M|1975|||
n1975102626|ヤマニンスキー|M|1975|nijinsky||
n000a000065|ベリファ|M|1976|lyphard|j390821|
n000a0001f5|リファーズウィッシュ|M|1976|lyphard||
n000a001605|Top Command|M|1976|||
n000a0016db|Fabulous Dancer|M|1976|ndancer||
n000a0018ea|Young Generation|M|1976|j336500||
n000a001a78|J.O. Tobin|M|1976|||
n000a001af0|Bletchingly|M|1976|||
n000a001c4d|Crested Wave|M|1976|n000a000ecb||
n000a001e68|Wig Out|M|1976|||
n000a002040|Tunerup|M|1976|n000a00203e||
n000a00208a|Crown Jester|M|1976|||
n000a00fd4a|Card Game|M|1976|n000a0013a3||
n000a010dbf|Nobloys|M|1976|||
n000a012058|Janus|M|1976|||
n000a015fd4|Babas Fables|M|1976|||
n000a00028a|ポツセ|M|1977|forli||
n000a0004d6|スイフトスワロー|M|1977|ndancer||
n000a000718|Plugged Nickle|M|1977|w2fde6dee||
n000a001a85|Master Willie|M|1977|w7a486fea||
n000a001b65|Straight Strike|M|1977|mrp||
n000a001b88|Dominion|M|1977|||
n000a00214e|Gold Stage|M|1977|mrp||
n000a0021ec|Bold Tropic|M|1977|||
n000a01162c|Properantes|M|1977|||
n000a000255|ノーザンアンサー|M|1978|||
n000a00042b|ジョンティオンブル|M|1978|||
n000a001700|Northern Jove|M|1978|||
n000a0017d1|Glint of Gold|M|1978|j334047||
n000a0018c5|Kings Lake|M|1978|nijinsky||
n000a00191c|Codex|M|1978|||
n000a00198f|Bikala|M|1978|||
n000a001c2f|Dr. Blum|M|1978|||
n000a010dc0|Worldwatch|M|1978|nijinsky||
n000a011e97|Ghadeer|M|1978|lyphard||
n000a0129bc|New Dandy|M|1978|n000a0129bb|w334792f8|
n000a013a57|Mountdrago|M|1978|||
n000a0015c9|Melyno|M|1979|||
n000a00176e|Green Forest|M|1979|n000a0002f7||
n000a001786|Assert|M|1979|w1b4285fd||
n000a00184a|Czaravich|M|1979|||
n000a00189b|Tourangeau|M|1979|||
n000a001b43|Distinctive Pro|M|1979|mrp||
n000a0020d3|Simply Great|M|1979|j334047||
n000a002192|Fast Gold|M|1979|mrp||
n000a010e9c|Day Is Done|M|1979|||
n000a011ff6|Who's for Dinner|M|1979|n000a000e00||
n000a013dc7|Son of Briartic|M|1979|wb96e6ebc||
n1979101247|バンブーアトラス|M|1979|n000a000449||
n1979101459|ホリスキー|M|1979|maruzensky||
n000a0000c0|クリスタルグリッターズ|M|1980|j335274||
n000a000839|サーモンリープ|M|1980|ndancer||
n000a00163c|Coastal|M|1980|||
n000a0016ba|The Noble Player|M|1980|j335164||
n000a0017cf|Copelan|M|1980|j336425||
n000a0017ff|Hyperborean|M|1980|j334747||
n000a001815|ダイイシス|M|1980|wdc464c3f|wfdb7db2d|
n000a001968|Danzatore|M|1980|ndancer||
n000a001999|Highland Park|M|1980|raisenative||
n000a0019ac|Slew o' Gold|M|1980|seattleslew||
n000a001e48|Caveat|M|1980|n000a0016a5|w82cfcd94|
n000a0121d4|Drumalis|M|1980|n000a001802||
n1980106362|ニホンピロウイナー|M|1980|n000a0004ce||
n000a0017b3|Time for a Change|M|1981|j334660|w38bfc8df|
n000a001992|Dr. Carter|M|1981|j334731||
n000a001997|Greinton|M|1981|j335293||
n000a001de3|Bob Back|M|1981|roberto||
n000a001e07|Kalaglow|M|1981|||
n000a001e99|Darn That Alarm|M|1981|n000a001ce3||
n000a0020d1|Precocious|M|1981|n000a00134e||
n000a010680|Fitzcarraldo|M|1981|n000a0017f3||
n000a011ff3|Concorde Bound|M|1981|n000a001351||
n1979101744|アスワン|M|1981|||
n000a001616|Northern Baby|M|1982|||
n000a0019a8|Saratoga Six|M|1982|j336305|wd9130c20|
n000a001b4c|Antheus|M|1982|ndancer||
n000a001c60|Slip Anchor|M|1982|w356325c0||
n000a001e3e|Geiger Counter|M|1982|||
n000a001e62|Proud Truth|M|1982|j334999||
n000a00208b|Rory's Jester|M|1982|n000a00208a||
n000a010cff|Prince Sabo|M|1982|n000a0018ea||
n000a0000c7|ダンスオブライフ|M|1983|nijinsky||
n000a000210|メンデス|M|1983|||
n000a00185c|ハイエストオナー|M|1983|n000a00185b|wb3c27291|
n000a001865|Semipalatinsk|M|1983|||
n000a001bc2|Never So Bold|M|1983|||
n000a001c66|Mtoto|M|1983|busted||
n000a00205e|Nomination|M|1983|n000a001b88||
n000a002078|Parade Marshal|M|1983|j334731||
n000a00226b|Roy|M|1983|fappiano||
n000a0103ce|Pepenador|M|1983|||
n000a0104d4|Double Bed|M|1983|w1b4285fd||
n000a0116ff|Tarr Road|M|1983|w5b544241||
n000a011cfe|Synastry|M|1983|seattleslew||
n1983104089|ダイナガリバー|M|1983|northerntaste||
n1983109000|アレミロード|M|1983|w24a1e2f7||
n000a000162|グルームダンサー|M|1984|j335274|wc9bc8e87|
n000a0001a6|ジェイドハンター|M|1984|mrp||
n000a00032c|ステートリードン|M|1984|nureyev||
n000a000d5b|フェアジャッジメント|M|1984|j335203||
n000a001770|Akarad|M|1984|||
n000a001b9e|Don't Forget Me|M|1984|j336322||
n000a001c37|Kaapstad|M|1984|n000a00184f|w60b028d7|
n000a001d39|Lost Code|M|1984|n000a00191c||
n000a001f81|Petong|M|1984|||
n000a0114f9|A Native Danzig|M|1984|danzig||
n000a00004c|バイアモン|M|1985|||
n000a0017d9|Sunny's Halo|M|1985|||
n000a00197d|Spend a Buck|M|1985|||
n000a001cd5|Tejano|M|1985|j334731||
n000a001dd9|Dynaformer|M|1985|roberto||
n000a001e13|Cadeaux Genereux|M|1985|n000a0018ea||
n000a001fe1|Always Fair|M|1985|danzig||
n000a01019c|Persian Heights|M|1985|||
n000a010a77|Big Shuffle|M|1985|||
n1985103538|サッカーボーイ|M|1985|dictus|dynasash|
n000a000076|ブラッシングジョン|M|1986|||
n000a000d46|オウインスパイアリング|M|1986|n000a0019ac||
n000a001be4|Kendor|M|1986|w183cdb4a||
n000a001c5f|With Approval|M|1986|||
n000a001c67|Distant Relative|M|1986|j334285||
n000a001f98|Marfa|M|1986|||
n000a002116|Great Commotion|M|1986|nureyev||
n000a002241|Ski Champ|M|1986|j334747||
n000a00fd49|Edgy Diplomat|M|1986|deputy||
n000a011799|Senor Pete|M|1986|||
n000a014311|Northern Score|M|1986|ndancer|wbb2cd976|
n000a0001aa|ジョリーズヘイロー|M|1987|halo||
n000a000d66|スラヴィック|M|1987|danzig||
n000a000d87|ロイヤルアカデミーII|M|1987|nijinsky|j393601|
n000a01176c|Confidential Talk|M|1987|j334660||
n000a012e6f|Corridor Key|M|1987|||
n000a000288|ポリッシュパトリオット|M|1988|danzig||
n000a000d6b|ヘクタープロテクター|M|1988|w4ff88baf||
n000a001fbe|Fly So Free|M|1988|n000a0017b3||
n000a002012|Deposit Ticket|M|1988|n000a001616||
n000a00217e|Avenue of Flags|M|1988|seattleslew||
n000a010a16|Pistolet Bleu|M|1988|wda516385||
n1988109108|スターオブコジーン|M|1988|wab99e434||
n000a000d71|ロドリゴデトリアーノ|M|1989|j336924||
n000a001ea3|Pine Bluff|M|1989|danzig|wea2ba215|
n000a0107d8|Maudlin|M|1989|||
n000a01162b|Siberian Summer|M|1989|w0152ee01|w9583f9e6|
n000a011ff4|Concorde's Tune|M|1989|n000a011ff3||
n000a01532a|Kiri's Clown|M|1989|n000a0010f5||
n000a000054|Barathea|M|1990|sadlers||
n000a0000ae|コロニアルアッフェアー|M|1990|w85cd1169||
n000a0000b0|コマンダーインチーフ|M|1990|dancingbrave|w471771c3|
n000a000354|テンビー|M|1990|caerleon||
n000a001f36|Boundary|M|1990|danzig||
n000a0021a6|Miner's Mark|M|1990|mrp|w803053|
n000a002245|Wagon Master|M|1990|rainbowquest||
n000a00fa47|Fort Wood|M|1990|sadlers|w3315630e|
n000a00fa4a|Smadoun|M|1990|n000a00196b||
n000a01074c|Petardia|M|1990|n000a001f81||
n000a0118fe|Unusual Heat|M|1990|nureyev||
n000a01a7ca|Dalhart|M|1990|wd26ec598||
n1990109706|Hernando|M|1990|w1e9e7fce||
r9fa8d09d|ウイニングチケット|M|1990|||
n000a000006|トワイニング|M|1991|wd26ec598|j391703|
n000a001f34|Grand Lodge|M|1991|w14f2c830||
n000a002075|Halling|M|1991|n000a001815||
n000a002110|Lake Coniston|M|1991|wcf8be947||
n000a002117|Chimes Band|M|1991|w17ba6191||
n000a002169|Foxhound|M|1991|danzig|j404841|
n000a0021d8|Forest Wildcat|M|1991|stormcat||
n000a0021d9|Irgun|M|1991|n000a0017d9||
n000a0022a2|Our Emblem|M|1991|mrp|w803053|
n000a00fdbc|Luhuk|M|1991|wd26ec598||
n000a0104d9|Hussonet|M|1991|mrp||
n000a010be9|Halo's Image|M|1991|halo||
n000a011329|Ride the Rails|M|1991|w892aaaac||
n000a011ff5|Slew Gin Fizz|M|1991|j337275||
n1991190007|Danewin|M|1991|danehill|w32589d40|
rf6e8f17c|ダイナマイトダディ|M|1991|||
n000a001fe3|De Niro|M|1992|w3a405c59||
n000a00212d|Spectrum|M|1992|rainbowquest||
n000a002187|Talkin Man|M|1992|n000a001c5f||
n000a0021de|Petionville|M|1992|wafc62124||
n000a00223f|Sri Pekan|M|1992|j337563||
n000a0022b5|Octagonal|M|1992|w64f85cc9|w60b028d7|
n000a010a79|Tejano Run|M|1992|n000a001cd5||
n000a0114fa|Eltish|M|1992|n000a001604||
re3443ad9|ナリタブライアン|M|1992|||
n000a002090|Ashkalani|M|1993|w7e30b99a||
n000a002285|Maria's Mon|M|1993|wd2370595||
n000a0104d5|O'Reilly|M|1993|lasttycoon||
n000a0105b4|Titus Livius|M|1993|wa43ea8cb||
n000a010a17|Sevres Rose|M|1993|caerleon||
n000a0114fc|Loup Solitaire|M|1993|wd87d49a4||
n1993109569|ダンディコマンド|M|1993|n1980106362||
n1993190001|エリシオ|M|1993|wd32fb397||
n000a00007c|ボストンハーバー|M|1994|w4e901395||
n000a000271|パントレセレブル|M|1994|nureyev||
n000a0003a1|ワイルドラッシュ|M|1994|wbbfac91e||
n000a0021b5|Deputy Commander|M|1994|deputy||
n000a00fc47|Mud Route|M|1994|j120594||
n000a010bcd|Danetime|M|1994|danehill||
n000a01109b|Concerto|M|1994|w14f2c830||
n000a011fae|Not for Sale|M|1994|n000a002078||
n000a011fee|Dyhim Diamond|M|1994|wa4bf0076||
n1994109361|ブラックホーク|M|1994|nureyev||
r61f2e118|ブラックタイアフェアー|M|1994|||
n000a0000b5|コロナドズクエスト|M|1995|wd26ec598||
n000a001ea6|Sky Classic|M|1995|||
n000a0022c1|Desert Prince|M|1995|greendesert||
n000a0022d4|Victory Gallop|M|1995|w892aaaac||
n000a0022fb|Favorite Trick|M|1995|w854714ab||
n000a00fa46|Horse Chestnut|M|1995|n000a00fa47||
n000a00fc4e|Souvenir Copy|M|1995|mrp||
n000a00fffc|Docksider|M|1995|n000a001815||
n000a012f1e|Danske|M|1995|danehill||
n1995100385|スマートボーイ|M|1995|w4790960e||
n000a00fa41|ストラヴィンスキー|M|1996|nureyev|w1e48d776|
n000a00fc4b|Tactical Cat|M|1996|stormcat||
n000a00fe93|Redoute's Choice|M|1996|danehill||
n000a010748|Successful Appeal|M|1996|n000a00193e||
n000a000d9d|キャプテンスティーヴ|M|1997|n000a001fbe||
n000a00fc4c|ファスリエフ|M|1997|nureyev||
n000a00fd81|High Yield|M|1997|stormcat||
n000a010906|Include|M|1997|wd03e7423||
n000a010c8e|Malibu Moon|M|1997|apindy||
n000a011433|Exchange Rate|M|1997|danzig||
n000a011ccf|Samum|M|1997|wb6803a9b||
n1997101264|ゴールドヘイロー|M|1997|sunday||
n1997110025|アグネスデジタル|M|1997|w24d49acc||
n1997110152|ノボジャック|M|1997|frenchdeputy||
n000a01052f|Pleasantly Perfect|M|1998|w85cd1169||
n000a010541|アルデバランII|M|1998|mrp||
n000a01056f|Nayef|M|1998|w3a405c59|w326dc873|
n000a01069b|Songandaprayer|M|1998|unbridledssong||
n000a0109d3|Mizzen Mast|M|1998|wab99e434||
n000a010b7e|Monarchos|M|1998|n000a002285||
n000a010cba|Kyllachy|M|1998|wa0a0256a||
n000a011135|チチカステナンゴ|M|1998|n000a00fa4a||
n000a011187|Lonhro|M|1998|n000a0022b5||
n000a011252|Pure Prize|M|1998|stormcat||
n000a011591|Congaree|M|1998|wca174f3f||
n000a011798|Indygo Shiner|M|1998|apindy||
n000a011fef|Sligo Bay|M|1998|sadlers||
n000a0127e6|City Zip|M|1998|w43a65071|w9e751e08|
n000a013729|Burning Roma|M|1998|w2195a72a||
n000a01a959|Don Eduardo|M|1998|w64f85cc9||
n000a01fbca|Seeking Daylight|M|1998|wafc62124||
n1998101457|メジロベイリー|M|1998|sunday||
n1998190001|Golan|M|1998|n000a00212d||
n1998190003|ストーミングホーム|M|1998|wa43ea8cb||
r90a60e62|メイショウドトウ|M|1998|||
n000a00fa35|ウォーエンブレム|M|1999|n000a0022a2||
n000a0105b8|Proud Citizen|M|1999|j337432||
n000a01132a|Candy Ride|M|1999|n000a011329||
n000a01196d|Sholokhov|M|1999|sadlers||
n000a011cde|Mamool|M|1999|w0db7b867||
r24ba6851|Sunray Spirit|M|1999|||
r9c76d4c4|デザートキング|M|1999|||
n000a010687|Congrats|M|2000|apindy||
n000a010a64|Hold That Tiger|M|2000|stormcat||
n000a010a66|Sky Mesa|M|2000|pulpit||
n000a011132|Southern Image|M|2000|n000a010be9||
n000a011f19|Stroll|M|2000|pulpit||
n000a01239c|Elusive City|M|2000|wfe8d62ea||
n000a0123ea|Awesome of Course|M|2000|wd8494ba3||
n000a01291d|Offlee Wild|M|2000|wbbfac91e||
n000a0130b0|Clodovil|M|2000|danehill||
n2000101561|リンカーン|M|2000|sunday||
n2000102261|サクラプレジデント|M|2000|sunday||
n2000190010|アルカセット|M|2000|kingmambo||
ra566283f|Ocean Terrace|M|2000|||
rda7d05fc|El Corredor|M|2000|||
n000a01053b|Azamour|M|2001|wa4bf0076||
n000a010601|Fastnet Rock|M|2001|danehill||
n000a010d7d|ルールオブロー|M|2001|kingmambo||
n000a010ee2|Lion Heart|M|2001|w8b36f0f0||
n000a011c99|Manipulator|M|2001|unbridled||
n000a0122fc|Chineur|M|2001|n000a00fc4c||
n000a012b10|Kodiac|M|2001|danehill|w67520039|
r2f57af41|Yes It's True|M|2001|||
r5800302b|Action This Day|M|2001|||
n000a010c92|Shamardal|M|2002|wa847d7cc||
n000a010eaa|スニッツェル|M|2002|n000a00fe93||
n000a0111b5|Footstepsinthesand|M|2002|wa847d7cc||
n000a0114b8|Manduro|M|2002|wb6803a9b|w4a12e174|
n000a011594|Closing Argument|M|2002|n000a010748||
n000a012045|タートルボウル|M|2002|n000a011fee||
n2002100996|サムライハート|M|2002|sunday|airgroove|
n2002102324|アドマイヤジャパン|M|2002|sunday|biwaheidi|
r6f851658|Shirocco|M|2002|||
rcf62b011|Rockport Harbor|M|2002|||
rf2a29a69|ディクタット|M|2002|||
n000a011157|First Samurai|M|2003|wa847d7cc||
n000a0111fe|Bernardini|M|2003|apindy||
n000a0113a1|ディスクリートキャット|M|2003|wf699ed44||
n000a0122be|Lord of England|M|2003|w00391db2||
n000a0126fd|Kendargent|M|2003|n000a001be4||
n000a013be7|My Golden Song|M|2003|unbridledssong||
n000a013be8|Star Dabbler|M|2003|wabdc1c46||
n000a014edb|Global Hunter|M|2003|n000a0001a6||
n2003102542|マルカシェンク|M|2003|sunday||
n2003104570|マツリダゴッホ|M|2003|sunday||
r0997d73c|Bluegrass Cat|M|2003|||
n000a011773|Duke of Marmalade|M|2004|danehill||
n000a011ab8|Holy Roman Emperor|M|2004|danehill||
n000a0123e7|Sightseeing|M|2004|pulpit||
n000a01260d|Sageburg|M|2004|w2f9f4bc2||
n000a012f1d|Alamosa|M|2004|n000a0104d5||
n000a0136f4|Astronomer Royal|M|2004|danzig||
n2004100933|ローレルゲレイロ|M|2004|kinghalo||
n2004103163|アサクサキングス|M|2004|we9437611||
n2004106867|フリオーソ|M|2004|brianstime||
n000a011c79|Tamayuz|M|2005|n000a01056f||
n000a011e56|Ready's Image|M|2005|wfab37f2d||
n000a012464|Myboycharlie|M|2005|n000a010bcd||
n000a012550|Tale of Ekati|M|2005|w8b36f0f0||
n000a012639|Sebring|M|2005|wfab37f2d||
n000a019851|Fast Company|M|2005|w843e6e83||
n2005190006|コンデュイット|M|2005|w176d692a||
n2005190007|Tizway|M|2005|j621100||
rb32ee801|Sixties Icon|M|2005|||
n000a0119b2|Zensational|M|2006|unbridledssong||
n000a012053|Intense Focus|M|2006|wa847d7cc||
n000a012185|ダンカーク|M|2006|unbridledssong||
n000a0122f9|Warrior's Reward|M|2006|w91d779ed||
n000a01316c|Run Away and Hide|M|2006|n000a0127e6||
r26a3dd00|Bahamian Bounty|M|2006|||
r291b99fd|Afleet Alex|M|2006|||
n000a011a7f|ワークフォース|M|2007|wb77a4880||
n000a012919|Lope de Vega|M|2007|n000a010c92||
n000a012d51|Super Saver|M|2007|n000a002285||
n000a01316b|Twirling Candy|M|2007|n000a01132a||
n000a014231|Hinchinbrook|M|2007|n000a010601||
n000a0152c5|Smiling Tiger|M|2007|n000a010a64||
n000a019850|Bated Breath|M|2007|wb48cd137||
n2007102923|ヴィクトワールピサ|M|2007|wda8497f0||
re48f1db7|Zafeen|M|2007|||
n000a011ffb|Uncle Mo|M|2008|wfbeb18fd||
n000a0123ee|To Honor and Serve|M|2008|n000a0111fe||
n000a012701|Zoffany|M|2008|wb48cd137||
n000a012d4d|Shackleford|M|2008|wf699ed44||
r7df63e24|Perfect Soul|M|2008|||
n000a012469|Power|M|2009|w3a3ec4a3||
n000a0124d5|Bodemeister|M|2009|waa7754b0||
n000a014006|Pierro|M|2009|n000a011187||
n2009105084|ディープブリランテ|M|2009|deep||
n000a01368e|Uncaptured|M|2010|n000a010ee2||
n000a0136f5|Reckless Abandon|M|2010|n000a011433||
n000a013951|Violence|M|2010|w91d779ed||
n000a01423f|Sir Prancealot|M|2010|n000a011c79||
n000a015fd3|Fortify|M|2010|wc95c6109||
r3558cc6b|ストロングリターン|M|2010|||
rb9a360da|シビルウォー|M|2010|||
n000a01bc27|Mr Speaker|M|2011|pulpit||
r143325af|スピルバーグ|M|2011|||
r92eede4e|Muhaarar|M|2011|||
ra900c672|トゥザワールド|M|2011|||
red990383|フェノーメノ|M|2011|||
n000a012c85|Full Mast|M|2012|n000a0109d3||
n2012104759|シュヴァルグラン|M|2012|heartscry|w5324873e|
r67abf4d7|ダノンシャーク|M|2012|||
n000a013047|Nyquist|M|2013|n000a011ffb||
r50e6a994|レッドスパーダ|M|2013|||
rc8eace5e|Hunter's Light|M|2013|||
n2014105304|サングレーザー|M|2014|deep||
rbab015d2|ラブリーデイ|M|2014|||
rc2d248ec|Zoustar|M|2014|||
rc7e7a639|Mendelssohn|M|2015|||
r08b05bf0|Teofilo|M|2016|||
rb5a065d4|Maximum Security|M|2016|||
rc6f821a0|Too Darn Hot|M|2016|||
rca78982f|マスタリー|M|2016|||
rf41294e1|ルペルカーリア|M|2016|||
`;
