// ひづめの系譜: ホーム画面に追加して遊ぶ版のしかけ（service worker）。
// tools/artifact.pl が、版（取っておくファイルの中身から作る）と、取っておくファイルとその SHA-256 の一覧を入れて dist/pages/sw.js に書き出す（ここは元の形）。
// - 入れるとき: ゲームのファイルを1つずつ取り、この版の中身か確かめてから、この版の箱に取っておく。通信がなくても遊べる
//   （手で上げ直している途中で古いファイルと新しいファイルが混ざっていたら、入れるのをやめて次に開いたときにやり直す。
//   ページ './' は、ホストが中身を足すことがあるので、SHA-256 ではなく index.html に入れた版の印で確かめる）
// - ページを開くとき（このゲームのアドレスと index.html だけ）: すぐに取っておいたページを出す。ログイン（Cloudflare Access・ベーシック認証）の
//   期限が切れていても遊べる。ログインし直すときは login.html（ここではさわらない）を開く。/cdn-cgi/（Cloudflare のログインなど）にもさわらない
// - ファイルの読み込み: この版の箱から出す（箱にない物だけ取りに行く）。遊んでいる途中で、新しい版のファイルが混ざらない
// - 新しい版: ブラウザが sw.js の変化に気づくと、新しい箱に取ってから待つ。ページ（js/main.js の pwaStart）が 'skipWaiting' を送り、
//   このゲームを開いているのがそのページだけなら入れ替わる（ほかのタブが遊んでいる途中なら、全部閉じるまで待つ）。古い箱は消す
// - 箱の名前にはこのゲームの置き場（scope）を入れる（同じドメインのほかの置き場の箱を消さない）
// - 字（Google Fonts）は、使ったものを別の箱に取っておく。はじめて開いたときに読んだ字は、ページが一覧を送ってくる
'use strict';
const VERSION = '28dad774ccde';
const FILES = [
  ['./', ''],
  ['css/style.css', '131dde9dda79175e3f4c0964209e9acda3a11d7c273dcca183b6bc776314353f'],
  ['css/racefx.css', '32184f37e0e8656298bc25d68b94dea269e0dd791c81cca0a08350c852ea3479'],
  ['js/util.js', '64ae32db95985151119fb77d6d6f33e5b1e1b96e8c461ed3f7670d57d432dc05'],
  ['js/data/pedigree.js', '819ac8dd2d55ae7831f851fd94f649fa824a93f865e7f83f40c04c6e08e36a07'],
  ['js/data/horses.js', '9e85dd7f3f7e29886ee5b57035193e532edec0afee9db0a564268c3085fbe696'],
  ['js/data/coats.js', '35483757ca33d67bd4219694eaaa799bb74910412818d9d6f18922d0c573bc3f'],
  ['js/data/stock.js', '72ae3803d55b2b495ad51f0843e7a4eb2926396d3fdb5b2f146c638a08bb729d'],
  ['js/data/realdams.js', '327ed5f4326103853c1a1460656b1c6963eb1475dbc548698220001a7471b6bd'],
  ['js/data/sale2026.js', '71928dc8c289b3b75ed334fee5eaddb277b04d8af9026b30a3294f6508991c67'],
  ['js/data/sirefill.js', 'ed322dcaff28abdcd7f83720bca2a96644883758443767e82177263049dc1663'],
  ['js/data/pedfill.js', '9801f66939592fbff0ee507e0129b78eff132b25a225f35a39080e64826d6592'],
  ['js/data/damstatus.js', '1c64ff313c05abee936925d5445254219c2fcceeb219f08cdf8572cf74c00fb6'],
  ['js/data/races.js', '6bcac8834a3f2d89c3895e820eb85133efb2f31b167577412bd6f2a9af1a90d0'],
  ['js/data/courses.js', '7ee00ebade85b77d8daa864b7f6d2d7cb082c704820cdfaf1f1af0881d61e6d6'],
  ['js/data/slopes.js', 'cecd7ecf01593e46a60fc92a11cb02ea929d35c173435f177739aa5e9cce9686'],
  ['js/data/program.js', '78dd8dcfc79c838464db1ed8a6a78d1154d6d33ef4e619b964fa2a6ed8a09425'],
  ['js/data/extra.js', '7c08eac34e89f2c181a8efc9728011078841a1e7ef05a1e6ffa1d6032f20b7ea'],
  ['js/data/raceday.js', 'a06277ef8c5ccb6c4c8767cf84e7b57749bef0c2e551c06de3ce23c1778ec9c4'],
  ['js/data/times.js', 'a581f813c9e1ea7dc7525334c28958fae33d47f17c4ab3ef0453c86a37cce57d'],
  ['js/data/names.js', '5cb4e7c3c6160a9fe12f309f44c71b3e4028f18cc2d6ba0d596fdeb8040650ad'],
  ['js/data/entry.js', '57b895e2b7b8b2df8f1cbc8b89692ec1f7ba47d60385648248b759e5d28f06b3'],
  ['js/data/rivals.js', '716e043728f9f75e56c7cf1737c803881386ecc31c95c6b6ac01ca3cf1e2861f'],
  ['js/data/realnames.js', '32e550ede4d71e2ad473bdc19e4f0c3745c6b88e28d858d1470b78606f9cb078'],
  ['js/data/people.js', '44e1b1ba87456e2cfe5238c0db7cca37b2cd5cfa8a588ffcd07b1236fb0cca11'],
  ['js/data/narseed.js', 'c22ffb7f57b860710262bdb8d72c612f670538ff4f68d1ce55083886858a3db1'],
  ['js/data/ovsseed.js', 'ef99587588cfbc093d3a3378abb861dc2787900964b4989258edd326d84e9596'],
  ['js/data/ovshome.js', 'b459782b9c9a67cae91005a05aa563aa3cfb4d72ac410e7ebcaee8cd863a1b11'],
  ['js/data/ovsstud.js', 'a97c1d2653fe2afa8a073c1b2be8792fab03ee7c7641b2566dfd82d311b91438'],
  ['js/data/ovssale.js', 'f55e74637eb7b0116a996adb604b68e7411876549c54a3e57430bb762cce0c71'],
  ['js/data/local.js', '1bd222c8fd8615e759598512dd9896f0d8a45499329e47c3a6219a726cd6ca42'],
  ['js/data/monbetsu.js', '4c0eaf79e740a736247150b43f0fa98316fa3c79c016ed3bfcf9197239ec32bf'],
  ['js/data/loccert.js', 'e21ade8364e31733fc76f243b9126aac4a270002bcfb621947a8cea9664fdfc0'],
  ['js/data/locprog.js', 'aecfa96c45173cf76297bed014b8dcef4523caa896ef27e837d2aab16a41a1bf'],
  ['js/data/jramarks.js', '4c7976a86b806c4c929e7d2f62afe55978c59bfc93bbd772f24dbe6a956c60a9'],
  ['js/data/expedition.js', '23654366a9e3bed372e6d470a6986984b69b83fff04b86b9aa33e88c12478252'],
  ['js/data/exchange.js', 'a795cf29a45b14148a828388a1f733c8fc9ef515cfabc081686508665867c659'],
  ['js/core/state.js', '5b2157fb54125372b7f717de92435dcbf2eae0bc721b0a5d2e7fd652dfd9dce4'],
  ['js/core/program.js', 'b513c8cfa0bf54e713c478e8d229b437a4735c2e41bf7940d98ff8965a6ab333'],
  ['js/core/raceday.js', '64a1a8383ab2698c34a60fe45742ed4494caff0e9932ef3fff49783c9892b840'],
  ['js/core/pedigree.js', 'ff44789d7165c3752318af9ca8ed1c6b0278c0caf9014bbdeaf8fa494b7ca06e'],
  ['js/core/ability.js', 'b1790ab3046a7d735158b0b10010587d5e3eff26328790f09e6c42a6ccfab470'],
  ['js/core/genetics.js', 'bce8e4c29b6c8c3d2b546ec4de2a5d4f0830e2e39eb193d1c58f86fd7811a7e6'],
  ['js/core/breeding.js', '8cb88731682382be55e2aa90d2dc52601257771a289943f28d654a0be25d25ae'],
  ['js/core/races.js', '434d03b6d09755ba6abcdf1aa25f42b0ec5f74744a93ec6284605dc5dd087a77'],
  ['js/core/entry.js', 'bbd3cadd4e7850058f09b2db3301d867e4d67eabe1102f4d845f0bb485fb29cb'],
  ['js/core/rating.js', '31c1e36e9d656e91d644c1f995bc7f22c6ef3d648d986f925895ca0df515a0ae'],
  ['js/core/rivals.js', '5fc3e14471a0d2c7d5811afedf247414c3516348dbf79b4128b617ab9beb4a11'],
  ['js/core/world.js', '1a7cbc9d89ec1b2edec5daf78f04bf941902f156a004f9b247690c7bb9ff5005'],
  ['js/core/local.js', 'fa5769baef50a5d285a3929a90cc9aee2cad85f0fd976af5e2813763f6d8801f'],
  ['js/core/locjra.js', '79091d136a32eb53fbd3f4efa05aeb448faad1681d70267ae339c7ed83113ad0'],
  ['js/core/narrival.js', '6080c9b10515a90298f4e8ec234ce3d6e55f9db59e177daf9c31d2c428c12872'],
  ['js/core/expedition.js', 'e2cdb79664cc81d56bad9d357b8db0c467e52a43b44328932dd13e38938181f9'],
  ['js/core/exchange.js', '679d211139f59ad0f4cc78bf874ff4d93e6340ce0667d123e9b3bb88113082ff'],
  ['js/core/herd.js', '569d17a6fc6df4e2acb91de1f4c5b4800f259c448eea16526e2787216191fe88'],
  ['js/core/rotation.js', 'bd51f6379578cf854e31946a43b96e94d311c84d09d021ba716867f71009fc95'],
  ['js/core/comments.js', 'a8139c761bc1a984592f8c8e483e81ada6df1cd69771eaf002459c61285ad97c'],
  ['js/core/search.js', '5794b63d91769e06bb7b0ecca7fffa507c78431d0e1b26ac34801e419e59badc'],
  ['js/core/dams.js', 'da4036aac0c3c22a9bef0b01c64f3979aa9efb78974b8896d16f47858e75fb1a'],
  ['js/core/people.js', '6e2066fc0cca117ded356e4670a0605c1c9b3d4f683b4323d8e3da6da334258a'],
  ['js/core/leading.js', '7b1bab94306c17a593558b123f5497429d67fec531730a1216ff3d8faa5ca7d7'],
  ['js/core/narleading.js', '015637ee37d61504f58a9c672202129527df7f5c1eb555ac84f27f578b88a96d'],
  ['js/core/maresale.js', 'bcd58aae32d800ba9d8d01fc0b0fda03a15c16f155fe7f8703fe364d3c542cfe'],
  ['js/core/season.js', 'af77098e396f574c0427c86781b1690b891af61e48da357374466d48ea3253bf'],
  ['js/core/sales.js', '9df6fea1ae1e8b52382294a097e764b7cba0d413d80cf2b6e63c16e94815db99'],
  ['js/core/ovssale.js', 'cd13fbfa82bed73f170aa2c70f772306334e1e14a4a646f2495abd7d3f8899bf'],
  ['js/core/consign.js', '090702a130cbaaab762a20f704925fa255c822d89fab79c5783e8967110d74f2'],
  ['js/core/actions.js', '6a4acb65e62c33ae6dff59b31907bc3cc8f70d89cc6959c9a585d1ea9f5ed25f'],
  ['js/core/save.js', '8e17d85c30eaeb6e902a4eef6a4933e661f4c70b6183822579f06effb287b40a'],
  ['js/ui/parts.js', 'e7fee5f44f88fa7e11f968bf9f82f21a036093275dd17e9973c3a23f2a69d520'],
  ['js/ui/app.js', 'a3861b7e8219659956ea2d838245c0f0c536bf2b4ed0b303044284d1f9eb5345'],
  ['js/ui/farm.js', 'fec326255be83c72fb1672611b31fd91c94d64d575d05753706de540a98e1faa'],
  ['js/ui/race.js', '5cbc7e0c36ef12560c1490be49a279c01d3983cd068bd3dab8b24f8ba9037d9e'],
  ['js/ui/local.js', '60f56f5e4dbd8aa3e3156dc6c6cffb2f0497409d31a666a808076b5d202d23c9'],
  ['js/ui/locjra.js', '83c05a221dd6995e2cfa726f89ae74d0f8658da5a02d156aae34b9c56218eef5'],
  ['js/ui/search.js', 'f06ff27097821c7d37b91e286cad9dac79af5897fc8a36fa3665c8c82b7aa3d4'],
  ['js/ui/rivals.js', '4a47fb68dc089953be10c9443d423d0f12d632b03eccbc87ba18e0ed89ddd13e'],
  ['js/ui/breed.js', '217ed03b975520466423f27dece06ede922a39c727ccf42fe7ebbb9a09243d8b'],
  ['js/ui/market.js', 'fbf80368b6875d11411c96ae3131fd338969c9a4ffb6bf649d5c7759716e8f64'],
  ['js/ui/consign.js', '055ca286aa385fd327aff1a6ce72f8197d612076f338a797a04fa705ed987197'],
  ['js/ui/lineage.js', '69b5bbdda3f8285c5c6a3b4194865c60f86c570704e3e254d8cefd2e6a5bd7ca'],
  ['js/ui/records.js', '6e858bb3e4841c603aa789356fc58c76204df801449cb970d5cc8dc086a6b3ba'],
  ['js/ui/narrecords.js', '5f2d6bc9d241a689de253b4c3ef33eeaa7ca7dfe971e67a0755067c4c6d0187e'],
  ['js/ui/course.js', 'a9c913028d30c80098d50f7de31b3b266cfd8ccdd4dc9aa0a01d0c80f290af4c'],
  ['js/ui/horse.js', '92f94504b1735c9b78c5d880294123a9ee98f9caeae25e97ed4d2f78d2acf327'],
  ['js/ui/modal.js', 'ad6a5c28f4b7c83de5b2c477688c7bb1d7357578fdfd9c19fdb7bcddd219922b'],
  ['js/ui/replay.js', '20d8cc3c3f2666432a0581eff200fb626db18bd6d08cb3bfbb0130cb95dd16d2'],
  ['js/ui/fxload.js', '2b3f2500fd8142a1aa1659a790905823c9ec59c976d91a8411f44538e1c15392'],
  ['js/ui/title.js', '1287fa02600314676c3267f3288859d94de2ba4ec1f67aa794aea56cb616fa19'],
  ['js/main.js', 'e32d2976d3336eee44b4fe9152ae99d394ebcdc7153997f6c170a969c433980b'],
  ['js/ui/racefx/motion.js', 'fd15d57ecbadfc94eb5567e55cf8498d6d452460ff7f2bed906efafdb09868df'],
  ['js/ui/racefx/figures.js', '38b364143481a6f74c4eda9d903f6f09ba6fbbecb07c8a3e0e91e203a16f4a3d'],
  ['js/data/horse-parts.js', 'c718b016f3d989752a412050811e117a8a4d8d01fd0546522ef05f7e287abf8c'],
  ['js/data/jockey-parts.js', 'f9b4e45eddfad626640d62f4e6d0fa959348dbcd2e38692a159b11487079bc8d'],
  ['js/data/horse-frames.js', 'b08a06fb96dd5671e8b2c6239a06087d39025cc9687239edc763d14ca27ce7e0'],
  ['js/data/jockey-frames.js', 'cd6b793f8ce409d2f8e78db0697bf4174d59e484290f81421ae527320359a993'],
  ['js/ui/racefx/parts.js', 'da8c168b7fdcbe6ba095e0d16e1d9716492e8a620ac81b2b869b4a8c18abf7c0'],
  ['js/ui/racefx/overhead.js', 'c9c23f7295dba251a5d14583007e7febd0b4de3d597367a0f59124978bc19987'],
  ['js/ui/racefx/scenery.js', '3aaa3d9255f3ac7fe3da603d9822eccc485b7198032aee57c8355f57bb64ba0f'],
  ['js/ui/racefx/goalpost.js', '94c92efe95381cd5ecfa6ab3b6a57ddecf14585e681d8b422db0779d889e7875'],
  ['js/ui/racefx/side.js', 'd0e944c9896af9421f7bfcb83d02d1e8d3ee21b01d9ed2c66f7d859bebda04f1'],
  ['js/data/jockeycam-frames.js', '49c447aced72d678c6d272063a9bf5149c12321e3f29eeabd9519061750c635d'],
  ['js/ui/racefx/jcam.js', '269ee88cfee94812be5029f727127636eadec42fef14c02a8323aab09fe5dbed'],
  ['js/ui/racefx/jockey.js', '5464ebb3e40edb3a22912d424e172e515af7b1893a13df5b589fd9e8b11d8402'],
  ['js/ui/racefx/broadcast.js', 'fb7829bd050bcc303ceee6de8534e6e012e06c0b378ed3a8fe61cd796799d631'],
  ['js/data/scenery/tokyo.js', '6a2b727a82c993870d46b1f2ed858da81760b2e63c1cc76a7a03a4e8643e68ae'],
  ['js/data/goalpost/tokyo.js', 'f4cc454d6cb943693f2260337a0d6ba8a97eee25020c2f065b1427dcb4540fd5'],
  ['js/data/goalpost/nakayama.js', '32eca5d4f98997490626ed7ddf3c52a4024369baba032b745d9af2db2eb55d3d'],
  ['js/data/goalpost/kyoto.js', 'b3b6eea5ec4ae88e0080ad0e98184376f901dcac1e0dd5b1643855c0cbd0fbfd'],
  ['js/data/goalpost/hanshin.js', '37a8526e0e0a3ef3c3b5833571fe48db21413e7a29515c857a19da320ed5c7f5'],
  ['js/data/goalpost/chukyo.js', 'a9bcac87fbc27895d23c31e45775d7e6668b1c5e91a73d8305848776f6410b4d'],
  ['js/data/goalpost/niigata.js', '31b8ac2c0b2e5774df8d62672d10c55c51eb76a8ed6c87d25d3ce42f189eaed4'],
  ['js/data/goalpost/sapporo.js', '10a3b8426b7ce79eee32ae1eb76bc754e6e93ce6fea3782d361e02899fcbd924'],
  ['js/data/goalpost/hakodate.js', 'c522aa8f4e0945d0f1dd5d68d3c60a46dac02485a23999f3187c374eeb50c281'],
  ['js/data/goalpost/kokura.js', 'd97b2e02fec84005778d6c49a5fd91f53846bc88fd3d709a97258b702a17b69f'],
  ['js/data/goalpost/fukushima.js', '87b7b8f00b9aa1ca5563608997846ad24eff95124645942764a2c1e7c6315115'],
  ['js/data/goalpost/oi.js', 'f26ea7e96dfd075173e12d541889f15605ff85320ce2412ca0f4389587ac6429'],
  ['js/data/goalpost/funabashi.js', '929be0c05270a2bc6337d6c756f474cc740bc755f2a3a9b9ba5a8c5268e01bda'],
  ['js/data/goalpost/urawa.js', 'b6f43196f3127ab7227cde8c866eaad03662e25cac195af2263d6a756c3fa057'],
  ['js/data/goalpost/kawasaki.js', '13ad6ffc1f68b6dacc2ae27f8b9c374359c7e08cb2a6f110930f1b7184933e53'],
  ['js/data/goalpost/monbetsu.js', '1f4d6e8cd3b75887b6b4afc3d06f4e11a375e80c090a7511c33f39222ef7528d'],
  ['js/data/goalpost/morioka.js', '946137fe612d1991f746a85fca0d50bea46bd344d117cca66bd8c45811bfb6e4'],
  ['js/data/goalpost/nagoya.js', 'aafef72365d5912be20ea23ea2a01112707433acc78387f16e59b8aa63ba6aae'],
  ['js/data/goalpost/sonoda.js', 'bb8615378085cb1d956211083d1adc3f0d3f97b64a717a2718e1fc6c8b9c1167'],
  ['js/data/goalpost/kanazawa.js', '24d5dcab31b8056c8886853e3d171d444956c70d05b48b11605593ed3c1eeaa7'],
  ['js/data/goalpost/saga.js', '1faa7c82dcb2bd6a723b16b42acd12c6bfcf0ab4834f0bec749f32d00120285f'],
  ['js/data/goalpost/kochi.js', 'ab950ccb4bcea0ba9a8de7dfe45f37b99037f71574beb7d26afb38c9ae940272'],
  ['js/data/goalpost/longchamp.js', '88042316ae9d8bd957f6cf8072006f9155d54aa07cce6d1fce570e35c04ece58'],
  ['js/data/goalpost/seoul.js', '6851b376a96e947924e7869ce04a49a06b7e5837f50f8b45c7ebd9605f3830aa'],
  ['js/data/goalpost/meydan.js', '1af06a10875651ddfb8dddfd8273ebab1d653166c71348ca28798fe9398e7d56'],
  ['js/data/goalpost/riyadh.js', '8318fb788dfb9f08bd67b925757a175e064a51aada1895f49930585bc03196ca'],
  ['js/data/goalpost/shatin.js', '0b93bbacd4a37a530b3bea03e00ed2fc217d98f881ab5242a3e7a46f94cb3b5a'],
  ['js/data/goalpost/flemington.js', '66c985a11d825cda8a57ec8c40aba3d7bcdcd7b027f321099c2dc6e4e5cafe28'],
  ['js/data/goalpost/ascot.js', 'e58d542043e740aeec06ed9db3301920bf84d3e8e01c3651e395a22bf4db290d'],
  ['js/data/goalpost/york.js', '8c0164573eaae086fa0bd4bcc668035a0e2d659174f789179b3b2ed02a7c6283'],
  ['js/data/goalpost/leopardstown.js', '905a8ee8a1ee1cd32a5e67f55d835d34db28d4884f05e2d97265b91b4128463b'],
  ['js/data/goalpost/churchill.js', 'aed491278daa9ff76868f82f27b9622cd5648cc75aa39b6bc7ac122dc9e440bd'],
  ['js/data/goalpost/saratoga.js', 'be8b0ca01af18175592e6f88e889105b248aa516e916d804829d8780e54c22d5'],
  ['js/data/goalpost/keeneland.js', '963be838f47c5f82a202fadafda47fd7b204efa19d26e14cfe286793169394f4'],
  ['js/data/goalpost/gulfstream.js', 'fa12a73f4a0ff3c96f172aba47d60a89c5301894611182b7fa476d3cf1f4cdc3'],
  ['manifest.webmanifest', 'a56352a04d31dcddaf54b302c5b27c20ce88f2288813bc6c8e1c13e1ab6f4266'],
  ['icons/icon-192.png', 'a8c8e64080b69c0a11046c64b86de783cc5cd5741d9c1cf62eed0bc93012a1f1'],
  ['icons/icon-512.png', '0aaa1a8c779b30b8f3e18981d3ec5420dcceb41dc84f42efa72b6d1d97f7a5a5'],
  ['icons/icon-maskable-512.png', '126e4c0dc58861128d5c17fd7dcdc650707c4eadb3837a5ce4daf022e786dc9b'],
  ['icons/apple-touch-icon.png', 'cb91fd93e9c8b0b851a9bb5f37b957d0f9710c661af0e649f01968a72afe1dfe'],
];
const SCOPE = new URL(self.registration.scope);
const P = `hizume:${SCOPE.pathname}:`, CACHE = P + VERSION, FONTS = P + 'fonts';
const scoped = p => new URL(p, SCOPE).href;
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');

