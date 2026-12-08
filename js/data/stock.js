// 2026年に日本で供用されている種牡馬と、名牝を足す（tools/stud で作る。手で直さない）
// 能力は競走成績から決まった式で付けた（ライバルの型と同じ尺度。docs/mechanics.md「繁殖牝馬と種牡馬の手に入れ方」）。資料は日本語版ウィキペディアの各馬の記事（記事のない馬は netkeiba の成績と血統表）と、各スタリオンの2026年の種付け料
'use strict';

// 血統: js/data/pedigree.js にいない祖先と、足す馬（並びは PED_SRC と同じ。生年が分からない祖先は子の生年 − 6 年）
const PED_ADD = `
wac51c47d|Eclair|F|1937|||
w52f591fa|Djaddah|M|1946|||
w7e794f09|Donatila|F|1946|||
wf3d42e98|Adovocate|M|1946|||
w042f5c48|ウォーレリック|M|1948|||
wc7924aed|Betsy Ross|F|1948|||
w1a7d0b1a|Cornice|F|1951|||
w39e59494|Doria|F|1952|wf3d42e98|w7e794f09|
w14aca8fc|ラヴァンダン|M|1953|||
w0b0fed7b|Riffi|F|1954|||
wc52051d4|War Betsy|F|1954|w042f5c48|wc7924aed|
wee4dad31|Alanesian|F|1954|||
wef66af96|オンワードゼア|M|1954|||
w05716df0|Queen of Light|F|1956|||
w11adf7cc|テッソ|M|1956|||
w138de895|ポーテージ|F|1956|||
w1d08a827|Matelda|F|1956|||
w2d72d3fd|Pocahontas II|F|1956|||
wc57777a9|Triomphe|F|1956|||
wcee5f8fd|第五カナデアンガール|F|1956|||
we8f42b53|Conniver|F|1956|||
wf5a248f3|Jet Pilot|M|1956|||
w0c31ba99|クヰーンカヌート|F|1957|||
w1565caa2|パラデイシア|F|1957|||
w3d2297cc|マタドア|M|1957|||
w3de2c994|マツリュウ|F|1957|||
w4d9a3d92|フジリユウ|F|1957|||
w739a9e38|ガルカドール|M|1957|||
w7f0f5107|Dedicate|M|1957|||
wc4f01b77|カデンザゼセカンド|F|1957|||
wceacc24c|ヴェンチア|M|1957|||
wed5bc990|Zepherin|F|1957|||
wf71b34db|Natasha|F|1957|||
w0007f00d|ボールドイーグル|M|1958|||
w0236097e|Americus Girl|F|1958|||
w1a57a37d|Vahren|F|1958|||
w3e6b25a7|Hidden Talent|F|1958|||
w54881f94|Noble Lassie|F|1958|||
w590d94db|Roi Herode|M|1958|||
w787fbac8|コンティニュー|F|1958|||
w8833195c|Dorine|F|1958|j335074|w39e59494|
w9791ca14|ヴィエナ|M|1958|||
wa73e0265|サンドリッジ|M|1958|||
w16ded550|Straight Deal|M|1959|||
w31444a04|Belle Angevine|F|1959|||
w563bb067|Buckup|F|1959|||
w5660da92|Vertex|M|1959|||
w5a48bff3|Yashmak|F|1959|||
w5fd1bfc5|No Fidding|F|1959|||
w60a50ea5|Fresh as Fresh|F|1959|||
w60ec3ae8|サーギャラハッド|M|1959|||
w6612f3d7|モンタヴァル|M|1959|||
wb3d01e92|メジロクイン|F|1959|||
wd9b38bfc|Dark Star|M|1959|||
wff9d74f7|Clever Song|F|1959|||
w37d3e35a|Glamour|F|1960|||
w43d7769d|High Voltage|F|1960|j338908|j387416|
w54e6f698|モンテホープ|F|1960|||
w77879f85|Zonah|F|1960|||
wcf411481|アマゾンウォリアー|F|1960|j334319|wc52051d4|
w2c97c5de|Dronic|F|1961|||
w43c92f6d|Junonia|F|1961|||
wa665b08a|Wind Song|F|1961|||
wae7a443e|Miss Glamour Gal|F|1961|||
w24a1e2f7|トムロルフ|M|1962|j334457|w2d72d3fd|
w2f49708d|Petitoner|F|1962|||
w4e1e4307|Picture Light|F|1962|j334188|w05716df0|
w4e2675e4|Wavy Navy|F|1962|j334576|wc57777a9|
w7878d7a3|ゴールデンドラゴン|F|1962|j333190|wcee5f8fd|
w78a17919|Double Agent|F|1962|j333986|we8f42b53|
wa0457609|Alcazar|F|1962|||
wc644ac9c|Scotch Verdict|F|1962|||
wc8c1df09|Blue Canoe|F|1962|wf5a248f3|w138de895|
wdce88604|Moslem Chief|M|1962|||
wf7d2d4f0|テューダーメロディ|M|1962|j333989|w1d08a827|
w060be18d|ナタシュカ|F|1963|w7f0f5107|wf71b34db|
w08857385|Charming Alibi|F|1963|||
w18d98732|レリック|M|1963|||
w1bf568a5|オートトツプ|F|1963|w739a9e38|w4d9a3d92|
w3771f7d9|Princess Thelma|F|1963|||
w48c20ae2|Sweety Kid|F|1963|||
w534f2404|Parthaven|F|1963|||
w5795a9c2|Nellie L.|F|1963|||
w5fc3344a|Honeyway|M|1963|||
w6b04d288|Commodore M.|M|1963|||
w74f7b7bf|メジロサンマン|M|1963|j333967|w1565caa2|
w7bb1ac3c|Jambo|F|1963|||
w84684bd1|Sllay Deans|F|1963|||
w8d06fd55|デリングドゥ|M|1963|||
w940fb759|Key Bridge|F|1963|||
w9734d443|Misty Morn|F|1963|||
w9d2a77e2|Castle Forbes|F|1963|||
w9da5bac8|Lerida|F|1963|w3d2297cc|wed5bc990|
w9fe14d04|Young Emperor|M|1963|||
w9fe4a5c7|Polaine|F|1963|||
wa670e8e6|Broadway|F|1963|||
wdbf90567|Pieces of Eight|M|1963|||
we30921c8|ワカクモ|F|1963|||
wf2b7a4b5|Camenae|F|1963|||
wf584ae7d|New Love|F|1963|||
w06258fe3|Abifaith|F|1964|||
w0706556a|Double Deal|F|1964|||
w11d5c607|Pin Prick|F|1964|||
w12b73ec7|Le Haar|M|1964|w590d94db|w1a57a37d|
w168dc25f|Kronung|F|1964|||
w286b2441|Gradisca|F|1964|||
w28e7351e|Chandelier|F|1964|||
w57461ade|Begonia|F|1964|wa73e0265|w0236097e|
w596438c5|Tamerlane|M|1964|||
w651cf20c|ハイビスカス|F|1964|||
w778c4364|ヴェイグリーノーブル|M|1964|w9791ca14|w54881f94|
w77ae94c9|Tiepoletto|M|1964|||
wf31d5e92|Donna Diana|F|1964|||
wfc967c70|Too Bald|F|1964|w0007f00d|w3e6b25a7|
w26d048f5|Golden Eagle|M|1965|||
w29e74fc0|Lucky Debonair|M|1965|w5660da92|w60a50ea5|
w34a2956f|Frederick Street|F|1965|||
w351062f2|メジロボサツ|F|1965|w6612f3d7|wb3d01e92|
w4731c09c|Bold Native|M|1965|||
w4777a0ba|Desert Girl|F|1965|w16ded550|w5a48bff3|
w6bdbf30b|No Teasing|F|1965|j335790|w5fd1bfc5|
w861d55c4|Spearfish|F|1965|||
w8a6e78d3|ミスマルミチ|F|1965|||
wa842c783|Gazala|F|1965|wd9b38bfc|w31444a04|
wb5c442dd|Quiz Song|F|1965|j335018|wff9d74f7|
wd83b022e|Retirement|F|1965|||
we678aeff|Sovereign|F|1965|||
we9fe046b|Roman|M|1965|w60ec3ae8|w563bb067|
wefd045c9|Dinner Partner|F|1965|||
wf21d2e48|Consentid|F|1965|||
wf4e68748|Clandestine|M|1965|||
w072fe349|Green Ticket|M|1966|||
w08d23363|シヤダイターキン|F|1966|||
w095bdcde|Princess Roycraft|F|1966|||
w0f0e38bb|Ruta|F|1966|||
w19d4b030|Exclusive Dancer|F|1966|||
w254c02b7|グレートフラワー|F|1966|||
w26ca4829|Cynara|F|1966|||
w2d0d7046|シェシューン|M|1966|||
w35eea3ff|グレートターフ|F|1966|||
w3a133e55|Venice|F|1966|||
w6a969d2e|Ways to Learn|F|1966|||
w8475f717|Mrs.Peterkin|F|1966|||
w85afb770|Pange|F|1966|||
w8c784db0|Distinctive|M|1966|||
wad51be50|Irradiate|F|1966|j334457|w43d7769d|
wbad32cab|Amoret|F|1966|||
wbe567c50|イントリーギング|F|1966|j333977|w37d3e35a|
wdc3d55ff|Sunlight|F|1966|||
weaab17fc|スズキナルビー|F|1966|||
weafa12f9|シルバーシャーク|M|1966|||
wede93b11|Artrevida|F|1966|||
w2d099779|Delta Judge|M|1967|||
w2ec0c5c4|French to Boot|F|1967|||
w41db9766|ハンターコム|M|1967|||
w9e10b76a|Luciano_(Pferd)|M|1967|j334031|j391001|
wdaa2afb2|キヤデスター|F|1967|w14aca8fc|wc4f01b77|
w02f7bbe9|Petite Patootie|F|1968|||
w0f8591a0|Northern Jove|M|1968|ndancer|w43c92f6d|
w1319d51c|スイーブ|F|1968|j333239|w7878d7a3|
w14d6095b|Hard and Fast|F|1968|||
w2cc80bf8|Lighted Lamp|F|1968|||
w2d674c47|ペティンゴ|M|1968|j334416|wa0457609|
w4f7eec68|Dama|F|1968|||
w50ccf816|Dodge Me|F|1968|||
w66e5ac73|Minnesota Mac|M|1968|||
w7f5d6386|ブラックキリー|F|1968|w11adf7cc|w3de2c994|
w7f8eebbb|Right Away|F|1968|||
w8a51f7a9|Stylish Pattern|F|1968|||
w93b74da8|Nucciolina|F|1968|||
w98fa233c|Northfields|M|1968|||
w9c53bc6d|Port Royal|F|1968|||
w9ea93798|Desert Trial|F|1968|wdce88604|wc644ac9c|
w9fa32cb5|Wildwook|F|1968|j335850|wc8c1df09|
wb1115af1|タウィー|F|1968|||
wb773a6fb|Gay Hostess|F|1968|royalcharger|j386223|
wc88092b9|Welsh Pageant|M|1968|wf7d2d4f0|w4e1e4307|
wcff281bc|Electric Flash|F|1968|||
wd07e963a|Happy Mood|F|1968|||
wf05dc58b|Deceit|F|1968|j334435|w78a17919|
wf2e7f48c|Creme dela Creme|M|1968|||
wfc5f2c17|ティーヴィーラーク|M|1968|||
w04970c57|Barbantia|F|1969|w5fc3344a|w534f2404|
w0c07bf0e|Mountain Fiower|F|1969|||
w1112b8ca|Love In|F|1969|||
w19bfd57e|Lovely Morning|F|1969|j333977|w9734d443|
w19d15cad|Literat|M|1969|||
w1cba2443|ハイトップ|M|1969|w8d06fd55|wf2b7a4b5|
w23dc71a6|Rocchetta|F|1969|||
w28ee7e76|ラディガ|M|1969|||
w2fde6dee|キートゥザミント|M|1969|j334999|w940fb759|
w38a3d798|エタン|M|1969|||
w3f99dc2b|Soft Angels|F|1969|||
w41d0cbde|Novara|F|1969|||
w48c15777|イエローゴッド|M|1969|j334068|w84684bd1|
w50a28f9f|Seximee|F|1969|j334030|w7bb1ac3c|
w5b806663|Irish Castle|M|1969|boldruler|w9d2a77e2|
w5c156184|Pretense|M|1969|||
w63ff6f3b|ポリック|M|1969|w18d98732|w9fe4a5c7|
w64eb0b4a|フィリップオブスペイン|M|1969|wf7d2d4f0|w9da5bac8|
w66285970|Candle Star|F|1969|||
w664a5eb3|Reviewer|M|1969|boldruler|wa670e8e6|
w6736788f|Comely Nell|F|1969|w6b04d288|w5795a9c2|
w87dde020|ウォルヴァーホロー|M|1969|||
w8aab17ad|Ridin' Easy|F|1969|||
w8c892b03|Fazilka|F|1969|||
wbabfc0ef|Sovereign Lady|F|1969|w9fe14d04|w48c20ae2|
wc50ed4aa|Naskra|M|1969|||
wcaded0ea|Klairessa|F|1969|||
wd2fa43d5|Herbalesian|F|1969|j334293|wee4dad31|
we37ec9e4|Arkadina|F|1969|j334457|w060be18d|
we39c6d40|Sea Saga|F|1969|||
we73bdd3f|フジタカジヨウ|F|1969|partholon|w1bf568a5|
we9062a99|Roseliere|F|1969|||
wfcac61fd|ルリアンス|M|1969|||
w0304e109|La Millo|F|1970|j334034|w11d5c607|
w0752e5d4|Dschingis Khan|M|1970|w596438c5|wf31d5e92|
w1068e023|Prodice|F|1970|||
w15038e65|Boulevard|F|1970|||
w169b94b8|First Consul|M|1970|||
w1aa0e729|ダストコマンダー|M|1970|||
w20360b5a|Northern Fling|M|1970|||
w221e9350|Tyrant|M|1970|||
w2a6bd09a|Irish Star|F|1970|||
w2ce52860|Konigskronung|F|1970|w77ae94c9|w168dc25f|
w47129e88|ロードゲイロード|M|1970|j335850|wae7a443e|
w4f0fc38a|Kronzeuge|M|1970|||
w4f5a2efd|Aggressor|M|1970|||
w50207a0f|Raven Locks|F|1970|||
w50fb6f9b|イクスクルーシヴネイティヴ|M|1970|||
w58c28331|バーボンプリンス|M|1970|||
w6889a767|シヤダイプリマ|F|1970|||
w6aec285a|Surama|F|1970|||
w6ba4ee35|Madam Jerry|F|1970|||
w78d59530|Silly Season|M|1970|j334545|w0706556a|
w7a69a2d0|クインエポロ|F|1970|||
w7c74dccd|Bold Bidder|M|1970|||
w85990f11|アルテッスロワイヤル|F|1970|||
w89c21de8|ライトタック|M|1970|||
w8a60a6cb|Raise a Cup|M|1970|||
w93b9c961|Flight Table|F|1970|||
w9851b9ee|ファンシミン|F|1970|||
w98c3e85e|Beaufield|F|1970|||
wa0c54c38|Word Lass|F|1970|||
wa7af27cb|Aggressor II|M|1970|||
wbb26930c|ダリア|F|1970|w778c4364|w08857385|
wcbd33d5a|Rose Bertin|F|1970|||
wd2e35491|Won't Tell You|F|1970|||
wd3d8b5d8|フェンス|F|1970|||
wd5444ba8|Bebopper|F|1970|||
wd7c18ee9|ピットカーン|M|1970|||
wda78f5fa|ヒッティングアウェー|M|1970|||
wdf579c91|イーグル|M|1970|||
wdf9f2f2f|Minnetonka|F|1970|||
we7de1821|La Milo|F|1970|||
wed505aa0|Samanda|F|1970|j334092|w286b2441|
wf14c8b25|Assagai Jr.|M|1970|||
wf18a0e80|Spectacular|F|1970|||
wf4f70dc1|ラバテラ|F|1970|w12b73ec7|w57461ade|
wf8b78ce0|Exit Smiling|F|1970|j334503|w28e7351e|
w078ead4e|What a Treat|F|1971|||
w0b79a7dc|アローエクスプレス|M|1971|||
w10a9696c|Russ-Marie|F|1971|||
w13925b6c|ノーラック|F|1971|w29e74fc0|w6bdbf30b|
w169ad2f2|ラインゴールド|M|1971|||
w17457e1d|Full View|F|1971|||
w2530ebbe|Harvest Singing|M|1971|||
w30ab811b|ゲイリー|F|1971|j335850|w861d55c4|
w32b3ddb5|Bernie Bird|F|1971|||
w33e141b1|Poona|M|1971|||
w39e589a3|Teo Pepi|F|1971|||
w3a45b9d9|Burghclere|M|1971|||
w457ec608|Proud Clarion|M|1971|||
w48f8994a|イツトー|F|1971|wceacc24c|w8a6e78d3|
w49fade03|Mandolinette|F|1971|||
w4ab46430|Wind Cloud|F|1971|||
w53233543|Jaffa|F|1971|||
w583d2e45|ミシシッピアン|M|1971|w778c4364|wa842c783|
w58b6726f|Illustrious|M|1971|||
w74527d20|バーバー|M|1971|j334436|w4777a0ba|
w8e35b690|Restless Native|M|1971|||
w8f54aec7|ネイティヴパートナー|F|1971|raisenative|wefd045c9|
w9075294f|Newtown Wonder|M|1971|||
w991c860c|Secret Retreat|F|1971|wf4e68748|wd83b022e|
w9e41e782|Pomme Rose|F|1971|||
wa55ca76e|Topsider|M|1971|ndancer|j392843|
wadf9aea0|Millicent|F|1971|||
wae55b782|Distant Scene|F|1971|||
wb13faced|メジロナガサキ|F|1971|j333254|w351062f2|
wb35e99bb|カネワカタケ|F|1971|||
wb7cbe4fb|Roman Song|F|1971|we9fe046b|wb5c442dd|
wbd70da26|Sir Tristram|M|1971|||
wc2763da8|Toll Booth|F|1971|||
wc4bcfa9c|Tiny Wonder|F|1971|||
wcbd245a2|Hail to Beauty|F|1971|||
wddd817d3|Be Suspicious|F|1971|||
we99b7032|Redundancy|F|1971|||
wf10033f1|ヒメテンコウリュウ|F|1971|||
wf223ab11|タルヤー|M|1971|||
wf26a5e6c|Olden Times|M|1971|||
wf518ba99|George Lewis|M|1971|||
wf5ee9748|April Flower|F|1971|||
w099afe75|Venetian Jester|M|1972|j334545|w3a133e55|
w0d08a178|ナンバードアカウント|F|1972|j334012|wbe567c50|
w0dab7b55|Smartaire|F|1972|||
w112048e8|Terrible Tiger|M|1972|||
w1588d0ac|シャークスキン|F|1972|weafa12f9|wede93b11|
w1bb29e09|スティンティノ|M|1972|w2d0d7046|w26ca4829|
w2b866141|Violon d'Ingres|M|1972|||
w2ce052d7|Political Payoff|F|1972|||
w2f2b3bf4|Captain's Gig|M|1972|||
w304a9651|ビートフラワー|F|1972|j333254|w254c02b7|
w3e0367a2|Friendly Ways|F|1972|w072fe349|w6a969d2e|
w42a1ac45|Brazen|F|1972|boldruler|wbad32cab|
w45206091|トミニシキ|F|1972|j333247|weaab17fc|
w4e00f18d|オキワカ|F|1972|j333363|we30921c8|
w4f80f158|Victoria Beauty|F|1972|w4731c09c|w06258fe3|
w52237b5d|ペルースポート|F|1972|j333243|w35eea3ff|
w60ecb980|Enchanted Eye|F|1972|||
w7f0c2ce8|Moss Rose|F|1972|||
w894be866|Likely Swap|F|1972|||
w8abd7c01|アーツアンドレターズ|M|1972|||
w8e3585a1|タムレット|F|1972|||
w92200923|Valid Appeal|M|1972|||
wa1c177b7|Slipstream|F|1972|||
wa62dafd3|チャイナトウショウ|F|1972|||
wa66177e0|Sensibility|F|1972|hailtoreason|w85afb770|
wb6523cce|ササフラ|M|1972|w2d0d7046|w0f0e38bb|
wbdb54e81|Queen of Capri|F|1972|||
wc2cd3bb9|ネヴァーダンス|M|1972|j334001|w19d4b030|
wc393ccec|Light Verse|F|1972|||
wc85422fc|Kankakee Miss|F|1972|||
wc874e416|In the Offing|F|1972|j335153|w8475f717|
wcaecee11|Al Hattab|M|1972|||
wd6d3e2f2|Obeah|F|1972|||
wdce82b78|Whitesburg|M|1972|||
wdde3cf9c|Cyane|M|1972|||
wdff2fb2e|Dantina|F|1972|||
we063ec18|Real Crafty Lady|F|1972|j334720|w095bdcde|
we2aa6a87|トンピオン|M|1972|j334545|wdc3d55ff|
wf0b6cdf6|Dinner Meeting|F|1972|||
wf0e57443|Bend Not|F|1972|||
wfb2c12de|Thinking Cap|M|1972|||
w056b1a28|ボールドラッド|M|1973|||
w0aac5742|リビーザリブラ|F|1973|w2d099779|w2ec0c5c4|
w0cfa0405|Forest Murmurs|F|1973|||
w1ab4cff4|Ballade|F|1973|||
w2f141127|Royal Ties|F|1973|w8c784db0|wf584ae7d|
w35322245|Vegas|F|1973|||
w39807183|Enchanted Eve|F|1973|||
w543b7f50|Summer Guest|F|1973|||
w57288b23|Glaneuse|F|1973|||
w583d4b0c|Copper Canyon|F|1973|||
w69027f23|Golden City|F|1973|||
w6cfaba9a|Swing Easy|M|1973|||
w7222984f|Ranimer|F|1973|||
w7833418f|Balconaje|M|1973|||
w83713897|Authi|M|1973|||
wa6b925ba|リットルブレツシング|F|1973|||
waae4e550|Tredam|F|1973|||
wab49d2f7|Hardiemma|F|1973|||
wbc76505f|カネイゼーア|F|1973|wef66af96|w0c31ba99|
wc3032a61|Monacensia|F|1973|||
wd11e89a8|The Bride|F|1973|boldruler|somethingroyal|
wdf4839c6|Sovereign Edition|M|1973|||
we9adc0ef|Glowing Tribute|F|1973|||
wf693e27b|Maritza|F|1973|||
wfbae2bc0|Misukaw|F|1973|||
w024f4443|ケイツナミ|F|1974|w28ee7e76|w651cf20c|
w05b2683c|Desert Vixen|F|1974|j334720|w9ea93798|
w097f6a41|Moonmadness|F|1974|||
w0f48ea04|ヒジリジョオー|F|1974|||
w2065dbad|アーテイアス|M|1974|j345057|w8a51f7a9|
w228ea92a|アリアーン|F|1974|weafa12f9|w93b74da8|
w240cc602|タボラ|F|1974|||
w2d06c693|サーペンフロ|M|1974|||
w32497fce|Sea Break|M|1974|||
w40570c6a|トビノボリ|F|1974|||
w4568d0d7|サリュウコバン|F|1974|j333254|w54e6f698|
w482733e7|Treat|F|1974|||
w517f8c78|Change Water|F|1974|||
w5561b49c|ウェルシュフレイム|F|1974|wc88092b9|wcff281bc|
w5d9dc30d|バスティノ|M|1974|||
w60116cd0|Silent Beauty|F|1974|||
w66925162|ゲラン|F|1974|||
w69a78352|グレートアバヴ|M|1974|w66e5ac73|wb1115af1|
w7421b42a|T. V. Actress|F|1974|wfc5f2c17|w02f7bbe9|
w891fb1c6|Baracala|F|1974|||
w941c4512|Quiet Charm|F|1974|||
w96860925|Valdavia|F|1974|||
w9a591a72|シャダイリーズン|F|1974|||
w9bd8b778|Miss Uppity|F|1974|||
wa5eb0a6a|Foudre|F|1974|w2d674c47|w2cc80bf8|
wabb7e391|Bushel-n-Pack|F|1974|||
wb052d16e|Bergamasque|F|1974|||
wb3ff42a9|Glorifying|F|1974|||
wc06f2f73|Royal Way|F|1974|j334487|w7f8eebbb|
wc45f71bc|ラッキーソブリン|M|1974|nijinsky|we678aeff|
wcd7d4627|ベアリーイーヴン|F|1974|wf2e7f48c|w50ccf816|
wcfad0b06|マリーノ|M|1974|||
wd120a339|タケユタカ|F|1974|||
wd1a24fef|Ride the Trails|F|1974|j334435|w9fa32cb5|
wdfd66bad|Farnesio|M|1974|||
we0e65c78|Coraline|F|1974|||
we291b72f|Meadow Saffron|F|1974|||
we419b95f|My Tricia|F|1974|||
we5056506|Patria|F|1974|||
wea4c5e4e|クラウンドプリンス|M|1974|raisenative|wb773a6fb|
wf2d2f933|Miss Charisma|F|1974|||
wf47fc70c|Sharmeen|F|1974|||
wf570de22|フィディオン|M|1974|||
wf729314b|Cool Mood|F|1974|ndancer|wd07e963a|
wf9321804|Swiss|F|1974|||
wf9c24845|Bushel-n-Peck|F|1974|j334319|w4f7eec68|
wfb6dfb6d|Ballad Rock|M|1974|||
w015064af|オンワードメイ|F|1975|||
w07872060|Rajput Princess|F|1975|||
w0e9de3ec|Blue Double|F|1975|||
w19abda85|Dols Jaminque|F|1975|||
w1ac6ddf3|Little Cynthia|F|1975|w87dde020|w8c892b03|
w1c65df7b|イルドブルボン|M|1975|nijinsky|we9062a99|
w1e6c606d|シリネラ|F|1975|||
w1fa79290|Mortefontaine|F|1975|w63ff6f3b|w04970c57|
w249162c8|ノノアルコ|M|1975|nearctic|w50a28f9f|
w38bfc8df|Resolver|F|1975|w664a5eb3|w19bfd57e|
w398dafa3|Prayer Bell|F|1975|||
w3a36e4c8|Ruby Tuesday|F|1975|||
w3c3cecdd|トサクイン|F|1975|||
w3d6ebffa|Virginia Hills|F|1975|w24a1e2f7|w8aab17ad|
w49c1aff1|Cold Reception|M|1975|||
w57cc1f0f|アウィンドイズライジング|F|1975|||
w5800980c|Trillion|F|1975|||
w60b028d7|Eight Carat|F|1975|wdbf90567|wcaded0ea|
w63a48fe5|Hypatia|F|1975|||
w6446d593|Tinnitus|F|1975|||
w65bc6768|Hard Work|M|1975|||
w6788d3b0|Key to the Saga|F|1975|w2fde6dee|we39c6d40|
w6aa48e65|Eager Nymph|F|1975|||
w6f247976|Anti Social|F|1975|w5c156184|wa665b08a|
w76e9ae2a|Highest Tide|M|1975|||
w7f3179b9|Style and Grace|F|1975|||
w8080be00|Needlebug|F|1975|||
w83476b45|Cornish Prince|M|1975|||
w83caa508|Sumatra|F|1975|||
w8ba7fa58|Continual|F|1975|||
w91fa7fd3|グレートレディーエム|F|1975|j334747|wbabfc0ef|
w926c1077|Utrillo|M|1975|||
w98693f36|Ring O'Bells|F|1975|||
w9db4c042|Verbatim|M|1975|||
wa14a2f6a|Ethane|F|1975|||
wa516ce1b|Raise the Standard|F|1975|||
wa6276f89|ハードミドリ|F|1975|||
wa7801f85|Laredo Lase|F|1975|||
waaf8681a|With Exception|F|1975|||
wad6fa499|Cithara|F|1975|||
wb56f1b64|Easterborn|F|1975|||
wc272325d|Sir Wiggle|M|1975|||
wc621a169|With Distinction|F|1975|||
wca5e383d|セダン|M|1975|||
wd295fe6a|ネッビオーロ|M|1975|w48c15777|w41d0cbde|
wd700e2a5|Naval Orange|F|1975|||
wd9130c20|Priceless Fame|F|1975|w5b806663|w6736788f|
wd9147a96|Seven Valleys|F|1975|||
wdab49389|Baronova|F|1975|||
wdc464c3f|シャーペンアップ|M|1975|w38a3d798|w23dc71a6|
wdd50c182|ネイティヴストリート|F|1975|||
wdf62ca08|Tom Cat|M|1975|||
wf034366e|Minnie Hauk|F|1975|||
wf14d55f3|Femina|F|1975|||
wfa5f9abf|Liranga|F|1975|w19d15cad|w1112b8ca|
wfdb7db2d|Doubly Sure|F|1975|wfcac61fd|w3f99dc2b|
wfdf6beb0|Extra Place|F|1975|||
w0000236e|War Path|F|1976|||
w033262bf|Joy to Tell|F|1976|||
w035edf22|Reprocolor|F|1976|||
w046e05e1|Quick Cure|F|1976|||
w094f2dbd|Hotfoot|M|1976|||
w17b78352|Autocratic|F|1976|w221e9350|w93b9c961|
w1a9f7a87|バブルカンパニー|F|1976|lyphard|w1068e023|
w24cce8ce|Katonka|F|1976|w66e5ac73|wdf9f2f2f|
w3035c925|Full Out|M|1976|||
w32930709|ニゾン|M|1976|nijinsky|wf8b78ce0|
w32d8d207|Turn n' See|F|1976|||
w361ebef4|Kalkeen|F|1976|||
w39ff1ef5|Aggravate|F|1976|w4f5a2efd|w50207a0f|
w3bf3f9c1|Wilkes|M|1976|||
w3ecb0ae7|ケーニヒスシュトゥール|M|1976|w0752e5d4|w2ce52860|
w3f8f8b16|シャダイマイン|F|1976|wda78f5fa|w9851b9ee|
w47160a70|Elated|F|1976|||
w4a0e6319|Friendly Court|F|1976|||
w4c2f2b0c|エラマナムー|M|1976|wd7c18ee9|wcbd33d5a|
w4e8d5fe1|センゾクチカラ|F|1976|||
w57a26dd7|ソーダストリーム|F|1976|||
w64299b7f|マグニテュード|M|1976|j334047|w85990f11|
w67e69437|Mofida|F|1976|w89c21de8|wa0c54c38|
w6a43e92a|Godetia|F|1976|||
w6c6a3539|ホクエイリボン|F|1976|wdf579c91|w7a69a2d0|
w6d3eb941|La Dorada|F|1976|w4f0fc38a|w1112b8ca|
w6d5e9139|ヤマカクイン|F|1976|w58c28331|wd3d8b5d8|
w6d605b3f|ハードゲイ|F|1976|||
w6eb010e6|ストップザミュージック|M|1976|hailtoreason|wd5444ba8|
w71be883e|Master Derby|M|1976|w1aa0e729|w6ba4ee35|
w7301f1b6|Crozier|M|1976|||
w778f716c|ズルムー|M|1976|w19d15cad|w6aec285a|
w7bf3550e|General Assembly|M|1976|secretariat|w19d4b030|
w84e3be3c|Beau's Eagle|M|1976|w26d048f5|w98c3e85e|
w882f27e7|アイリッシュリヴァー|M|1976|j335664|w2a6bd09a|
w8d290813|タニノチカラ|M|1976|||
w9530cf5b|Cornish Runner|F|1976|||
wa07a80b1|ノーダブル|M|1976|||
wa48fd095|Ciboulette|F|1976|||
wab1d102c|Square Generation|F|1976|||
wae554cd8|Mazda's Miracle|F|1976|||
waec91165|Ouija|F|1976|w78d59530|wed505aa0|
wb481dc71|Spring Sunshine|F|1976|||
wb64faf10|Betty's Secret|F|1976|||
wbe239519|スペクタキュラービッド|M|1976|w7c74dccd|wf18a0e80|
wc789f2ca|Primatie|F|1976|||
wc8c968cc|Gliding Gay|F|1976|||
wcd3ea565|L'Anguissola|F|1976|||
wcfa98e1c|Dinner Music|F|1976|w8a60a6cb|wf0b6cdf6|
wd171032b|Waterway|F|1976|j335664|w15038e65|
wd6dab540|Captain James|M|1976|||
wda744798|トロイ|M|1976|w2d674c47|we7de1821|
wdd262bc1|Faraway Son|M|1976|||
wdd893761|マジェスティックプリンス|M|1976|raisenative|wb773a6fb|
we03990d0|アファームド|M|1976|w50fb6f9b|wd2e35491|
we484f00a|マルガレーテン|F|1976|||
we60a94fd|Solabar|F|1976|||
we8748405|Past Example|F|1976|||
we97c7e0b|ミリーバード|F|1976|j333374|wf4f70dc1|
wf344ae7e|Maradadi|F|1976|||
wfeb7f2c8|Topsy|F|1976|||
w065a9ae0|モガミ|M|1977|lyphard|w13925b6c|
w0a1c4496|Magesterial|M|1977|||
w0b8eeb74|Matriarch|F|1977|||
w0f34ae47|Li'l Puss|F|1977|||
w103c5300|Marston's Mill|F|1977|j334720|wadf9aea0|
w1067ac4d|Gay Milly|F|1977|j334047|w30ab811b|
w180858b7|ミドルマーチ|F|1977|j334012|j389349|
w1b4285fd|ビーマイゲスト|M|1977|ndancer|w078ead4e|
w1d9361ac|Morning Has Broken|F|1977|||
w226fa352|Hardship|F|1977|j336070|w14d6095b|
w24f63b15|Sookera|F|1977|||
w295173f8|Restivo|M|1977|w8e35b690|w53233543|
w31f943fb|Raise a Man|M|1977|||
w364ced6a|ボールドフォーブス|M|1977|||
w3c475724|Relifordie|F|1977|||
w3ec0e83e|Celebrity Belle|F|1977|||
w485715e2|Tananarive|F|1977|||
w4944d7aa|Key Partner|F|1977|w2fde6dee|w8f54aec7|
w4f32db9c|Noir et Or|M|1977|w169ad2f2|w9e41e782|
w50bac109|Sweetdric|F|1977|||
w5207884d|English Harbor|F|1977|||
w52b1b735|Proud Birdie|M|1977|w457ec608|w32b3ddb5|
w5b544241|Grey Dawn|M|1977|||
w5d494569|Tell a Secret|F|1977|speakjohn|w991c860c|
w5e48f000|ジュウジアロー|F|1977|w0b79a7dc|wf10033f1|
w62ce64b5|Suspicious Native|F|1977|raisenative|wddd817d3|
w6626a2db|マルガレーゼン|F|1977|wf223ab11|w10a9696c|
w700697c6|Queen City Lad|M|1977|||
w7948f9e3|グレートネフュー|M|1977|||
w7a486fea|High Line|M|1977|||
w7bb28d4a|Lovita H.|F|1977|||
w8dd70358|Straight Strike|M|1977|mrp|wf0e57443|
w8e4e3b1f|Jungle Mythologic|F|1977|||
w909a4916|Plugged Nickle|M|1977|w2fde6dee|wc2763da8|
w9b3e2adc|April Wonder|F|1977|w9075294f|wf5ee9748|
w9b591cb7|シラフジビゼン|F|1977|w74527d20|wb35e99bb|
wa3314090|Klaizia|F|1977|||
wa60c974a|ルファビュリュー|M|1977|||
wa9b9831b|Minstrel Lady|F|1977|w33e141b1|wc4bcfa9c|
wab82e29b|Arachne|F|1977|||
wb245c2a2|ブレイヴェストローマン|M|1977|j334001|wb7cbe4fb|
wb34c5ded|Salt Marsh|M|1977|||
wb6486be2|Viole d'Amour|F|1977|j334060|w49fade03|
wbb60dab9|ギルバーツガール|F|1977|||
wbe0d25f0|Queenly Gift|F|1977|||
wbefe2df1|Ruthie's Native|M|1977|||
wc267ab75|Kashan|F|1977|||
wd5829355|Lora|F|1977|||
wd7563925|Rose Red|F|1977|||
wdc2233fc|Miss Attractive|F|1977|||
wdd795354|コレラ Corella|F|1977|||
wde315eaf|Pretty Driver|F|1977|||
wdfaf69a8|Belle of the Ball|F|1977|||
we71c0831|Crystal Queen|F|1977|||
we73f926a|Stick to Beauty|F|1977|w58b6726f|wcbd245a2|
web6d51a4|Bumble|F|1977|j334764|wae55b782|
wf0e0eae2|Short Winded|F|1977|w2530ebbe|w4ab46430|
wf675f672|Buena Shore|M|1977|wf518ba99|w17457e1d|
wf6dcb483|メジロヒリュウ|F|1977|j333254|wcf411481|
wfbc11546|アンナパオラ|F|1977|||
wfdd8c616|Hagley|M|1977|wf26a5e6c|w39e589a3|
w02569727|Northern Fable|F|1978|||
w02ca7b86|Wife Mistress|F|1978|secretariat|w2ce052d7|
w0a7ec9b0|Dame Francesca|F|1978|||
w0b0ddefb|スマーテン|M|1978|wdde3cf9c|w0dab7b55|
w1570a350|Star Gem|F|1978|||
w1903abf7|Six Crowns|F|1978|||
w1ad0d81e|Grecian Banner|F|1978|j335153|w8833195c|
w1b9ea726|Necaras Miss|F|1978|||
w24d49acc|Crafty Prospector|M|1978|mrp|we063ec18|
w2c54e299|Luiana|F|1978|||
w3479fa10|Clever Trick|M|1978|j334747|wc85422fc|
w34b98764|Secrettame|F|1978|secretariat|w8e3585a1|
w3f7952d1|Fleet Girl|F|1978|||
w42585df9|Al Nasr|M|1978|||
w43d4f355|プレイメイト|F|1978|||
w442c3841|クールフェアー|F|1978|w48c15777|w1588d0ac|
w461315e2|Quilting Bee|F|1978|||
w479a659b|Princess S.|F|1978|wf14c8b25|w3771f7d9|
w49f6a478|Dumfries|F|1978|||
w4fb4a957|ツリーオブノレッジ|F|1978|wb6523cce|wa66177e0|
w50509dc3|Dance Spell|M|1978|ndancer|wd6d3e2f2|
w539e22c9|アークティックターン|M|1978|||
w596451bf|トゥザレター|F|1978|w8abd7c01|wbdb54e81|
w59f1a108|Silver Saber|M|1978|||
w5b55053c|Adios|M|1978|||
w5cc487bd|Carols Christmas|F|1978|wdce82b78|wc393ccec|
w6060d8fd|ミンシオ|M|1978|||
w6631bc7a|Witching Hour|F|1978|wfb2c12de|w60ecb980|
w6e565263|フジタカレディ|F|1978|w74527d20|we73bdd3f|
w6f21793f|French Charmer|F|1978|||
w6f953072|Concia|F|1978|w169b94b8|we419b95f|
w75cdd8dd|Skillful Miss|F|1978|||
w76cce0bc|Elizabeth K.|F|1978|||
w7708b2fb|The Pruner|M|1978|||
w7c02f412|Moonscape|F|1978|j334545|w42a1ac45|
w7eb4d8dd|For the Flag|F|1978|forli|wc874e416|
w81604e3b|Ramhyde|F|1978|||
w836876d5|Au Printemps|F|1978|||
w85ca8993|Amiel|F|1978|||
w8766d68f|Gliteren|F|1978|||
w8b4f6bef|File|F|1978|w24a1e2f7|w787fbac8|
w8d58a835|Yonnie Girl|F|1978|||
w9a2b5f57|Lady Berry|F|1978|w2b866141|w7f0c2ce8|
w9b82a18b|Bel Sheba|F|1978|||
wa2f9e720|Likely Exchange|F|1978|w112048e8|w894be866|
wa71871b3|Beaune|F|1978|||
wa93f1b3f|Pass the Tab|M|1978|wcaecee11|wdff2fb2e|
waa614d4e|Myrtlewood Lass|F|1978|j334457|golddigger|
wab1f11d6|General|M|1978|||
wabcf828d|Debutante|F|1978|||
waddda44f|I Also|F|1978|||
waffa49a0|Street's Glory|F|1978|||
wb156a86e|Private Account|M|1978|j334660|w0d08a178|
wb7e8de70|Edee's Image|F|1978|||
wc4514c1c|フジノサンコー|F|1978|||
wc7f65d72|Sweet Alliance|F|1978|||
wd1ba2373|トキノシュリリー|F|1978|w1bb29e09|w45206091|
wd7bd732c|ウサロマン|F|1978|we2aa6a87|w304a9651|
wde562813|Luna de Miel|F|1978|||
we4a03beb|Azurella|F|1978|||
we6365b44|ノークラス|F|1978|||
wecfed8b7|マナード|M|1978|w2f2b3bf4|wa1c177b7|
wf25d3c0a|リユウローレル|F|1978|||
wf2ada9f8|マーブルトウショウ|F|1978|j333545|wa62dafd3|
wf30d4284|Belthazar|F|1978|||
wf347b1e8|Polite Lady|F|1978|w099afe75|w3e0367a2|
wf3ced00e|Pia's Lady|F|1978|||
wf51a276b|シアラ|F|1978|||
wfc323bdd|I Pass|F|1978|||
w02cfb00a|Ambehaving|M|1979|||
w041d914d|Broadway Lullaby|F|1979|j334503|wa6b925ba|
w053cd45d|Gold Vink|F|1979|||
w0e1a869b|メルドスポート|F|1979|northerntaste|w6889a767|
w11a80445|Swoonlow|F|1979|||
w15908556|Mr. Leader|M|1979|||
w1aa85eac|Aspros|M|1979|||
w1dee708a|Delsy|F|1979|||
w239f2e2b|Monasia|F|1979|w83713897|wc3032a61|
w23c25331|Imsodear|F|1979|||
w29734d4e|Rare Bouquet|F|1979|||
w2be42880|Eleven Pleasures|F|1979|||
w356325c0|シャーリーハイツ|M|1979|j334047|wab49d2f7|
w39241bc5|Female Star|F|1979|||
w3bd3442c|ノウンファクト|M|1979|j334720|w8e3585a1|
w453367f3|Copernica|F|1979|nijinsky|w583d4b0c|
w47107594|Centrocon|F|1979|||
w471771c3|Slightly Dangerous|F|1979|roberto|j393205|
w55547a2c|Blue Baroness|F|1979|||
w586be67e|Mississippi Mud|F|1979|||
w5ff79a8c|ダイアトム|M|1979|||
w6264e4b1|ゴールドリヴァー|F|1979|j335664|w57288b23|
w641ae9f5|グリーンシャトー|F|1979|||
w66a1bf22|Voodoo Rhythm|M|1979|ndancer|wd6d3e2f2|
w6790c6e0|Head Off|F|1979|||
w683c8994|ヤヨイカマダ|F|1979|||
w74233434|Saritamer|M|1979|||
w744ca7b1|サンシリアン|M|1979|||
w7664ca65|Bering Sea|F|1979|w20360b5a|w9c53bc6d|
w77753bb3|Aphonia|F|1979|||
w7ac40c1c|Hillbrow|F|1979|w6cfaba9a|w69027f23|
w7d983ab2|Bold Lady|F|1979|w056b1a28|waae4e550|
w7dd79114|Sword Game|F|1979|||
w84c80497|Marimbula|F|1979|w7833418f|wf693e27b|
w8e4315ce|Northern Sea|F|1979|ndancer|we39c6d40|
w9133a633|Bold Favorite|M|1979|||
w97dc685a|Gilded Lilly|F|1979|||
wa00997cd|Coral Dance|F|1979|||
wa5c92d21|Counterflight|F|1979|||
wa8743219|Ribbon|F|1979|||
wb6d10edd|Biscay|M|1979|||
wbb117dfe|Rose Bowl|F|1979|||
wbb2cd976|グローリアスソング|F|1979|halo|w1ab4cff4|
wbbe2266a|シービークロス|M|1979|||
wbc115305|Dorle|F|1979|||
wbc2608c9|Derna|F|1979|||
wbd0cde8e|Vegas Street|F|1979|wdf4839c6|w35322245|
wc019ad89|Zamazaan|M|1979|||
wcfb31aec|Miss Ironside|F|1979|||
wd06ce0da|Heart of Market|F|1979|||
wd259bcbe|Bold Bikini|F|1979|||
wd3b7b356|Fabulous Fraud|F|1979|j334064|wd11e89a8|
wd9c7cb60|Ocean's Answer|F|1979|||
wda51c491|Con Game|F|1979|j334012|wa670e8e6|
wdd491fe5|Agathea's Dawn|F|1979|||
wdf220b6e|ホウヨウクイン|F|1979|||
wdf34c559|Golden Summer|F|1979|w2fde6dee|w543b7f50|
we41128eb|Irish Arrival|F|1979|||
we4e66b31|スワンスキー|F|1979|maruzensky|w0aac5742|
we6645b54|エクセラー|M|1979|w778c4364|wfc967c70|
wf1724332|Swift Deal|F|1979|||
wf72f91a0|Timeless Moment|M|1979|||
wfa5768f5|Deck Stewardess|F|1979|||
wfce81023|Lettre d'Amour|F|1979|||
w01031461|K D Princess|F|1980|||
w01577d03|Prima Babu Gum|F|1980|||
w043a0610|Princess Laika|F|1980|j335274|wf729314b|
w0662ce8a|Jameela|F|1980|||
w08888213|Mlle.Quille|F|1980|||
w0b0fb4e6|ナイスランディング|F|1980|||
w0d252d06|メジロクインシー|F|1980|wf570de22|w351062f2|
w0fcb932a|Winter Wren|F|1980|||
w0ff1f7ea|Madelia|F|1980|j334731|w097f6a41|
w107c9240|キャタオラ|M|1980|j334001|w60116cd0|
w1355ebab|ワールドサファイヤ|F|1980|w2d06c693|w40570c6a|
w2545f607|Flame of Tara|F|1980|w2065dbad|w5561b49c|
w25470568|More Revenue|F|1980|||
w25d28e90|La Belle Fleur|F|1980|||
w274472a4|Darling Dale|F|1980|w221e9350|w482733e7|
w2a5ae76d|Dumka|F|1980|||
w2a60f5c8|Bold Ruckus|M|1980|||
w2b009d15|ヒメアサヒ|F|1980|j333456|w240cc602|
w2cae7f63|ガルドロワイヤル|M|1980|j334047|wc06f2f73|
w2d77a217|サッチング|M|1980|||
w2e770d58|Regal Beauty|F|1980|||
w315c26e9|ミスゲラン|F|1980|maruzensky|w66925162|
w326dc873|ハイトオブファッション|F|1980|w5d9dc30d|highclere|
w3315630e|フォールアスペン|F|1980|w5c156184|w517f8c78|
w34b944dd|Best Turn|M|1980|||
w35635840|Batucada|F|1980|||
w36475587|Gonfalon|F|1980|||
w3699c737|Cinegita|F|1980|||
w3ea5ca54|Number|F|1980|nijinsky|special|
w46d9e57a|Queen Maud|F|1980|||
w46f883cb|Pencuik Jewel|F|1980|||
w4b48c32a|Our Martha|F|1980|||
w4c39cae2|Gueniviere|F|1980|||
w4d809b46|Sunny's Halo|M|1980|||
w4ef360bf|Sulemeif|F|1980|ndancer|wcd7d4627|
w5d3f3f32|Over The Phone|F|1980|||
w6b9562cc|Foudroyer|F|1980|w2065dbad|wa5eb0a6a|
w6c5fad94|シユウエイホープ|F|1980|||
w6d6b2d04|Magnifica|F|1980|||
w6f4fc58e|Medaille d'Or|M|1980|||
w70e551ef|Allicance|F|1980|j335203|j388608|
w7277759f|Wise Excange|M|1980|||
w73aec052|Endicotta|F|1980|||
w7b727a6b|Pampas Miss|F|1980|||
w7d666c7b|Share the Fantasy|F|1980|w50fb6f9b|wfbae2bc0|
w7e97bfea|Calolina Saga|F|1980|j334731|w6788d3b0|
w82cfcd94|Cold Hearted|F|1980|||
w83c3291d|Laughter|F|1980|||
w86995a6d|Wedding Party|F|1980|||
w876960d5|Bamieres|F|1980|j335664|wb052d16e|
w8b4a51f2|スコツチプリンセス|F|1980|wf2e7f48c|we291b72f|
w8ca53dad|シヤダイランド|F|1980|||
w8df840af|グラッドラグズ|F|1980|||
w8e0c77f9|Highest Trump|F|1980|||
w94167e36|Alpine Niece|F|1980|||
w95ad216d|Maximova|F|1980|j335293|w891fb1c6|
w961736d5|Persian Bold|M|1980|||
w9d72bd28|クリスタルレイル|F|1980|w69a78352|w7421b42a|
w9fc78783|Final Straw|M|1980|||
wa09682a1|Zahra|F|1980|||
wab99e434|コジーン|M|1980|j334731|wd1a24fef|
wae46d2bc|Hot Food|F|1980|||
waf2bffdf|Carvin|M|1980|wcfad0b06|we0e65c78|
wb1254f5d|Turn to Talent|F|1980|||
wb96e6ebc|Briartic|M|1980|||
wbaf719e3|シャーナザー|M|1980|busted|wf47fc70c|
wbbfac91e|ワイルドアゲイン|M|1980|j334747|wf9c24845|
wbeb0e6b7|ジュウジターキン|F|1980|w41db9766|w08d23363|
wbec243ad|Shoot a Line|F|1980|||
wc53a3ec2|Gay Fantasy|F|1980|||
wc8f0ed92|Pass Me|F|1980|||
wc9684614|Vaguely|F|1980|||
wc9dbf019|Demure|F|1980|j334860|w941c4512|
wce4ec75f|Semenenko|M|1980|||
wce5f7aaf|リアルシャダイ|M|1980|roberto|w05b2683c|
wcf27f569|Bend an Oar|F|1980|||
wd05c4c1b|Forlis Key|F|1980|||
wd2d823cc|Borushka|F|1980|w5d9dc30d|w96860925|
wd982dbed|Fire and Ice|F|1980|wfcac61fd|wb3ff42a9|
wdabd54f5|Surrepitious|F|1980|||
wdb1543ec|Careless Notion|F|1980|j333973|w9bd8b778|
we1858383|Dike|M|1980|||
we2ddf9a0|ミルジョージ|M|1980|j334047|wf2d2f933|
we31d1c6d|Lianga|F|1980|||
we43cb10a|ゲイメセン|M|1980|w778c4364|j390244|
we4c5a664|スズカコバン|M|1980|maruzensky|w4568d0d7|
we600eea7|Didia Clara|F|1980|w32497fce|we5056506|
webc02da4|シャム|M|1980|||
wec351c5c|Alligatrix|F|1980|||
wec37de08|クラネバダンサー|F|1980|wc2cd3bb9|w7f5d6386|
wf6fbafa4|チヨダマサコ|F|1980|||
wf921c428|Silver Series|M|1980|||
wfb1e5853|Double Form|M|1980|||
wfc5bbbad|キョウエイシラユキ|F|1980|wea4c5e4e|w228ea92a|
wfe2598b8|Asha Lawn|F|1980|||
wfefc2999|パーセント|F|1980|w74527d20|wd120a339|
w00190fd7|Hero's Honor|M|1981|||
w032486a3|トラフィック|M|1981|||
w0340093e|Proud Clarioness|F|1981|j336425|w0cfa0405|
w089a3099|Lypatia|F|1981|lyphard|w63a48fe5|
w08d8b7b6|サクラショウリ|M|1981|partholon|w1e6c606d|
w0a6859f4|Ivory Wand|F|1981|j333957|w060be18d|
w0aca0b6a|Basin|F|1981|||
w1615f5c0|ワカオライデン|M|1981|royalski|w4e00f18d|
w18320473|ノーザリー|M|1981|||
w185f9a4d|Double Wiggle|F|1981|wc272325d|w0e9de3ec|
w1cde33c6|ハイホーク|F|1981|||
w1d0d74cb|Time for a Change|M|1981|j334660|w38bfc8df|
w1e9e7fce|ニニスキ|M|1981|nijinsky|w3d6ebffa|
w2804f544|Biscayne Missy|F|1981|||
w2a8bf698|Flama Ardiente|F|1981|||
w2b383abc|クリス|M|1981|wdc464c3f|wfdb7db2d|
w2ce873d5|Ghislaine|F|1981|||
w31592782|Procida|M|1981|mrp|wc621a169|
w33176859|Regal Exception|F|1981|j334457|w07872060|
w33a51091|Queen of Song|F|1981|||
w36924289|Silent Screen|M|1981|j334435|w398dafa3|
w3cdfe4bc|Summing|M|1981|w9db4c042|w83caa508|
w439c4df7|T. C. Kitten|F|1981|wdf62ca08|w8080be00|
w4deea297|Formidable|M|1981|||
w4f30dc4f|Avilion|F|1981|w83476b45|w7f3179b9|
w52a2fc9f|Gangster of Love|F|1981|||
w5593ce69|リンネス|F|1981|||
w5eb18ac9|Val de Grace|F|1981|||
w5f641257|Secret Asset|F|1981|||
w5fb67924|Bay Express|M|1981|||
w60bada68|Eldoret|F|1981|||
w60e7c5bb|Sweetest Chant|F|1981|||
w63a216fb|Chief Singer|M|1981|wfb6dfb6d|j393936|
w6e970a54|サンプリンセス|F|1981|||
w712bd988|Sweet Romance|F|1981|||
w715d793c|メロウマダング|F|1981|||
w7314710d|Bold Hour|M|1981|||
w7523687d|Frisky Flyer|F|1981|w76e9ae2a|w6aa48e65|
w775f7dfe|ブゼンフブキ|F|1981|wca5e383d|w3c3cecdd|
w7b18fa1d|デヴィルズバッグ|M|1981|halo|w1ab4cff4|
w7e2bd406|ワールドソロン|F|1981|||
w7f5d13bd|アルプミープリーズ|F|1981|j335274|wf9321804|
w80b40ad7|Lambay|F|1981|||
w9030bb06|Trevilla|F|1981|lyphard|w5800980c|
w931cc003|Court Circuit|F|1981|||
w95897e23|It's in the Air|F|1981|mrp|w57cc1f0f|
w9be8f784|Stellarette|F|1981|||
wa2c9ab44|モデルスポート|F|1981|||
wa3ec1686|ブレスアゲン|F|1981|w38a3d798|w015064af|
wa4fa1c0f|Silver Valley|F|1981|mrp|wd9147a96|
wa60e7f38|Trephine|F|1981|||
wa795928f|Crisp'n Clear|F|1981|w49c1aff1|w98693f36|
waa459517|Marsayas|M|1981|j334660|wfdf6beb0|
waf7d10c3|Chieftain|M|1981|||
wb00d61f4|Princessnesian|F|1981|||
wb3c757ad|Marie d'Argonne|F|1981|||
wb6b473ee|ケイティーズ|F|1981|w249162c8|w1fa79290|
wb915ad21|Bitty Girl|F|1981|||
wbbc83397|Frenetique|F|1981|w221e9350|wf14d55f3|
wc416d3d2|Insilca|F|1981|||
wc4e92e7f|アラビア|F|1981|||
wc6290ffd|Honor to Her|F|1981|j333957|w34a2956f|
wd29fb1b8|ナグルスキー|M|1981|nijinsky|wf05dc58b|
wd2a6289d|Lagunas|M|1981|w1c65df7b|wfa5f9abf|
wd6439a03|Mo Exception|M|1981|w65bc6768|waaf8681a|
wd760bc05|Society Singer|F|1981|||
wd8852035|Prospector's Fire|F|1981|mrp|wdd50c182|
wda516385|トップヴィル|M|1981|||
wdac21938|Coup de Folie|F|1981|halo|wa516ce1b|
wdbdffd99|Chateaupavia|F|1981|||
wdd7da002|Gazelia|F|1981|||
we0f4432f|Hostage|M|1981|||
we3486a43|Vaguely Royal|F|1981|||
we43c07bd|シャディード|M|1981|nijinsky|w8ba7fa58|
we7d3a4c4|Madame Secretary|F|1981|secretariat|w3a36e4c8|
wef32c0a7|Sun Colony|F|1981|||
wf281647d|スイートリベンジ|F|1981|||
wf313c6fd|Nosey|F|1981|wd295fe6a|w1ac6ddf3|
wf708760f|ハワイ|M|1981|w926c1077|wa14a2f6a|
wf8a71caf|Alvarada|F|1981|w65bc6768|wb56f1b64|
wf8bd1cc3|Stufida|F|1981|||
wf8eb681b|Gazelle|F|1981|j334747|w19abda85|
wfd9852d8|ノースフェイス|F|1981|||
w02b2a662|メジロビューティー|F|1982|partholon|wb13faced|
w13929a73|Fair of the Furze|F|1982|w4c2f2b0c|w17b78352|
w13cc1150|レールデュタン|F|1982|maruzensky|w024f4443|
w13f851c5|レガシーオブストレングス|F|1982|we03990d0|w24cce8ce|
w17ff9646|Elektrant|M|1982|||
w24227760|Oratorio|F|1982|||
w2661a307|Possible Mate|F|1982|||
w26f30406|ダイナシュート|F|1982|northerntaste|w3f8f8b16|
w2710cf98|War Exchange|F|1982|||
w291dc120|Love Song|F|1982|||
w29e7c8df|アカテナンゴ|M|1982|w778f716c|w39ff1ef5|
w2ba205de|Revada|F|1982|||
w2bab8e97|Find Happiness|F|1982|||
w2bd07cc5|シャダイチャッター|F|1982|||
w334792f8|Nice Dancing|F|1982|||
w34bcb10c|Barger|F|1982|||
w356ef35f|La Colorada|F|1982|w778f716c|w6d3eb941|
w368f914e|Kadissya|F|1982|j335274|w361ebef4|
w388e171a|Aviance|F|1982|w98fa233c|wf034366e|
w3ae5770b|Doff the Derby|F|1982|w71be883e|we484f00a|
w3ceba1f6|Strident Note|F|1982|||
w3f8fba92|サンシャインボーイ|M|1982|j333299|w57a26dd7|
w43257272|What Will Be|F|1982|w7301f1b6|we60a94fd|
w43a4b1ba|デュラブ|M|1982|||
w46f029f1|Irish Valley|F|1982|w882f27e7|j389590|
w4852ddde|Muffitys|F|1982|||
w4a916d83|August Days|F|1982|||
w4c7c0f65|Zienelle|F|1982|danzig|we8748405|
w538bfff1|ミラーズメイト|M|1982|j334047|wc789f2ca|
w55c21de0|Video|F|1982|nijinsky|j391026|
w561a0aba|ランチタイム|M|1982|||
w5ef6f83e|エルプス|F|1982|w64299b7f|w6c6a3539|
w5f9cbb26|Majestic Light|M|1982|wdd893761|wad51be50|
w60e250d8|セクレト|M|1982|ndancer|wb64faf10|
w61e85cd5|Lymara|F|1982|lyphard|wf344ae7e|
w63c3b791|アンバーシャダイ|M|1982|northerntaste|j380822|
w66d6be3c|ニホンピロビッキー|F|1982|j61253|wdaa2afb2|
w6a9af53b|Girl Lt.|F|1982|||
w6c987699|Forever Rise|F|1982|||
w6d3d38d8|シャンタン|M|1982|||
w6dd0ba13|Annie Edge|F|1982|wd295fe6a|w4a0e6319|
w7399ad42|Solar|F|1982|w094f2dbd|wcd3ea565|
w774f4626|Home Love|F|1982|||
w781f908f|Troytops|F|1982|wda744798|wfeb7f2c8|
w7891cc78|Bates Motel|M|1982|||
w78d5a3ef|True Reality|F|1982|||
w7d28e021|Nebos|M|1982|||
w7d45789c|Mawgrit|F|1982|j335153|wb481dc71|
w7d902eeb|Staff Writer|M|1982|||
w7f5699c8|City Girl|F|1982|wdfd66bad|wad6fa499|
w867328ba|Into Harbour|F|1982|||
w895241d2|Vain|M|1982|w3bf3f9c1|w47160a70|
w8a38714f|Well Decorated|M|1982|||
w8bee3344|My Juliet|F|1982|||
w903b13aa|Ajdal|M|1982|||
w9171b71c|Past Forgetting|F|1982|||
w92c35f79|サーチトラディション|M|1982|||
w94ad81a1|M. Double M.|M|1982|wa07a80b1|wae554cd8|
w9553337b|タケノファルコン|F|1982|w64eb0b4a|w442c3841|
wa0b4baec|Pasadena Lady|F|1982|wd6dab540|wc8c968cc|
wa38a5642|San Feliou|M|1982|||
wa3926c98|マウンテンクイーン|F|1982|w32930709|w6d5e9139|
wa4bf0076|Night Shift|M|1982|ndancer|wa48fd095|
wa66aefba|Helen Street|F|1982|wda744798|wd171032b|
wa884b99d|Director|F|1982|||
wacfe828c|Lady Giselle|F|1982|||
waeba3e13|Waya|F|1982|wdd262bc1|w0000236e|
wb62bd932|キャンディストライプス|M|1982|j335274|w1a9f7a87|
wb98e6c9c|Mandriale|F|1982|||
wc53b96da|Presidium|M|1982|w7bf3550e|wfdb7db2d|
wd7a41958|Orsini|M|1982|||
wd9ef5e23|リヴリア|M|1982|j335664|wbb26930c|
wda75637d|Carr de Naskra|M|1982|j336839|w9530cf5b|
wdf91059c|Nubia|F|1982|||
we2d3f139|オリエントゴールド|F|1982|w8d290813|w4e8d5fe1|
webc161e5|インフルヴュー|F|1982|w3035c925|w32d8d207|
wec624658|Green Light|F|1982|j335293|w7222984f|
weeb21c27|Selection Board|F|1982|wc88092b9|waec91165|
wf29dcfaf|Good Landing|F|1982|||
wf3238493|ジョーバブーン|F|1982|j333346|w6d605b3f|
wf32aaa8b|キュアザブルース|M|1982|w6eb010e6|w046e05e1|
wf35f2f76|Buckaroo|M|1982|||
wf8b4874b|メジロチェイサー|F|1982|w74f7b7bf|j381553|
wf9106f79|シングルロマン|M|1982|nicedancer|w0f48ea04|
wfc3d79c0|Prime Prospect|F|1982|mrp|wab1d102c|
wfdddbeab|Easy Date|F|1982|||
w0152ee01|シベリアンエクスプレス|M|1983|||
w06d194e4|Korveya|F|1983|||
w0def28c2|Althea|F|1983|||
w0df4ec19|バーブスボールド|F|1983|w364ced6a|goofed|
w0e0aebd8|Barkerville Belle|F|1983|wbefe2df1|w3ec0e83e|
w0e814197|Linda Summers|F|1983|w7301f1b6|wbe0d25f0|
w0f66b163|Proud Minstrel|F|1983|w52b1b735|wa9b9831b|
w10bb6a34|Salt Spring|F|1983|wb34c5ded|w8e4e3b1f|
w10c764ec|Colorspin|F|1983|w1cba2443|w035edf22|
w12037f87|Gold Beauty|F|1983|mrp|we73f926a|
w128da17c|Vigors|M|1983|w5b544241|w3c475724|
w13445fda|Meadowlake|M|1983|j336555|w62ce64b5|
w18fc3a4a|Royal Honoree|F|1983|j345057|w0b8eeb74|
w1999dc65|ミルレーサー|F|1983|j334064|w103c5300|
w1e7f13ff|ダイナワールド|F|1983|||
w1e9f6b54|Take Lady Anne|F|1983|w700697c6|w7bb28d4a|
w212bce8f|Plenty O'Toole|F|1983|w8a60a6cb|w0f34ae47|
w26b5daa9|Debby's Turn|F|1983|||
w29e7c539|Morning Devotion|F|1983|we03990d0|w1d9361ac|
w2daad22a|Star Fortune|F|1983|||
w3533f276|Moon Ingraver|F|1983|||
w3608c001|Shortley|F|1983|wfdd8c616|wf0e0eae2|
w3fcfd637|Proof Requested|F|1983|||
w4c69fddc|Minnie Riperton|F|1983|w83476b45|w5207884d|
w56d76d3e|La Mer|F|1983|||
w591ea290|She Is Gorgeous|F|1983|||
w594b0fea|イブキローマン|F|1983|wb245c2a2|w9b591cb7|
w61f85ff5|ダイナショール|F|1983|dictus|wbb60dab9|
w62da55f2|High Tern|F|1983|||
w636691e0|Joy to Raise|F|1983|w31f943fb|w033262bf|
w641e5723|Leo Castelli|M|1983|||
w6522fdba|Perfect Connection|F|1983|||
w65608ad5|Rose of Jericho|F|1983|j335203|wd7563925|
w69421ea0|Perfect Foil|F|1983|||
w69d681d3|スイートコンコルド|F|1983|||
w6fc6acec|Alydar's Promise|F|1983|||
w704ce280|Cocotte|F|1983|wda744798|w1067ac4d|
w75138f52|Spin to Win|F|1983|||
w7ce6f4af|Luth d'Or|F|1983|w4f32db9c|wb6486be2|
w7fa82819|Traffic Cop|M|1983|||
w806561f6|Mrs. Bumble|F|1983|w295173f8|web6d51a4|
w85b11e84|Java Moon|F|1983|||
w85d7e973|Kerali|F|1983|w7a486fea|w24f63b15|
w87170|メジロラモーヌ|F|1983|w065a9ae0|wf6dcb483|
w8939b37f|リィフォー|M|1983|lyphard|wa3314090|
w8c66baba|Lora's Guest|F|1983|w1b4285fd|wd5829355|
w8caed5a0|Rub al Khali|F|1983|||
w92ad816b|Mythographer|F|1983|secretariat|wab82e29b|
wa2732fc9|ダイアンベンチヤ|F|1983|||
waa50ef22|アックアック|M|1983|||
wac00d7ff|Northern Meteor|F|1983|||
wb12cc5f4|Cutty|F|1983|||
wb1c79855|Anna Matrushka|F|1983|j334047|wfbc11546|
wb67a87f4|ダイナコマネチ|F|1983|northerntaste|w9a591a72|
wbe154118|パークリージェント|M|1983|j336132|wdc2233fc|
wc972e75c|コマーズ|F|1983|danzig|w180858b7|
wc9bbde43|Political Parfait|F|1983|||
wcbdd7cb8|Far North|M|1983|||
wd5c1c70d|Shorwon|F|1983|wf675f672|w9b3e2adc|
wd7ea2476|Shamara|F|1983|||
we18adcab|ダンシングキイ|F|1983|nijinsky|w4944d7aa|
we1e88db2|Full Card|F|1983|j334660|wdfaf69a8|
we2f6902c|Greinton|M|1983|j335293|we71c0831|
we690df5b|Kantado|F|1983|||
we9ab5ddc|Herat|M|1983|ndancer|wc267ab75|
webe5df9f|ロモンド|M|1983|ndancer|j390220|
wf061d6a3|Tamaral|F|1983|||
wf24e53b7|Mrs. Penny|F|1983|w7948f9e3|w485715e2|
wfd7667f0|Savage Bunny|F|1983|||
wfe301a88|セイリングビューティ|F|1983|lyphard|w50bac109|
w0477a10a|ローレルハツピー|F|1984|j61253|wf25d3c0a|
w104aa69e|Diamond Spring|F|1984|w778c4364|w49f6a478|
w11e132ca|マイニング|M|1984|mrp|wfc323bdd|
w14f2c830|チーフズクラウン|M|1984|danzig|w1903abf7|
w16195549|アリシーバ|M|1984|j336305|w9b82a18b|
w1c8242e6|トウホーダイヤ|F|1984|partholon|wa6276f89|
w1deae7e4|バラダ|F|1984|||
w1edbf12c|Cherokee Dame|F|1984|w59f1a108|w0a7ec9b0|
w21c4e93d|Spectacular Bev|F|1984|||
w233e7740|Uncommitted|F|1984|||
w2d2d4de9|Blue River|F|1984|j335664|we4a03beb|
w2e696bcb|Mistic Majesty|F|1984|j335990|w1b9ea726|
w2f8d7b33|Little Current|M|1984|||
w30d76318|Fager's Glory|F|1984|mrp|waffa49a0|
w351728|マックスビューティ|F|1984|wb245c2a2|w6e565263|
w39fba108|One Smart Lady|F|1984|w3479fa10|wf3ced00e|
w3a12b015|Stumped|F|1984|||
w439b728b|ダイナレター|M|1984|northerntaste|w596451bf|
w46e95ece|Elize Blue|F|1984|||
w4e901395|カポウティ|M|1984|seattleslew|wfc967c70|
w4eaecad2|Fair of the Eurze|F|1984|||
w4f1c42a4|アフリート|M|1984|mrp|wf347b1e8|
w4ff88baf|ウッドマン|M|1984|mrp|w43d4f355|
w519f7352|Shining Water|F|1984|||
w52fb690a|Lord at War|M|1984|wab1f11d6|wde562813|
w5a1c0e24|Chancy Dance|F|1984|||
w6556450e|サシマサンダー|F|1984|j333254|wf51a276b|
w661da72e|Joy of Myrtlewood|F|1984|w0f8591a0|waa614d4e|
w68bdfc25|Image of Reality|F|1984|j334720|wb7e8de70|
w6be28ae9|Broom Dance|F|1984|w50509dc3|w6631bc7a|
w6c424a17|アリーウイン|F|1984|||
w6d4b2e18|Gala Night|F|1984|j335413|wabcf828d|
w7269c082|ハシノシーダー|F|1984|w6060d8fd|wc4514c1c|
w782d8081|My Swanee|M|1984|||
w7b1af423|Battle Creek Girl|F|1984|||
w7b585398|Pentelicus|M|1984|fappiano|j394148|
w803053|パーソナルエンスン|F|1984|wb156a86e|w1ad0d81e|
w8295f103|Castle Creek|F|1984|wdc464c3f|w6a43e92a|
w892aaaac|クリプトクリアランス|M|1984|fappiano|wd700e2a5|
w8e0fae40|Carol's Wonder|F|1984|wa93f1b3f|w5cc487bd|
w8e250e79|Carmelize|F|1984|||
w92844954|One Last Bird|F|1984|||
w95b01ffa|シャリーフダンサー|M|1984|ndancer|wc7f65d72|
w9c43524d|River Jig|F|1984|w882f27e7|wdab49389|
w9e768cc7|Dame Mysterieuse|F|1984|||
wa16cb4f5|Success Express|M|1984|j336555|w836876d5|
wa194cf40|Enthraller|F|1984|||
wa874500f|Periodista|F|1984|||
wa8d7cd04|Rose Bonbon|F|1984|w1cba2443|w9a2b5f57|
wa8ebe4bb|クラフティワイフ|F|1984|w24d49acc|w02ca7b86|
wad780efc|シアトリカル|M|1984|nureyev|w4fb4a957|
wb3a54db6|Bourbon Girl|F|1984|w1c65df7b|w3f7952d1|
wb9cea11f|ベーリング|M|1984|w539e22c9|wa71871b3|
wba66601c|Toute Cy|F|1984|||
wc8be1e7e|Sweetest Roman|F|1984|w7708b2fb|waddda44f|
wc996e705|アンティックヴァリュー|F|1984|ndancer|w7c02f412|
wc9b3f6da|Hopespringsforever|F|1984|mrp|j390586|
wcc6685b7|Water Dance|F|1984|nijinsky|w2c54e299|
wcf799f55|ラシアンルーブル|M|1984|nijinsky|j389708|
wd16ff0d9|Dance Number|F|1984|ndancer|w0d08a178|
wd26ec598|フォーティナイナー|M|1984|mrp|w8b4f6bef|
wd2e42230|ミセスマカディー|F|1984|||
wdca8d9aa|Aerturas|F|1984|wecfed8b7|w85ca8993|
we02fa59f|Runaway Groom|M|1984|j335274|w8d58a835|
we0488ba2|Wac|F|1984|j334661|wf30d4284|
we27727f3|クラッシーンスマート|F|1984|w0b0ddefb|we6365b44|
wea2ba215|Rowdy Angel|F|1984|halo|w81604e3b|
wf4f6706e|Dream Deal|F|1984|wdc464c3f|wa2f9e720|
wf9c23f98|Outward Sunshine|F|1984|||
wfbda884e|Endear|F|1984|||
wfc88486a|Heather Bee|F|1984|||
wfda2646a|Vin d'Amour|F|1984|w5b55053c|w8766d68f|
wfe8fd485|Skillful Joy|F|1984|wa07a80b1|w75cdd8dd|
wffded146|Miss Wildcatter|F|1984|mrp|w76cce0bc|
w00b3cd26|Numismatica|F|1985|||
w04748ed3|S.S.Aroma|F|1985|seattleslew|w29734d4e|
w0622df39|ナスルエルアラブ|M|1985|w42585df9|wa00997cd|
w129fc0b3|Crystal Cup|F|1985|nijinsky|wbb117dfe|
w17ba6191|ディキシーランドバンド|M|1985|ndancer|w586be67e|
w194f6cc2|Take Heart|F|1985|secretariat|wfa5768f5|
w19dd00fc|ダルシャーン|M|1985|w356325c0|w1dee708a|
w2182beff|インディアンリッジ|M|1985|j336322|w7ac40c1c|
w240467dc|Victoria Star|F|1985|||
w245f8df5|Soundings|F|1985|mrp|wd9c7cb60|
w2469c9db|Fawn and Hahn|F|1985|||
w279d21f5|Mighty Appealing|M|1985|||
w27ba870d|Logical|M|1985|||
w2ca20e0e|Riviere d'Or|F|1985|lyphard|w6264e4b1|
w2f0b3845|Olympic Aim|F|1985|wc019ad89|w053cd45d|
w31fe10e3|Clever But Costly|F|1985|w3479fa10|w11a80445|
w3604b0a5|Ring of Steel|F|1985|||
w3726e621|Excedent|F|1985|we6645b54|w041d914d|
w38995d07|サッカーボーイ|M|1985|dictus|dynasash|
w39823840|La Mesa|F|1985|||
w3d6d3fc7|Lady Lyndy|F|1985|w9133a633|wa5c92d21|
w4cfab987|タマモクロス|M|1985|wbbe2266a|w641ae9f5|
w517545e4|ローソサイエティ|M|1985|j335203|wd259bcbe|
w5570475e|Crusader Sword|M|1985|j334660|w453367f3|
w58bf7be0|Seven Springs|F|1985|||
w599365f8|Alloy|F|1985|||
w5a851267|Mobcap|F|1985|||
w5f97d968|Mosella|F|1985|w778f716c|w239f2e2b|
w64f67862|ポリッシュプレセデント|M|1985|danzig|we8748405|
w663d97ca|Anniversary Wish|F|1985|w84e3be3c|wcfa98e1c|
w672f4c36|Golden Oriole|F|1985|||
w686bb2ae|Marscay|M|1985|wb6d10edd|wd06ce0da|
w69ea4a05|ウォーニング|M|1985|w3bd3442c|w471771c3|
w6d4331d5|Skywalker|M|1985|||
w6eac35e1|ローラローラ|F|1985|w744ca7b1|w7d983ab2|
w7157f88b|Sugar Gold|F|1985|mrp|wcfb31aec|
w75c01c08|マジックマイルズ|M|1985|mrp|w84c80497|
w7731f334|Sharon Brown|F|1985|wcaecee11|wdd491fe5|
w77da488c|サマンサトウショウ|F|1985|j61253|wf2ada9f8|
w793d4a50|イメンス|F|1985|roberto|w23c25331|
w7a322481|クールアライヴァル|F|1985|j337275|we41128eb|
w7c12beee|Hey Dolly A.|F|1985|w02cfb00a|wf1724332|
w7cc6b123|She's a Talent|F|1985|||
w87386d06|サザンヘイロー|M|1985|halo|w8e4315ce|
w8b22e4f0|Sister Dot|F|1985|secretariat|w7dd79114|
w8eefb4c8|Ample Example|F|1985|||
w94ad174b|Cutlass|M|1985|j334660|w77753bb3|
w978040ae|デトロワ|F|1985|j335664|wbc2608c9|
w99fa5c12|Ragtime Girl|F|1985|||
w9ced604c|Blushing Promise|F|1985|||
w9de46411|Hurry up Blue|M|1985|w15908556|w55547a2c|
wa336eb32|ミヤマビューティー|F|1985|northerntaste|wdf220b6e|
wa7041dd4|Vegas Magic|F|1985|w66a1bf22|wbd0cde8e|
wa7be451e|ベリアーニ|F|1985|nureyev|w2be42880|
wa7f1e850|リズンスター|M|1985|secretariat|wa8743219|
waea5138d|Talonada|F|1985|||
wafc62124|シーキングザゴールド|M|1985|mrp|wda51c491|
wb4fc13b6|Summer Secretary|F|1985|secretariat|wdf34c559|
wb5a1397b|Flood|F|1985|||
wb762822c|ミユキカマダ|F|1985|w5ff79a8c|w683c8994|
wb995aa76|ラーイ|M|1985|j335274|wbb2cd976|
wbcdcba71|デユプリシト|F|1985|danzig|wd3b7b356|
wc66675cb|Time Charter|F|1985|w74233434|w47107594|
wcf8be947|Bluebird|M|1985|||
wd26e52dd|Rose Goddess|F|1985|||
wdae71592|Diasprina|F|1985|w1aa85eac|wbc115305|
wde6b6ee1|River Crossing|F|1985|||
we5610a2a|モガミポイント|F|1985|||
we6cf4db6|Kingscote|F|1985|||
we7bdba7b|Timeless Native|M|1985|wf72f91a0|w6790c6e0|
wf0cb2419|モーニングフローリック|M|1985|||
wfa03a3d0|Eljazzi|F|1985|||
wfc06d90b|Callianire|F|1985|||
wff289b74|Casting Couch|F|1985|||
w0963b17b|ビーマイファイア|F|1986|w1b4285fd|wd982dbed|
w0dccd4cf|ダイナフェアリー|F|1986|||
w0e9f1f91|Northern Sunset|F|1986|||
w1836a31c|Jalapa|F|1986|||
w191838|シャダイカグラ|F|1986|wce5f7aaf|we97c7e0b|
w1ade29a4|Slewpy|M|1986|||
w1ec71399|Mira Adonde|F|1986|wdc464c3f|wfce81023|
w1eedbf97|Bold Revenue|M|1986|w2a60f5c8|w25470568|
w1f47cf15|Joma Kaanem|F|1986|wfb1e5853|wfe2598b8|
w22572d15|オジジアン|M|1986|j334660|w36475587|
w22bc1a42|シェイディハイツ|M|1986|w356325c0|wc9684614|
w239a0609|ポッセ|M|1986|||
w262c07e2|Nice Point|F|1986|wdc464c3f|w94167e36|
w267939eb|ムーンインディゴ|F|1986|j336924|w0ff1f7ea|
w31cb55fc|Samalex|F|1986|w4c2f2b0c|w7b727a6b|
w3288cbef|Celtic Ring|F|1986|wc88092b9|w46f883cb|
w35efd0eb|キタサンコール|F|1986|w2065dbad|wfefc2999|
w363043c3|Lady Capulet|F|1986|j333957|j390528|
w3688f6b8|エンドイットダーリン|F|1986|j336305|w73aec052|
w368a0c9b|Dispersal|M|1986|w4d809b46|w39241bc5|
w3a405c59|ガルチ|M|1986|mrp|w0662ce8a|
w42207d3a|Intimate Girl|F|1986|w6f4fc58e|wae46d2bc|
w44e63871|ロジータ|F|1986|we2ddf9a0|w715d793c|
w49f4e889|Sweet Briar Too|F|1986|wb96e6ebc|w01577d03|
w4ab2869c|ハイエステイト|M|1986|w356325c0|w2e770d58|
w4abf02cd|Septieme Ciel|M|1986|seattleslew|w95ad216d|
w5596c0e4|Corraleja|F|1986|waf2bffdf|w274472a4|
w55a6f0ed|Maria Fumata|F|1986|wce4ec75f|w6d6b2d04|
w56e11d14|リアルサファイヤ|F|1986|wce5f7aaf|w1355ebab|
w57fa55b1|Sally Go Gray|F|1986|w7277759f|wdabd54f5|
w5863ca45|イズミサンエイ|F|1986|wea4c5e4e|w6c5fad94|
w59d52c36|エリモファンタジー|F|1986|j335664|w7d666c7b|
w5c103382|モガミゲラン|F|1986|w065a9ae0|w315c26e9|
w5db55a1c|Capo Di Monte|F|1986|w9fc78783|burghclere|
w62179449|Dance of Leaves|F|1986|sadlers|w3315630e|
w623e9e30|Quiet American|M|1986|fappiano|wc9dbf019|
w630a8b9b|Persian Fantasy|F|1986|w961736d5|wc53a3ec2|
w64f85cc9|ザビール|M|1986|wbd70da26|wacfe828c|
w67977693|Forest Princess|F|1986|||
w67ad6201|ダミスター|M|1986|mrp|w35635840|
w6815aaec|サワヤカプリンセス|F|1986|northerntaste|w8b4a51f2|
w6f5dac3b|Starlet Storm|F|1986|stormbird|w3699c737|
w70acaae4|Cox's Ridge|M|1986|w34b944dd|w4b48c32a|
w7140ca11|Little Nana|F|1986|||
w7636b68c|Likely Double|F|1986|||
w78fcf30b|Bless You|F|1986|halo|w86995a6d|
w794ba567|ブラダマンテ|F|1986|roberto|w4ef360bf|
w812016a5|Wasnah|F|1986|nijinsky|w8e0c77f9|
w854714ab|Phone Trick|M|1986|w3479fa10|w5d3f3f32|
w86df6a28|Line of Thunder|F|1986|stormbird|wbec243ad|
w87061d06|Sudaka|F|1986|w2cae7f63|we600eea7|
w8718b231|Itching|F|1986|w2d77a217|wec351c5c|
w9349960d|ジェイドロバリー|M|1986|mrp|w3ea5ca54|
w93b3f165|ローザネイ|F|1986|||
w9418ec1a|カコイーシーズ|M|1986|j336305|wdb1543ec|
w96631558|Borishka|F|1986|roberto|w46d9e57a|
w97befbb3|カムイイットー|F|1986|wc45f71bc|w48f8994a|
w9971649c|ロイコン|F|1986|||
w9bd814dd|Full Virtue|F|1986|||
w9fd15f2f|Zarna|F|1986|wbaf719e3|wa09682a1|
wa2a01dde|Behera|F|1986|j334047|wd2d823cc|
wa483d536|ナシュワン|M|1986|j335274|w326dc873|
wa54d3ac5|ダイナランド|F|1986|northerntaste|w8ca53dad|
wa7bd5e1f|Bounteous|F|1986|w71be883e|w08888213|
wa8ef4f1a|Private Terms|M|1986|wb156a86e|w83c3291d|
wa8fd2336|ロイヤルアカデミー|M|1986|nijinsky|j393601|
wac1949aa|タレンティドガール|F|1986|j333363|wf6fbafa4|
wbe033c10|エイプリルソネット|F|1986|we1858383|wc8f0ed92|
wbf676297|Oil Fable|F|1986|wbe239519|w02569727|
wc6807a81|マイワイルドフラワー|F|1986|wa55ca76e|w9fa32cb5|
wc830fc09|Silver in Flight|F|1986|wf921c428|w0fcb932a|
wc887c237|Goldneyev|M|1986|nureyev|w6264e4b1|
wcb9ab832|Long Legend|F|1986|w664a5eb3|we31d1c6d|
wcbf7d8c7|ターンツーダイナ|F|1986|northerntaste|w0b0fb4e6|
wcd4eb337|Chase The Dream|F|1986|j333957|w25d28e90|
wd0bb0929|Winters' Love|F|1986|danzig|w82cfcd94|
wd1b8c724|Personable Lady|F|1986|||
wdc7dada6|アンデスレディー|F|1986|northerntaste|w52237b5d|
we2421105|Gay Apparel|F|1986|||
we2a7c4b8|ミスタイモア|F|1986|webc02da4|wcf27f569|
we7fa2621|コンキスタドールシエロ|M|1986|mrp|w01031461|
we86eba8a|ファーストアクト|F|1986|sadlers|we37ec9e4|
we899bd32|Scipio|F|1986|danzig|wd05c4c1b|
we9738091|Passing My Way|F|1986|||
we980cc2a|シルビアワン|F|1986|w107c9240|w2b009d15|
wec12652b|Yarn|F|1986|mrp|j405352|
wec567e6a|ドユーン|M|1986|j334047|w2a5ae76d|
wecd34578|トラップパス|F|1986|danzig|wfc323bdd|
wf002aa21|Fair to All|F|1986|||
wf056627a|Hay Patcher|F|1986|j335153|wb1254f5d|
wf1b6a82e|Rose Park|F|1986|w909a4916|w226fa352|
wf449205f|Polish Numbers|M|1986|danzig|w0d08a178|
wf645c34c|Imagining|F|1986|||
wf8843b5d|メジロモントレー|F|1986|w065a9ae0|w0d252d06|
wf9aabb68|スルーザドラゴン|M|1986|seattleslew|w4c39cae2|
wfa7ff14c|バルボネラ|F|1986|we43cb10a|w876960d5|
wfafa5f2c|キーフライヤー|F|1986|nijinsky|w4944d7aa|
wfedb26a6|Terpsichorist|F|1986|nijinsky|w8df840af|
w015686d1|Touch of Greatness|F|1987|w00190fd7|w0a6859f4|
w0221bc39|Aliata|F|1987|||
w052535e5|Chimes of Freedom|F|1987|wb156a86e|w388e171a|
w0aab10b7|コンパルシチー|F|1987|w032486a3|w5593ce69|
w0db7b867|インザウイングス|M|1987|sadlers|w1cde33c6|
w118035fa|ジルザル|M|1987|nureyev|w6f21793f|
w14bbb455|Tiy|F|1987|||
w1e377add|Precisely|F|1987|w3cdfe4bc|wa795928f|
w1e48d776|Fire the Groom|F|1987|j335274|wd8852035|
w1e66e84d|リシウス|M|1987|mrp|w089a3099|
w2489543e|Wild Applause|F|1987|ndancer|we9adc0ef|
w301963b0|ハッピーヒエン|F|1987|wecfed8b7|w775f7dfe|
w324cfb17|ウイニングベット|F|1987|w0b79a7dc|wfd9852d8|
w3e3abcf3|Efisio|M|1987|w4deea297|w60bada68|
w41a1269e|Dowager|F|1987|j335866|wb00d61f4|
w45cd746e|Sky Love|F|1987|nijinsky|w52a2fc9f|
w46869cdf|Bailjumper|M|1987|j334660|w931cc003|
w46cc9a78|マークオブディスティンクション|M|1987|w3bd3442c|w2ce873d5|
w4790960e|アサティス|M|1987|j336769|w5f641257|
w47bcd495|シャロン|F|1987|wd6439a03|w185f9a4d|
w49aba796|ロングバージン|F|1987|northerntaste|w1319d51c|
w4c4b8591|ミデオンルビー|F|1987|w18320473|w7e2bd406|
w4f851b35|Trempolino|M|1987|wdc464c3f|wa60e7f38|
w4fc3d372|Flying Melody|F|1987|||
w51c5dddb|キャサリーンパー|F|1987|j335664|w33176859|
w5c0666b5|バレークイーン|F|1987|sadlers|w6e970a54|
w607dd963|Up the Flagpole|F|1987|||
w640676ba|Mysteries|F|1987|||
w64238a1e|Mister Frisky|M|1987|waa459517|w7523687d|
w6493b2a6|Early Decision|F|1987|w47129e88|w2804f544|
w6756f6f1|Fearless Revival|F|1987|wab99e434|wf8bd1cc3|
w6a25332b|ダイナアクトレス|F|1987|northerntaste|wa2c9ab44|
w72eb5b77|Bayonne|F|1987|w5fb67924|w80b40ad7|
w76251204|Imperfect Circle|F|1987|j335664|w388e171a|
w771a7e0f|Kozana|F|1987|||
w7c0c1d35|イチヨシロマン|F|1987|w08d8b7b6|wa3ec1686|
w7e30b99a|ソヴィエトスター|M|1987|||
w852d6087|Honest and True|F|1987|||
w85307aac|Push A Button|F|1987|||
w85cd1169|プレザントコロニー|M|1987|j335990|wef32c0a7|
w87a2cc6e|Expressive Dance|F|1987|||
w8a4b9104|Blue Ankle|F|1987|||
w8aeed3e1|Shopping Wise|F|1987|||
w8f45f99b|Sue Warner|F|1987|forli|wb915ad21|
w927d1fc3|Air Distingue|F|1987|||
w9583f9e6|Mia Karina|F|1987|j334747|w0aca0b6a|
w98485cb3|Charming Lassie|F|1987|seattleslew|j404841|
w9e5c6ba3|Pato|F|1987|||
wa1008959|Aptostar|F|1987|||
wa1178650|ディアブロ|M|1987|w7b18fa1d|w4f30dc4f|
wa13430e3|Amelia Bearhart|F|1987|w7314710d|waa614d4e|
wa1bfeec4|Sous Entendu|F|1987|we43c07bd|w95897e23|
wa35b6cd8|Falling Star|F|1987|||
wa43ea8cb|マキャベリアン|M|1987|mrp|wdac21938|
wac90049c|Mulika|F|1987|w31592782|wf8eb681b|
waef00354|Mt. Livermore|M|1987|j335274|w2a8bf698|
wb1002c4e|ワージブ|M|1987|||ndancer
wb2ebb5ff|Danzig's Beauty|F|1987|danzig|w60e7c5bb|
wb946f8ef|Trevillari|F|1987|j335664|w9030bb06|
wbabfa426|Silken Doll|F|1987|waf7d10c3|wc416d3d2|
wbbf741bf|グレートクリスティーヌ|F|1987|danzig|w91fa7fd3|
wbe9053a3|Buzz My Bell|F|1987|j336070|wdbdffd99|
wc1d1b695|Kittihawk Miss|F|1987|||
wc24e4b0d|Pursuit of Love|M|1987|||
wcba9a443|Grace Note|F|1987|wda516385|w5eb18ac9|
wcbc38d61|Redowa|F|1987|||
wccd3e7c2|Country Romance|F|1987|halo|w712bd988|
wd2370595|Wavering Monarch|M|1987|||
wd2ddd67b|Breath Taking|F|1987|||
wd4e694d9|Piper Piper|F|1987|wbe239519|wf8a71caf|
wd72f1477|Liloy|M|1987|||
wdd7427f7|Island Kitty|F|1987|wf708760f|w439c4df7|
wde458feb|Rescousse|F|1987|||
we11089e0|Boubskaia|F|1987|w1e9e7fce|wbbc83397|
we2155c58|Dubbed In|F|1987|w36924289|wd760bc05|
we3efdc23|Nuryette|F|1987|nureyev|w9be8f784|
we440d6ae|ポーラーファルコン|M|1987|nureyev|wb3c757ad|
we771cbf9|Statistic|F|1987|mrp|w3ea5ca54|
we82fb3cd|インターシャルマン|F|1987|wb245c2a2|wd1ba2373|
we94c1081|Blushing Away|F|1987|j335274|wf281647d|
wea97da76|シルヴァーデピュティ|M|1987|deputy|wa4fa1c0f|
wee9238b7|Reluctant Guest|F|1987|we0f4432f|we3486a43|
wef15276a|Bahamian|F|1987|||
wf156aed2|Ladyago|F|1987|ndancer|w33a51091|
wf35a2eb0|ケイティーズファースト|F|1987|w2b383abc|wb6b473ee|
wfff6216a|Tabdea|F|1987|j336769|we7d3a4c4|
w018e64a9|Becky Be Good|F|1988|wc50ed4aa|wf29dcfaf|
w02064676|ロミタス|M|1988|w1e9e7fce|w356ef35f|
w028e4a5e|Silken Way|F|1988|w6d3d38d8|w15038e65|
w09eae01f|Fruhlingstag|F|1988|wd7a41958|w2ba205de|
w0ac30150|Flying Paster|M|1988|||
w0d3991e6|ツネノコトブキ|F|1988|w3f8fba92|we2d3f139|
w14158e4b|ピンクタートル|F|1988|||
w17686a27|Angelic Song|F|1988|halo|w1ab4cff4|
w183cdb4a|ケンマール|M|1988|||
w18a59a39|Miller's Lily|F|1988|w538bfff1|w61e85cd5|
w18e80682|Alkalde|M|1988|||
w1ba73002|Saviour|F|1988|w5f9cbb26|j392154|
w20678a00|Meadow Star|F|1988|||
w2195a72a|Rubiano|M|1988|fappiano|j404957|
w2709779c|On Air|F|1988|w63a216fb|wec624658|
w341f6a08|Narola|F|1988|w7d28e021|wdf91059c|
w3d96e729|カヤージ|M|1988|w1c65df7b|w368f914e|
w3e4c0c9b|Nice Assay|F|1988|w3479fa10|webc161e5|
w44ef43af|Bareilly|F|1988|lyphard|w34bcb10c|
w46b8712d|ウェルシュマフィン|F|1988|caerleon|w4852ddde|
w53187030|Grand Bonheur|F|1988|j335274|wa884b99d|
w5341c97d|Gladiolus|F|1988|||
w55bb979d|Common Grounds|M|1988|||
w57631337|ジョーユーチャリス|F|1988|j61253|wf3238493|
w5a23e5d3|Dancing Lt.|F|1988|wa38a5642|w6a9af53b|
w5cdfd538|ダジルミージョリエ|F|1988|wda75637d|w7d45789c|
w62e8492f|Charming Pan|F|1988|||
w655a13d6|What a Reality|F|1988|j334720|w43257272|
w67a24570|Undeniably|F|1988|j334720|w9171b71c|
w69e1aac0|Lara's Star|F|1988|forli|w78d5a3ef|
w6a7487fa|Crafty Example|F|1988|w24d49acc|w4c7c0f65|
w6d07df08|Key to the Kingdom|M|1988|||
w76acd8a0|Nice Tradition|F|1988|w92c35f79|w334792f8|
w7e1973db|セルカーク|M|1988|wdc464c3f|w6dd0ba13|
w889508c2|For Really|M|1988|wf35f2f76|w4a916d83|
w8ab8dd71|Lake Isle|F|1988|||
w9073e4e1|スキャン|M|1988|mrp|w55c21de0|
w92d79a17|Shahriza|F|1988|||
w954a5767|メジロライアン|M|1988|w63c3b791|wf8b4874b|
w95b02ea6|ディスクジョッキー|F|1988|wce5f7aaf|w2bd07cc5|
w9a549871|Pretty Reason|F|1988|||
w9bf451f3|Saite|F|1988|||
w9dbc3753|Our Michael|M|1988|||
w9f83be4f|ジーナロマンティカ|F|1988|w60e250d8|waeba3e13|
wa3c351b7|Queen Zetta|F|1988|||
wa6cca569|Shadea|F|1988|w8dd70358|w6f953072|
wa7b127f7|Twist a Star|F|1988|||
wa93550f5|She's the Tops|F|1988|wbaf719e3|w781f908f|
wabcae0e9|Damana|F|1988|||
wb3c27291|High River|F|1988|||
wbd48d400|Thirty Zip|F|1988|||
wbe9b9b03|Badge of Courage|F|1988|w8a38714f|w8e3585a1|
wc29a38ca|ケイシュウハーブ|F|1988|w583d2e45|wfc5bbbad|
wc2bfc44f|Aryenne|F|1988|||
wc2ecf097|Night At Sea|F|1988|wa4bf0076|w867328ba|
wc5fc2889|Right Word|F|1988|w9db4c042|w24227760|
wc61dd07f|Song of Norway|F|1988|w895241d2|w291dc120|
wc6aa2d50|Rising Writer|F|1988|w7d902eeb|w6c987699|
wc9bc8e87|Featherhill|F|1988|lyphard|w9a2b5f57|
wcc6da575|Infinite|F|1988|||
wcdc2b461|Bright Candles|F|1988|||
wd0b44d7a|マルジュ|M|1988|lasttycoon|w2545f607|
wd3e15194|Sports Post Lady|F|1988|w94ad81a1|wa0b4baec|
wd82e37e2|Homage|F|1988|w903b13aa|w774f4626|
wd864dcd6|Sown|F|1988|||
wdc83a6aa|Mandelauge|F|1988|w17ff9646|wb98e6c9c|
wde9f9e85|Gold Runner|F|1988|||
we0c03abb|Primal Force|F|1988|j335274|wfc3d79c0|
we4ba4803|Fairy Garden|F|1988|lyphard|w2661a307|
we5d376f6|Barbarika|F|1988|w7891cc78|w2710cf98|
we9b867be|ジェネラス|M|1988|caerleon|w3ae5770b|
we9cef58c|Misty Dancer|F|1988|||
wf0620dff|Desert Sun|M|1988|greendesert|w7399ad42|
wf84a205e|ステラマドリッド|F|1988|j336305|w8bee3344|
wf95081f7|Her Native|F|1988|||
wf9a23456|Sauceboat|F|1988|||
wfc68e58e|Snippets|M|1988|w561a0aba|wfdddbeab|
wfcddf725|Cheerful Note|F|1988|wf32aaa8b|w3ceba1f6|
wfd18848c|オペラハウス|M|1988|sadlers|w10c764ec|
wfe98b167|Giladah|F|1988|||
w0bdff140|Dane Image|F|1989|||
w1d04ccc0|ドクターデヴィアス|M|1989|j336322|w65608ad5|
w335c47e7|シャンハイ|M|1989|w31592782|w06d194e4|
w358f07a0|Loch Clair|F|1989|webe5df9f|burghclere|
w3bd16800|Laconia|F|1989|||
w3c3125fe|Cruising Height|F|1989|||
w3c4804ed|Ten Cents a Turn|F|1989|wab99e434|w8caed5a0|
w3c85a635|Love Connection|F|1989|w71be883e|w6522fdba|
w411279|ニシノフラワー|F|1989|w5f9cbb26|wbcdcba71|
w41aa91e9|Chipeta Springs|F|1989|j336305|w10bb6a34|
w47795e3d|ビューティーメイク|F|1989|wce5f7aaf|wfe301a88|
w48c7e71d|Soviet Sojourn|F|1989|w641e5723|wc9bbde43|
w48ca4441|Tour d'Or|M|1989|w6f4fc58e|w26b5daa9|
w4af3f1a5|アストライアー|F|1989|wce5f7aaf|w5e48f000|
w4cb48598|アシュモア|M|1989|||
w501b74b6|Lovlier Linda|F|1989|w128da17c|w0e814197|
w549b612e|Red Slippers|F|1989|nureyev|w29e7c539|
w57a58100|Bold Foil|F|1989|w364ced6a|w69421ea0|
w60f6a288|The Filly|F|1989|||
w68636013|Our Tina Marie|F|1989|nijinsky|w85b11e84|
w6efd5022|Anna of Saxony|F|1989|w4c2f2b0c|wb1c79855|
w6f12d096|Lady Bering|F|1989|w47129e88|w7664ca65|
w745ebc50|Top Table|F|1989|w356325c0|w8c66baba|
w79423bd9|Tejabo|M|1989|deputy|wb12cc5f4|
w7af09482|Lady of the Sea|F|1989|j334047|w56d76d3e|
w8216903b|インエクセス|M|1989|w0152ee01|we690df5b|
w8618e203|Deploy|M|1989|w356325c0|w471771c3|
w86f75483|Harbor Springs|F|1989|j336132|w6446d593|
w8999dc8f|ウイルムーン|F|1989|we2ddf9a0|wa2732fc9|
w8a71b14d|Deputed Testamony|M|1989|w7fa82819|w3fcfd637|
w8d022d90|ロイヤルジェリー|F|1989|w0a1c4496|w461315e2|
w93477292|デイジュール|M|1989|danzig|w12037f87|
w95494b07|Haiati|F|1989|||
w955a5c68|ジュピターガール|F|1989|wbe154118|w61f85ff5|
w9676f0af|スカーレットローズ|F|1989|northerntaste|j381167|
w981f1786|Shared Interest|F|1989|||
w9e786b91|リファールニース|F|1989|we2f6902c|w0df4ec19|
wa0d997a5|Gdansk's Honour|F|1989|danzig|w18fc3a4a|
wa451abcf|ナショナルフラッグ|F|1989|dictus|w1e7f13ff|
wa4b43ce9|General Meeting|M|1989|seattleslew|w6fc6acec|
wa61445cb|Dissemble|F|1989|j336322|w85d7e973|
wa7197fbd|オールフォーロンドン|F|1989|danzig|we1e88db2|
wa8ba4edb|Salt Lake|M|1989|deputy|w1e9f6b54|
wab34a4e3|パーフェクトポイント|F|1989|||
wac85efe9|Aurora|F|1989|danzig|w0def28c2|
wac8d99ec|Penny's Valentine|F|1989|stormcat|wf24e53b7|
wae14247e|Kaniz|F|1989|||
wae5d58da|Meadow Flyer|F|1989|w13445fda|w3608c001|
wb1864efb|Bound|F|1989|nijinsky|special|
wb23cc676|Unique Gal|F|1989|w2a60f5c8|w75138f52|
wb43e51a1|Meteor Stage|F|1989|j334503|wac00d7ff|
wb46cac3e|In Neon|F|1989|waa50ef22|wd7ea2476|
wb6becc29|River of Stars|F|1989|j335664|w2daad22a|
wb9800177|Jawaher|F|1989|dancingbrave|w62da55f2|
wba3aeaa1|Rascal Rascal|F|1989|waa50ef22|wfd7667f0|
wc53496bf|デヴィルヒズデュー|M|1989|w7b18fa1d|w212bce8f|
wc59d544a|コースライン|F|1989|||
wc97c0eeb|ダーケストスター|F|1989|j336839|w4c69fddc|
wc9cc8edc|Lido Isle|F|1989|wcbdd7cb8|w591ea290|
wcec62f86|ファーストクラス|F|1989|j61253|w69d681d3|
wd191d2c7|Just Pretty|F|1989|||
wd318d596|モーリストンベル|F|1989|we9ab5ddc|w0e0aebd8|
wd879c6a5|Maxencia|F|1989|||
wde1dde92|Salve|F|1989|||
we3e2854e|La Locandiera|F|1989|j335203|w3533f276|
we90606ae|Linamix|M|1989|||
wec554468|Agacerie|F|1989|w50fb6f9b|w941c4512|
wf13978a4|Heart of Joy|F|1989|w8939b37f|w92ad816b|
w01704837|Cherokee Run|M|1990|we02fa59f|w1edbf12c|
w01b249e8|Tricky Creek|M|1990|w3479fa10|w7b1af423|
w01e19b30|Darling Lady|F|1990|||
w07b53ff6|Elegant Air|M|1990|||
w0817f67f|Carmelized|F|1990|w2fde6dee|w8e250e79|
w098c7788|Angel Fever|F|1990|danzig|wea2ba215|
w0ad41265|Laurel Delight|F|1990|wc53b96da|w6b9562cc|
w0c1b45b7|トゥーソード|F|1990|j336924|w68bdfc25|
w0e81e944|Pulina|F|1990|||
w0ee25372|Actinella|F|1990|seattleslew|wdca8d9aa|
w15173102|ブリリアントベリー|F|1990|northerntaste|wa8ebe4bb|
w167785|ベガ|F|1990|tonybin|wc996e705|
w16839b8f|ヴァインゴールド|F|1990|mrp|w5a1c0e24|
w19273|ホクトベガ|F|1990|wd29fb1b8|w9553337b|
w1fc4dd0d|Morn of Song|F|1990|j335274|wbb2cd976|
w21db0aba|Vennila Cream|F|1990|w92200923|we99b7032|
w2380666c|Gilded Time|M|1990|wf72f91a0|w97dc685a|
w249ad59d|Sea Symphony|F|1990|||
w257d749e|My Darling One|F|1990|||
w25a6b096|アドマイヤマカディ|F|1990|northerntaste|wd2e42230|
w27671d13|コマンダーインチーフ|M|1990|dancingbrave|w471771c3|
w2d938ac6|ハリウッドワイルドキャット|F|1990|kriss|wffded146|
w32589d40|Cotehele House|F|1990|w782d8081|w60b028d7|
w36103746|カノープス|F|1990|wad780efc|wfc88486a|
w364d8582|サマーワイン|F|1990|tonybin|w3f8f8b16|
w38b722ef|Fioravanti|M|1990|||
w39337147|Coup De Genie|F|1990|mrp|wdac21938|
w3bd69bb8|エンドスウィープ|M|1990|wd26ec598|w6be28ae9|
w3e4f0e12|Floripedes|F|1990|wda516385|wba66601c|
w4019241d|Crystal Lady|F|1990|w6eb010e6|w92844954|
w427a7382|Foppy Dancer|F|1990|fappiano|wcc6685b7|
w42ab7b42|アンブロジン|F|1990|mrp|w1deae7e4|
w51f5577c|Amo|F|1990|||
w5765b8bd|エンスラーリングレイディ|F|1990|j336924|wa194cf40|
w58cd1c19|シーリング|F|1990|wb9cea11f|w2d2d4de9|
w5932ad87|Not For Love|M|1990|mrp|wd16ff0d9|
w60bec041|キョウワアリシバ|M|1990|w16195549|w4ef360bf|
w63083c03|アキスフォーラック|F|1990|||
w63553242|Macoumba|F|1990|mrp|w95ad216d|
w6473f161|Sweetest Lady|F|1990|w52fb690a|wc8be1e7e|
w695379c2|カーリーエンジェル|F|1990|j333822|dynacarle|
w69fe56b2|Adventurous Di|F|1990|wb156a86e|wf061d6a3|
w6eb0e691|Dance Image|F|1990|sadlers|w104aa69e|
w73421b3c|ミルカレント|F|1990|w2f8d7b33|w103c5300|
w75e74c78|ルアー|M|1990|danzig|wfbda884e|
w810c3aca|Alexandrie|F|1990|||
w821f4d03|Arctique Royale|F|1990|||
w822ec38a|ヘクタープロテクター|M|1990|w4ff88baf|w06d194e4|
w82f59b61|ウェディングブーケ|F|1990|wce5f7aaf|w6c424a17|
w87cd9694|Purity|F|1990|fappiano|w9e768cc7|
w8b103361|Blush with Pride|F|1990|j335274|j390753|
w8c560f22|ソニックレディ|F|1990|nureyev|w3a12b015|
w8ca31906|ユーワジョイナー|F|1990|we2ddf9a0|w6556450e|
w8e28b1c8|Tate Gallery|M|1990|||
w8f6bcad5|ファーガーズプロスペクト|F|1990|w14f2c830|w30d76318|
w9169aa02|サンライトブルボン|F|1990|w1c65df7b|w7269c082|
w9349c660|Bonita Francita|F|1990|w7b18fa1d|wa516ce1b|
w969609cc|フェアリードール|F|1990|nureyev|wf4f6706e|
w9b121fa8|テンビー|M|1990|caerleon|w519f7352|
wa04853c3|Seductive Smile|F|1990|silverhawk|wf8b78ce0|
wa3ddc66e|エビスマイ|F|1990|wcf799f55|w0477a10a|
wa3df5252|Bespoken|F|1990|w895241d2|wfda2646a|
wac65ec56|オーピーキャット|F|1990|stormcat|w479a659b|
wad0a3b5a|New Dandy|M|1990|||
wae9477b2|Barbs Dancer|F|1990|ndancer|wa874500f|
waf44a8ed|Country Queen|F|1990|||
wb0972f4b|Starushka|F|1990|webc02da4|w078ead4e|
wb3d23e0b|サンシャインフォーエヴァー|M|1990|roberto|wf9c23f98|
wb4f00acc|Whispered Secret|F|1990|secretariat|we27727f3|
wb6803a9b|モンズーン|M|1990|w3ecb0ae7|w5f97d968|
wc0c53cc5|Colorado Dancer|F|1990|w95b01ffa|w3315630e|
wc40a45ca|ローミンレイチェル|F|1990|w11e132ca|w39fba108|
wceca75a5|Impetuos Lady|F|1990|||
wcffdaa7a|Chellingoua|F|1990|wdc464c3f|w233e7740|
wd7c8818c|Candy Girl|F|1990|wb62bd932|w7f5699c8|
wd87d49a4|リアファン|M|1990|roberto|we0488ba2|
wdad20f97|ダンスチャーマー|F|1990|nureyev|wfe8fd485|
wdf782c53|Sharp Castar|F|1990|||
we012ad00|Apogee|F|1990|w356325c0|wb3a54db6|
we0a18460|ジョーンズギフト|F|1990|w43a4b1ba|j383652|
we9437611|ホワイトマズル|M|1990|dancingbrave|w13929a73|
wea392b20|Al Akbar|M|1990|wa16cb4f5|w6d4b2e18|
wf07701d1|マキャヴェリアン|M|1990|mrp|wdac21938|
wf2114d51|Great Majesty|F|1990|w69a78352|w2e696bcb|
w011cfeac|Allwaki|F|1991|miswaki|w599365f8|
w0aae74bd|Ocean Crest|M|1991|stormbird|w04748ed3|
w0b412e8d|Deputy's Mistress|F|1991|deputy|wde6b6ee1|
w0b8cb28e|Ride the Rails|M|1991|w892aaaac|wd2fa43d5|
w0bacb81d|Scrape|F|1991|mrp|w8b4f6bef|
w0c2043c3|Clever Bertie|F|1991|we7bdba7b|w31fe10e3|
w0da30f28|アワエンブレム|M|1991|mrp|w803053|
w0e81397e|カーネギー|M|1991|sadlers|w978040ae|
w10507dcb|Stellar Affair|F|1991|w6d4331d5|w2469c9db|
w1fc3a5f1|Notebook|M|1991|w8a38714f|w5a851267|
w1fe19d05|ラスティックベル|F|1991|mrp|w99fa5c12|
w22bdc23b|サニーモーニング|F|1991|w517545e4|w672f4c36|
w274871|ヒシアマゾン|F|1991|wad780efc|wb6b473ee|
w277a8251|Numeraria|F|1991|w87386d06|w00b3cd26|
w2f805fcd|Noise Enough|F|1991|w2a60f5c8|w8eefb4c8|
w34532acb|スターバレリーナ|F|1991|wa7f1e850|wa7be451e|
w3c96017c|Born Gold|F|1991|j335274|w2ca20e0e|
w401c81a6|Six Months Long|F|1991|||
w43a65071|Carson City|M|1991|mrp|w9ced604c|
w48616e3e|サスペンスクイーン|F|1991|w4ff88baf|w129fc0b3|
w4aaf16b5|ウェディングバンド|F|1991|w279d21f5|w3604b0a5|
w4c82cde7|Green Tune|M|1991|j335293|w245f8df5|
w4d2ae134|リヴァーガール|F|1991|wd9ef5e23|w5ef6f83e|
w59270fd7|Mari's Book|M|1991|||
w5a28b245|Sterling Pound|F|1991|wafc62124|w21c4e93d|
w5a83f340|Not Before Time|F|1991|w64f67862|wc66675cb|
w5c79c781|シスターミル|F|1991|||
w60457fde|マーチンミユキ|F|1991|maruzensky|wb762822c|
w62352413|シスターソノ|F|1991|w0622df39|w44e63871|
w62d11dae|Ridge Pool|F|1991|wcf8be947|wff289b74|
w67520039|Rafha|F|1991|w2b383abc|wfa03a3d0|
w69f43733|Sweet Blue|F|1991|w9de46411|w7157f88b|
w6fbf87ef|Mystic Goddess|F|1991|stormbird|wd26e52dd|
w757a6a0e|Poised to Pounce|F|1991|w0b0ddefb|w3d6d3fc7|
w7b794605|タイセイカグラ|F|1991|wf0cb2419|we97c7e0b|
w7c01c47a|ビューティークロス|F|1991|w4cfab987|wa336eb32|
w7c8f1f49|Klassy Kim|F|1991|w36924289|w7a322481|
w7d6dfa34|デヒア|M|1991|deputy|w8b22e4f0|
w81afe24d|Riviere|F|1991|w27ba870d|waea5138d|
w89aa8c0d|サクラローレル|M|1991|rainbowquest|w6eac35e1|
w92894190|Elaine's Honor|F|1991|w14f2c830|wc6290ffd|
w95754c74|Stellaria|F|1991|roberto|w240467dc|
w9b30e001|Rainbow Corner|M|1991|rainbowquest|we6cf4db6|
w9c0f1391|Sheer Ice|F|1991|w94ad174b|w7c12beee|
wa79a34f3|Chancey Squaw|F|1991|w14f2c830|w70e551ef|
wa7f344c7|クラシャトル|F|1991|w1615f5c0|wec37de08|
waefd0408|ニホンピロオリーブ|F|1991|wd9ef5e23|w66d6be3c|
wb0d60467|レインボーウッド|F|1991|rainbowquest|wd9130c20|
wb721d1e6|ホーリーブル|M|1991|w69a78352|w7731f334|
wb9cb924f|Sabria|F|1991|miswaki|wb5a1397b|
wbaef5372|ジョリーザザ|F|1991|alzao|w7d983ab2|
wbd60cc6f|ディスタントヴュー|M|1991|mrp|w58bf7be0|
wc73a9975|Forest Wildcat|M|1991|stormcat|w4f80f158|
wc7f8231e|Dynamis|F|1991|dancingbrave|wdae71592|
wc84f8889|Spinning Round|F|1991|w17ba6191|w194f6cc2|
wca174f3f|アラジ|M|1991|||
wcfecde3a|She's Tops|F|1991|w4e901395|w7cc6b123|
wd7cca150|La Affirmed|F|1991|we03990d0|w39823840|
wd99875e5|Circles of Gold|F|1991|w686bb2ae|w2f0b3845|
we5c75cf3|Wise Bride|F|1991|||
we751fcdb|シェリフズスター|M|1991|||
we8ec3fef|Steller Affair|F|1991|w6d4331d5|w2469c9db|
weeb8e197|Trithenia|F|1991|j344896|j433247|
wf0b772ff|Caraniya|F|1991|w19dd00fc|wfc06d90b|
wfa7b61db|アイドリームドアドリーム|F|1991|||
wfb9f4d0f|マライアズストーム|F|1991|wb995aa76|w793d4a50|
wfc6fb05a|Bashayer|F|1991|||
wffcd2931|The Prime Minister|M|1991|deputy|we73f926a|
w05be1efb|エミネントガール|F|1992|wa483d536|wac1949aa|
w0a57cad9|コンキスタドレス|F|1992|wafc62124|w78fcf30b|
w101bf243|Trick Trick|F|1992|w3479fa10|w9bd814dd|
w16e2b1e3|Sister Girl|F|1992|we7fa2621|we899bd32|
w19b17140|クイーンソネット|F|1992|northerntaste|wbe033c10|
w1d660fc7|フジャブ|F|1992|w4ff88baf|wd0bb0929|
w1efb2bb6|Gale Warning|F|1992|lasttycoon|we2421105|
w214779|ダンスパートナー|F|1992|sunday|we18adcab|
w35fe0f5a|セレナーズソング|F|1992|wb995aa76|wf645c34c|
w364709a0|フジキセキ|M|1992|sunday|w1999dc65|
w39877fcf|Myth|F|1992|w22572d15|wec12652b|
w3a8e3280|Octagonal|M|1992|w64f85cc9|w60b028d7|
w3dd5fa80|サンダーガルチ|M|1992|w3a405c59|w86df6a28|
w3e97f21d|Aerosilver|F|1992|j337275|wc830fc09|
w43b95bce|オナーアンドグローリー|M|1992|j337275|wf002aa21|
w473ce8a2|Katebyrne|F|1992|||
w4c2a119d|Alljazz|F|1992|w6eb010e6|wa7bd5e1f|
w4c7ed3bc|ブライトサンディー|F|1992|sunday|w3688f6b8|
w4d363e15|カーリング|F|1992|w2cae7f63|w5596c0e4|
w50074252|クラファストレディ|F|1992|wf9106f79|wbc76505f|
w52a5bee6|フランダース|F|1992|wafc62124|w6f5dac3b|
w54baffb0|Tempo|F|1992|j337432|wfedb26a6|
w58155af7|Sugar Nipper|F|1992|||
w59cdce4f|Charette|F|1992|w14f2c830|w0e9f1f91|
w5b411704|Chase It Down|F|1992|wf449205f|wcd4eb337|
w5d97d7df|Zarkana|F|1992|wec567e6a|w9fd15f2f|
w62efddb7|セプテンバーソング|F|1992|wce5f7aaf|w0dccd4cf|
w643cca07|アナバー|M|1992|danzig|wfa7ff14c|
w6bce5495|Raska|F|1992|wb995aa76|w96631558|
w6bdfe16c|Mr. Greeley|M|1992|j337432|wcb9ab832|
w6bf203ce|ウェディングダイヤ|F|1992|brianstime|w1c8242e6|
w6df3775f|Likeable Style|F|1992|nijinsky|wd1b8c724|
w714431f3|ペニカンプ|M|1992|wb9cea11f|wa00997cd|
w79e443ef|サンライトコール|F|1992|wf9aabb68|w5863ca45|
w7e002e89|メガミゲラン|F|1992|w22bc1a42|w5c103382|
w806c0574|ロゼカラー|F|1992|w356325c0|w93b3f165|
w84740395|Lucky Soph|F|1992|wab99e434|j395190|
w85c5aa9f|Sharp Point|F|1992|wa8fd2336|w262c07e2|
w8d0008e0|Dream Ticket|F|1992|danzig|w5db55a1c|
w8f363fdd|Darbyvail|F|1992|||
w90db6ab2|バーリ|M|1992|j335664|w812016a5|
w918afd26|セルティックスウィング|M|1992|w67ad6201|w3288cbef|
w92072058|サトルチェンジ|F|1992|w517545e4|j390957|
w9ca9abda|スマートストライク|M|1992|mrp|we27727f3|
w9cbb042b|Genial Jenny|F|1992|danehill|w1f47cf15|
wa29d75cc|Short Time|F|1992|w3479fa10|w55a6f0ed|
wac03616d|Barbicue Sauce|F|1992|||
wafeac8dc|シジェームサン|F|1992|w4abf02cd|w31cb55fc|
wb10c1002|ベストタイアップ|M|1992|w63c3b791|we2a7c4b8|
wb8683a6d|Satin Pointe|F|1992|sadlers|w1836a31c|
wb97d6f87|Turkoman|M|1992|||
wc0015125|ラングフール|M|1992|danzig|w49f4e889|
wc235ac03|Fantasy Girl|F|1992|wd0b44d7a|w630a8b9b|
wc50ead3a|ジュウジホウセキ|F|1992|maruzensky|wbeb0e6b7|
wc7116518|Stitching|F|1992|w4ab2869c|w8718b231|
wc71bc028|Blue Water|F|1992|wb9cea11f|w519f7352|
wcb60acc8|Lovin Touch|F|1992|wdd893761|w67977693|
wcbcda1cb|マヤノトップガン|M|1992|brianstime|w7f5d13bd|
wcd364b89|Dream Team|F|1992|w70acaae4|w7636b68c|
wcf54d40c|モガミヒメ|F|1992|w9418ec1a|we5610a2a|
wd03e7423|ブロードブラッシュ|M|1992|waa50ef22|wf056627a|
wd20fcf1c|Phone Chatter|F|1992|w854714ab|we9738091|
wd32fb397|フェアリーキング|M|1992|ndancer|fairybridge|
wd7d54181|Gift of the Night|F|1992|w1ade29a4|w7140ca11|
wdc98dae1|エルプラド|M|1992|sadlers|w363043c3|
wdf68e965|Afternoon Deelites|M|1992|wa8ef4f1a|w42207d3a|
we1c07ff9|ハヤベニコマチ|F|1992|sunday|wcbf7d8c7|
we5c25218|プレイン|F|1992|w9349960d|wa54d3ac5|
weae706e9|ティンバーカントリー|M|1992|w4ff88baf|w3315630e|
wed4f4f11|Penniless Heiress|F|1992|w7b585398|w2f141127|
wefffd648|Nappelon|F|1992|w1eedbf97|w57fa55b1|
wf845f9c7|Passing Mood|F|1992|||
wfaf693f4|Charnwood Forest|M|1992|w69ea4a05|w62179449|
wfe042189|ハッピートレイルズ|F|1992|w239a0609|w9971649c|
w07471254|Epitome|F|1993|w3cdfe4bc|w852d6087|
w0daa7eca|Matty G|M|1993|w4e901395|w1570a350|
w13ee767c|Christmas in Aiken|F|1993|we03990d0|w41a1269e|
w1761e0e2|Careless Kitten|F|1993|j334731|w439c4df7|
w1ad2d36d|Lust|F|1993|wc24e4b0d|w9e5c6ba3|
w1aeb921b|ヘネシー|M|1993|stormcat|wdd7427f7|
w1dbeba72|Runaway Spy|F|1993|waef00354|wde315eaf|
w26be5ce2|シルバージョイ|F|1993|wea97da76|w661da72e|
w2740d43e|ダンスインザダーク|M|1993|sunday|we18adcab|
w28cee262|Prospectors Delite|F|1993|mrp|w607dd963|
w2c126d38|Bright Tiara|F|1993|w14f2c830|w87a2cc6e|
w2f80fc4e|Freedom Cry|M|1993|w7e30b99a|wa35b6cd8|
w316a9ce9|Silken Cat|F|1993|stormcat|wbabfa426|
w3f3d0a3e|スペシャルジェイド|F|1993|w70acaae4|we771cbf9|
w4293ad4c|Majesty's Crown|F|1993|||
w4615b4c9|シングスピール|M|1993|w0db7b867|wbb2cd976|
w492e856f|Northern Afleet|M|1993|w4f1c42a4|we3efdc23|
w49df902c|Cara Rafaela|F|1993|w623e9e30|wbf676297|
w4da39e9a|Wave to the Queen|F|1993|wd2370595|w8a4b9104|
w54104e72|オールフォーゲラン|F|1993|w9349960d|w315c26e9|
w5644b229|Borodislew|F|1993|seattleslew|wd2ddd67b|
w59e6fd33|Hope|F|1993|dancingbrave|wef15276a|
w5c62d5c7|Believe It|M|1993|||
w62726022|Two Punch|M|1993|||
w708b9642|ヘップバーンシチー|F|1993|wb245c2a2|w0aab10b7|
w71d17b67|Tesao|F|1993|||
w72da39af|Storm Boot|M|1993|stormcat|w0221bc39|
w735baf4d|ソフトパイン|F|1993|w4ff88baf|wf156aed2|
w75a787d2|ロアー|M|1993|wd26ec598|w2489543e|
w75fb7f17|ラヴラヴィン|F|1993|||
w779fb4cc|キハク|F|1993|w4790960e|w324cfb17|
w77a807bd|Mercedes Miss|F|1993|||
w796ef6be|シンコウエルメス|F|1993|sadlers|w3ae5770b|
w843e6e83|デインヒルダンサー|M|1993|danehill|w1ec71399|
w86861e64|Not For Love|M|1993|mrp|wd16ff0d9|
w869eae6a|Kims Blues|F|1993|wf32aaa8b|w6493b2a6|
w86aa049f|ロイヤルアプローズ|M|1993|wb1002c4e|w4fc3d372|
w872cbdb0|Najecam|F|1993|w4f851b35|w8f45f99b|
w87707b1e|Redeem Herself|F|1993|w7bf3550e|wcbc38d61|
w87ff3c9d|Cappucino Bay|F|1993|w46869cdf|we2155c58|
w888ea102|フサイチコンコルド|M|1993|caerleon|w5c0666b5|
w8bb109cf|Mysterial|F|1993|j335203|w640676ba|
w8d95ef10|ナギサ|F|1993|w46cc9a78|w4c4b8591|
w8ee0f7ab|二キーヤ|F|1993|nureyev|wee9238b7|
w9c2237dc|Offshore Boom|F|1993|w1b4285fd|w85307aac|
wa0a0256a|ピヴォタル|M|1993|we440d6ae|w6756f6f1|
wa73090a9|タバサトウショウ|F|1993|dancingbrave|w77da488c|
wa9f6bf0f|チーフベアハート|M|1993|w14f2c830|wa13430e3|
wac071d48|Tee Key|F|1993|j344896|j433247|
wad7f61a1|Ocean Queen|F|1993|w118035fa|w9c43524d|
waee807d9|Princess Athena|F|1993|j336322|w8aeed3e1|
wb2d0b418|マストビーラヴド|F|1993|sunday|w26f30406|
wb32229cb|グレースアンドグローリー|F|1993|sadlers|wcba9a443|
wb6559d2e|Bridal Wreath|F|1993|||
wb6a8a262|Kasora|F|1993|w19dd00fc|w771a7e0f|
wba4445de|Magnificient Style|F|1993|silverhawk|w9583f9e6|
wba5f0cd2|Hesabull|M|1993|w368a0c9b|w0340093e|
wbca92ed6|スピニングワールド|M|1993|nureyev|w76251204|
wbfb3460d|バブルガムフェロー|M|1993|sunday|w1a9f7a87|
wc1a54aea|Amizette|F|1993|wd26ec598|j391703|
wc1bc7b0f|In Anticipation|F|1993|sadlers|wa1008959|
wc71f59b5|ステファーナ|F|1993|wce5f7aaf|wb67a87f4|
wc95c6109|ディストーテッドヒューマー|M|1993|wd26ec598|wb2ebb5ff|
wcbac3111|Vettori|M|1993|wa43ea8cb|w927d1fc3|
wcbe93034|Reloy|F|1993|wd72f1477|wde458feb|
wd4eb5540|ニキーヤ|F|1993|nureyev|wee9238b7|
wd4f1a0ad|ランニングヒロイン|F|1993|sunday|w6a25332b|
wd7eaed5c|Colonial Debut|F|1993|w85cd1169|wc1d1b695|
wdae24fa2|グラインドストーン|M|1993|unbridled|wbe9053a3|
wdc99b855|Steady Cat|F|1993|stormcat|wc9b3f6da|
wdedd4688|Media Nox|F|1993|w1e66e84d|w45cd746e|
we212c726|Baize|F|1993|w3e3abcf3|w72eb5b77|
we5ddfa71|Matcher|F|1993|||
we739cf96|Harlan|M|1993|stormcat|wccd3e7c2|
wf5d6c32d|ザミンダー|M|1993|j337432|j415580|
wfdf0f476|Ahpo Hel|F|1993|w15908556|w14bbb455|
wfe8d62ea|イルーシヴクオリティ|M|1993|j337432|w015686d1|
w0117d06c|Castle Eight|F|1994|w6d07df08|wf95081f7|
w0f7b2942|Ecliptical|M|1994|w50fb6f9b|wdf9f2f2f|
w139ba49b|オリミツキネン|F|1994|j333822|wd7bd732c|
w16f36a9e|Zetta Jet|F|1994|j336425|wa3c351b7|
w171530fa|トキオリアリティー|F|1994|w13445fda|w655a13d6|
w186bcce4|Felicita|F|1994|w2195a72a|w53187030|
w1afb524b|マークオブエスティーム|M|1994|w19dd00fc|wd82e37e2|
w1cba985d|Key Phrase|F|1994|w0ac30150|wd864dcd6|
w1ef0c963|グランドスラム|M|1994|j337432|wcdc2b461|
w200b077c|Lite a Star|F|1994|w9dbc3753|wa7b127f7|
w22ccd547|Surako|M|1994|||
w2614bfad|Cozzene's Angel|F|1994|wab99e434|w62e8492f|
w262158d5|ワイルドラッシュ|M|1994|wbbfac91e|wf1b6a82e|
w2e7ac5da|Sherriff's Deputy|F|1994|deputy|we5d376f6|
w2f51e2e1|Engaging|F|1994|wb156a86e|w6f5dac3b|
w30174|メジロドーベル|F|1994|w954a5767|w02b2a662|
w325c1fdb|リアリーライジング|F|1994|w889508c2|wc6aa2d50|
w350cda85|Island Race|F|1994|w55bb979d|w8ab8dd71|
w354fe993|Concerto|M|1994|w14f2c830|w67a24570|
w377428a6|ハイエストオナー|M|1994|w183cdb4a|wb3c27291|
w3bf1a8d6|ハシリ|F|1994|w3d96e729|w85d7e973|
w3f42f15d|Ascutney|F|1994|w52fb690a|wc5fc2889|
w403971|キョウエイマーチ|F|1994|dancingbrave|we82fb3cd|
w48be393c|ポインテッドパス|F|1994|w2b383abc|w028e4a5e|
w4a12e174|Mandellicht|F|1994|w1b4285fd|wdc83a6aa|
w4f037314|Martino Alonso|M|1994|wd0b44d7a|wfcddf725|
w55047658|クエストフォーフェイム|M|1994|rainbowquest|wc2bfc44f|
w59b72ac6|Harpia|F|1994|danzig|razyana|
w5add7ed7|Woodmans Girl|F|1994|w4ff88baf|w018e64a9|
w60827219|ラークホイッスル|F|1994|wea97da76|w2bab8e97|
w62429144|Refinement|F|1994|seattleslew|wf84a205e|
w64eff745|コンプトンプレイス|M|1994|w2182beff|wf313c6fd|
w6d0068e2|Gleam of Light|F|1994|danehill|wde9f9e85|
w72c6cb4d|Long Term|F|1994|wb156a86e|wcc6da575|
w8882a738|Strawberry Reason|F|1994|j120594|w9a549871|
w8b36f0f0|テイルオブザキャット|M|1994|stormcat|wec12652b|
w8cf794e6|Midnight Angel|F|1994|wa43ea8cb|wc2ecf097|
w8f4c7170|Patrona|F|1994|webe5df9f|w5341c97d|
w90766134|Elida|F|1994|wa8fd2336|w1ba73002|
w9204ead0|Starry Dreamer|F|1994|w2195a72a|w69e1aac0|
w928fc921|ケルトシャーン|F|1994|w85cd1169|wc9bc8e87|
w97381559|ヘバ|F|1994|nureyev|wa2f9e720|
w9a2a0a0e|Running Stag|M|1994|wab99e434|w09eae01f|
w9e751e08|Baby Zip|F|1994|j337275|wbd48d400|
wa29666f6|Nenuphar|F|1994|wa4bf0076|w341f6a08|
wa3977cfb|インティカブ|M|1994|j337563|w6a7487fa|
wa71eb1fe|Quiet Dance|F|1994|w623e9e30|we9cef58c|
wa7ecfa93|Guapa|F|1994|w95b01ffa|wf9a23456|
wa81a26f8|ボストンハーバー|M|1994|w4e901395|w86f75483|
wabdc1c46|セイントバラード|M|1994|halo|w1ab4cff4|
wad04139e|ピノシェット|F|1994|stormcat|w14158e4b|
wb4012ac4|Beautiful Moment|F|1994|w5570475e|w0f66b163|
wb746b4d1|More Silver|F|1994|silverhawk|w5a23e5d3|
wb9b29671|ダンスールファビュルー|F|1994|||
wc3f87292|パテントリークリア|F|1994|miswaki|wbe9b9b03|
wce597b51|Daltawa|F|1994|miswaki|wabcae0e9|
wd486f98b|Lustily|F|1994|kriss|w92d79a17|
wd8494ba3|オーサムアゲイン|M|1994|deputy|we0c03abb|
wd8c8747a|Scandinavia|F|1994|wfc68e58e|wc61dd07f|
wdaf692b0|タイキシャトル|M|1994|w7b18fa1d|w46b8712d|
we878daa9|マイネプリテンダー|F|1994|w64f85cc9|wfe98b167|
web5f207c|Salde|F|1994|w18e80682|w9bf451f3|
weee39396|グレイスルーマー|F|1994|tonybin|w95b02ea6|
wf5c94c12|プラデシュ|F|1994|we9b867be|w44ef43af|
wf6782294|ナイスレイズ|F|1994|stormcat|w76acd8a0|
wf8927c55|Monevassia|F|1994|mrp|miesque|
wff0a2017|キャタリナ|F|1994|stormcat|w7e97bfea|
w01dda025|モテック|F|1995|lasttycoon|w87061d06|
w05e76a70|アーチ|M|1995|kriss|wac85efe9|
w06881903|Haleakala|F|1995|w2b383abc|w95494b07|
w0776263c|ダイイシス|M|1995|wdc464c3f|wfdb7db2d|
w0fbe733e|Agami|F|1995|nureyev|wec554468|
w14673737|スプリングマンボ|F|1995|kingmambo|wfafa5f2c|
w150783|ファレノプシス|F|1995|brianstime|catequil|
w17ce9e24|ロンドンブリッジ|F|1995|w1d04ccc0|wa7197fbd|
w23913f26|アンフォイルド|F|1995|unbridled|w57a58100|
w2d079723|マーゴーン|F|1995|w93477292|wb4f00acc|
w2f026e64|ミラクルアドマイヤ|M|1995|tonybin|w5c0666b5|
w378e3244|ドラゴンマリーン|F|1995|wce5f7aaf|wab34a4e3|
w45f3b8f3|イクセプトフォーワンダ|F|1995|w79423bd9|wb23cc676|
w47adbd1a|マイネルラヴ|M|1995|wafc62124|wf13978a4|
w4a2e21df|Salvinaxia|F|1995|we90606ae|wde1dde92|
w4b365889|アビ|F|1995|w14f2c830|w0817f67f|
w4e7568cf|Fosca|F|1995|j336924|we3e2854e|
w4f3a88b8|Baranciaga|F|1995|wb9cea11f|wd879c6a5|
w4f7c31fe|アイルドフランス|F|1995|nureyev|wf84a205e|
w546d980d|Hurry Home Hillary|F|1995|w8a71b14d|w3c4804ed|
w54c61b53|マルカコマチ|F|1995|sunday|wa451abcf|
w597c463d|Vertigineux|F|1995|kriss|w7eb4d8dd|
w6add3cb2|アドマイヤサンデー|F|1995|sunday|w267939eb|
w6b694901|Old Trieste|M|1995|apindy|w501b74b6|
w6bb7653d|Misty Hour|F|1995|miswaki|w68636013|
w7070ad96|Zomaradah|F|1995|w8618e203|wb9800177|
w7dbfc240|コースダンサー|F|1995|nicedancer|wc59d544a|
w86ceca67|キャリアコレクション|F|1995|wa4b43ce9|wb6becc29|
w8cc9e078|More d'Amour|F|1995|w48ca4441|w3c85a635|
w8e2274be|アズサユミ|F|1995|sunday|wcec62f86|
w9105c14a|Liable|F|1995|wafc62124|wb1864efb|
w9250ea57|Anna Palariva|F|1995|caerleon|w6efd5022|
wa1afa1ac|Gold Away|M|1995|wc887c237|we94c1081|
wa7864840|メイショウアヤメ|F|1995|w9349960d|w8999dc8f|
wac0129bc|Solar Colony|F|1995|w85cd1169|wb43e51a1|
wb0baba72|Val d'Erica|F|1995|w4cb48598|w3bd16800|
wb2c4695a|Grechelle|F|1995|deputy|w20678a00|
wbdcf2edf|Alcando|F|1995|alzao|wae14247e|
wc64fdd5e|Bahr|F|1995|we9b867be|w7af09482|
wc8da61a9|スカーレットレディ|F|1995|sunday|w9676f0af|
wc960266d|Sweet Gold|F|1995|w2380666c|w6f247976|
wc96c58a2|プリンセスオリビア|F|1995|w1e66e84d|w6eb0e691|
wd3bc07d2|クリプティックラスカル|M|1995|w892aaaac|wba3aeaa1|
wdb044131|Isla Mujeres|F|1995|w24d49acc|wc9cc8edc|
wdbe6656d|Wells Fargo|F|1995|sadlers|w3c3125fe|
we6dfd7b8|Double Park|F|1995|w1e66e84d|wd191d2c7|
wf1458d69|ロイヤルアンセム|M|1995|wad780efc|wb46cac3e|
wf695f355|タイガーヒル|M|1995|danehill|w60f6a288|
wf699ed44|Forestry|M|1995|stormcat|w981f1786|
wfb519b53|アジュディケーティング|M|1995|danzig|w38bfc8df|
wfbeb18fd|インディアンチャーリー|M|1995|w8216903b|w48c7e71d|
w090ae88c|ハルーワソング|F|1996|nureyev|w1fc4dd0d|
w0cc35c61|Chaste|F|1996|wab99e434|w87cd9694|
w0e48d08e|Russian Snows|F|1996|sadlers|w821f4d03|
w0ef4655b|Slipstream Queen|F|1996|we7fa2621|waf44a8ed|
w170ab5bc|Silver Star|F|1996|j347622|j408139|
w279c4ce1|Suivez|F|1996|w38b722ef|w249ad59d|
w281f3130|ソプラニーノ|F|1996|wad780efc|w257d749e|
w290861|トゥザヴィクトリー|F|1996|sunday|w969609cc|
w2c4b51e2|Orpen|M|1996|w75e74c78|w9349c660|
w31bf9bfb|ローレルワルツ|F|1996|w439b728b|we4e66b31|
w328aae3c|Pulma|F|1996|wad0a3b5a|w0e81e944|
w34f2dc1a|Heat Is On|F|1996|wb3d23e0b|wae9477b2|
w3bd607f2|サウスヴィグラス|M|1996|w3bd69bb8|wc97c0eeb|
w3c053bd6|エンスラーリング|F|1996|w822ec38a|w5765b8bd|
w3c39c14e|Moonlight's Box|F|1996|nureyev|w39337147|
w3ef1dd34|ブラッシングプリンセス|F|1996|w24d49acc|w043a0610|
w4bd3ca5a|River Fairy|F|1996|w882f27e7|we4ba4803|
w4f7b957c|ダイシンシルビア|F|1996|w7d6dfa34|w8295f103|
w52d016a3|ドバイミレニアム|M|1996|wafc62124|wc0c53cc5|
w53e2b816|モンジュー|M|1996|sadlers|w3e4f0e12|
w5781f45c|Leslie's Lady|F|1996|w01b249e8|w4019241d|
w6abe7780|Out West|F|1996|j337432|wcffdaa7a|
w6dd0302d|タカノセクレタリー|F|1996|seattleslew|wb4fc13b6|
w7ebe2673|アドマイヤコジーン|M|1996|wab99e434|w25a6b096|
w81db00fb|ラヴロバリー|F|1996|w9349960d|w9d72bd28|
w838c7c11|ヒノデモンテローザ|F|1996|maruzensky|we980cc2a|
w875b752a|デアリングダンジグ|F|1996|danzig|wceca75a5|
w8ea251e8|メルロースウィート|F|1996|w822ec38a|w0e1a869b|
w97363a34|Rain Flower|F|1996|w2182beff|w65608ad5|
wa2e61797|ビハインドザマスク|F|1996|we9437611|w16839b8f|
wa362802a|コマンズ|M|1996|danehill|w32589d40|
wa39fe5d3|ダッシングブレード|M|1996|w07b53ff6|wdf782c53|
wa4dc1bb7|With Every Wish|F|1996|wd87d49a4|w51f5577c|
wa51cff64|Raspberry Eggcream|F|1996|w1d0d74cb|w21db0aba|
wa8a5edf4|Tasseled|F|1996|w8e28b1c8|w85307aac|
wb4446715|ニホンピロタイラ|F|1996|wad780efc|w73421b3c|
wb77a4880|キングズベスト|M|1996|kingmambo|allegretta|
wbdbaa419|レモンドロップキッド|M|1996|kingmambo|w98485cb3|
wc2a57cfd|Darling Dame|F|1996|lyphard|w01e19b30|
wc52239dd|ベターザンオナー|F|1996|deputy|w8b103361|
wd0162a01|ニホンピロローズ|F|1996|tonybin|w82f59b61|
wd2fc8b10|Prime Investor|F|1996|deputy|wb0972f4b|
wdfafb12b|マルカキャンディ|F|1996|sunday|w9f83be4f|
we47de73f|Poliglote|M|1996|sadlers|w810c3aca|
we5dd7b13|パープルホワイト|F|1996|w364709a0|w36103746|
we6b948fa|シンコウエンジェル|F|1996|w22572d15|w63083c03|
we6eb060b|オネストレディ|F|1996|seattleslew|w0c1b45b7|
we8f6152e|ブラックタキシード|M|1996|sunday|wac65ec56|
web635053|サンタムール|F|1996|danzig|w42ab7b42|
weffcabfb|Ensnare|F|1996|wafc62124|wecd34578|
wfaf5d5d6|Brandon's Ride|F|1996|w64238a1e|w806561f6|
wfc73eaa7|アドマイヤベガ|M|1996|sunday|w167785|
wfd5080b1|ソニンク|F|1996|wf07701d1|w8c560f22|
w0a7c53b6|Marsella|F|1997|w87386d06|w81afe24d|
w0c73d306|Goulash|F|1997|w59270fd7|we5c75cf3|
w13112fb9|アッミラーレ|M|1997|sunday|w5cdfd538|
w179f1934|インディスユニゾン|F|1997|sunday|w1fe19d05|
w2dcbfd36|フューチャハッピー|F|1997|danehill|w7b794605|
w38fce63d|オブザーヴァトリー|M|1997|wbd60cc6f|w95754c74|
w3a349fab|アイチェックユー|F|1997|miswaki|we0a18460|
w45593b28|ライズキッス|F|1997|w93477292|w1e9f6b54|
w49240847|Miss Seffens|F|1997|w7d6dfa34|w2f805fcd|
w4998e650|アグネスデジタル|M|1997|w24d49acc|wa79a34f3|
w4d196aef|Dream Supreme|F|1997|wafc62124|wc84f8889|
w546fd9a2|レギュラーメンバー|M|1997|w27671d13|w62352413|
w5713ded3|エヴリウィスパー|F|1997|northerntaste|wa8ebe4bb|
w5a1c2d1a|スターリングローズ|M|1997|w4f1c42a4|wc972e75c|
w5d748039|インヴィンシブルスピリット|M|1997|greendesert|w67520039|
w5f08dc7f|Special Dancer|F|1997|w95b01ffa|wf0b772ff|
w60399753|ベルモット|F|1997|sunday|w13f851c5|
w61706dc9|Caumshinaun|F|1997|w2182beff|w62d11dae|
w6555d9cb|Steel Band|F|1997|w43a65071|w4aaf16b5|
w6cf9c377|ディキシーユニオン|M|1997|w17ba6191|wcfecde3a|
w736e1253|Exchange Rate|M|1997|danzig|w5a28b245|
w79c7c031|プリサイスエンド|M|1997|w3bd69bb8|w1e377add|
w7beaa797|メディシアン|M|1997|wa43ea8cb|w6fbf87ef|
w7dc3fcf1|Beyond the Waves|F|1997|w0aae74bd|w3726e621|
w7e6ad0ff|Premiere Creation|F|1997|w4c82cde7|w011cfeac|
w8091d841|キョウエイフォルテ|F|1997|northerntaste|wa8ebe4bb|
w847a54dc|Sweet Minister|F|1997|wffcd2931|w69f43733|
w857a6ad5|リファールカンヌ|F|1997|danehill|w9e786b91|
w8c56e207|Whisperifyoudare|F|1997|j337563|w10507dcb|
w91256b96|ロッシーニ|M|1997|miswaki|w015686d1|
w91f99031|フレンドレイ|F|1997|danehill|w60457fde|
w975c6a1f|ロゼトウショウ|F|1997|sakurabakushin|j100258|
wa2187cdf|マリブムーン|M|1997|apindy|w63553242|
wa847d7cc|ジャイアンツコーズウェイ|M|1997|stormcat|wfb9f4d0f|
wac010879|Sabreon|F|1997|caerleon|wb9cb924f|
wb288e5db|エアデジャヴー|F|1997|northerntaste|wfa7b61db|
wb7399648|スウェプトオーヴァーボード|M|1997|w3bd69bb8|w9c0f1391|
wbe6d0fdd|バーンスタイン|M|1997|stormcat|wd7cca150|
wc783200d|Rahayeb|F|1997|wca174f3f|wfc6fb05a|
wc9cd57e5|Comical Cat|F|1997|we6645b54|w401c81a6|
wd144c5b9|Backatem|F|1997|w1fc3a5f1|w0b412e8d|
wdbc064f0|レディアップステージ|F|1997|alzao|wa93550f5|
wdf0a1245|Well Dressed|F|1997|w1fc3a5f1|weeb8e197|
we138a7a6|ハタノプリエ|F|1997|brianstime|we1c07ff9|
we2beb800|フサイチペガサス|M|1997|mrp|w098c7788|
we320dccc|クラキングオー|M|1997|we4c5a664|w50074252|
we338a930|セイウンスカイ|M|1997|we751fcdb|w5c79c781|
we473e2f7|レディバラード|F|1997|unbridled|w17686a27|
we5e527b0|グランパドドゥ|F|1997|w364709a0|w34532acb|
wef1e319b|オリジナルスピン|F|1997|wa43ea8cb|w5a83f340|
wef5c2d88|リアルナンバー|F|1997|w9b30e001|w277a8251|
wf994599a|Whisperifyyoudare|F|1997|j337563|we8ec3fef|
wfa3bb0e9|サブノアフロディア|F|1997|w364709a0|w22bdc23b|
w0149a481|Wild Vision|F|1998|wbbfac91e|w8e0fae40|
w0fe60d95|グリーンヒルコマチ|F|1998|w4f1c42a4|w0d3991e6|
w158bdf7b|スウィートインディ|F|1998|apindy|w58155af7|
w18551966|Pennegale|F|1998|w714431f3|w1efb2bb6|
w197408|ビリーヴ|F|1998|sunday|wbbf741bf|
w1d174456|Love Style|F|1998|mrp|w6df3775f|
w1d87c87a|ノッティングギャル|F|1998|w2740d43e|w6bf203ce|
w274981a0|Glia|F|1998|apindy|w39337147|
w2b04f5cc|Trusty Lady|F|1998|deputy|w7c8f1f49|
w2da25849|ジャングルポケット|M|1998|tonybin|wdad20f97|
w2f9f4bc2|ヨハネスブルグ|M|1998|w1aeb921b|w39877fcf|
w345550|テイエムオーシャン|F|1998|dancingbrave|w4d2ae134|
w381d5575|Still Secret|F|1998|w1aeb921b|w1dbeba72|
w3a0991c8|タッチゴールド|M|1998|deputy|wf845f9c7|
w3ef8ca58|メモリアルサマー|F|1998|sunday|w364d8582|
w3f9592de|Caressing|F|1998|w43b95bce|wcb60acc8|
w42bea428|Serena's Tune|F|1998|mrp|w35fe0f5a|
w4791a505|Orientate|M|1998|waef00354|wcd364b89|
w47faa4bb|Imagine|F|1998|sadlers|w3ae5770b|
w4a1f8949|Cat Chat|F|1998|stormcat|wd20fcf1c|
w4c147bf1|エルメスティアラ|F|1998|brianstime|w796ef6be|
w5e4a7018|Lonhro|M|1998|w3a8e3280|wa6cca569|
w6524fc9d|ハッピーパス|F|1998|sunday|wfe042189|
w65befed1|マイケイティーズ|F|1998|sunday|wf35a2eb0|
w6a3a1341|アルデバランII|M|1998|mrp|w052535e5|
w76890ec8|タバスコキャット|M|1998|stormcat|wac03616d|
w7d314173|グレイトサンライズ|F|1998|caerleon|wb32229cb|
w7e7d49be|タイムパラドックス|M|1998|brianstime|wbaef5372|
w7f8baef4|ストリートクライ|M|1998|wa43ea8cb|wa66aefba|
w8494e13c|Powder|F|1998|wd03e7423|w59cdce4f|
w88359e4f|マンハッタンカフェ|M|1998|sunday|w92072058|
w9036c0aa|スペランツァ|F|1998|sunday|w1d660fc7|
wa694fbb5|Ruby Park|F|1998|w2a60f5c8|w473ce8a2|
wade12b11|チャールストンハーバー|F|1998|wdae24fa2|wac8d99ec|
wb05f6864|Freud|M|1998|stormcat|wfb9f4d0f|
wb3f15ba0|Speirbhean|F|1998|danehill|w1ba73002|
wb9783fb0|ジーナフォンテン|F|1998|wb10c1002|w955a5c68|
wca912142|ファルブラヴ|M|1998|wd32fb397|wd7d54181|
wcb77219d|Executricker|F|1998|wdc98dae1|w101bf243|
wcb7df7d7|Turkish Tryst|F|1998|wb97d6f87|w8f363fdd|
wd5ab4931|ビッグテンビー|F|1998|w9b121fa8|wcf54d40c|
we09f38f7|シャンハイジェル|F|1998|w335c47e7|w8d022d90|
we54f0a7e|レディブロンド|F|1998|wafc62124|windinherhair|
we9590e02|スパイツタウン|M|1998|j337432|w316a9ce9|
wea7f8abf|オータムブリーズ|F|1998|weae706e9|w62efddb7|
wee1652f6|ローズバド|F|1998|sunday|w806c0574|
wf1710a68|マッチョウノ|M|1998|wb721d1e6|we0c03abb|
wf83a7f2c|Miss Caerleon|F|1998|caerleon|wb8683a6d|
wfa346a8e|Magic Mission|F|1998|wa43ea8cb|w8d0008e0|
w0070fd46|Danedrop|F|1999|danehill|wa8d7cd04|
w047ea053|ゴールドアリュール|M|1999|sunday|wd4eb5540|
w0ad63418|デュランダル|M|1999|sunday|w6815aaec|
w0f113738|Add|F|1999|wbe239519|w3ea5ca54|
w19c090bd|ウォーターエナン|F|1999|wa81a26f8|w0bacb81d|
w1a2891c4|Zarkasha|F|1999|w3d96e729|w5d97d7df|
w243e26b5|フォルクローレ|F|1999|w2740d43e|wdc7dada6|
w29f07dcb|Irresistible Jewel|F|1999|danehill|wc1bc7b0f|
w2c5fed1b|Catch the Queen|F|1999|miswaki|w4da39e9a|
w2ec339c3|アドマイヤドン|M|1999|weae706e9|w167785|
w33ec3e1f|Tempo West|F|1999|wb995aa76|w54baffb0|
w36837|ファインモーション|F|1999|danehill|w704ce280|
w3688ef1a|Take Charge Lady|F|1999|w7d6dfa34|w186bcce4|
w37b1274e|ケイムホーム|M|1999|j337432|w3e4c0c9b|
w385597a5|ヘイロンシン|F|1999|w60bec041|w301963b0|
w3aa245e5|マインシャフト|M|1999|apindy|w28cee262|
w3fe7991f|プロミストスパーク|F|1999|w364709a0|we5c25218|
w4668a584|Relish|F|1999|sadlers|wcbe93034|
w46909e49|Quite Honestly|F|1999|w5c62d5c7|w71d17b67|
w4af411c9|Zenda|F|1999|wf5d6c32d|w59e6fd33|
w53509a38|Canadian Frontier|M|1999|j337432|w5644b229|
w5d7af6a6|シマノタカラチャン|F|1999|w9349960d|wbbf741bf|
w6087c61f|Lady Diplomat|F|1999|wea97da76|w77a807bd|
w61c9d940|Smoke Glacken|M|1999|w62726022|w4293ad4c|
w671b0003|ローエングリン|M|1999|w4615b4c9|w4d363e15|
w68489c46|Freedom Herself|F|1999|w2f80fc4e|w87707b1e|
w6866d23d|Candy Ride|M|1999|w0b8cb28e|wd7c8818c|
w7977e3b8|ベストブート|F|1999|w72da39af|w2c126d38|
w7bea4ac8|General Jeanne|F|1999|w43b95bce|wfdf0f476|
w81573a80|Acclamation|M|1999|w86aa049f|waee807d9|
w83a4f405|ハイシャパラル|M|1999|sadlers|wb6a8a262|
w8aa3da48|アルペンローズ|F|1999|kriss|wc1a54aea|
w91d779ed|メダグリアドーロ|M|1999|wdc98dae1|w87ff3c9d|
w93ab873e|エミネントシチー|F|1999|brianstime|w708b9642|
w9e39a366|ウォーエンブレム|M|1999|w0da30f28|w6473f161|
wa73f4e02|Flamboyance|F|1999|w118035fa|wb6559d2e|
wa762ac2c|La Joconde|F|1999|wcbac3111|w1ad2d36d|
waa7754b0|エンパイアメーカー|M|1999|unbridled|w0c1b45b7|
wad324307|シビル|F|1999|wbbfac91e|w47bcd495|
wbb6b431c|Essence of Dubai|M|1999|pulpit|w07471254|
wc2af32cd|フレンチリヴィエラ|F|1999|frenchdeputy|w0ee25372|
wccc75cc3|Park Express|F|1999|j336322|we5ddfa71|
wcd6a87b8|マジックストーム|F|1999|stormcat|w427a7382|
wcf105a5a|ドバイデスティネーション|M|1999|kingmambo|w8bb109cf|
wd3f9cae0|テイクザケイク|F|1999|w9073e4e1|wa3ddc66e|
wd577757b|アドマイヤマックス|M|1999|sunday|w26f30406|
wd68e47dd|Hymn of the Dawn|F|1999|w854714ab|wd7eaed5c|
wdd1d10ec|キャットアリ|F|1999|stormcat|w1761e0e2|
wddec7078|Brigid|F|1999|w882f27e7|w75fb7f17|
we307c90d|Mayakovsky|M|1999|w0daa7eca|w636691e0|
we5297846|Bel Esprit|M|1999|wa8fd2336|wa3df5252|
we5cfc860|ハーランズホリデー|M|1999|we739cf96|w13ee767c|
wfb4da690|ロックオブジブラルタル|M|1999|danehill|w9c2237dc|
w144cfabb|Trevise|F|2000|w643cca07|wb946f8ef|
w176d692a|ダラカニ|M|2000|w19dd00fc|wce597b51|
w1eee592e|マンデラ|F|2000|w29e7c8df|w4a12e174|
w283ffd67|Honorine|F|2000|w1afb524b|wc71bc028|
w29ebb431|ゴーストザッパー|M|2000|wd8494ba3|w9e751e08|
w2b6a7479|フィバリッシュ|F|2000|tonybin|w97381559|
w329632fa|ポップコーンジャズ|F|2000|w2740d43e|weee39396|
w358187|ヘヴンリーロマンス|F|2000|sunday|we86eba8a|
w3a3ec4a3|オアシスドリーム|M|2000|greendesert|w59e6fd33|
w3c96711c|Starinthemeadow|F|2000|w13445fda|w200b077c|
w41460394|オールザウェイベイビー|F|2000|w1ef0c963|wd486f98b|
w4add54af|ロージズインメイ|M|2000|wc53496bf|w5d494569|
w4caa26cf|オブザーヴァント|F|2000|w4e901395|wc3f87292|
w4e29c6a9|セイントリアム|M|2000|wabdc1c46|wa71eb1fe|
w4e391585|スタチューオブリバティ|M|2000|stormcat|w98485cb3|
w53099|スティルインラブ|F|2000|sunday|w794ba567|
w61adaa64|タイセイエトワール|F|2000|tonybin|w3c053bd6|
w6d34efae|ビアンコ|F|2000|w69ea4a05|wf5c94c12|
w84051775|マイネヌーヴェル|F|2000|brianstime|we878daa9|
w84a1f702|Saldenehre|F|2000|w377428a6|web5f207c|
w84b45717|Exclusive Rosette|F|2000|w0f7b2942|w16f36a9e|
w8a960a33|Soldier Hollow|M|2000|w0db7b867|w350cda85|
w8d1e1f27|カフェピノコ|F|2000|w9349960d|wad04139e|
w8f04aaff|ソルティビッド|F|2000|wa8ba4edb|wd4e694d9|
w8f8f959a|Star of Goshen|F|2000|w52fb690a|w0117d06c|
w957b01f8|Yankee Gentleman|M|2000|stormcat|w1cba985d|
w9c9500a1|ピンクガーター|F|2000|w4f1c42a4|wac65ec56|
wad85fa3c|Reduced Sentence|F|2000|wd03e7423|w72c6cb4d|
wb0b4fbb3|Noverre|M|2000|wb995aa76|wb9b29671|
wb1aca058|ブライトサファイヤ|F|2000|w3dd5fa80|w56e11d14|
wb48cd137|ダンシリ|M|2000|danehill|w3bf1a8d6|
wb5e8f7eb|ゼンノロブロイ|M|2000|sunday|wc40a45ca|
wbe882217|Light Quest|F|2000|w55047658|w6d0068e2|
wbee2de30|Penang Pearl|F|2000|wb9cea11f|wa7ecfa93|
wd0ac234c|オレハマッテルゼ|M|2000|sunday|w695379c2|
wd173301d|ジョープシケ|F|2000|w888ea102|w57631337|
wd258e889|Behkara|F|2000|w2b383abc|wa2a01dde|
wd4c351bb|Mekko Hokte|F|2000|wb721d1e6|w3e97f21d|
wd8a41fba|Toccet|M|2000|wd8494ba3|w2614bfad|
wda8497f0|ネオユニヴァース|M|2000|sunday|w48be393c|
wde5559fb|ポッセ|M|2000|wea97da76|w6bce5495|
we79aa743|ヴィンディケーション|M|2000|seattleslew|w8882a738|
we7c8ee99|シャンソネット|F|2000|w1afb524b|wbb2cd976|
wec0b09ab|Marie Rheinberg|F|2000|w22ccd547|wb3c757ad|
wecc91726|Wildcat Heir|M|2000|wc73a9975|wed4f4f11|
wedecb98f|エクシードアンドエクセル|M|2000|danehill|w8f4c7170|
wfab37f2d|モアザンレディ|M|2000|w87386d06|w5add7ed7|
wfca04228|ルロワデザニモー|M|2000|wb62bd932|wa61445cb|
w0cadc218|Helsinge|F|2001|wf0620dff|wd8c8747a|
w0e7d1712|カストリア|F|2001|kingmambo|wb746b4d1|
w16b82ecc|アイファーペガサス|F|2001|w7d6dfa34|w4af3f1a5|
w191846|ダンスインザムード|F|2001|sunday|we18adcab|
w19fcc145|ステラアクトレス|F|2001|wfd18848c|w97befbb3|
w1d5bba09|アマノミツルギ|F|2001|wfb519b53|w7dbfc240|
w1dff65c9|メジロフランシス|F|2001|w0e81397e|wf8843b5d|
w279971|スイープトウショウ|F|2001|w3bd69bb8|wa73090a9|
w2e15fa54|グローバルピース|F|2001|sunday|w05be1efb|
w2f435ef5|レイズアンドコール|F|2001|sakurabakushin|wd318d596|
w31eed1fc|Lucky Pulpit|M|2001|pulpit|w84740395|
w34d0c201|Night Lagoon|F|2001|wd2a6289d|wa29666f6|
w393474|ウィジャボード|F|2001|capecross|weeb21c27|
w3c4145a8|Hveger|F|2001|danehill|wd99875e5|
w412558|アジュディミツオー|M|2001|wfb519b53|w139ba49b|
w41d665fd|マルターズヒート|F|2001|w6b694901|w34f2dc1a|
w4536ade6|メイショウボーラー|M|2001|wdaf692b0|wf6782294|
w4623f7fb|チリエージェ|F|2001|sakurabakushin|w7e002e89|
w5324873e|ハルーワスウィート|F|2001|wa43ea8cb|w090ae88c|
w5614625a|キタサンジュエリー|F|2001|sakurabakushin|w35efd0eb|
w5670db68|オメガスピリット|F|2001|wbca92ed6|w8f6bcad5|
w5af318ae|Dhelaal|F|2001|greendesert|w46f029f1|
w609d05dd|Viavigoni|F|2001|w1afb524b|wb0baba72|
w653385e1|バゴ|M|2001|wa483d536|w3c39c14e|
w69573a1e|バランセラ|F|2001|w29e7c8df|w4f3a88b8|
w6a0e34fb|Leopard Hunt|F|2001|w0776263c|wbdcf2edf|
w6d019012|マダムチェロキー|F|2001|w01704837|w23913f26|
w70ae371e|ニシノタカラヅカ|F|2001|sunday|wbcdcba71|
w7573948c|スズカマンボ|M|2001|sunday|w14673737|
w7c74cbb7|アコースティクス|F|2001|capecross|wfd5080b1|
w8fbb0c0f|Ecology|F|2001|unbridledssong|wa0d997a5|
wa1243946|ダイワメジャー|M|2001|sunday|scarletbouquet|
wa5aa9188|トーホウガイア|F|2001|unbridledssong|w0fbe733e|
wb21dd188|フォレストキティ|F|2001|wf699ed44|w06881903|
wb259ec08|Cactus Ridge|M|2001|w1aeb921b|we6dfd7b8|
wbc5483bb|リュヌドール|F|2001|w4c82cde7|w7ce6f4af|
wbeab2ac3|Carol's Amore|F|2001|w62726022|w6f12d096|
wc47c96ee|Steady Course|F|2001|w6b694901|wdc99b855|
wcc16ce5d|シルヴァースカヤ|F|2001|silverhawk|we11089e0|
wcc728dde|アメリカンポスト|M|2001|wb9cea11f|wdbe6656d|
wccdb00d8|ケリーズビューティ|F|2001|brianstime|w7c01c47a|
wd0d62e75|Via Milano|F|2001|w4615b4c9|w4a2e21df|
wd5024823|コパノニキータ|F|2001|weae706e9|wd0162a01|
wda1b6314|ビッグマリーン|F|2001|w364709a0|w378e3244|
wf19febfb|カンパニー|M|2001|w2f026e64|w15173102|
wf26b5ba0|アールデコ|F|2001|wdaf692b0|w59d52c36|
wf5ddce42|Lotta Kim|F|2001|w75a787d2|w869eae6a|
wf9cf772e|Saldentigerin|F|2001|wf695f355|web5f207c|
wfbf9ee2c|ダリシア|F|2001|w29e7c8df|wc7f8231e|
w011d44f3|ペニーホイッスル|F|2002|sunday|w60827219|
w05d82ccf|ラモンティ|M|2002|w4f037314|w4e7568cf|
w083df2e4|Woodland Dream|F|2002|wfaf693f4|wc235ac03|
w0f2c49ad|ドバウィ|M|2002|w52d016a3|w7070ad96|
w13b75740|ラシアンレヴォリューション|F|2002|w52d016a3|w0e48d08e|
w1867aa94|メイショウモモカ|F|2002|grasswonder|wa7864840|
w21370810|ニードルクラフト|F|2002|w1afb524b|w85c5aa9f|
w256811|ラインクラフト|F|2002|w3bd69bb8|wb2d0b418|
w311b50a1|オリーブブランチ|F|2002|wa43ea8cb|w281f3130|
w3381cf7b|Majestically|F|2002|j337432|wc2a57cfd|
w34017a6a|Bellamy Road|M|2002|w354fe993|w546d980d|
w42c251a5|Mirabilis|F|2002|wd87d49a4|wdedd4688|
w45e7b8ff|ウォーフロント|M|2002|danzig|w9204ead0|
w4651a78f|ミュージカルウェイ|F|2002|wa1afa1ac|wac90049c|
w4987fbee|ヴィートマルシェ|F|2002|frenchdeputy|w403971|
w4b9dfa4b|ラインレジーナ|F|2002|sakurabakushin|we6b948fa|
w4e7d8d3a|ニホンピロルピナス|F|2002|wfc73eaa7|wb4446715|
w5aa6a289|クリソプレーズ|F|2002|elcondor|w51c5dddb|
w5f8f11ca|リトルブレッシング|F|2002|wbfb3460d|w6815aaec|
w6f687a2c|コスモヴァレンチ|F|2002|w47adbd1a|w594b0fea|
w71f33e8d|Our Little Secret|F|2002|w91256b96|wd3e15194|
w79537450|モティヴェーター|M|2002|w53e2b816|w6abe7780|
w80073440|Sumora|F|2002|danehill|w97363a34|
w816708a1|リーグルメアリー|F|2002|wdf68e965|w325c1fdb|
w8f30d5e9|ネヴァーピリオド|F|2002|wdaf692b0|w2dcbfd36|
wa19506dd|Mapul Wells|F|2002|we47de73f|w328aae3c|
wa3906a20|Sichilla|F|2002|danehill|w0ef4655b|
wa8bb8fe8|キングストンガール|F|2002|wd03e7423|w69fe56b2|
waacb8523|Mille Lacs|F|2002|unbridled|wa4dc1bb7|
wab067321|フラワーアレイ|M|2002|wc95c6109|wc96c58a2|
waeadfca5|Soignee|F|2002|wa39fe5d3|w279c4ce1|
waffd8f68|Harlington|M|2002|unbridled|w35fe0f5a|
wb09708fa|ベストタッセルド|F|2002|wb77a4880|wa8a5edf4|
wb45925e5|ミスペンバリー|F|2002|w53e2b816|wc7116518|
wb76bd50b|Tizamazing|F|2002|j341817|j444579|
wb9e3cb3e|ステレオタイプ|F|2002|sunday|w34532acb|
wc47077e2|Vegas Showgirl|F|2002|wea392b20|wa7041dd4|
wc4e96f05|イスラコジーン|F|2002|wab99e434|wdb044131|
wca3ad0fc|ヴァーミリアン|M|2002|elcondor|wc8da61a9|
wd262b12a|シンハリーズ|F|2002|w4615b4c9|we212c726|
wd89e4482|チュウオーサーヤ|F|2002|wa1178650|w9169aa02|
we40f5803|ヴァーチュ|F|2002|wdaf692b0|web635053|
we791c3f4|デアリングハート|F|2002|sunday|w875b752a|
wed042522|ランニングボブキャッツ|F|2002|w9a2a0a0e|wd144c5b9|
wff1679ee|スターペスミツコ|F|2002|w0e81397e|w60457fde|
w0f7344da|モンヴェール|F|2003|frenchdeputy|w3f3d0a3e|
w1591058|ブルーメンブラット|F|2003|wfc73eaa7|wc6807a81|
w1608759|バンブーエール|M|2003|w4f1c42a4|wb0d60467|
w1f127369|ジョコンダII|F|2003|w91256b96|wa762ac2c|
w201ea115|パレスルーマー|F|2003|wf1458d69|w8c56e207|
w21d2a9c3|ソングオブウインド|M|2003|elcondor|w3ef8ca58|
w35885446|サンライトチーフ|F|2003|wa9f6bf0f|w79e443ef|
w3613507|ヘニーヒューズ|M|2003|w1aeb921b|wae5d58da|
w3694805|シニスターミニスター|M|2003|w6b694901|w847a54dc|
w370e0672|Serena's Cat|F|2003|stormcat|w42bea428|
w3789605|メトセラ|M|2003|bertolini|j444673|
w43f00c92|コスモチェーロ|F|2003|we2beb800|wd5c1c70d|
w4b764929|エアマグダラ|F|2003|sunday|wb288e5db|
w504982|キストゥヘヴン|F|2003|wfc73eaa7|w49aba796|
w504f9629|Nick's Nikita|F|2003|wa0a0256a|w92894190|
w551196|カワカミプリンセス|F|2003|kinghalo|w6dd0302d|
w67c9a0c4|シタール|F|2003|we2beb800|wf1b6a82e|
w6cf46e2e|ラフドゥード|F|2003|w4615b4c9|wc783200d|
w6d5c6f2c|クロノロジスト|F|2003|kurofune|w179f1934|
w6da79b93|フォルテピアノ|F|2003|frenchdeputy|w8091d841|
w6e5511ce|Goodbye Stranger|F|2003|wd03e7423|wd2fc8b10|
w85a0569e|アメーリア|F|2003|specialweek|wa2e61797|
w8d8532e8|Cat's Eye Witness|F|2003|wfe8d62ea|wc9cd57e5|
w978e7fba|ネオカラー|F|2003|kurofune|w8d95ef10|
w9abe75bd|ニシノミライ|F|2003|we338a930|w411279|
wa3e2e88c|Sunriver|M|2003|wabdc1c46|w0c73d306|
wa418d229|キンシャサノキセキ|M|2003|w364709a0|w928fc921|
wa6e950b1|ナスカ|F|2003|sunday|wdc7dada6|
wbd134551|ブリーボーンズ|F|2003|wba5f0cd2|w663d97ca|
wc1e4053f|ノボキッス|F|2003|frenchdeputy|w45593b28|
wc26bd210|アドマイヤムーン|M|2003|w3bd69bb8|w65befed1|
wc3d3963b|ジンジャーパンチ|F|2003|wd8494ba3|wefffd648|
wc466a318|ルミナスポイント|F|2003|tachyon|wfd5080b1|
wd65d9809|Accessories|F|2003|w4615b4c9|wb1c79855|
we098c64f|ラッシュライフ|F|2003|sakurabakushin|w91f99031|
we7a7980e|ユキノマーメイド|F|2003|specialweek|w48616e3e|
we89da06d|メジロルバート|F|2003|w954a5767|w87170|
weca53bcc|Bernardini|M|2003|apindy|w49df902c|
wedfae784|ソニックグルーヴ|F|2003|frenchdeputy|airgroove|
wf4542f2c|India|F|2003|w1aeb921b|w6bb7653d|
w03c050ef|メジロルーシュバー|F|2004|tachyon|w13cc1150|
w085fd92e|アンジェラスキッス|F|2004|j337432|w4bd3ca5a|
w103133b6|スキャットダディ|M|2004|w2f9f4bc2|w1d174456|
w1600079|ゼニヤッタ|F|2004|w7f8baef4|w597c463d|
w23d1c39b|Soothing Touch|F|2004|w3a0991c8|w274981a0|
w23ef5392|ブルーダヌーブ|F|2004|w90db6ab2|w796ef6be|
w30044229|プリモタイム|F|2004|brianstime|w779fb4cc|
w328c2575|キューティゴールド|F|2004|frenchdeputy|goldensash|
w4555838f|Steelin'|F|2004|w4791a505|w6555d9cb|
w4fe8b7b8|ハードスパン|M|2004|danzig|wcb7df7d7|
w56de569d|Concentric|F|2004|sadlers|we012ad00|
w698f3d49|エフテーストライク|F|2004|we8f6152e|w7c0c1d35|
w6dbd2420|ヤマカツマリリン|F|2004|grasswonder|w45f3b8f3|
w75615a96|Teofilo|M|2004|galileo|wb3f15ba0|
w77d2e495|ローレルゲレイロ|M|2004|kinghalo|wd5ab4931|
w8452ee37|カーリン|M|2004|w9ca9abda|w2e7ac5da|
w85ef845d|ラヴァリーノ|F|2004|unbridledssong|wa1bfeec4|
w8a70b824|Lucas Street|F|2004|wea97da76|wa694fbb5|
w9691dc5f|イチゴイチエ|F|2004|w88359e4f|w3a349fab|
w9e11c51a|アスクデピュティ|F|2004|frenchdeputy|w54c61b53|
wa1e22636|Miss Sultin|F|2004|w918afd26|wf83a7f2c|
wa35b4b71|フラーテイシャスミス|F|2004|w6bdfe16c|wa04853c3|
wa7e726db|キャットニップ|F|2004|w76890ec8|w158bdf7b|
wb2d62960|セクシーザムライ|F|2004|deputy|w8494e13c|
wb7f49f5e|コパノマルコリーニ|F|2004|wcbcda1cb|wc71f59b5|
wc035f4c5|アドマイヤオーラ|M|2004|tachyon|biwaheidi|
wc8cee5fb|アゲヒバリ|F|2004|kurofune|w290861|
wcd82edad|クリームオンリー|F|2004|w736e1253|wa51cff64|
wd3fe6d35|サンタテレジータ|F|2004|wbdbaa419|wc960266d|
wd77bea0d|ウィキウィキ|F|2004|frenchdeputy|wef5c2d88|
wd7e4e9ee|スクリーンヒーロー|M|2004|grasswonder|wd4f1a0ad|
we71ed1c2|スターアイル|F|2004|wfb4da690|w4f7c31fe|
wef549ce7|ウェーブクイーン|F|2004|w38995d07|wa3926c98|
wfbdef477|ファーストディフェンス|M|2004|unbridledssong|we6eb060b|
w01813663|ピラミマ|F|2005|unbridledssong|w86ceca67|
w0931461b|シヤボナ|F|2005|kingmambo|w4668a584|
w0d523384|イントゥミスチーフ|M|2005|we5cfc860|w5781f45c|
w1451601|ザルカヴァ|F|2005|wf5d6c32d|w1a2891c4|
w1579736|スマートファルコン|M|2005|w047ea053|wc29a38ca|
w1616166|ゴルディコヴァ|F|2005|w643cca07|w3c96017c|
w1768712|エスポワールシチー|M|2005|w047ea053|w93ab873e|
w1c59ebfe|インディアナギャル|F|2005|wa3977cfb|w9cbb042b|
w1d2826a1|シャドウシルエット|F|2005|symbolikriss|w8ca31906|
w2366b797|Glacken's Gal|F|2005|w61c9d940|w6087c61f|
w2482406|パイロ|M|2005|pulpit|w0149a481|
w2562390|シルポート|M|2005|we9437611|w9036c0aa|
w2998d2b1|Lizard Island|M|2005|w843e6e83|w0f113738|
w2bd1d1c1|タイタンクイーン|F|2005|j621100|weffcabfb|
w2f4e29b9|アクアリング|F|2005|w643cca07|w58cd1c19|
w3821621|マジェスティックウォリアー|M|2005|apindy|w4d196aef|
w47215a0f|ラルケット|F|2005|wca912142|w8e2274be|
w481095ae|サマーエタニティ|F|2005|w7ebe2673|w54104e72|
w5816ccc8|モエレメルシー|F|2005|w75c01c08|w4c7ed3bc|
w621989a4|アブラシオ|F|2005|grasswonder|wc50ead3a|
w71e83c4c|レイヴンズパス|M|2005|wfe8d62ea|w3f42f15d|
w79a138e5|ニューアプローチ|M|2005|galileo|wccc75cc3|
w80fcbac5|ゴスホークケン|M|2005|wbe6d0fdd|w41460394|
w8f7eb116|バトルプラン|M|2005|waa7754b0|w52a5bee6|
wa6a88dc1|ダークエンジェル|M|2005|w81573a80|w8cf794e6|
wb462c658|スペシャルディナー|F|2005|specialweek|w735baf4d|
wbbe7d842|ディープスカイ|M|2005|tachyon|w4b365889|
wc4afbab7|ローザブランカ|F|2005|kurofune|wee1652f6|
wcd3ea50c|リッスン|F|2005|sadlers|wddec7078|
wce6db9b7|ジオポンティ|M|2005|w8b36f0f0|w41aa91e9|
wd64d9340|Fleuron|F|2005|wbd60cc6f|wa73f4e02|
wd73538ad|Mad About You|F|2005|w2182beff|w29f07dcb|
wd8220141|ポーレン|F|2005|w2c4b51e2|w2709779c|
wd9bf0fb2|ドバイマジェスティ|F|2005|wbb6b431c|wf2114d51|
wdb537c90|Giggly|F|2005|wc95c6109|w0cc35c61|
wde1e68d1|サブノイナズマ|F|2005|w9418ec1a|wfa3bb0e9|
we3080404|カジノドライヴ|M|2005|w3aa245e5|wc52239dd|
we46bb235|ヒストリックスター|F|2005|wca912142|w167785|
we6e9603e|フレンチノワール|F|2005|frenchdeputy|we5dd7b13|
we86460e5|Honest Cause|F|2005|wa847d7cc|w46909e49|
wea086c80|マロトウショウ|F|2005|w262158d5|w975c6a1f|
wf142a7d7|ルヴァンクレール|F|2005|w843e6e83|w358f07a0|
wfb7cc0cd|マイグッドネス|F|2005|stormcat|w3f9592de|
w03c0cf49|ケイティローレル|F|2006|w89aa8c0d|w0963b17b|
w0b9178cd|ルアーヴル|M|2006|wb0b4fbb3|wec0b09ab|
w1589915|ロジユニヴァース|M|2006|wda8497f0|w7c74cbb7|
w1732138|ジョーカプチーノ|M|2006|w88359e4f|wd173301d|
w1767203|レイチェルアレクサンドラ|F|2006|w91d779ed|wf5ddce42|
w1785051|レッドディザイア|F|2006|w88359e4f|w7d314173|
w1afbd7a8|ダイシンモード|F|2006|w47adbd1a|w4f7b957c|
w2229975|トーセンジョーダン|M|2006|w2da25849|w5713ded3|
w2326749|ブラックキャビア|F|2006|we5297846|w0cadc218|
w26aab330|ランズエッジ|F|2006|w2740d43e|windinherhair|
w2b049572|ステージトリック|F|2006|wc95c6109|w2f51e2e1|
w2bd1903d|リトルプリンセスエマ|F|2006|w957b01f8|w84b45717|
w2db3ae76|Justwhistledixie|F|2006|w6cf9c377|w7bea4ac8|
w36478652|Love The Chase|F|2006|w86861e64|w5b411704|
w3675fa21|マエストラーレ|F|2006|wda8497f0|wea7f8abf|
w36b8d88c|ラドラーダ|F|2006|symbolikriss|we54f0a7e|
w3cd0a925|スタセリタ|F|2006|wb6803a9b|waeadfca5|
w4279961|グロリアスノア|M|2006|w79c7c031|w81db00fb|
w4319b583|ベネンシアドール|F|2006|kingkame|w969609cc|
w4af10705|サイトディーラー|F|2006|kingkame|w7977e3b8|
w651f199b|タガノレヴェントン|F|2006|kingkame|w2b6a7479|
w688635f3|Mary's Follies|F|2006|wfab37f2d|w2c5fed1b|
w734d83d0|マザーロシア|F|2006|we307c90d|w381d5575|
w9931508a|マトゥリアルカ|F|2006|wd3bc07d2|w1d5bba09|
w9af43353|ヴェルダ|F|2006|w38fce63d|w609d05dd|
wa82d107b|Bubbler|F|2006|wc95c6109|wb2c4695a|
wb619ede3|Jazzmane|F|2006|wd8a41fba|w4c2a119d|
wc51e9c00|キティ|F|2006|w492e856f|wb21dd188|
wc659c9cb|マルペンサ|F|2006|w2c4b51e2|w0a7c53b6|
wc9fe5b61|ブレイム|M|2006|w05e76a70|w9105c14a|
wd18c4529|ミルフィアタッチ|F|2006|kingkame|wafeac8dc|
wd7c49018|マネーキャントバイミーラヴ|F|2006|wa0a0256a|wac010879|
wdb7e54ff|Eastern Joy|F|2006|wcf105a5a|w549b612e|
wdbaf623c|ラヴズオンリーミー|F|2006|stormcat|wf8927c55|
wdcab0521|For Passion|F|2006|w5932ad87|wa29d75cc|
wdd404b39|パイオニアオブザナイル|M|2006|waa7754b0|w8f8f959a|
we8e123e2|ワイドサファイア|F|2006|tachyon|w19b17140|
wf85b69da|ハービンジャー|M|2006|wb48cd137|wbee2de30|
wffadc284|ホットチャチャ|F|2006|wb259ec08|wad85fa3c|
n2007100811|ミキノバンジョー|M|2007|grasswonder|waefd0408|
w041f2684|リリーオブザヴァレー|F|2007|galileo|w18551966|
w06578fd3|スプリングサンダー|F|2007|kurofune|w14673737|
w0c0ddbd2|ウィルパワー|F|2007|kingkame|w171530fa|
w0c307686|スキア|F|2007|w79537450|wbe882217|
w0db17c1d|チュウワブロッサム|F|2007|w0ad63418|wea7f8abf|
w167aed31|マイネテレジア|F|2007|w4add54af|w84051775|
w1955838|アパパネ|F|2007|kingkame|w8f04aaff|
w2077914|サンテミリオン|F|2007|wb5e8f7eb|w01dda025|
w2079081|マクフィ|M|2007|w0f2c49ad|w5af318ae|
w2086440|ルーラーシップ|M|2007|kingkame|airgroove|
w2125675|ケープブランコ|M|2007|galileo|w0ad41265|
w2233748|スノーフェアリー|F|2007|wa3977cfb|w083df2e4|
w2547608|ニホンピロアワーズ|M|2007|we9437611|w4e7d8d3a|
w2575024|ベーカバド|M|2007|capecross|wd258e889|
w2743191|ドリームバレンチノ|M|2007|w4add54af|w6f687a2c|
w2874203|アスカクリチャン|M|2007|w5a1c2d1a|w31bf9bfb|
w29f61c0a|スペシャルグルーヴ|F|2007|specialweek|wedfae784|
w3c019256|パドトロワ|M|2007|wb7399648|we5e527b0|
w3e800ea5|ヴィアメディチ|F|2007|w7beaa797|wd0d62e75|
w3fd7adcf|Bashful Bertie|F|2007|w623e9e30|w0c2043c3|
w4099795f|ヒルダズパッション|F|2007|w53509a38|wcb77219d|
w40b9d665|マキシムカフェ|F|2007|w88359e4f|w8d1e1f27|
w46cc1255|Maria Lee|F|2007|wfb4da690|w90766134|
w70af12d3|リリサイド|F|2007|wcc728dde|w18a59a39|
w7384f63f|ダノンシャンティ|M|2007|w364709a0|we7c8ee99|
w8885ccea|オメガフレグランス|F|2007|w047ea053|w47795e3d|
w98455dfe|アグネスワルツ|F|2007|wb5e8f7eb|w8ea251e8|
w9c68b57f|Anna Salai|F|2007|w0f2c49ad|w9250ea57|
w9da6d026|リトルジュン|F|2007|kurofune|wb09708fa|
wa0a0493d|So Sharp|F|2007|w4e29c6a9|w16e2b1e3|
wa9d20e97|ライツェント|F|2007|specialweek|wfd5080b1|
wad7e7163|シユーニ|M|2007|wa0a0256a|wa3906a20|
wb28801db|エーシンカリーナ|F|2007|w4998e650|wa8bb8fe8|
wc4bbbb36|マストバイアイテム|F|2007|w4f1c42a4|wda1b6314|
we4f507f3|Life Well Lived|F|2007|j621100|wdf0a1245|
we52ff7c1|Eltimaas|F|2007|w29ebb431|w872cbdb0|
wed0c827e|ナスケンアイリス|F|2007|frenchdeputy|w4caa26cf|
n2008100386|アイファーソング|M|2008|w21d2a9c3|w16b82ecc|
n2008104671|ウルトラカイザー|M|2008|w546fd9a2|w31bf9bfb|
w0875b3ea|Nahrain|F|2008|w7e1973db|wc64fdd5e|
w123fb9ab|ナサニエル|M|2008|galileo|wba4445de|
w14d0d244|クイーンオリーブ|F|2008|w88359e4f|w311b50a1|
w2143050|アヴェンチュラ|F|2008|w2da25849|w6add3cb2|
w2199214|トーセンレーヴ|M|2008|deep|biwaheidi|
w2237d529|ライラックスアンドレース|F|2008|wab067321|w62429144|
w2335803|ホエールキャプチャ|F|2008|kurofune|w2e15fa54|
w2368453|リアルインパクト|M|2008|deep|w171530fa|
w2416344|トーセンラー|M|2008|deep|wc96c58a2|
w2467991|デインドリーム|F|2008|w02064676|w0070fd46|
w2571221|アニマルキングダム|M|2008|wfca04228|wfbf9ee2c|
w2888448|ベルシャザール|M|2008|kingkame|wdfafb12b|
w33d0e0a3|スマートオーシャン|F|2008|w6bdfe16c|wad7f61a1|
w4062cd2f|ニシノヒナギク|F|2008|tachyon|w9abe75bd|
w42cb47ef|ダストアンドダイヤモンズ|F|2008|we79aa743|w3381cf7b|
w4486638|トビーズコーナー|M|2008|w34017a6a|wfaf5d5d6|
w4818405|ヘニーハウンド|M|2008|w3613507|wb4012ac4|
w546eafc5|マーゴットディド|F|2008|wedecb98f|w5f08dc7f|
w9ab0a343|ブリッツフィナーレ|F|2008|deep|w17ce9e24|
wac45bbf8|メイショウオウヒ|F|2008|w88359e4f|w8aa3da48|
wc42b5517|メジロツボネ|F|2008|wb7399648|we89da06d|
wc7d290c1|メーヴェ|F|2008|w79537450|w745ebc50|
wc81c2da4|Muravka|F|2008|w83a4f405|wfff6216a|
wc9691577|ダノンバラード|M|2008|deep|we473e2f7|
we3c362a3|エピックラヴ|F|2008|wb48cd137|w6a0e34fb|
wea8a93b0|ヘルメット|M|2008|wedecb98f|wd65d9809|
wf973d23c|Poseidon's Warrior|M|2008|we9590e02|w757a6a0e|
w1b1c3547|Starlet's Sister|F|2009|galileo|w7e6ad0ff|
w2552956|ヴィルシーナ|F|2009|deep|w5324873e|
w2554579|カレンブラックヒル|M|2009|wa1243946|wade12b11|
w2567989|トーセンホマレボシ|M|2009|deep|w5713ded3|
w2625654|ハタノヴァンクール|M|2009|kingkame|we138a7a6|
w2751773|ホッコータルマエ|M|2009|kingkame|w6d019012|
w2828802|ハクサンムーン|M|2009|wc26bd210|w4623f7fb|
w2870082|ジャスタウェイ|M|2009|heartscry|wad324307|
w2989315|ノヴェリスト|M|2009|wb6803a9b|w34d0c201|
w3084241|スピルバーグ|M|2009|deep|wc96c58a2|
w3253336|ストレイトガール|F|2009|w364709a0|w8f30d5e9|
w3821146|デクラレーションオブウォー|M|2009|w45e7b8ff|w33ec3e1f|
w3865234|ノーブルミッション|M|2009|galileo|kind|
w4411115|ポアゾンブラック|M|2009|w47adbd1a|w35885446|
w4447347|エキストラエンド|M|2009|deep|w4d363e15|
w5010722|パールシークレット|M|2009|w64eff745|w71f33e8d|
w6994caa4|ホシニイノリヲ|F|2009|symbolikriss|w0a57cad9|
w6de281b2|Indian Miss|F|2009|wfbeb18fd|w2366b797|
w75eacc69|ハナズゴール|F|2009|wd0ac234c|we09f38f7|
w7721f6d4|スピニングワイルドキャット|F|2009|w4fe8b7b8|w2d938ac6|
w8d062e76|Aghareed|F|2009|kingmambo|w6cf46e2e|
w9dbf0719|Unreachable|F|2009|wa847d7cc|w59b72ac6|
wa0d1cc90|アロマティコ|F|2009|kingkame|wa6e950b1|
wb41560b5|シナスタジア|F|2009|j337432|we86460e5|
wb982f14d|ケイティーズハート|F|2009|heartscry|wf35a2eb0|
wbdb13cb7|マスクオフ|F|2009|deep|wa2e61797|
wc210bb35|サロミナ|F|2009|w02064676|wf9cf772e|
wd5c8b15f|ウィーミスフランキー|F|2009|wa3e2e88c|w3c96711c|
wd772126d|My Every Wish|F|2009|wc0015125|waacb8523|
n2010100350|クラグオー|M|2010|we320dccc|wa7f344c7|
n2010101161|サイモンラムセス|M|2010|blacktide|wb7f49f5e|
w07cd7366|アステリックス|F|2010|wda8497f0|w4f7c31fe|
w1c466b7d|ファイノメナ|F|2010|galileo|w61706dc9|
w2668fbf6|Golden Flair|F|2010|w91d779ed|w1e48d776|
w2694336|ロゴタイプ|M|2010|w671b0003|wb9e3cb3e|
w2714262|エーシントップ|M|2010|w8b36f0f0|w8fbb0c0f|
w2759413|メイショウマンボ|F|2010|w7573948c|w1867aa94|
w2860033|トレヴ|F|2010|w79537450|w144cfabb|
w2937000|コパノリッキー|M|2010|w047ea053|wd5024823|
w3005432|インカンテーション|M|2010|w3694805|wef1e319b|
w3073149|ベストウォーリア|M|2010|w3821621|wa35b4b71|
w3091005|ラキシス|F|2010|deep|wcd6a87b8|
w34513baa|ドーンアプローチ|M|2010|w79a138e5|wd68e47dd|
w3513905|ダノンレジェンド|M|2010|wf1710a68|wfb7cc0cd|
w3725985|キタサンミカヅキ|M|2010|kinghalo|w5614625a|
w3852125|シャンハイボビー|M|2010|we5cfc860|w4555838f|
w4108238|パレスマリス|M|2010|w8452ee37|w201ea115|
w4113402|ウィルテイクチャージ|M|2010|unbridledssong|w3688ef1a|
w4314350|ソルテ|M|2010|w7e7d49be|w838c7c11|
w6e98cfe7|マラコスタムブラダ|F|2010|w2998d2b1|wa19506dd|
w992504c6|オクスボウ|M|2010|wd8494ba3|wb76bd50b|
wa7337fd6|ピクシーホロウ|F|2010|kinghalo|w4b9dfa4b|
wc7fa560b|テイコフトウショウ|F|2010|wdaf692b0|wea086c80|
wcb100124|プーカ|F|2010|kingkame|w011d44f3|
wd0f8b417|レッドファンタジア|F|2010|unbridledssong|w4a1f8949|
we4573f2c|スペクトロライト|F|2010|deep|w69573a1e|
wf2d878fa|サンブルエミューズ|F|2010|wa1243946|w4987fbee|
wfbc32874|スノーパイン|F|2010|w176d692a|w796ef6be|
n2011101909|ダイシンサンダー|M|2011|wc26bd210|w9691dc5f|
n2011104010|バンドワゴン|M|2011|we9437611|w01813663|
n2011105914|サングラス|M|2011|w4e391585|w1d87c87a|
n2011106394|ショウナンバッハ|M|2011|staygold|sugarheart|
w01c8b0c8|シーフロント|F|2011|w0b9178cd|w68489c46|
w164ccb6e|デアリングバード|F|2011|kingkame|we791c3f4|
w185439da|White Pants Night|F|2011|we9590e02|w8cc9e078|
w2836714|ハープスター|F|2011|deep|we46bb235|
w2896676|アジアエクスプレス|M|2011|w3613507|wed042522|
w2937889|イスラボニータ|M|2011|w364709a0|wc4e96f05|
w2939572|ミッキーアイル|M|2011|deep|we71ed1c2|
w2947623|ハッピースプリント|M|2011|w13112fb9|w2d079723|
w2993880|ワンアンドオンリー|M|2011|heartscry|we40f5803|
w2995986|ヌーヴォレコルト|F|2011|heartscry|w5670db68|
w3003175|カリフォルニアクローム|M|2011|w31eed1fc|w36478652|
w3076369|ショウナンパンドラ|F|2011|deep|w328c2575|
w3080283|トーホウジャッカル|M|2011|specialweek|wa5aa9188|
w3086909|エイシンヒカリ|M|2011|deep|wff0a2017|
w3253326|モーリス|M|2011|wd7e4e9ee|w1dff65c9|
w3315683|マリアライト|F|2011|deep|w5aa6a289|
w3338283|ゴールドアクター|M|2011|wd7e4e9ee|w385597a5|
w3394780|ビッグアーサー|M|2011|sakurabakushin|w0931461b|
w3401562|オジュウチョウサン|M|2011|staygold|w1d2826a1|
w3496776|レッドファルクス|M|2011|wb7399648|w60399753|
w3698205|ニシケンモノノフ|M|2011|w4536ade6|w0fe60d95|
w3783135|アルバート|M|2011|w2ec339c3|w243e26b5|
w3798893|ウィンクス|F|2011|w7f8baef4|wc47077e2|
w3949590|ニューイヤーズデイ|M|2011|w7f8baef4|w2db3ae76|
w3997379|ネロ|M|2011|w2f9f4bc2|w70ae371e|
w5175831|オナーコード|M|2011|apindy|w370e0672|
w5d1f5757|インナーアージ|F|2011|deep|w4651a78f|
w69124098|Funfair|F|2011|wfab37f2d|wd64d9340|
w9389baca|ノーネイネヴァー|M|2011|w103133b6|w8d8532e8|
wa70dfee8|アスコルティ|F|2011|w843e6e83|wcd3ea50c|
wd89b20d4|アップライジング|F|2011|wa362802a|w13b75740|
wd89bc994|Bird Flown|F|2011|w3a3ec4a3|w170ab5bc|
we1d1ebbe|Ascending Angel|F|2011|pulpit|wac0129bc|
we5819f7d|Calm Water|F|2011|waa7754b0|w23d1c39b|
we699f6af|キングマン|M|2011|w5d748039|w4af411c9|
wf6e5374c|オーマイベイビー|F|2011|deep|w41460394|
wfcfec7a9|ルミナスパレード|F|2011|symbolikriss|wc466a318|
wfd81ce8f|ウェイヴェルアベニュー|F|2011|waffd8f68|w8a70b824|
n2012100518|ダイシンバルカン|M|2012|sakurabakushin|w1afbd7a8|
n2012101510|コスモジョイジョイ|M|2012|w2da25849|w26be5ce2|
n2012103382|マイネルジャスト|M|2012|tapit|wbd134551|
n2012103988|ソールインパクト|M|2012|deep|wcd82edad|
n2012104777|ジュンツバサ|M|2012|staygold|w9c9500a1|
n2012104995|フラットライナーズ|M|2012|w3694805|wf26b5ba0|
n2012105586|ダノングッド|M|2012|wfe8d62ea|wfb7cc0cd|
n2012106358|コパノチャーリー|M|2012|w4998e650|wd5024823|
n2012110078|ルックスザットキル|M|2012|wecc91726|wbeab2ac3|
n2012110100|ゴールデンバローズ|M|2012|tapit|w734d83d0|
w1199ad07|Miss Always Ready|F|2012|wfab37f2d|w49240847|
w3228741|アメリカンファラオ|M|2012|wdd404b39|w2bd1903d|
w3253318|ミッキークイーン|F|2012|deep|w4651a78f|
w3344945|ヤマカツエース|M|2012|kingkame|w6dbd2420|
w3365469|サトノクラウン|M|2012|wd0b44d7a|w1f127369|
w3372716|モーニン|M|2012|w3613507|wdb537c90|
w3391974|リアルスティール|M|2012|deep|wdbaf623c|
w3517984|クイーンズリング|F|2012|w88359e4f|w2f4e29b9|
w3553930|オールブラッシュ|M|2012|w9e39a366|w3ef1dd34|
w3629429|ハイランドリール|M|2012|galileo|w3c4145a8|
w3845963|アレスバローズ|M|2012|deep|w61adaa64|
w3895594|グレーターロンドン|M|2012|deep|w17ce9e24|
w3997456|グァンチャーレ|M|2012|wd7e4e9ee|wd89e4482|
w4029086|マルターズアポジー|M|2012|w80fcbac5|w41d665fd|
w4029303|ブルドッグボス|M|2012|wa1243946|w857a6ad5|
w4227141|タガノエスプレッソ|M|2012|blacktide|w651f199b|
w4232194|ミュゼスルタン|M|2012|kingkame|w9e11c51a|
w4331241|ノボバカラ|M|2012|wc035f4c5|wc1e4053f|
w4709604|カフジテイク|M|2012|w79c7c031|wd3f9cae0|
w5067440|テーオーヘリオス|M|2012|we2beb800|w816708a1|
wc6e80380|フラッフ|F|2012|galileo|w80073440|
wcba47a97|ラーニー|F|2012|heartscry|w67c9a0c4|
wd0a83d54|ロカ|F|2012|wf85b69da|w26aab330|
we2761440|エアルーティーン|F|2012|wf85b69da|w4b764929|
n2013102454|エイシンニシパ|M|2013|w262158d5|wb28801db|
n2013105464|レガーロ|M|2013|weca53bcc|wd3fe6d35|
n2013110008|リッチーリッチー|M|2013|w75615a96|w504f9629|
w3338761|リオンディーズ|M|2013|kingkame|cesario|
w3349166|サウンドスカイ|M|2013|wbbe7d842|w085fd92e|
w3360075|サトノダイヤモンド|M|2013|deep|wc659c9cb|
w3363980|スマートオーディン|M|2013|w7384f63f|wdbc064f0|
w3377163|マカヒキ|M|2013|deep|wd77bea0d|
w3403360|ディーマジェスティ|M|2013|deep|w4c147bf1|
w3424675|シンハライト|F|2013|deep|wd262b12a|
w3502831|ヴィブロス|F|2013|deep|w5324873e|
w3547388|ミッキーロケット|M|2013|kingkame|wd7c49018|
w3561727|ゴールドドリーム|M|2013|w047ea053|w0f7344da|
w3575799|セイウンコウセイ|M|2013|wc26bd210|w4caa26cf|
w3593142|シュウジ|M|2013|wa418d229|w0e7d1712|
w3617132|ケイティブレイブ|M|2013|wd577757b|w03c0cf49|
w3767463|ファインニードル|M|2013|wc26bd210|w21370810|
w3783246|シルバーステート|M|2013|deep|wcc16ce5d|
w3789779|ドレフォン|M|2013|wce6db9b7|we52ff7c1|
w3791030|ヴァンキッシュラン|M|2013|deep|w041f2684|
w3794466|マインドユアビスケッツ|M|2013|wde5559fb|wb619ede3|
w3821372|アメリカンペイトリオット|M|2013|w45e7b8ff|we4f507f3|
w3881702|タリスマニック|M|2013|w91d779ed|wfa346a8e|
w3883154|ビーチパトロール|M|2013|wbdbaa419|w3fd7adcf|
w4204511|ウインテンダネス|M|2013|wf19febfb|w5816ccc8|
w4508709|エンパイアペガサス|M|2013|waa7754b0|w2b049572|
w5173249|シャープアステカ|M|2013|wb05f6864|wa0a0493d|
w615652b3|Arrogate|M|2013|unbridledssong|wa82d107b|
w6fa464ce|サザンスターズ|F|2013|w9ca9abda|w3cd0a925|
w7ddc0bdd|チェッキーノ|F|2013|kingkame|w6524fc9d|
w9056055f|エターナルブーケ|F|2013|w88359e4f|wdd1d10ec|
wadb180e3|ヒーリング|F|2013|w8f7eb116|wa7e726db|
wb3a368fb|Honorina|F|2013|seathestars|w283ffd67|
weeeab4a6|セリエンホルデ|F|2013|w8a960a33|w84a1f702|
n000a0143b4|マスタリー|M|2014|w6866d23d|wc47c96ee|
n2014102630|リコーソッピース|M|2014|w047ea053|w5d7af6a6|
n2014103547|スマートダンディー|M|2014|waa7754b0|w33d0e0a3|
n2014104010|ウォータービルド|M|2014|deep|w19c090bd|
n2014104563|アイファーイチオー|M|2014|w3694805|w16b82ecc|
n2014104831|スイーズドリームス|M|2014|deep|w279971|
n2014106006|ミラアイトーン|M|2014|w5e4a7018|w2bd1d1c1|
w09af725b|ブルークランズ|F|2014|w2086440|w26aab330|
w3513995|ソウルスターリング|F|2014|frankel|w3cd0a925|
w3531249|リスグラシュー|F|2014|heartscry|w70af12d3|
w3536863|レイデオロ|M|2014|kingkame|w36b8d88c|
w3575738|アルアイン|M|2014|deep|wd9bf0fb2|
w3594590|アエロリット|F|2014|kurofune|w07cd7366|
w3609517|エネイブル|F|2014|w123fb9ab|w56de569d|
w3622915|ヒガシウィルウィン|M|2014|w3bd607f2|w30044229|
w3630904|エピカリス|M|2014|w047ea053|wff1679ee|
w3690348|ディアドラ|F|2014|wf85b69da|wa9d20e97|
w3693306|キセキ|M|2014|w2086440|w9ab0a343|
w3701935|モズカッチャン|F|2014|wf85b69da|w4af10705|
w3771316|スワーヴリチャード|M|2014|heartscry|w01813663|
w3773555|サンダースノー|M|2014|wea8a93b0|wdb7e54ff|
w3786474|ウインブライト|M|2014|staygold|w481095ae|
w3786639|ヨシダ|M|2014|heartscry|w4099795f|
w3798181|モズアスコット|M|2014|frankel|wf4542f2c|
w3823411|モンドキャンノ|M|2014|wa418d229|w2f435ef5|
w3894373|インティ|M|2014|w37b1274e|wc51e9c00|
w3946395|サンライズソア|M|2014|symbolikriss|w85a0569e|
w3954182|サンライズノヴァ|M|2014|w047ea053|wb1aca058|
w3968609|カラヴァッジオ|M|2014|w103133b6|wd4c351bb|
w3985995|ブリックスアンドモルタル|M|2014|wa847d7cc|w7dc3fcf1|
w3986130|カデナ|M|2014|deep|wc2af32cd|
w4039533|ベンバトル|M|2014|w0f2c49ad|w0875b3ea|
w4242409|サブノジュニア|M|2014|w3bd607f2|wde1e68d1|
w5173568|マクマホン|M|2014|w05d82ccf|wa1e22636|
wb1d82f96|パルティトゥーラ|F|2014|w88359e4f|w6da79b93|
n2015100887|ダブルシャープ|M|2015|w2575024|w03c050ef|
n2015103366|ミッキーマインド|M|2015|deep|wfb7cc0cd|
n2015106465|コパノジャッキー|M|2015|w047ea053|wd5024823|
n2015110047|タニノフランケル|M|2015|frankel|vodka|
w3687978|ダノンプレミアム|M|2015|deep|w1c59ebfe|
w3695529|ラッキーライラック|F|2015|orfevre|w2237d529|
w3715689|ルヴァンスレーヴ|M|2015|symbolikriss|w3675fa21|
w3784064|タワーオブロンドン|M|2015|w71e83c4c|wfbc32874|
w3784831|キタノコマンドール|M|2015|deep|w4319b583|
w3784906|ステルヴィオ|M|2015|kanaloa|w47215a0f|
w3852287|ノームコア|F|2015|wf85b69da|w6d5c6f2c|
w3856737|フィエールマン|M|2015|deep|wbc5483bb|
w3856839|エタリオウ|M|2015|staygold|wffadc284|
w3885159|オメガパフューム|M|2015|wb7399648|w8885ccea|
w3888905|ダノンスマッシュ|M|2015|kanaloa|w7721f6d4|
w3900298|パクスアメリカーナ|M|2015|kurofune|w2e15fa54|
w3900412|インディチャンプ|M|2015|staygold|w0c0ddbd2|
w3902737|グローリーヴェイズ|M|2015|deep|wc42b5517|
w3922938|ミスターメロディ|M|2015|w103133b6|w2b04f5cc|
w3938604|チュウワウィザード|M|2015|kingkame|w0db17c1d|
w3963118|ヘンリーバローズ|M|2015|deep|wcc16ce5d|
w3971274|アルクトス|M|2015|wc035f4c5|w6994caa4|
w4075356|モジアナフレイバー|M|2015|w8f7eb116|wed0c827e|
w4394187|リュウノユキナ|M|2015|wca3ad0fc|w978e7fba|
w4522228|アールスター|M|2015|kanaloa|wef549ce7|
w5018991|ヒロシゲゴールド|M|2015|w3bd607f2|w698f3d49|
w5173160|フィレンツェファイア|M|2015|wf973d23c|wd772126d|
n2016102273|モンブランテソーロ|M|2016|wc9691577|wf142a7d7|
n2016102280|オーヴァルエース|M|2016|w3613507|w621989a4|
n2016104234|ピンシェル|M|2016|w2086440|w30174|
n2016105681|スカーフェイス|M|2016|heartscry|w06578fd3|
n2016105766|ゴルトマイスター|M|2016|w047ea053|wed0c827e|
w3838136|ニシノデイジー|M|2016|wf85b69da|w4062cd2f|
w3870484|アドマイヤマーズ|M|2016|wa1243946|w3e800ea5|
w3881614|サートゥルナーリア|M|2016|kanaloa|cesario|
w3903827|クロノジェネシス|F|2016|w653385e1|w6d5c6f2c|
w3908710|ダノンキングリー|M|2016|deep|wfb7cc0cd|
w3942666|クリソベリル|M|2016|w047ea053|w5aa6a289|
w3942689|ワイドファラオ|M|2016|w3613507|we8e123e2|
w3948003|ラヴズオンリーユー|F|2016|deep|wdbaf623c|
w4005430|リオンリオン|M|2016|w2086440|wc8cee5fb|
w4007124|ソットサス|M|2016|wad7e7163|w1b1c3547|
w4022456|ワールドプレミア|M|2016|deep|w1eee592e|
w4042171|マスターフェンサー|M|2016|w2870082|wb2d62960|
w4113286|ジャスティン|M|2016|orfevre|wb41560b5|
w4237216|キングオブコージ|M|2016|kanaloa|w1c466b7d|
w4276278|カジノフォンテン|M|2016|we3080404|wb9783fb0|
w4388952|レッドルゼル|M|2016|kanaloa|we6e9603e|
w4390526|ユニコーンライオン|M|2016|w9389baca|wc81c2da4|
w4412389|ファストフォース|M|2016|kanaloa|we098c64f|
w4531892|ボッケリーニ|M|2016|kingkame|w329632fa|
w4544792|ダンシングプリンス|M|2016|w3c019256|w5f8f11ca|
w4565481|ナランフレグ|M|2016|w047ea053|wccdb00d8|
w4741768|オセアグレイト|M|2016|orfevre|w23ef5392|
n2017102255|エメリミット|M|2017|symbolikriss|wcb100124|
n2017102897|カレンシュトラウス|M|2017|w2086440|w98455dfe|
n2017105986|ハラモシュテソーロ|M|2017|wd7e4e9ee|wc7fa560b|
n2017106279|アイオライト|M|2017|w77d2e495|w19fcc145|
w4009215|シスキン|M|2017|wfbdef477|wd89bc994|
w4015672|サリオス|M|2017|heartscry|wc210bb35|
w4028715|レシステンシア|F|2017|wa1243946|w6e98cfe7|
w4031628|レッドベルジュール|M|2017|deep|wd0f8b417|
w4097365|フルフラット|M|2017|we9590e02|w2668fbf6|
w4115257|デアリングタクト|F|2017|epiphaneia|w164ccb6e|
w4124686|ウインマリリン|F|2017|wd7e4e9ee|w43f00c92|
w4160154|カフェファラオ|M|2017|w3228741|w688635f3|
w4249622|ナダル|M|2017|wc9fe5b61|we1d1ebbe|
w4406597|テーオーケインズ|M|2017|w3694805|w40b9d665|
w4427627|ケンシンコウ|M|2017|w2482406|w9931508a|
w4465417|ミスチヴィアスアレックス|M|2017|w0d523384|w185439da|
w4484624|メイショウハリオ|M|2017|w2482406|wac45bbf8|
w4485495|パンサラッサ|M|2017|kanaloa|wb45925e5|
w4570579|ポタジェ|M|2017|deep|wc3d3963b|
w4668861|ジュンライトボルト|M|2017|kingkame|w29f61c0a|
w4668873|オーロラテソーロ|M|2017|wa2187cdf|wdcab0521|
w4711809|ウシュバテソーロ|M|2017|orfevre|wd18c4529|
w4724233|プロミストウォリア|M|2017|w3821621|w3fe7991f|
w4783069|フクム|M|2017|seathestars|w8d062e76|
w4915542|ライトウォーリア|M|2017|w3821621|we4573f2c|
w4979954|スマイルウィ|M|2017|w1768712|wd89b20d4|
w4995005|フォーウィールドライブ|M|2017|w3228741|w69124098|
w4998027|タガノビューティー|M|2017|w3613507|wb462c658|
w5172703|ストラクター|M|2017|w4108238|w1199ad07|
n2018105076|ルペルカーリア|M|2018|w3253326|cesario|
n2018106026|タカイチイチロウ|M|2018|duramente|w75eacc69|
n2018109069|ギシギシ|M|2018|w6a3a1341|wcba47a97|
w4228841|ステラヴェローチェ|M|2018|w653385e1|wf6e5374c|
w4248548|レッドベルオーブ|M|2018|deep|wd0f8b417|
w4253939|ダノンザキッド|M|2018|w2870082|we3c362a3|
w4264270|ヴァンゴッホ|M|2018|w3228741|w47faa4bb|
w4270641|グレナディアガーズ|M|2018|frankel|wfd81ce8f|
w4281958|ピクシーナイト|M|2018|w3253326|wa7337fd6|
w4308132|アカイトリノムスメ|F|2018|deep|w1955838|
w4308964|エフフォーリア|M|2018|epiphaneia|wb982f14d|
w4324876|タイトルホルダー|M|2018|duramente|wc7d290c1|
w4337123|ユーバーレーベン|F|2018|goldship|w167aed31|
w4339317|シャフリヤール|M|2018|deep|wd9bf0fb2|
w4368095|ポエティックフレア|M|2018|w34513baa|w46cc1255|
w4371664|シュネルマイスター|M|2018|we699f6af|weeeab4a6|
w4391118|アダイヤー|M|2018|frankel|w9c68b57f|
w4460650|ホットロッドチャーリー|M|2018|w992504c6|w6de281b2|
w4472593|ソングライン|F|2018|kizuna|wfcfec7a9|
w4539772|テーオーロイヤル|M|2018|w3338761|wac45bbf8|
w4540836|イグナイター|M|2018|w1768712|w6d34efae|
w4555194|ジャックドール|M|2018|w3253326|w85ef845d|
w4582519|ソウルラッシュ|M|2018|w2086440|w9056055f|
w4665630|ジェラルディーナ|F|2018|w3253326|gentildonna|
w4687024|ブレークアップ|M|2018|w2989315|w9da6d026|
w4727897|レモンポップ|M|2018|wbdbaa419|w9dbf0719|
w4748853|プログノーシス|M|2018|deep|w9af43353|
w4896871|ペプチドナイル|M|2018|kingkame|w14d0d244|
w4913903|ローレルリバー|M|2018|w0d523384|we5819f7d|
w4964298|リフレーミング|M|2018|kinghalo|wadb180e3|
n2019104600|ブラックブロッサム|M|2019|kitasan|wd8220141|
n2019110114|リタリエイション|M|2019|frankel|wb3a368fb|
w4442287|セリフォス|M|2019|wa1243946|w01c8b0c8|
w4446059|ジオグリフ|M|2019|w3789779|wa0d1cc90|
w4491251|セキフウ|M|2019|w3613507|w0931461b|
w4502949|ドライスタウト|M|2019|w3694805|wc4bbbb36|
w4505133|ドウデュース|M|2019|heartscry|w42cb47ef|
w4529429|ジャングロ|M|2019|wfab37f2d|w6e5511ce|
w4549234|ナミュール|F|2019|wf85b69da|wf2d878fa|
w4560984|スタニングローズ|F|2019|kingkame|wc4afbab7|
w4574759|スターズオンアース|F|2019|duramente|w6fa464ce|
w4665622|ジャスティンパレス|M|2019|deep|w201ea115|
w4697190|トウシンマカオ|M|2019|w3394780|we7a7980e|
w4800179|ドンフランキー|M|2019|wa1243946|wd5c8b15f|
w4800839|ウエストオーバー|M|2019|frankel|w42c251a5|
w4911204|マッドクール|M|2019|wa6a88dc1|wd73538ad|
n2020103664|バトルハーデン|M|2020|duramente|wdbaf623c|
n2020110075|ミスティックロア|M|2020|w615652b3|j906032|
w4720776|ソールオリエンス|M|2020|kitasan|w0c307686|
w4745506|タスティエーラ|M|2020|w3365469|wb1d82f96|
w4752242|ベラジオオペラ|M|2020|kanaloa|we2761440|
w4829050|コンティニュアス|M|2020|heartscry|wc6e80380|
w4829277|マスクトディーヴァ|F|2020|w2086440|wbdb13cb7|
w4853422|ブレイディヴェーグ|F|2020|kanaloa|w5d1f5757|
w4820020|アスコリピチェーノ|F|2021|wa1243946|wa70dfee8|
w4847659|チェルヴィニア|F|2021|wf85b69da|w7ddc0bdd|
w4872918|レガレイラ|F|2021|w3771316|wd0a83d54|
w4893259|ジャスティンミラノ|M|2021|kizuna|w546eafc5|
w4917007|ステレンボッシュ|F|2021|epiphaneia|w09af725b|
j333239|テューダーペリオッド|M|1957|j334403|w1a7d0b1a|
j334319|Khaled|M|1943|j338878|wac51c47d|
j335153|Hoist the Flag|M|1968|w24a1e2f7|w4e2675e4|
j336839|Star de Naskra|M|1975|wc50ed4aa|w66285970|
j337275|Relaunch|M|1976|j334720|j394155|
j337432|Gone West|M|1984|mrp|w34b98764|
j392843|Drumtop|F|1966|j345057|w77879f85|
j415580|Zaizafon|F|1982|j335164|w67e69437|
`;

// 種牡馬（FD と同じ並びに、毛色と年を足す）: [スピード,スタミナ,パワー,瞬発力,根性,賢さ, 適距離, 芝適性, 成長, 気性, 体質, 2026年の種付け料(万円), 因子, 紹介, 毛色, 2026]
const FD_ADD = {
  w3870484: [88, 77, 89, 87, 79, 90, 1600, 0.7, -0.4, 59, 74, 500, '', '13戦6勝。G1 3勝（朝日杯FS・NHKマイルC・香港マイル）。社台スタリオンステーションで供用', '栗毛', 2026],
  w4752242: [88, 88, 93, 95, 87, 88, 2000, 0.7, 0.4, 67, 75, 200, '', '14戦6勝。G1 2勝（大阪杯）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3942666: [86, 86, 96, 90, 86, 90, 1900, -0.7, 0, 40, 73, 250, '', '11戦8勝。G1 4勝（ジャパンDダービー・チャンピオンズC・帝王賞）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3908710: [90, 81, 82, 94, 89, 82, 1700, 0.7, 0.4, 46, 75, 100, '', '14戦6勝。G1 1勝（安田記念）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w4505133: [92, 93, 86, 91, 92, 88, 2200, 0.7, 0.4, 52, 76, 1000, '', '16戦8勝。G1 5勝（朝日杯FS・東京優駿・有馬記念）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3789779: [95, 83, 99, 99, 94, 98, 1300, -0.7, -0.4, 51, 72, 800, '', '9戦6勝。G1 3勝（キングズビショップステークス・ブリーダーズカップ・スプリント・フォアゴーステークス）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4308964: [88, 91, 95, 92, 93, 90, 2200, 0.7, -0.4, 40, 73, 400, '', '11戦6勝。G1 3勝（皐月賞・天皇賞（秋）・有馬記念）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4270641: [85, 76, 81, 84, 79, 79, 1400, 0.7, -0.4, 56, 76, 150, '', '16戦3勝。G1 1勝（朝日杯FS）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4460650: [86, 86, 93, 86, 94, 86, 1900, -0.7, 0, 57, 77, 150, '', '19戦5勝。G1 1勝（ペンシルベニアダービー）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w2937889: [93, 83, 90, 92, 89, 88, 1600, 0.7, 0.4, 55, 80, 150, '', '25戦8勝。G1 1勝（皐月賞）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w3715689: [85, 81, 96, 88, 84, 95, 1700, -0.7, -0.4, 41, 73, 400, '', '10戦7勝。G1 4勝（全日本2歳優駿・ジャパンDダービー・マイルCS南部杯）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3253326: [95, 95, 96, 99, 97, 95, 1800, 0.7, 0.4, 41, 77, 600, '', '18戦11勝。G1 6勝（安田記念・マイルCS・香港マイル）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3794466: [91, 84, 95, 89, 87, 90, 1800, -0.7, 0, 47, 80, 200, '', '25戦8勝。G1 3勝（能力は重賞の勝ち数からの式）。社台スタリオンステーションで供用', '栗毛', 2026],
  w4249622: [85, 80, 95, 84, 84, 87, 1800, -0.7, 0, 53, 70, 800, '', '4戦4勝。G1 1勝（能力は重賞の勝ち数からの式）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4368095: [92, 86, 92, 96, 89, 90, 1600, 0.7, -0.4, 40, 73, 100, '', '11戦5勝。G1 2勝（英2000ギニー・セントジェームズパレスS）。社台スタリオンステーションで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3536863: [85, 94, 89, 90, 91, 86, 2300, 0.7, 0, 46, 76, 200, '', '17戦7勝。G1 2勝（東京優駿・天皇賞（秋））。社台スタリオンステーションで供用', '鹿毛', 2026],
  w2086440: [87, 91, 88, 93, 91, 88, 2200, 0.7, 0.4, 64, 78, 400, '', '20戦8勝。G1 1勝（QE2世C）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4015672: [86, 84, 84, 90, 86, 81, 1700, 0.7, -0.4, 48, 75, 200, '', '15戦5勝。G1 1勝（朝日杯FS）。社台スタリオンステーションで供用', '栗毛', 2026],
  w3365469: [85, 91, 91, 86, 86, 93, 2300, 0.7, 0.4, 73, 78, 100, '', '20戦7勝。G1 2勝（香港ヴァーズ・宝塚記念）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w3881614: [84, 83, 82, 87, 85, 84, 2100, 0.7, 0, 41, 73, 1000, '', '10戦6勝。G1 2勝（ホープフルS・皐月賞）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w4371664: [90, 79, 84, 95, 81, 87, 1600, 0.7, -0.4, 51, 76, 350, '', '17戦5勝。G1 1勝（NHKマイルC）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w4339317: [89, 99, 91, 89, 99, 89, 2400, 0.7, 0.4, 57, 77, 200, '', '18戦4勝。G1 2勝（東京優駿・ドバイSC）。社台スタリオンステーションで供用', '黒鹿毛', 2026],
  w4009215: [91, 81, 87, 89, 86, 82, 1500, 0.7, -0.4, 49, 72, 400, '', '8戦5勝。G1 2勝（フェニックスS・愛2000ギニー）。社台スタリオンステーションで供用', '鹿毛', 2026],
  w3771316: [86, 89, 83, 89, 90, 88, 2300, 0.7, 0, 40, 77, 1200, '', '18戦6勝。G1 2勝（大阪杯・ジャパンC）。社台スタリオンステーションで供用', '栗毛', 2026],
  w4720776: [84, 85, 83, 83, 90, 82, 2100, 0.7, -0.4, 51, 76, 150, '', '16戦3勝。G1 1勝（皐月賞）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4582519: [93, 98, 94, 99, 95, 93, 1700, 0.7, 0.4, 56, 82, 200, '', '29戦9勝。G1 2勝（マイルCS・ドバイターフ）。ブリーダーズ・スタリオン・ステーションで供用', '黒鹿毛', 2026],
  w4748853: [94, 93, 90, 93, 91, 98, 2000, 0.7, 0.4, 57, 77, 80, '', '19戦7勝。重賞3勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4097365: [62, 62, 71, 64, 63, 61, 1700, -0.7, -0.4, 46, 72, 20, '', '9戦2勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3986130: [89, 80, 83, 88, 79, 88, 1800, 0.42, 0.4, 55, 89, 20, '', '42戦4勝。重賞3勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3902737: [88, 98, 87, 92, 95, 96, 2400, 0.7, 0.4, 42, 78, 80, '', '20戦6勝。G1 2勝（香港ヴァーズ）。ブリーダーズ・スタリオン・ステーションで供用', '黒鹿毛', 2026],
  w3693306: [86, 90, 95, 91, 86, 89, 2200, 0.7, 0.4, 58, 84, 80, '', '33戦4勝。G1 1勝（菊花賞）。ブリーダーズ・スタリオン・ステーションで供用', '黒鹿毛', 2026],
  w3895594: [87, 74, 90, 85, 78, 89, 1600, 0.7, 0.4, 55, 75, 200, '', '15戦7勝。重賞1勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w2937000: [97, 99, 99, 99, 99, 99, 1700, -0.7, 0.4, 48, 84, 100, '', '33戦16勝。G1 11勝（フェブラリーS・かしわ記念・JBCクラシック）。ブリーダーズ・スタリオン・ステーションで供用', '栗毛', 2026],
  w3360075: [81, 90, 82, 82, 86, 91, 2700, 0.7, -0.4, 69, 77, 100, '', '18戦8勝。G1 2勝（菊花賞・有馬記念）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w2870082: [93, 89, 86, 94, 87, 95, 1900, 0.7, 0.4, 73, 79, 150, '', '22戦6勝。G1 3勝（天皇賞（秋）・ドバイDF・安田記念）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4893259: [86, 84, 87, 85, 81, 83, 2000, 0.7, -0.4, 55, 70, 500, '', '4戦3勝。G1 1勝（皐月賞）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3888905: [93, 76, 90, 93, 88, 91, 1200, 0.7, 0.4, 63, 81, 150, '', '26戦11勝。G1 2勝（香港スプリント・高松宮記念）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4502949: [81, 71, 90, 85, 78, 87, 1500, -0.7, 0, 46, 73, 100, '', '10戦6勝。G1 1勝（全日本2歳優駿）。ブリーダーズ・スタリオン・ステーションで供用', '黒鹿毛', 2026],
  w4281958: [85, 68, 92, 88, 78, 89, 1300, 0.7, -0.4, 41, 75, 200, '', '14戦3勝。G1 1勝（スプリンターズS）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3856737: [90, 94, 84, 91, 88, 84, 2700, 0.7, 0.4, 67, 74, 120, '', '12戦5勝。G1 3勝（菊花賞・天皇賞（春））。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4995005: [86, 66, 84, 85, 76, 82, 1100, 0.7, -0.4, 65, 70, 150, '', '4戦3勝。重賞2勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w4724233: [89, 84, 91, 87, 87, 87, 1800, -0.7, 0.4, 47, 73, 50, '', '11戦6勝。重賞2勝。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3391974: [86, 85, 85, 93, 84, 88, 1900, 0.7, 0, 70, 76, 1000, '', '17戦4勝。G1 1勝（ドバイターフ）。ブリーダーズ・スタリオン・ステーションで供用', '鹿毛', 2026],
  w3338761: [77, 78, 72, 80, 83, 76, 2000, 0.7, -0.4, 40, 70, 500, '', '5戦2勝。G1 1勝（朝日杯FS）。ブリーダーズ・スタリオン・ステーションで供用', '黒鹿毛', 2026],
  w4913903: [83, 80, 98, 82, 85, 81, 1800, -0.7, 0, 58, 73, 250, '', '11戦6勝。G1 1勝（能力は重賞の勝ち数からの式）。ビッグレッドファームで供用', '鹿毛', 2026],
  w4039533: [93, 93, 92, 97, 93, 92, 1700, 0.7, 0.4, 40, 80, 250, '', '25戦11勝。G1 3勝（ドバイターフ・ダルマイヤー大賞・コーフィールドステークス）。ビッグレッドファームで供用', '鹿毛', 2026],
  w3786474: [89, 92, 93, 94, 90, 94, 2000, 0.7, 0.4, 47, 80, 80, '', '24戦9勝。G1 2勝（QE2世C・香港C）。ビッグレッドファームで供用', '芦毛', 2026],
  w4253939: [82, 76, 87, 85, 83, 81, 1800, 0.7, 0.4, 42, 77, 50, '', '19戦3勝。G1 1勝（ホープフルS）。ビッグレッドファームで供用', '鹿毛', 2026],
  w1732138: [86, 73, 82, 84, 77, 87, 1500, 0.7, 0.4, 57, 79, 30, '', '23戦6勝。G1 1勝（NHKマイルC）。ビッグレッドファームで供用', '芦毛', 2026],
  w4727897: [94, 95, 99, 99, 95, 94, 1600, -0.7, 0.4, 51, 77, 500, '', '18戦13勝。G1 6勝（フェブラリーS・MCS南部杯・チャンピオンズC）。ダーレー・ジャパンで供用', '栗毛', 2026],
  w2482406: [83, 80, 94, 86, 83, 90, 1800, -0.7, 0, 43, 76, 400, '', '17戦5勝。G1 1勝（能力は重賞の勝ち数からの式）。ダーレー・ジャパンで供用', '黒鹿毛', 2026],
  w4108238: [89, 90, 96, 87, 92, 90, 1900, -0.7, 0, 47, 77, 350, '', '19戦7勝。G1 2勝（ベルモントS・メトロポリタンH）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w3773555: [93, 86, 87, 95, 91, 91, 1800, 0.14, -0.4, 76, 80, 200, '', '24戦8勝。G1 4勝（クリテリウム・アンテルナシオナル・ジャンプラ賞・ドバイワールドC）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w3784064: [94, 72, 89, 92, 86, 86, 1300, 0.7, 0, 53, 77, 200, '', '18戦7勝。G1 1勝（スプリンターズS）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w4391118: [83, 90, 90, 89, 86, 92, 2200, 0.7, 0.4, 58, 74, 180, '', '13戦5勝。G1 2勝（ダービー・KGVI & QES）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w3767463: [92, 75, 94, 95, 85, 87, 1200, 0.7, 0.4, 40, 82, 150, '', '28戦10勝。G1 2勝（高松宮記念・スプリンターズS）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w3786639: [77, 88, 97, 84, 85, 85, 2400, -0.35, 0, 64, 77, 150, '', '18戦5勝。G1 2勝（能力は重賞の勝ち数からの式）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w4783069: [90, 96, 87, 90, 97, 89, 2300, 0.7, 0.4, 57, 77, 120, '', '18戦11勝。G1 2勝（コロネーションC・KGVI & QES）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w4113402: [82, 85, 98, 85, 84, 91, 1900, -0.7, -0.4, 40, 78, 120, '', '21戦7勝。G1 2勝（トラヴァーズS・クラークH）。ダーレー・ジャパンで供用', '栗毛', 2026],
  w3821372: [87, 79, 84, 90, 81, 80, 1800, 0.7, 0, 39, 75, 100, '', '14戦5勝。G1 1勝（能力は重賞の勝ち数からの式）。ダーレー・ジャパンで供用', '鹿毛', 2026],
  w3881702: [85, 97, 84, 89, 90, 89, 2400, 0.7, 0, 40, 79, 80, '', '23戦8勝。G1 1勝（ブリーダーズカップ・ターフ）。ダーレー・ジャパンで供用', '黒鹿毛', 2026],
  w4540836: [85, 68, 90, 84, 82, 82, 1300, -0.7, 0.4, 63, 84, 30, '', '33戦13勝。G1 1勝（JBCスプリント）。アロースタッドで供用', '鹿毛', 2026],
  w4711809: [90, 99, 99, 97, 95, 96, 1900, -0.7, 0.4, 59, 87, 300, '', '39戦11勝。G1 4勝（東京大賞典・川崎記念・ドバイWC）。アロースタッドで供用', '鹿毛', 2026],
  w4113286: [80, 65, 94, 78, 78, 76, 1200, -0.7, 0.4, 48, 88, 50, '', '41戦11勝。重賞4勝。アロースタッドで供用', '栗毛', 2026],
  w4665622: [81, 92, 89, 85, 89, 89, 2500, 0.7, 0, 44, 80, 150, '', '24戦5勝。G1 1勝（天皇賞（春））。アロースタッドで供用', '青鹿毛', 2026],
  w4697190: [88, 71, 91, 86, 79, 89, 1300, 0.7, 0.4, 49, 81, 30, '', '26戦8勝。重賞5勝。アロースタッドで供用', '栗毛', 2026],
  w4896871: [88, 84, 95, 94, 87, 88, 1600, -0.7, 0.4, 62, 82, 50, '', '29戦8勝。G1 1勝（フェブラリーS）。アロースタッドで供用', '鹿毛', 2026],
  n2020110075: [71, 75, 79, 76, 77, 79, 1900, -0.7, 0, 61, 74, 20, '', '12戦4勝。アロースタッドで供用', '芦毛', 2026],
  n2014104010: [67, 64, 68, 67, 66, 63, 1900, -0.14, 0.4, 72, 73, 50, '', '11戦3勝。アロースタッドで供用', '鹿毛', 2026],
  w4160154: [85, 76, 93, 83, 84, 85, 1700, -0.7, 0.4, 47, 76, 200, '', '17戦7勝。G1 3勝（フェブラリーS・MCS南部杯）。アロースタッドで供用', '鹿毛', 2026],
  w3003175: [95, 94, 99, 97, 97, 93, 1900, -0.7, 0.4, 71, 81, 100, '', '27戦16勝。G1 6勝（サンタアニタダービー・ケンタッキーダービー・プリークネスS）。アロースタッドで供用', '栗毛', 2026],
  w3954182: [86, 80, 93, 90, 81, 88, 1600, -0.7, 0.4, 50, 89, 20, '', '43戦10勝。G1 1勝（MCS南部杯）。アロースタッドで供用', '栗毛', 2026],
  w3694805: [81, 76, 94, 85, 80, 83, 1800, -0.7, 0, 50, 74, 800, '', '13戦2勝。G1 1勝（能力は重賞の勝ち数からの式）。アロースタッドで供用', '鹿毛', 2026],
  w3852125: [86, 81, 93, 90, 86, 87, 1600, -0.7, -0.4, 44, 72, 80, '', '8戦6勝。G1 2勝（シャンペンステークス・ブリーダーズカップ・ジュヴェナイル）。アロースタッドで供用', '黒鹿毛', 2026],
  w3593142: [86, 65, 86, 84, 78, 83, 1300, -0.14, -0.4, 56, 88, 20, '', '41戦5勝。重賞2勝。アロースタッドで供用', '鹿毛', 2026],
  w3784906: [86, 72, 85, 90, 82, 83, 1500, 0.7, -0.4, 49, 78, 80, '', '21戦4勝。G1 1勝（マイルCS）。アロースタッドで供用', '鹿毛', 2026],
  w4491251: [72, 74, 81, 75, 79, 77, 1700, -0.7, 0, 44, 79, 20, '', '23戦4勝。重賞2勝。アロースタッドで供用', '栗毛', 2026],
  w3687978: [87, 83, 84, 92, 90, 85, 1800, 0.7, 0, 50, 75, 80, '', '14戦6勝。G1 1勝（朝日杯FS）。アロースタッドで供用', '青鹿毛', 2026],
  w3403360: [83, 88, 87, 81, 80, 82, 2200, 0.7, -0.4, 48, 73, 50, '', '11戦4勝。G1 1勝（皐月賞）。アロースタッドで供用', '鹿毛', 2026],
  w4406597: [87, 86, 99, 92, 88, 90, 1900, -0.7, 0, 56, 80, 250, '', '25戦10勝。G1 3勝（帝王賞・チャンピオンズC・JBCクラシック）。アロースタッドで供用', '栗毛', 2026],
  w2743191: [92, 81, 99, 93, 91, 88, 1200, -0.7, 0.4, 68, 90, 10, '', '55戦12勝。G1 1勝（JBCスプリント）。アロースタッドで供用', '青毛', 2026],
  w5010722: [82, 76, 88, 85, 78, 88, 1800, 0, 0, 40, 81, 50, '', '26戦7勝。重賞1勝（能力は重賞の勝ち数からの式）。アロースタッドで供用', '栗毛', 2026],
  w4485495: [91, 82, 94, 90, 84, 89, 1800, 0.42, 0.4, 58, 82, 200, '', '28戦7勝。G1 2勝（ドバイターフ・サウジC）。アロースタッドで供用', '鹿毛', 2026],
  w3394780: [89, 69, 90, 87, 82, 80, 1200, 0.7, 0.4, 48, 75, 150, '', '15戦8勝。G1 1勝（高松宮記念）。アロースタッドで供用', '鹿毛', 2026],
  w4412389: [98, 75, 97, 97, 90, 92, 1200, 0.7, 0.4, 56, 82, 100, '', '29戦7勝。G1 1勝（高松宮記念）。アロースタッドで供用', '黒鹿毛', 2026],
  w5173160: [87, 82, 99, 91, 89, 89, 1300, -0.7, 0.4, 42, 87, 150, '', '38戦14勝。G1 1勝（シャンペンステークス）。アロースタッドで供用', '鹿毛', 2026],
  w4411115: [75, 63, 92, 74, 74, 71, 1400, -0.7, 0.4, 57, 84, 20, '', '33戦12勝。アロースタッドで供用', '青毛', 2026],
  w3798181: [85, 82, 95, 91, 87, 93, 1600, -0.42, 0.4, 60, 81, 600, '', '26戦7勝。G1 2勝（安田記念・フェブラリーS）。アロースタッドで供用', '栗毛', 2026],
  w3344945: [86, 83, 79, 85, 85, 81, 2000, 0.7, 0.4, 52, 83, 30, '', '30戦7勝。重賞5勝。アロースタッドで供用', '栗毛', 2026],
  w4390526: [84, 82, 83, 88, 85, 83, 2000, 0.7, 0.4, 49, 84, 20, '', '32戦6勝。重賞2勝。アロースタッドで供用', '黒鹿毛', 2026],
  w4394187: [88, 73, 99, 89, 84, 97, 1200, -0.7, 0.4, 71, 90, 50, '', '55戦10勝。重賞3勝。アロースタッドで供用', '芦毛', 2026],
  w4248548: [75, 67, 75, 79, 73, 75, 1500, 0.7, 0, 50, 80, 30, '', '25戦3勝。重賞1勝。アロースタッドで供用', '青鹿毛', 2026],
  w3630904: [71, 69, 83, 75, 72, 75, 1700, -0.7, -0.4, 49, 74, 40, '', '12戦4勝。重賞1勝。レックススタッドで供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  w3885159: [92, 89, 95, 91, 88, 97, 1900, -0.7, 0.4, 53, 81, 50, '', '26戦11勝。G1 5勝（東京大賞典・帝王賞）。レックススタッドで供用', '芦毛', 2026],
  w4276278: [83, 75, 94, 82, 81, 80, 1600, -0.7, 0.4, 56, 90, 30, '', '45戦13勝。G1 2勝（川崎記念・かしわ記念）。レックススタッドで供用', '栗毛', 2026],
  w3561727: [92, 84, 95, 91, 90, 87, 1700, -0.7, 0.4, 57, 81, 250, '', '27戦9勝。G1 5勝（フェブラリーS・チャンピオンズC・かしわ記念）。レックススタッドで供用', '鹿毛', 2026],
  w4555194: [89, 84, 84, 88, 85, 84, 1900, 0.7, 0, 55, 76, 100, '', '17戦8勝。G1 1勝（大阪杯）。レックススタッドで供用', '栗毛', 2026],
  w2562390: [93, 88, 89, 96, 90, 89, 1700, 0.7, 0.4, 40, 90, 30, '', '54戦10勝。重賞3勝。レックススタッドで供用', '鹿毛', 2026],
  w5172703: [86, 75, 80, 89, 79, 84, 1600, 0.7, -0.4, 40, 70, 50, '', '4戦3勝。G1 1勝（ブリーダーズカップ・ジュヴェナイルターフ）。レックススタッドで供用', '鹿毛', 2026],
  w1579736: [90, 98, 99, 89, 95, 90, 2000, -0.7, 0.4, 47, 85, 50, '', '34戦23勝。G1 6勝（JBCクラシック・東京大賞典・帝王賞）。レックススタッドで供用', '栗毛', 2026],
  w4324876: [88, 95, 88, 92, 91, 90, 2700, 0.7, 0, 40, 77, 350, '', '19戦7勝。G1 3勝（菊花賞・天皇賞（春）・宝塚記念）。レックススタッドで供用', '鹿毛', 2026],
  n2015110047: [79, 74, 73, 82, 77, 75, 1900, 0.7, 0, 42, 80, 30, '', '25戦4勝。レックススタッドで供用', '青鹿毛', 2026],
  w4544792: [90, 75, 99, 93, 92, 85, 1200, -0.7, 0.4, 46, 77, 50, '', '19戦11勝。G1 1勝（JBCスプリント）。レックススタッドで供用', '鹿毛', 2026],
  w2547608: [86, 89, 99, 90, 93, 91, 2100, -0.7, 0.4, 43, 89, 30, '', '42戦13勝。G1 1勝（JCダート）。レックススタッドで供用', '青鹿毛', 2026],
  w2828802: [87, 77, 85, 90, 82, 83, 1200, 0.7, 0, 40, 82, 30, '', '29戦7勝。重賞3勝。レックススタッドで供用', '栗毛', 2026],
  w3900298: [85, 79, 84, 89, 84, 90, 1600, 0.7, 0, 49, 73, 40, '', '10戦4勝。重賞1勝。レックススタッドで供用', '芦毛', 2026],
  n2020103664: [70, 61, 64, 75, 66, 64, 1600, 0.7, 0, 61, 76, 30, '', '16戦3勝。レックススタッドで供用', '鹿毛', 2026],
  w3883154: [95, 91, 91, 94, 90, 93, 2100, 0.7, 0, 52, 77, 50, '', '19戦5勝。G1 3勝（セクレタリアトステークス・アーリントンミリオン・ジョーハーシュ・ターフクラシックステークス）。レックススタッドで供用', '黒鹿毛', 2026],
  w3985995: [94, 94, 94, 99, 96, 95, 2100, 0.7, 0.4, 48, 74, 200, '', '13戦11勝。G1 5勝（ペガサスワールドCターフ・ターフクラシックS・マンハッタンS）。レックススタッドで供用', '黒鹿毛', 2026],
  w3377163: [87, 93, 82, 86, 87, 88, 2300, 0.7, 0.4, 54, 82, 50, '', '28戦6勝。G1 1勝（東京優駿）。レックススタッドで供用', '鹿毛', 2026],
  n000a0143b4: [85, 80, 94, 83, 85, 88, 1800, -0.7, 0, 47, 70, 120, '', '4戦4勝。G1 1勝（能力は重賞の勝ち数からの式）。レックススタッドで供用', '黒鹿毛', 2026],
  n2018105076: [71, 72, 77, 76, 72, 78, 2100, 0.7, -0.4, 61, 74, 50, '', '12戦2勝。レックススタッドで供用', '鹿毛', 2026],
  n2013105464: [66, 69, 72, 65, 67, 65, 1700, -0.7, -0.4, 61, 74, 20, '', '12戦2勝。レックススタッドで供用', '鹿毛', 2026],
  w3496776: [96, 74, 92, 94, 86, 88, 1300, 0.7, 0.4, 48, 82, 50, '', '29戦10勝。G1 2勝（スプリンターズS）。レックススタッドで供用', '芦毛', 2026],
  w2694336: [99, 89, 88, 97, 88, 92, 1700, 0.7, 0.4, 47, 83, 50, '', '30戦6勝。G1 3勝（朝日杯FS・皐月賞・安田記念）。レックススタッドで供用', '黒鹿毛', 2026],
  w2896676: [78, 78, 73, 82, 75, 78, 1800, -0.14, 0, 50, 74, 120, '', '12戦4勝。G1 1勝（朝日杯FS）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3971274: [85, 83, 96, 90, 89, 83, 1500, -0.7, 0.4, 50, 80, 30, '', '24戦10勝。G1 2勝（MCS南部杯）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w3783135: [77, 97, 83, 81, 87, 86, 3300, 0.7, 0.4, 44, 86, 30, '', '36戦9勝。重賞4勝。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3894373: [90, 84, 93, 89, 87, 87, 1700, -0.7, 0.4, 57, 79, 50, '', '23戦7勝。G1 1勝（フェブラリーS）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3900412: [91, 78, 94, 90, 82, 92, 1500, 0.7, 0, 53, 79, 120, '', '23戦8勝。G1 2勝（安田記念・マイルCS）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w4800839: [84, 96, 90, 90, 93, 87, 2400, 0.7, 0, 56, 74, 250, '', '13戦4勝。G1 2勝（愛ダービー・サンクルー大賞）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w1768712: [98, 99, 99, 99, 99, 99, 1500, -0.7, 0.4, 40, 88, 150, '', '40戦17勝。G1 9勝（かしわ記念・マイルCS南部杯・ジャパンCダート）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w5175831: [90, 89, 98, 94, 92, 89, 1700, -0.7, 0, 40, 73, 150, '', '11戦6勝。G1 2勝（メトロポリタンハンデキャップ・ホイットニーステークス）。優駿スタリオンステーションで供用', '黒鹿毛', 2026],
  w2554579: [87, 83, 86, 90, 89, 84, 1700, 0.7, -0.4, 42, 79, 50, '', '22戦7勝。G1 1勝（NHKマイルC）。優駿スタリオンステーションで供用', '黒鹿毛', 2026],
  w3338283: [84, 93, 83, 88, 87, 89, 2400, 0.7, 0.4, 41, 80, 50, '', '24戦9勝。G1 1勝（有馬記念）。優駿スタリオンステーションで供用', '青鹿毛', 2026],
  w4446059: [87, 78, 83, 85, 81, 87, 1800, 0.42, 0.4, 48, 78, 80, '', '21戦3勝。G1 1勝（皐月賞）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w4668861: [83, 86, 95, 89, 89, 85, 1800, -0.7, 0.4, 62, 82, 80, '', '28戦7勝。G1 1勝（チャンピオンズC）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w3783246: [79, 78, 83, 83, 79, 76, 1800, 0.7, 0, 50, 70, 350, '', '5戦4勝。優駿スタリオンステーションで供用', '青鹿毛', 2026],
  w4442287: [90, 85, 90, 94, 88, 86, 1600, 0.7, -0.4, 49, 76, 150, '', '17戦5勝。G1 1勝（マイルCS）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w4745506: [85, 86, 80, 90, 91, 82, 2100, 0.7, 0.4, 53, 75, 150, '', '15戦4勝。G1 2勝（東京優駿・QEII世C）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w3938604: [98, 95, 99, 96, 96, 99, 2000, -0.7, 0.4, 49, 81, 150, '', '26戦11勝。G1 4勝（JBCクラシック・川崎記念・チャンピオンズC）。優駿スタリオンステーションで供用', '青鹿毛', 2026],
  w4800179: [77, 65, 98, 83, 76, 85, 1200, -0.7, 0.4, 68, 78, 30, '', '20戦8勝。重賞3勝。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3698205: [85, 77, 97, 89, 81, 84, 1200, -0.7, 0.4, 56, 89, 20, '', '42戦12勝。G1 1勝（JBCスプリント）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3949590: [90, 83, 80, 89, 81, 85, 1800, 0.7, 0, 55, 69, 200, '', '3戦2勝。G1 1勝（能力は重賞の勝ち数からの式）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w3073149: [86, 88, 92, 86, 86, 84, 1600, -0.7, 0.4, 59, 86, 50, '', '36戦9勝。G1 2勝（MCS南部杯）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w3613507: [86, 86, 92, 90, 89, 85, 1800, -0.7, 0, 48, 73, 500, '', '10戦6勝。G1 2勝（能力は重賞の勝ち数からの式）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w2751773: [93, 95, 97, 92, 93, 94, 1900, -0.7, 0.4, 49, 87, 300, '', '39戦17勝。G1 10勝（かしわ記念・帝王賞・JBCクラシック）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w4911204: [86, 62, 89, 83, 74, 78, 1200, 0.7, 0.4, 48, 76, 120, '', '17戦6勝。G1 1勝（高松宮記念）。優駿スタリオンステーションで供用', '芦毛', 2026],
  w3922938: [86, 72, 81, 86, 79, 77, 1200, 0.7, 0, 67, 76, 120, '', '17戦4勝。G1 1勝（高松宮記念）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w2939572: [89, 78, 87, 93, 86, 92, 1400, 0.7, 0.4, 49, 78, 100, '', '20戦8勝。G1 2勝（NHKマイルC・マイルCS）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w3372716: [87, 74, 91, 85, 80, 84, 1500, -0.7, 0, 50, 82, 200, '', '28戦8勝。G1 1勝（フェブラリーS）。優駿スタリオンステーションで供用', '栗毛', 2026],
  w2368453: [97, 80, 92, 95, 90, 89, 1500, 0.7, 0.4, 52, 83, 50, '', '30戦5勝。G1 2勝（安田記念・ジョージライダーS）。優駿スタリオンステーションで供用', '鹿毛', 2026],
  w4022456: [79, 90, 76, 77, 81, 80, 2800, 0.7, 0.4, 49, 74, 50, '', '12戦4勝。G1 2勝（菊花賞・天皇賞（春））。優駿スタリオンステーションで供用', '黒鹿毛', 2026],
  w4539772: [86, 99, 94, 90, 93, 91, 3200, 0.7, 0.4, 41, 77, 40, '', '18戦8勝。G1 1勝（天皇賞（春））。イーストスタッドで供用', '鹿毛', 2026],
  w4570579: [81, 80, 77, 86, 86, 76, 2000, 0.7, 0, 57, 80, 50, '', '24戦6勝。G1 1勝（大阪杯）。イーストスタッドで供用', '鹿毛', 2026],
  w4531892: [95, 95, 90, 95, 92, 95, 2200, 0.7, 0.4, 57, 84, 30, '', '32戦7勝。重賞3勝。イーストスタッドで供用', '栗毛', 2026],
  w4484624: [93, 95, 99, 97, 98, 93, 1900, -0.7, 0.4, 40, 84, 100, '', '32戦10勝。G1 4勝（帝王賞・かしわ記念・川崎記念）。イーストスタッドで供用', '栗毛', 2026],
  w3005432: [94, 89, 98, 95, 93, 90, 1700, -0.7, 0.4, 66, 86, 20, '', '36戦11勝。重賞6勝。イーストスタッドで供用', '鹿毛', 2026],
  w4264270: [88, 81, 83, 87, 82, 82, 1800, 0.7, 0, 56, 73, 150, '', '11戦2勝。G1 1勝（能力は重賞の勝ち数からの式）。イーストスタッドで供用', '鹿毛', 2026],
  w3086909: [89, 89, 86, 94, 90, 88, 1900, 0.7, 0, 50, 75, 80, '', '15戦10勝。G1 2勝（香港C・イスパーン賞）。イーストスタッドで供用', '芦毛', 2026],
  n2016102280: [68, 60, 78, 66, 66, 68, 1500, -0.7, -0.4, 61, 69, 30, '', '3戦3勝。イーストスタッドで供用', '栗毛', 2026],
  w4237216: [80, 86, 86, 83, 84, 78, 2100, 0.7, 0, 43, 79, 0, '', '22戦6勝。重賞2勝。イーストスタッドで供用', '鹿毛', 2026],
  w3363980: [83, 69, 84, 81, 78, 76, 1400, 0.7, 0.4, 52, 79, 30, '', '23戦5勝。重賞4勝。イーストスタッドで供用', '黒鹿毛', 2026],
  w3513905: [85, 80, 94, 88, 86, 85, 1300, -0.7, 0.4, 40, 83, 250, '', '30戦14勝。G1 1勝（JBCスプリント）。イーストスタッドで供用', '黒鹿毛', 2026],
  n2019104600: [72, 76, 68, 77, 71, 73, 2300, 0.7, -0.4, 50, 70, 50, '', '5戦4勝。イーストスタッドで供用', '青毛', 2026],
  w3963118: [61, 55, 58, 63, 58, 58, 1900, 0.7, -0.4, 44, 69, 30, '', '2戦1勝。イーストスタッドで供用', '鹿毛', 2026],
  w3821621: [83, 78, 96, 87, 83, 87, 1500, -0.7, -0.4, 50, 71, 300, '', '7戦2勝。G1 1勝（ホープフルステークス）。イーストスタッドで供用', '鹿毛', 2026],
  w4042171: [77, 82, 88, 83, 83, 89, 2200, -0.7, 0, 61, 78, 10, '', '21戦8勝。重賞4勝。イーストスタッドで供用', '栗毛', 2026],
  n2012110078: [62, 58, 72, 64, 64, 62, 1200, -0.7, 0, 40, 79, 30, '', '23戦9勝。イーストスタッドで供用', '鹿毛', 2026],
  w4388952: [89, 78, 94, 93, 83, 88, 1400, -0.7, 0.4, 53, 81, 50, '', '27戦9勝。G1 1勝（JBCスプリント）。イーストスタッドで供用', '鹿毛', 2026],
  n2011105914: [82, 67, 93, 80, 79, 81, 1400, -0.7, 0.4, 56, 90, 20, '', '59戦6勝。イーストスタッドで供用', '青鹿毛', 2026],
  w3946395: [83, 76, 88, 83, 78, 82, 1800, -0.7, 0, 65, 80, 30, '', '24戦5勝。重賞2勝。イーストスタッドで供用', '青鹿毛', 2026],
  w1608759: [84, 74, 95, 88, 86, 83, 1300, -0.7, 0.4, 46, 80, 50, '', '25戦10勝。G1 1勝（JBCスプリント）。イーストスタッドで供用', '栗毛', 2026],
  w4075356: [81, 74, 84, 84, 74, 80, 1700, -0.7, 0, 43, 82, 30, '', '28戦10勝。イーストスタッドで供用', '鹿毛', 2026],
  w3789605: [84, 84, 84, 87, 89, 81, 1800, 0.7, 0, 44, 73, 70, '', '11戦4勝。G1 1勝（能力は重賞の勝ち数からの式）。イーストスタッドで供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w3228741: [85, 91, 93, 88, 86, 88, 2000, -0.7, -0.4, 40, 73, 400, '', '11戦9勝。G1 8勝（デルマーフューチュリティS・フロントランナーS・アーカンソーダービー）。日本軽種馬協会 静内種馬場で供用', '鹿毛', 2026],
  w3968609: [90, 75, 95, 94, 88, 91, 1200, 0.7, -0.4, 50, 73, 300, '', '10戦7勝。G1 2勝（フェニックスステークス・コモンウェルスカップ）。日本軽種馬協会 静内種馬場で供用', '芦毛', 2026],
  w4007124: [92, 93, 87, 91, 89, 91, 2300, 0.7, 0, 46, 74, 250, '', '12戦6勝。G1 3勝（ジョッケクルブ賞・ガネー賞・凱旋門賞）。日本軽種馬協会 静内種馬場で供用', '栗毛', 2026],
  w3821146: [93, 89, 95, 93, 91, 88, 1800, 0.42, 0, 62, 74, 230, '', '13戦7勝。G1 2勝（クイーンアンステークス・インターナショナルステークス）。日本軽種馬協会 静内種馬場で供用', '鹿毛', 2026],
  w5173249: [91, 84, 98, 96, 91, 89, 1500, -0.7, 0, 55, 76, 150, '', '17戦8勝。G1 1勝（シガーマイルハンデキャップ）。日本軽種馬協会 静内種馬場で供用', '黒鹿毛', 2026],
  w4465417: [84, 80, 92, 88, 83, 92, 1800, -0.7, 0, 51, 75, 100, '', '15戦7勝。G1 1勝（能力は重賞の勝ち数からの式）。日本軽種馬協会 静内種馬場で供用', '鹿毛', 2026],
  w2079081: [96, 85, 89, 99, 86, 97, 1600, 0.7, -0.4, 40, 71, 80, '', '6戦4勝。G1 2勝（2000ギニー・ジャック・ル・マロワ賞）。日本軽種馬協会 静内種馬場で供用', '鹿毛', 2026],
  w3865234: [91, 95, 93, 96, 98, 92, 2000, 0.7, 0.4, 49, 78, 50, '', '21戦9勝。G1 3勝（タタソールズゴールドカップ・サンクルー大賞・英チャンピオンステークス）。日本軽種馬協会 静内種馬場で供用', '鹿毛', 2026],
  w4228841: [86, 93, 81, 85, 86, 83, 2000, 0.7, 0, 57, 77, 30, '', '19戦4勝。重賞2勝。日本軽種馬協会 静内種馬場で供用', '青鹿毛', 2026],
  w4998027: [89, 85, 99, 93, 89, 92, 1500, -0.7, 0.4, 50, 89, 30, '', '43戦8勝。G1 1勝（JBCスプリント）。日本軽種馬協会 七戸種馬場で供用', '鹿毛', 2026],
  w2571221: [88, 84, 86, 93, 85, 83, 1800, 0.45, 0, 50, 74, 30, '', '12戦5勝。G1 2勝（能力は重賞の勝ち数からの式）。日本軽種馬協会 七戸種馬場で供用', '栗毛', 2026],
  w4242409: [85, 74, 92, 84, 84, 79, 1200, -0.7, 0.4, 58, 90, 20, '', '44戦12勝。G1 1勝（JBCスプリント）。日本軽種馬協会 七戸種馬場で供用', '黒鹿毛', 2026],
  w4031628: [68, 57, 63, 71, 60, 71, 1700, 0.7, -0.4, 49, 69, 20, '', '3戦2勝。重賞1勝。日本軽種馬協会 九州種馬場で供用', '鹿毛', 2026],
  w3997379: [87, 75, 86, 91, 78, 82, 1200, -0.14, 0.4, 50, 90, 20, '', '47戦8勝。重賞2勝。日本軽種馬協会 九州種馬場で供用', '栗毛', 2026],
  w2125675: [94, 97, 92, 98, 96, 92, 2100, 0.7, 0, 40, 75, 10, '', '15戦9勝。G1 5勝（アイリッシュダービー・アイリッシュチャンピオンS・マンノウォーS）。日本軽種馬協会 九州種馬場で供用', '栗毛', 2026],
  n2012110100: [75, 72, 80, 73, 70, 74, 1700, -0.7, 0.4, 57, 81, 50, '', '26戦6勝。白馬牧場で供用', '栗毛', 2026],
  w3575799: [89, 69, 93, 88, 82, 86, 1200, 0.7, 0.4, 61, 89, 50, '', '42戦7勝。G1 1勝（高松宮記念）。白馬牧場で供用', '栗毛', 2026],
  n2012105586: [76, 67, 84, 74, 74, 71, 1300, -0.7, 0.4, 53, 90, 30, '', '73戦16勝。白馬牧場で供用', '栗毛', 2026],
  w3838136: [73, 76, 71, 76, 76, 73, 2100, 0.7, -0.4, 40, 84, 20, '', '32戦6勝。重賞2勝。白馬牧場で供用', '鹿毛', 2026],
  n2011104010: [77, 75, 77, 83, 78, 78, 2000, 0.7, 0.4, 64, 74, 20, '', '13戦4勝。白馬牧場で供用', '黒鹿毛', 2026],
  w3622915: [74, 73, 87, 77, 76, 78, 1900, -0.7, -0.4, 42, 90, 20, '', '44戦15勝。G1 1勝（ジャパンDダービー）。白馬牧場で供用', '栗毛', 2026],
  w2575024: [86, 92, 90, 90, 93, 91, 2400, 0.7, -0.4, 40, 73, 20, '', '11戦6勝。G1 1勝（パリ大賞典）。白馬牧場で供用', '鹿毛', 2026],
  w4029086: [82, 79, 78, 87, 81, 79, 1800, 0.7, 0.4, 49, 88, 20, '', '40戦8勝。重賞3勝。白馬牧場で供用', '鹿毛', 2026],
  n2016102273: [75, 68, 77, 77, 73, 74, 1800, 0.7, 0.4, 43, 77, 40, '', '18戦4勝。白馬牧場で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3942689: [80, 76, 85, 81, 77, 78, 1700, -0.42, 0, 74, 82, 30, '', '28戦4勝。G1 1勝（かしわ記念）。白馬牧場で供用', '栗毛', 2026],
  n2017105986: [52, 38, 61, 51, 45, 51, 1300, -0.7, 0, 71, 71, 10, '', '6戦2勝。白馬牧場で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w3856839: [72, 82, 74, 78, 77, 82, 2700, 0.7, 0, 66, 76, 50, '', '17戦1勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用。種付け料は非公表（実力から推した額）', '青鹿毛', 2026],
  w4508709: [65, 71, 79, 69, 77, 70, 2000, -0.7, 0, 50, 90, 30, '', '50戦25勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3401562: [78, 91, 74, 78, 82, 80, 2900, 0.7, 0.4, 54, 88, 60, '', '40戦20勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '鹿毛', 2026],
  w4741768: [70, 85, 72, 75, 84, 74, 2800, 0.7, 0, 53, 78, 50, '', '20戦5勝。重賞1勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3725985: [91, 76, 99, 96, 92, 93, 1200, -0.7, 0.4, 57, 90, 30, '', '60戦13勝。重賞3勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '鹿毛', 2026],
  w3617132: [83, 88, 93, 87, 88, 86, 1800, -0.7, 0.4, 49, 90, 50, '', '46戦12勝。G1 3勝（帝王賞・川崎記念・JBCクラシック）。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '栗毛', 2026],
  n2010101161: [85, 83, 86, 84, 84, 85, 2100, 0.7, 0.4, 58, 90, 5, '', '69戦5勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '鹿毛', 2026],
  n2014104831: [79, 63, 77, 77, 71, 75, 1500, 0.7, 0.4, 56, 80, 40, '', '25戦4勝。ヴェルサイユステーブル(VERSAILLES STABLE)で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4565481: [87, 67, 92, 91, 82, 87, 1200, 0.7, 0.4, 51, 86, 50, '', '37戦6勝。G1 1勝（高松宮記念）。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '栗毛', 2026],
  w2989315: [94, 87, 91, 98, 88, 90, 1800, 0.7, 0, 41, 73, 25, '', '11戦9勝。G1 4勝（能力は重賞の勝ち数からの式）。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '黒鹿毛', 2026],
  w1589915: [76, 80, 72, 80, 77, 78, 2200, 0.7, -0.4, 48, 73, 40, '', '10戦5勝。G1 1勝（東京優駿）。ヴェルサイユステーブル(VERSAILLES STABLE)で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3349166: [77, 66, 84, 77, 72, 77, 1500, -0.7, -0.4, 71, 77, 30, '', '18戦4勝。G1 1勝（全日本2歳優駿）。ヴェルサイユステーブル(VERSAILLES STABLE)で供用', '栗毛', 2026],
  w3629429: [91, 93, 90, 94, 93, 99, 2300, 0.7, 0.4, 40, 81, 200, '', '27戦10勝。G1 7勝（セクレタリアトステークス・香港ヴァーズ・キングジョージVI世&クイーンエリザベスステークス）。エスティファームで供用', '鹿毛', 2026],
  w2416344: [88, 87, 87, 93, 89, 90, 1900, 0.7, 0.4, 51, 80, 90, '', '25戦4勝。G1 1勝（マイルCS）。エスティファームで供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  n2014106006: [82, 75, 79, 81, 76, 79, 1600, 0.7, 0.4, 57, 80, 50, '', '25戦6勝。エスティファームで供用。種付け料は非公表（実力から推した額）', '青鹿毛', 2026],
  w2199214: [89, 95, 86, 94, 97, 88, 2300, 0.7, 0.4, 50, 84, 100, '', '33戦8勝。重賞1勝。エスティファームで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3791030: [68, 76, 70, 67, 74, 80, 2400, 0.7, -0.4, 57, 72, 30, '', '8戦3勝。重賞1勝。エスティファームで供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  w2229975: [87, 92, 92, 91, 91, 87, 2200, 0.7, 0.4, 41, 83, 90, '', '30戦9勝。G1 1勝（天皇賞（秋））。エスティファームで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w2567989: [76, 78, 77, 75, 75, 82, 2300, 0.7, -0.4, 55, 71, 40, '', '7戦3勝。重賞1勝。エスティファームで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4005430: [75, 80, 72, 80, 79, 74, 2200, 0.7, -0.4, 51, 73, 30, '', '10戦4勝。重賞2勝。辻牧場で供用', '鹿毛', 2026],
  w2947623: [76, 80, 89, 74, 81, 74, 2000, -0.7, 0, 49, 86, 20, '', '36戦11勝。G1 1勝（全日本2歳優駿）。辻牧場で供用', '鹿毛', 2026],
  w4279961: [80, 78, 91, 86, 87, 81, 1600, -0.7, 0, 66, 76, 10, '', '16戦5勝。重賞2勝。辻牧場で供用', '黒鹿毛', 2026],
  n2016105681: [84, 84, 80, 89, 81, 79, 2000, 0.7, 0.4, 53, 85, 60, '', '35戦5勝。辻牧場で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2013110008: [72, 79, 72, 70, 78, 73, 2700, 0.7, 0.4, 47, 78, 40, '', '20戦4勝。辻牧場で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w3784831: [72, 76, 72, 77, 76, 75, 2100, 0.7, -0.4, 61, 70, 30, '', '4戦2勝。辻牧場で供用', '鹿毛', 2026],
  w4447347: [85, 78, 78, 88, 85, 79, 1800, 0.7, 0.4, 45, 87, 60, '', '38戦6勝。重賞1勝。クラックステーブルで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2014102630: [51, 51, 61, 52, 57, 51, 1800, -0.7, -0.4, 40, 77, 10, '', '19戦12勝。クラックステーブルで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4687024: [74, 89, 75, 78, 84, 79, 2700, 0.7, 0.4, 40, 80, 50, '', '24戦5勝。重賞1勝。クラックステーブルで供用', '鹿毛', 2026],
  w2625654: [80, 83, 90, 83, 82, 84, 2100, -0.7, 0, 41, 76, 70, '', '17戦7勝。G1 2勝（ジャパンダートダービー・川崎記念）。クラックステーブルで供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w3080283: [71, 92, 75, 75, 81, 77, 2800, 0.7, 0, 50, 74, 30, '', '13戦3勝。G1 1勝（菊花賞）。クラックステーブルで供用', '栗毛（尾花栗毛）', 2026],
  n2012101510: [45, 42, 42, 47, 47, 43, 1800, 0.42, -0.4, 47, 90, 10, '', '87戦19勝。クラックステーブルで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3823411: [77, 65, 74, 81, 72, 79, 1400, 0.7, -0.4, 51, 73, 40, '', '10戦2勝。重賞1勝。クラックステーブルで供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3997456: [93, 84, 85, 91, 86, 83, 1600, 0.7, 0.4, 47, 89, 25, '', '42戦5勝。重賞1勝。アシュリンジャパンで供用', '青鹿毛', 2026],
  w4427627: [79, 69, 85, 78, 73, 77, 1700, -0.7, 0.4, 56, 80, 20, '', '25戦4勝。重賞1勝。アシュリンジャパンで供用', '鹿毛', 2026],
  w4829050: [87, 89, 83, 86, 89, 86, 2400, 0, 0, 55, 78, 80, '', '21戦5勝。G1 1勝（能力は重賞の勝ち数からの式）。アシュリンジャパンで供用', '鹿毛', 2026],
  w4979954: [86, 72, 99, 84, 85, 87, 1400, -0.7, 0.4, 56, 86, 30, '', '36戦18勝。重賞1勝。アシュリンジャパンで供用', '鹿毛', 2026],
  w5173568: [80, 83, 79, 84, 83, 87, 2100, 0.7, -0.4, 49, 73, 10, '', '10戦5勝。重賞1勝。アシュリンジャパンで供用', '鹿毛', 2026],
  w4964298: [79, 90, 77, 84, 82, 80, 2000, 0.7, 0.4, 50, 86, 30, '', '36戦6勝。重賞1勝。アシュリンジャパンで供用', '黒鹿毛', 2026],
  n2017106279: [81, 70, 88, 79, 77, 81, 1600, -0.7, 0.4, 58, 83, 50, '', '30戦6勝。MAXトレーニングファーム（浦河町）で供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  n2014104563: [74, 71, 78, 76, 73, 71, 1800, -0.7, 0.4, 40, 90, 40, '', '53戦10勝。アースファーム（日高町）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  n2008100386: [78, 69, 80, 76, 78, 73, 1700, -0.7, 0, 52, 85, 40, '', '34戦12勝。アースファーム（日高町）で供用。種付け料は非公表（実力から推した額）', '青毛', 2026],
  w412558: [89, 88, 95, 96, 88, 91, 1800, -0.7, 0.4, 64, 81, 100, '', '27戦10勝。G1 6勝（東京ダービー・東京大賞典・川崎記念）。藤川ファーム（新ひだか町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w2874203: [86, 91, 90, 88, 90, 84, 2300, 0.7, 0.4, 73, 90, 20, '', '46戦7勝。重賞2勝。日高町の牧場で供用', '鹿毛', 2026],
  w3575738: [84, 81, 79, 88, 83, 81, 1900, 0.7, 0, 43, 78, 50, '', '20戦5勝。G1 2勝（皐月賞・大阪杯）。日高町の牧場で供用', '鹿毛', 2026],
  w3845963: [84, 75, 84, 89, 82, 82, 1200, 0.7, 0.4, 61, 85, 100, '', '34戦7勝。重賞2勝。熊本県の牧場で供用', '黒鹿毛', 2026],
  w4522228: [79, 72, 76, 78, 73, 77, 1900, 0.7, 0.4, 57, 83, 10, '', '31戦4勝。重賞1勝。熊本県の牧場で供用', '鹿毛', 2026],
  w4204511: [79, 83, 74, 78, 85, 77, 2500, 0.7, 0.4, 57, 88, 50, '', '40戦6勝。重賞1勝。青森ホースファーム（青森県）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  n2008104671: [72, 64, 74, 69, 66, 65, 1500, -0.42, 0.4, 48, 90, 30, '', '68戦37勝。宮崎県の牧場で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2013102454: [61, 65, 71, 65, 68, 70, 1900, -0.7, 0.4, 51, 90, 20, '', '70戦22勝。栄進牧場（浦河町）で供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  n2017102255: [70, 71, 73, 70, 77, 67, 2000, -0.7, 0.4, 72, 88, 30, '', '40戦9勝。ストロベリーフィールドファーム（胆振）で供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  w2714262: [82, 68, 79, 85, 76, 76, 1500, 0.42, -0.4, 42, 80, 50, '', '24戦6勝。重賞3勝。栄進牧場（浦河町）で供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
  w3553930: [78, 85, 90, 83, 85, 85, 2000, -0.7, 0.4, 54, 89, 30, '', '43戦8勝。G1 1勝（川崎記念）。スプリングファーム（青森県）で供用', '黒鹿毛', 2026],
  w4668873: [80, 63, 87, 77, 78, 75, 1200, -0.7, 0.4, 50, 87, 50, '', '39戦8勝。重賞1勝。村上欽哉牧場（新冠町）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w4709604: [83, 73, 89, 82, 76, 81, 1600, -0.7, 0.4, 55, 86, 60, '', '37戦7勝。重賞1勝。ヒダカファーム（浦河町）で供用。種付け料は非公表（実力から推した額）', '青鹿毛', 2026],
  n2017102897: [82, 73, 85, 79, 75, 79, 1800, 0.7, 0.4, 48, 80, 50, '', '25戦5勝。カナイシスタッド（浦河町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2018109069: [76, 59, 87, 73, 71, 75, 1200, -0.7, 0, 48, 82, 50, '', '29戦10勝。フォレブルー（青森県）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2010100350: [60, 47, 61, 56, 51, 55, 1600, -0.23, -0.4, 49, 84, 10, '', '32戦10勝。T・H・Tステーブル（日高町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2015106465: [57, 56, 65, 55, 58, 54, 1700, -0.7, 0, 54, 90, 20, '', '88戦14勝。鹿児島県の牧場で供用', '栗毛', 2026],
  n2012106358: [76, 72, 84, 81, 75, 75, 1800, -0.7, 0.4, 62, 90, 60, '', '61戦9勝。熊本県の牧場で供用', '栗毛', 2026],
  n2016105766: [76, 78, 81, 74, 76, 73, 1700, -0.7, 0, 50, 73, 30, '', '11戦4勝。チェリーフィールズ（新ひだか町）で供用', '栗毛', 2026],
  w4529429: [80, 66, 78, 83, 76, 76, 1300, 0.7, -0.4, 41, 75, 30, '', '15戦4勝。重賞1勝。鹿児島県の牧場で供用', '黒鹿毛', 2026],
  n2012104777: [74, 76, 68, 77, 71, 73, 2200, 0.7, -0.4, 40, 71, 40, '', '6戦2勝。マリオステーブル（新冠町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2011106394: [86, 90, 81, 86, 84, 86, 2100, 0.7, 0.4, 57, 90, 70, '', '56戦6勝。クローバーファーム（日高町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w3084241: [89, 81, 85, 93, 84, 87, 1900, 0.7, 0.4, 46, 77, 80, '', '18戦6勝。G1 1勝（天皇賞（秋））。フォレブルー（青森県）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2014103547: [90, 82, 99, 89, 85, 85, 1300, -0.7, 0.4, 55, 90, 100, '', '55戦15勝。チェリーフィールズ（新ひだか町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4314350: [84, 74, 90, 87, 84, 83, 1500, -0.7, 0.4, 43, 86, 70, '', '36戦15勝。重賞1勝。太平洋ナショナルスタッド（新冠町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2012103988: [75, 87, 80, 79, 83, 81, 2500, 0.7, 0.4, 43, 90, 60, '', '45戦4勝。北総ファーム（千葉県）で供用。種付け料は非公表（実力から推した額）', '芦毛', 2026],
  n2011101909: [83, 60, 77, 81, 70, 76, 1200, 0.7, 0.4, 57, 83, 50, '', '31戦5勝。新冠タガノファーム（新冠町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2012100518: [84, 61, 83, 81, 74, 78, 1200, 0.7, 0.4, 47, 90, 50, '', '57戦4勝。日高町の牧場で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2018106026: [45, 43, 40, 47, 47, 43, 2100, 0.35, 0, 49, 81, 10, '', '27戦3勝。Mステーブル（新ひだか町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4227141: [78, 63, 75, 82, 68, 72, 1500, -0.14, 0, 56, 90, 40, '', '44戦9勝。重賞1勝。新冠タガノファーム（新冠町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2015100887: [84, 78, 86, 82, 83, 84, 1900, 0.42, 0.4, 56, 89, 60, '', '42戦5勝。チェリーフィールズ（新ひだか町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w5067440: [81, 68, 92, 81, 81, 79, 1300, -0.7, 0.4, 62, 90, 10, '', '50戦10勝。重賞1勝。宮崎県の牧場で供用', '鹿毛', 2026],
  w4486638: [85, 83, 81, 90, 82, 83, 1800, 0, 0, 50, 74, 20, '', '12戦5勝。G1 1勝（能力は重賞の勝ち数からの式）。宮崎県の牧場で供用', '栗毛', 2026],
  w4331241: [86, 77, 96, 84, 89, 82, 1400, -0.7, 0.4, 48, 90, 80, '', '62戦10勝。重賞4勝。サンバマウンテンファーム（日高町）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w5018991: [79, 66, 88, 76, 77, 79, 1300, -0.7, 0.4, 47, 88, 20, '', '41戦7勝。重賞1勝。岡田牧場（新ひだか町）で供用', '青鹿毛', 2026],
  n2016104234: [60, 65, 61, 64, 65, 61, 2200, 0.7, -0.4, 49, 75, 20, '', '15戦1勝。胆振の牧場で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2012104995: [62, 47, 74, 61, 64, 59, 1200, -0.7, 0.4, 70, 82, 20, '', '29戦10勝。ストロベリーフィールドファーム（胆振）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w4029303: [86, 75, 99, 90, 84, 93, 1300, -0.7, 0.4, 46, 90, 30, '', '45戦14勝。G1 1勝（JBCスプリント）。MAXトレーニングファーム（浦河町）で供用', '鹿毛', 2026],
  w4818405: [83, 67, 77, 80, 74, 73, 1200, 0.7, 0.4, 48, 84, 50, '', '32戦4勝。重賞1勝。フォレブルー（青森県）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  w2888448: [85, 85, 89, 85, 89, 85, 1800, -0.7, 0.4, 60, 77, 80, '', '18戦6勝。G1 1勝（JCダート）。フォレブルー（青森県）で供用。種付け料は非公表（実力から推した額）', '青鹿毛', 2026],
  n2012103382: [46, 42, 53, 48, 46, 49, 1600, -0.42, -0.4, 46, 90, 10, '', '100戦21勝。カナイシスタッド（浦河町）で供用。種付け料は非公表（実力から推した額）', '栗毛', 2026],
  n2007100811: [78, 76, 82, 82, 78, 75, 1800, 0.7, 0.4, 50, 90, 50, '', '49戦7勝。ダイヤモンドファーム（浦河町）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  n2015103366: [65, 49, 73, 68, 65, 64, 1200, -0.7, 0.4, 50, 90, 15, '', '58戦8勝。鹿児島県の牧場で供用', '鹿毛', 2026],
  w3547388: [80, 89, 84, 85, 89, 84, 2400, 0.7, 0.4, 50, 80, 70, '', '24戦5勝。G1 1勝（宝塚記念）。ストームファームコーポレーション（熊本県）で供用。種付け料は非公表（実力から推した額）', '鹿毛', 2026],
  w4232194: [75, 70, 70, 79, 73, 74, 1700, 0.42, -0.4, 51, 71, 10, '', '7戦3勝。重賞1勝。茨城県の牧場で供用', '鹿毛', 2026],
  w4915542: [81, 87, 93, 84, 89, 85, 2000, -0.7, 0.4, 41, 88, 30, '', '40戦10勝。G1 1勝（川崎記念）。スプリングファーム（青森県。荒谷牧場で繋養）で供用', '鹿毛', 2026],
  n2019110114: [45, 39, 36, 41, 45, 39, 1900, 0.23, -0.4, 51, 88, 15, '', '41戦3勝。宮崎県の牧場で供用', '栗毛', 2026],
  w2993880: [80, 86, 77, 79, 81, 85, 2300, 0.7, 0, 53, 84, 60, '', '33戦4勝。G1 1勝（東京優駿）。ストームファームコーポレーション（熊本県）で供用。種付け料は非公表（実力から推した額）', '黒鹿毛', 2026],
};

// 名牝（FM と同じ並び。12番目は値段(万円)。自分のG1勝ち・獲得賞金と産駒の成績からの式。tools/stud/dams.txt）
const FM_ADD = {
  w87170: [85, 85, 84, 90, 85, 87, 2200, 0.7, -0.4, 50, 74, 92000, '', '12戦9勝。G1 3勝（桜花賞・優駿牝馬・エリザベス女王杯）', '青鹿毛', 2026],
  w351728: [88, 83, 86, 88, 84, 89, 1900, 0.7, -0.4, 61, 77, 84300, '', '19戦10勝。G1 2勝（桜花賞・優駿牝馬）', '鹿毛', 2026],
  w191838: [86, 82, 82, 86, 79, 84, 1900, 0.7, -0.4, 68, 73, 76000, '', '11戦7勝。G1 1勝（桜花賞）', '栗毛', 2026],
  w411279: [92, 77, 86, 89, 82, 89, 1600, 0.7, -0.4, 47, 76, 93500, '', '16戦7勝。G1 3勝（阪神3歳牝馬S・桜花賞・スプリンターズS）', '黒鹿毛', 2026],
  w167785: [83, 89, 83, 83, 91, 82, 2200, 0.7, -0.4, 57, 72, 217000, '', '9戦4勝。G1 2勝（桜花賞・優駿牝馬）', '鹿毛', 2026],
  w274871: [88, 85, 85, 92, 86, 86, 2100, 0.7, 0, 40, 78, 86900, '', '20戦10勝。G1 2勝（阪神3歳牝馬S・エリザベス女王杯）', '黒鹿毛', 2026],
  w214779: [84, 86, 84, 88, 86, 85, 2200, 0.7, 0.4, 49, 80, 86300, '', '25戦4勝。G1 2勝（優駿牝馬・エリザベス女王杯）', '鹿毛', 2026],
  w19273: [90, 94, 98, 88, 95, 91, 2100, -0.42, 0.4, 47, 89, 137700, '', '42戦16勝。G1 7勝（エリザベス女王杯・エンプレス杯・川崎記念）', '鹿毛', 2026],
  w30174: [86, 92, 90, 87, 85, 87, 2200, 0.7, -0.4, 65, 78, 114000, '', '21戦10勝。G1 5勝（阪神3歳牝馬S・優駿牝馬・秋華賞）', '鹿毛', 2026],
  w403971: [84, 75, 88, 88, 78, 87, 1500, 0.7, 0.4, 44, 82, 78400, '', '28戦8勝。G1 1勝（桜花賞）', '黒鹿毛', 2026],
  w150783: [86, 82, 89, 86, 82, 84, 2000, 0.7, -0.4, 65, 76, 93400, '', '16戦7勝。G1 3勝（桜花賞・秋華賞・エリザベス女王杯）', '鹿毛', 2026],
  w197408: [90, 69, 86, 88, 90, 83, 1200, 0.7, 0.4, 51, 82, 85300, '', '28戦10勝。G1 2勝（スプリンターズS・高松宮記念）', '鹿毛', 2026],
  w290861: [92, 88, 87, 91, 91, 88, 2100, -0.14, 0.4, 53, 78, 79000, '', '21戦6勝。G1 1勝（エリザベス女王杯）', '鹿毛', 2026],
  w345550: [85, 82, 81, 91, 86, 85, 1900, 0.7, -0.4, 64, 77, 93500, '', '18戦7勝。G1 3勝（阪神3歳牝馬S・桜花賞・秋華賞）', '鹿毛', 2026],
  w36837: [89, 87, 90, 88, 87, 83, 1900, 0.7, -0.4, 53, 75, 85600, '', '15戦8勝。G1 2勝（秋華賞・エリザベス女王杯）', '鹿毛', 2026],
  biwaheidi: [80, 71, 76, 78, 77, 74, 1700, 0.7, 0, 51, 73, 184400, '', '10戦4勝。G1 1勝（阪神3歳牝馬S）', '青鹿毛', 2026],
  w53099: [86, 88, 85, 84, 90, 83, 2100, 0.7, -0.4, 47, 76, 93200, '', '16戦5勝。G1 3勝（桜花賞・優駿牝馬・秋華賞）', '栗毛', 2026],
  admiregroove: [83, 85, 85, 87, 93, 86, 2100, 0.7, 0, 46, 78, 182000, '', '21戦8勝。G1 2勝（エリザベス女王杯）', '鹿毛', 2026],
  w191846: [87, 77, 89, 91, 83, 89, 1700, 0.7, 0.4, 49, 80, 86300, '', '25戦6勝。G1 2勝（桜花賞・ヴィクトリアM）', '青鹿毛', 2026],
  w279971: [86, 92, 84, 91, 90, 86, 2200, 0.7, 0, 52, 80, 95300, '', '24戦8勝。G1 3勝（秋華賞・宝塚記念・エリザベス女王杯）', '鹿毛', 2026],
  w358187: [88, 81, 85, 86, 82, 89, 1900, 0.7, 0.4, 51, 84, 77500, '', '33戦8勝。G1 1勝（天皇賞（秋））', '鹿毛', 2026],
  w256811: [89, 73, 88, 89, 83, 87, 1500, 0.7, -0.4, 70, 74, 85700, '', '13戦6勝。G1 2勝（桜花賞・NHKマイルC）', '鹿毛', 2026],
  w551196: [83, 86, 81, 82, 85, 81, 2200, 0.7, 0.4, 56, 76, 84400, '', '17戦5勝。G1 2勝（優駿牝馬・秋華賞）', '鹿毛', 2026],
  w504982: [83, 73, 78, 87, 75, 75, 1700, 0.7, 0.4, 50, 81, 77100, '', '27戦5勝。G1 1勝（桜花賞）', '鹿毛', 2026],
  w1591058: [90, 82, 84, 93, 86, 84, 1600, 0.7, 0.4, 41, 80, 77100, '', '24戦8勝。G1 1勝（マイルCS）', '黒鹿毛', 2026],
  w1785051: [85, 92, 82, 89, 86, 87, 2100, 0.42, 0, 46, 75, 77000, '', '14戦4勝。G1 1勝（秋華賞）', '鹿毛', 2026],
  w1955838: [89, 80, 88, 88, 84, 86, 1900, 0.7, -0.4, 60, 77, 130900, '', '19戦7勝。G1 5勝（阪神JF・桜花賞・優駿牝馬）', '鹿毛', 2026],
  w2077914: [75, 88, 73, 80, 79, 77, 2200, 0.7, -0.4, 48, 77, 75300, '', '18戦4勝。G1 1勝（優駿牝馬）', '黒鹿毛', 2026],
  w2143050: [87, 84, 89, 88, 84, 91, 2000, 0.7, -0.4, 67, 71, 75800, '', '7戦4勝。G1 1勝（秋華賞）', '鹿毛', 2026],
  w2335803: [87, 77, 84, 91, 80, 89, 1700, 0.7, 0.4, 42, 83, 78500, '', '30戦7勝。G1 1勝（ヴィクトリアマイル）', '芦毛', 2026],
  w2552956: [84, 84, 81, 83, 80, 81, 1800, 0.7, 0, 50, 78, 85300, '', '21戦5勝。G1 2勝（ヴィクトリアM）', '青毛', 2026],
  w2759413: [82, 88, 86, 88, 88, 88, 2100, 0.7, -0.4, 60, 83, 93200, '', '31戦6勝。G1 3勝（優駿牝馬・秋華賞・エリザベス女王杯）', '鹿毛', 2026],
  w2836714: [84, 89, 86, 88, 86, 88, 2100, 0.7, -0.4, 45, 73, 77200, '', '11戦5勝。G1 1勝（桜花賞）', '鹿毛', 2026],
  w2995986: [88, 85, 85, 87, 86, 87, 2100, 0.7, 0, 53, 79, 78000, '', '23戦6勝。G1 1勝（優駿牝馬）', '栗毛', 2026],
  w3076369: [86, 87, 86, 85, 86, 93, 2200, 0.7, 0, 50, 77, 86300, '', '18戦5勝。G1 2勝（秋華賞・ジャパンC）', '鹿毛', 2026],
  w3091005: [86, 85, 90, 85, 82, 85, 2100, 0.7, 0, 56, 76, 76700, '', '17戦5勝。G1 1勝（エリザベス女王杯）', '鹿毛', 2026],
  w3253318: [86, 88, 81, 92, 84, 87, 2100, 0.7, 0.4, 61, 76, 85700, '', '17戦5勝。G1 2勝（優駿牝馬・秋華賞）', '鹿毛', 2026],
  w3253336: [97, 87, 91, 95, 93, 88, 1400, 0.7, 0.4, 50, 83, 94200, '', '31戦11勝。G1 3勝（ヴィクトリアM・スプリンターズS）', '鹿毛', 2026],
  w3315683: [83, 92, 79, 81, 86, 80, 2300, 0.7, 0.4, 50, 78, 85000, '', '20戦6勝。G1 2勝（エリザベス女王杯・宝塚記念）', '黒鹿毛', 2026],
  w3424675: [85, 84, 87, 84, 85, 79, 1900, 0.7, -0.4, 50, 71, 76600, '', '6戦5勝。G1 1勝（優駿牝馬）', '黒鹿毛', 2026],
  w3502831: [88, 82, 81, 93, 83, 88, 1800, 0.7, 0, 51, 76, 88100, '', '17戦4勝。G1 2勝（秋華賞・ドバイターフ）', '青毛', 2026],
  w3517984: [86, 88, 85, 84, 88, 93, 2100, 0.7, 0, 47, 77, 77900, '', '19戦6勝。G1 1勝（エリザベス女王杯）', '黒鹿毛', 2026],
  w3513995: [82, 79, 88, 86, 79, 89, 1900, 0.7, -0.4, 50, 76, 84000, '', '16戦5勝。G1 2勝（阪神JF・優駿牝馬）', '青鹿毛', 2026],
  w3594590: [87, 83, 85, 89, 85, 82, 1700, 0.7, 0, 80, 77, 78300, '', '19戦4勝。G1 1勝（NHKマイルC）', '芦毛', 2026],
  w3690348: [88, 91, 87, 93, 84, 87, 1900, 0.7, 0.4, 51, 84, 86200, '', '33戦8勝。G1 2勝（秋華賞・ナッソーS）', '鹿毛', 2026],
  w3701935: [82, 82, 80, 86, 84, 82, 2200, 0.7, 0, 50, 75, 76600, '', '15戦4勝。G1 1勝（エリザベス女王杯）', '黒鹿毛', 2026],
  w3531249: [92, 99, 93, 96, 99, 95, 2300, 0.7, 0.4, 42, 79, 106600, '', '22戦7勝。G1 4勝（エリザベス女王杯・宝塚記念・コックスプレート）', '黒鹿毛', 2026],
  w3852287: [90, 83, 83, 94, 90, 85, 1800, 0.7, 0.4, 50, 76, 86400, '', '17戦7勝。G1 2勝（ヴィクトリアマイル・香港カップ）', '芦毛', 2026],
  w3695529: [90, 88, 87, 89, 86, 89, 2200, 0.7, 0.4, 57, 77, 104600, '', '19戦7勝。G1 4勝（阪神JF・エリザベス女王杯・大阪杯）', '栗毛', 2026],
  w3903827: [92, 95, 87, 92, 92, 90, 2300, 0.7, 0, 56, 76, 106600, '', '17戦8勝。G1 4勝（秋華賞・宝塚記念・有馬記念）', '芦毛', 2026],
  w4028715: [91, 78, 86, 89, 87, 82, 1300, 0.7, 0, 47, 77, 78400, '', '18戦5勝。G1 1勝（阪神JF）', '鹿毛', 2026],
  w3948003: [92, 97, 93, 97, 97, 92, 2100, 0.7, 0.4, 49, 76, 105300, '', '16戦8勝。G1 4勝（優駿牝馬・QE2世C・BCF&Mターフ）', '鹿毛', 2026],
  w4115257: [88, 88, 87, 87, 86, 89, 2100, 0.7, 0, 57, 74, 94700, '', '13戦5勝。G1 3勝（桜花賞・優駿牝馬・秋華賞）', '青鹿毛', 2026],
  w4124686: [86, 88, 87, 91, 89, 89, 2200, 0.7, 0.4, 49, 79, 78700, '', '22戦6勝。G1 1勝（香港ヴァーズ）', '栗毛', 2026],
  w4337123: [81, 83, 75, 81, 82, 77, 2300, 0.7, 0, 63, 75, 76100, '', '15戦2勝。G1 1勝（優駿牝馬）', '青鹿毛', 2026],
  w4308132: [83, 86, 79, 81, 85, 78, 2100, 0.7, -0.4, 47, 72, 75900, '', '9戦4勝。G1 1勝（秋華賞）', '黒鹿毛', 2026],
  w4574759: [85, 85, 86, 89, 86, 85, 2100, 0.7, 0, 51, 75, 87600, '', '15戦3勝。G1 2勝（桜花賞・優駿牝馬）', '黒鹿毛', 2026],
  w4549234: [90, 84, 88, 88, 84, 88, 1700, 0.7, 0, 47, 77, 79500, '', '18戦5勝。G1 1勝（マイルCS）', '鹿毛', 2026],
  w4560984: [81, 86, 85, 85, 82, 88, 2200, 0.7, 0.4, 46, 77, 85100, '', '18戦6勝。G1 2勝（秋華賞・エリザベス女王杯）', '鹿毛', 2026],
  w4665630: [84, 90, 84, 88, 88, 83, 2300, 0.7, 0, 51, 79, 78100, '', '23戦6勝。G1 1勝（エリザベス女王杯）', '鹿毛', 2026],
  w4472593: [93, 82, 94, 91, 83, 94, 1600, 0.7, 0.4, 49, 76, 95600, '', '17戦7勝。G1 3勝（安田記念・ヴィクトリアM）', '青鹿毛', 2026],
  w4853422: [91, 85, 87, 90, 85, 89, 1900, 0.7, 0, 55, 74, 76600, '', '13戦4勝。G1 1勝（エリザベス女王杯）', '鹿毛', 2026],
  w4847659: [87, 88, 79, 86, 92, 81, 2200, 0.7, -0.4, 50, 76, 85200, '', '16戦4勝。G1 2勝（優駿牝馬・秋華賞）', '鹿毛', 2026],
  w4917007: [85, 85, 80, 90, 87, 83, 2000, 0.7, -0.4, 49, 76, 77400, '', '17戦3勝。G1 1勝（桜花賞）', '鹿毛', 2026],
  w4829277: [88, 81, 84, 86, 83, 84, 1700, 0.7, 0, 47, 72, 69300, '', '9戦4勝。重賞2勝', '黒鹿毛', 2026],
  w4872918: [85, 91, 83, 92, 86, 94, 2300, 0.7, 0, 67, 75, 96600, '', '15戦5勝。G1 3勝（ホープフルS・有馬記念・エリザベス女王杯）', '鹿毛', 2026],
  w4820020: [88, 77, 93, 91, 85, 84, 1500, 0.7, 0, 40, 74, 86200, '', '12戦6勝。G1 2勝（阪神JF・ヴィクトリアM）', '黒鹿毛', 2026],
  w3609517: [95, 99, 97, 99, 99, 98, 2400, 0.7, -0.4, 40, 77, 134400, '', '19戦15勝。G1 11勝（オークスステークス・愛オークス・KGVI&QES）', '鹿毛', 2026],
  w3798893: [99, 99, 99, 99, 99, 99, 1700, 0.7, 0.4, 57, 89, 158600, '', '43戦37勝。G1 25勝（クイーンズランドオークス・エプソムH・コックスプレート）', '鹿毛', 2026],
  w1600079: [95, 97, 99, 99, 97, 99, 1800, -0.7, 0.4, 40, 78, 152400, '', '20戦19勝。G1 13勝（アップルブロッサムH・ヴァニティーH・レディーズシークレットS）', '黒鹿毛', 2026],
  w2326749: [99, 99, 99, 99, 99, 99, 1200, 0.7, 0.4, 54, 80, 145400, '', '25戦25勝。G1 15勝（パティナックファームクラシック・ライトニングS・ニューマーケットH）', '黒鹿毛', 2026],
  w1616166: [96, 92, 99, 99, 95, 98, 1700, 0.7, 0.4, 40, 81, 150000, '', '27戦17勝。G1 14勝（ロートシルト賞・ムーラン・ド・ロンシャン賞・BCマイル）', '鹿毛', 2026],
  w1451601: [94, 95, 90, 98, 97, 92, 2100, 0.7, -0.4, 42, 71, 123700, '', '7戦7勝。G1 5勝（マルセルブサック賞・プール・デッセ・デ・プーリッシュ・ディアヌ賞）', '鹿毛', 2026],
  w2860033: [95, 99, 99, 99, 99, 99, 2400, 0.7, -0.4, 56, 74, 112200, '', '13戦9勝。G1 6勝（仏オークス・ヴェルメイユ賞・凱旋門賞）', '鹿毛', 2026],
  w393474: [92, 93, 93, 97, 93, 95, 2100, 0.7, 0.4, 50, 79, 122800, '', '22戦10勝。G1 7勝（オークス・愛オークス・BCフィリー&メアターフ）', '鹿毛', 2026],
  w1767203: [92, 88, 99, 91, 91, 96, 1800, -0.7, -0.4, 50, 77, 116100, '', '19戦13勝。G1 5勝（ケンタッキーオークス・プリークネスS・マザーグースS）', '鹿毛', 2026],
  w803053: [90, 92, 99, 90, 95, 99, 1900, -0.7, -0.4, 67, 74, 143300, '', '13戦13勝。G1 8勝（フリゼットS・ベルデイムS・シュヴィーH）', '鹿毛', 2026],
  w2233748: [92, 98, 87, 92, 93, 89, 2100, 0.7, -0.4, 58, 78, 121000, '', '21戦8勝。G1 6勝（英オークス・愛オークス・エリザベス女王杯）', '鹿毛', 2026],
  w2467991: [94, 99, 93, 98, 98, 96, 2400, 0.7, -0.4, 42, 76, 112400, '', '17戦8勝。G1 5勝（ベルリン大賞・バーデン大賞・凱旋門賞）', '鹿毛', 2026],
};

// もとの名牝20頭（js/data/horses.js の FM）の値段も同じ式で付け直す
const DAM_PRICE = { admiregroove: 182000, airgroove: 137200, almondeye: 156100, biwaheidi: 184400, buenavista: 128800, cesario: 217000, daiwascarlet: 104500, gentildonna: 165000, goldensash: 119300, granalegria: 126900, kind: 217000, ladyblossom: 217000, libertyisland: 105600, manfath: 138500, miesque: 217000, natalma: 102700, orientalart: 217000, sodashi: 94600, somethingroyal: 186900, urbansea: 217000, vodka: 140300, w1451601: 123700, w150783: 93400, w1591058: 77100, w1600079: 152400, w1616166: 150000, w167785: 217000, w1767203: 116100, w1785051: 77000, w191838: 76000, w191846: 86300, w19273: 137700, w1955838: 130900, w197408: 85300, w2077914: 75300, w2143050: 75800, w214779: 86300, w2233748: 121000, w2326749: 145400, w2335803: 78500, w2467991: 112400, w2552956: 85300, w256811: 85700, w274871: 86900, w2759413: 93200, w279971: 95300, w2836714: 77200, w2860033: 112200, w290861: 79000, w2995986: 78000, w30174: 114000, w3076369: 86300, w3091005: 76700, w3253318: 85700, w3253336: 94200, w3315683: 85000, w3424675: 76600, w345550: 93500, w3502831: 88100, w3513995: 84000, w351728: 84300, w3517984: 77900, w3531249: 106600, w358187: 77500, w3594590: 78300, w3609517: 134400, w36837: 85600, w3690348: 86200, w3695529: 104600, w3701935: 76600, w3798893: 158600, w3852287: 86400, w3903827: 106600, w393474: 122800, w3948003: 105300, w4028715: 78400, w403971: 78400, w411279: 93500, w4115257: 94700, w4124686: 78700, w4308132: 75900, w4337123: 76100, w4472593: 95600, w4549234: 79500, w4560984: 85100, w4574759: 87600, w4665630: 78100, w4820020: 86200, w4829277: 69300, w4847659: 85200, w4853422: 76600, w4872918: 96600, w4917007: 77400, w504982: 77100, w53099: 93200, w551196: 84400, w803053: 143300, w87170: 92000, windinherhair: 217000 };

// 時代を越えた名馬（FD）のうち、2026年も日本で供用されている種牡馬と、その2026年の公表の種付け料（万円。非公表は null）。
// ゲームの種付け料は名馬の値から始め、2026年の種牡馬と同じく毎年の種牡馬リーディングで見直す（ほかの名馬は動かさない）
const LEGEND_STAND = { blacktide: null, contrail: 1800, epiphaneia: 1500, equinox: 2500, goldship: 500, kanaloa: 1200, kitasan: 2500, kizuna: 2000, orfevre: 350 };