// 1つのファイルを取り、この版の中身か確かめて箱に入れる。リダイレクトされた返事は、そのまま使うと開けないので作り直す
async function keep(c, [p, sum]) {
  let r = await fetch(new Request(scoped(p), { cache: 'reload' }));
  if (!r.ok && p === './') r = await fetch(new Request(scoped('index.html'), { cache: 'reload' }));   // フォルダの index.html を出さないサーバー
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  const body = await r.arrayBuffer();
  if (p === './' ? !new TextDecoder().decode(body).includes(`name="hizume-build" content="${VERSION}"`) : hex(await crypto.subtle.digest('SHA-256', body)) !== sum)
    throw new Error(`${p}: この版の中身ではない`);
  // 中身の種類だけを写す（圧縮や長さの見出しは、ほどいた中身と合わなくなる）
  await c.put(scoped(p), new Response(body, { status: 200, statusText: 'OK', headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
}
async function install() {
  const c = await caches.open(CACHE);
  for (let i = 0; i < FILES.length; i += 8) await Promise.all(FILES.slice(i, i + 8).map(f => keep(c, f)));
}
self.addEventListener('install', e => e.waitUntil(install().catch(async err => { await caches.delete(CACHE); throw err; })));
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(P) && k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  const d = e.data;
  if (d === 'skipWaiting') e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(cs => { if (cs.filter(c => c.url.startsWith(SCOPE.href)).length <= 1) return self.skipWaiting(); }));
  else if (d && d.type === 'fonts' && Array.isArray(d.urls)) e.waitUntil(keepFonts(d.urls));
  else if (d === 'probe' && e.source) e.waitUntil(probe().then(login => e.source.postMessage({ type: 'probe', login })));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === SCOPE.origin) {
    if (url.pathname.startsWith('/cdn-cgi/') || !url.pathname.startsWith(SCOPE.pathname)) return;
    if (req.mode === 'navigate') {
      if (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html') e.respondWith(page(req));
      return;   // ほかのページ（login.html など）はふつうに開く
    }
    e.respondWith(file(req));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(font(e));
});

async function page(req) {
  const hit = await caches.open(CACHE).then(c => c.match(scoped('./')));
  return hit || fetch(req);
}
async function file(req) {
  const hit = await caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
  return hit || fetch(req);
}

// ログインし直す必要があるか（ページから聞かれたとき）: ページを、リダイレクトをたどらずに問い合わせる。
// ログインへ回された・401・403 なら true。通信がないときは false（取っておいた版で遊べる）
async function probe() {
  try {
    const r = await fetch(new Request(scoped('./'), { cache: 'no-store', redirect: 'manual' }));
    return r.type === 'opaqueredirect' || r.status === 401 || r.status === 403;
  } catch (err) { return false; }
}

async function font(e) {
  const c = await caches.open(FONTS), hit = await c.match(e.request);
  if (hit) return hit;
  const r = await fetch(e.request);
  if (r.ok) e.waitUntil(c.put(e.request, r.clone()).catch(() => {}));
  return r;
}
async function keepFonts(urls) {
  const c = await caches.open(FONTS);
  for (const u of urls) {
    if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u) || await c.match(u)) continue;
    try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) { /* 次に使ったときに取る */ }
  }
}
