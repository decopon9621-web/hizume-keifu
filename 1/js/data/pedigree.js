// 血統データ（1,258頭）。JBISとnetkeibaの5代血統表を突き合わせて作成。tools/ped で再生成する
'use strict';

// id|馬名|性|生年|父|母|系統（父系の記録が途切れる馬だけ）。JBISとnetkeibaの5代血統表を突き合わせて作成
const PED_SRC = `
j335180|Gallinule|M|1884|||
j398297|Maid Marian|F|1886|||
j338228|Isinglass|M|1890|||
j401014|Pasquil|F|1890|||
j336641|Grey Leg|M|1891|||
j338269|Persimmon|M|1893|||
j400866|Harpsichord|F|1893|||
j334814|Cyllene|M|1895|||
j399461|Noble Martha|F|1895|||
j338308|Perth|M|1896|||
j399115|Sibola|F|1896|||
j338311|Disguise|M|1897|||
j399124|Colonial|F|1897|||
j399129|Excellenza|F|1897|||
j399141|Merry Gal|F|1897|||
j334769|Sundridge|M|1898|||
j399211|Abbots Anne|F|1899|||
j334820|Rock Sand|M|1900|||
j334884|Chaucer|M|1900|||
j334950|Rabelais|M|1900|||
j399283|Lady Lightfoot|F|1900|||
j399294|Rondeau|F|1900|||
j399296|Rose de Mai|F|1900|||
j334085|Ajax|M|1901|||
j334930|Broomstick|M|1901|||
j399345|Topiary|F|1901|||
j399412|Bar the Way|F|1901|||
j334813|Polymelus|M|1902|j334814|j398297|
j917149|Brielle|F|1902|||
j334903|Marcovil|M|1903|||
j335145|Spearmint|M|1903|||
j334799|Roi Herode|M|1904|||
j336830|Myram|M|1904|||
j338710|Ballot|M|1904|||
j334826|Fair Play|M|1905|||
j336000|White Eagle|M|1905|j335180|j399141|
j338524|Dark Ronald|M|1905|||
j390614|Anchora|F|1905|||
j393254|Bromus|F|1905|||
j393437|Simonath|F|1905|||
j399493|Pietra|F|1905|||
j334817|Bayardo|M|1906|||
j336041|Minoru|M|1906|||
j338363|Ultimus|M|1906|||
j390507|Eglantine|F|1906|j338308|j399296|
j399495|Hors Concours|F|1906|||
j334785|Swynford|M|1907|||
j335086|Sweep|M|1907|||
j336588|Charles O'Malley|M|1907|||
j339138|Whisk Broom|M|1907|||
j390091|Rosedrop|F|1907|||
j399485|Pasquita|F|1907|j334769|j401014|
j334887|Prince Palatine|M|1908|j338269|j399283|
j399451|Lady Hamburg|F|1908|||
j334899|Tracery|M|1909|j334820|j399345|
j387254|Contessina|F|1909|||
j396937|Gay Laura|F|1909|||
j399479|Hour Glass|F|1909|||
j336622|Light Brigade|M|1910|||
j336901|Harmonicon|M|1910|j338311|j400866|
j390316|Catnip|F|1910|j335145|j399115|
j392854|Fly by Night|F|1910|||
j393228|Barrier|F|1910|j336641|j399412|
j399533|Wonder|F|1910|||
j399545|Isette|F|1910|j338228|j917149|
j334798|The Tetrarch|M|1911|||
j334937|La Farina|M|1911|||
j336061|Sardanapale|M|1911|||
j399597|Wild Arum|F|1911|||
j388440|Plucky Liege|F|1912|||
j390088|Blanche|F|1912|||
j390315|Lady Josephine|F|1912|||
j334812|Phalaris|M|1913|j334813|j393254|
j334918|Teddy|M|1913|j334085|j399294|
j336008|Chicle|M|1913|j335145|j399451|
j338380|Clarissimus|M|1913|||
j338907|Hurry On|M|1913|||
j388671|Serenissima|F|1913|||
j390402|Casquetts|F|1913|||
j390509|Mindful|F|1913|j336041|j399461|
j393177|Lady Comfey|F|1913|||
j335993|Polymelian|M|1914|j334813|j399485|
j336611|Brown Prince|M|1914|j338524|j399129|
j338376|Gay Crusader|M|1914|j334817|j396937|
j390083|Scapa Flow|F|1914|j334884|j390614|
j390508|Miss Matty|F|1914|j334903|j393437|
j391052|Simon's Shoes|F|1914|||
j392510|Bonnie Witch|F|1914|||
j399827|Guerriere|F|1914|||
j401385|Molly Desmond|F|1914|||
j334816|Gainsborough|M|1915|j334817|j390091|
j334949|Havresac|M|1915|j334950|j399495|
j335712|Sun Briar|M|1915|||
j388769|Spring Cleaning|F|1915|||
j393553|La Grisette|F|1915|||
j399882|Memories|F|1915|||
j334767|Buchan|M|1916|||
j336042|Stefan the Great|M|1916|||
j336060|Over There|M|1916|||
j336915|Sweep On|M|1916|||
j388579|Rose Leaves|F|1916|j338710|j399124|
j390444|Prosopopee|F|1916|||
j391147|Herodias|F|1916|||
j392976|June Rose|F|1916|j336830|j399493|
j393001|Frizeur|F|1916|||
j399635|Humanity|F|1916|||
j399715|Clodagh|F|1916|||
j334797|Tetratema|M|1917|||
j334825|Man o'War|M|1917|||
j335091|John P. Grier|M|1917|j339138|j399533|
j335144|Spion Kop|M|1917|||
j338378|Abbots Trace|M|1917|j334899|j399211|
j386923|Athasi|F|1917|||
j390044|Blue Glass|F|1917|j334887|j399479|
j392507|Flying Witch|F|1917|j334930|j392854|
j393172|Sweet Music|F|1917|j336901|j399545|
j399733|Quelle Chance|F|1917|||
j399756|Cleopatra|F|1917|||
j334889|Ksar|M|1918|||
j334975|Craig an Eran|M|1918|||
j335121|Black Servant|M|1918|||
j336487|Dis Donc|M|1918|||
j387537|Felkington|F|1918|||
j388512|Quick Thought|F|1918|j336000|j390509|
j390321|Quire|F|1918|||
j392373|Summit|F|1918|||
j334784|Blandford|M|1919|j334785|j390088|
j334872|Sunreigh|M|1919|||
j334886|Rose Prince|M|1919|j334887|j390507|
j387937|Lady Juror|F|1919|||
j388090|Malva|F|1919|j336588|j399597|
j388664|Selene|F|1919|j334884|j388671|
j390478|Zariba|F|1919|||
j392506|Bonus|F|1919|||
j396702|Cicuta|F|1919|||
j399762|Rackety Coo|F|1919|||
j399820|Adrienne|F|1919|||
j399860|Bill and Coo|F|1919|||
j334856|Pharos|M|1920|j334812|j390083|
j334922|Massine|M|1920|||
j334946|Golden Boss|M|1920|||
j334984|Sir Gallahad|M|1920|j334918|j388440|
j335627|Papyrus|M|1920|j334899|j390508|
j387050|Blossom Time|F|1920|||
j387825|Indolence|F|1920|j338376|j393228|
j388887|Teresina|F|1920|||
j390506|Sweetheart|F|1920|j338363|j399635|
j390624|Marguerite|F|1920|||
j395410|Possible|F|1920|||
j400225|Comixa|F|1920|||
j403542|Ishtar|F|1920|||
j335706|St. Germans|M|1921|||
j335747|Winalot|M|1921|||
j387118|Bunworry|F|1921|||
j387757|Heldifann|F|1921|||
j388234|Mumtaz Mahal|F|1921|j334798|j390315|
j388996|Uganda|F|1921|||
j390510|Regal Roman|F|1921|||
j336012|American Flag|M|1922|j334825|j393177|
j336067|Supremus|M|1922|||
j338902|Solario|M|1922|||
j388646|Sceptical|F|1922|j334767|j399715|
j389469|Argentee|F|1922|||
j392508|Mother Goose|F|1922|j336008|j392507|
j392588|La Pompadour|F|1922|||
j399850|Dugout|F|1922|||
j334955|Asterus|M|1923|||
j334959|Rialto|M|1923|||
j335336|Pompey|M|1923|j335712|j399756|
j335471|Display|M|1923|j334826|j396702|
j335519|Haste|M|1923|||
j338888|Biribi|M|1923|||
j387160|Carissima|F|1923|j338380|j390402|
j388843|Sweet Lavender|F|1923|||
j388949|Traffic|F|1923|||
j390605|Flying Diadem|F|1923|||
j390632|Herodiade|F|1923|j336060|j391147|
j392958|Dogaresa|F|1923|||
j393171|Formose|F|1923|||
j399972|Black Maria|F|1923|||
j334855|Sickle|M|1924|j334812|j388664|
j336062|Chance Shot|M|1924|j334826|j399733|
j336612|Brown Bud|M|1924|j336611|j392976|
j387572|Flambino|F|1924|||
j390319|Sarita|F|1924|j334785|j401385|
j390401|Sundry|F|1924|||
j391150|Quick Change|F|1924|||
j391198|Cinq a Sept|F|1924|j334799|j399762|
j334871|Reigh Count|M|1925|j334872|j387254|
j334876|Fairway|M|1925|||
j334936|Bubbles|M|1925|j334937|j388769|
j334958|Brumeux|M|1925|||
j335009|Pharamond|M|1925|j334812|j388664|
j335037|Felstead|M|1925|j335144|j387537|
j335071|Royal Minstrel|M|1925|||
j387339|Delleana|F|1925|||
j387478|Exalted|F|1925|||
j388786|Stephanie|F|1925|||
j390412|Picture|F|1925|||
j400470|Belmona|F|1925|||
j334882|Vatout|M|1926|||
j334973|Artist's Proof|M|1926|||
j335120|Blue Larkspur|M|1926|j335121|j387050|
j336016|Osiris|M|1926|||
j386899|Ariadne|F|1926|j336622|j399820|
j387396|Double Life|F|1926|||
j387993|La Troienne|F|1926|||
j388032|Loika|F|1926|||
j388446|Point Duty|F|1926|||
j390314|Sweep Out|F|1926|j336915|j399850|
j390513|Forteresse|F|1926|j336061|j399827|
j334824|Blenheim|M|1927|j334784|j388090|
j334838|Chateau Bouscaut|M|1927|||
j334844|Beau Pere|M|1927|||
j335058|Gallant Fox|M|1927|||
j335440|Caruso|M|1927|j335993|j393172|
j335688|Singapore|M|1927|||
j339289|Bull Dog|M|1927|j334918|j388440|
j386838|Alcibiades|F|1927|j336067|j390510|
j388367|Papalona|F|1927|||
j388603|Rueful|F|1927|||
j390398|Baton Rouge|F|1927|||
j391256|Beloved|F|1927|j339138|j399860|
j394772|Peace|F|1927|j336042|j399882|
j334885|Prince Rose|M|1928|j334886|j387825|
j335051|Pilate|M|1928|||
j335514|Halcyon|M|1928|||
j335538|Jamestown|M|1928|||
j336045|St. Brideaux|M|1928|||
j338418|Tourbillon|M|1928|||
j339366|Equipoise|M|1928|||
j387114|Buckup|F|1928|||
j387544|Fib|F|1928|||
j387562|Firetop|F|1928|j334825|j392373|
j387957|La France|F|1928|||
j388069|Mah Mahal|F|1928|j334816|j388234|
j388301|Nogara|F|1928|j334949|j390316|
j390529|Tenez|F|1928|||
j391115|Guiding Star|F|1928|||
j391733|Sun Miss|F|1928|||
j334919|Dastur|M|1929|||
j334945|Gold Bridge|M|1929|j334946|j390605|
j387113|Brushup|F|1929|||
j387365|Dinner Time|F|1929|||
j387879|Jury|F|1929|||
j388663|Sekhmet|F|1929|j336061|j390444|
j388995|Udaipur|F|1929|||
j390046|Nash Light|F|1929|||
j390499|Riot|F|1929|||
j335089|King Salmon|M|1930|||
j335128|Alchimist|M|1930|||
j335259|Coup de Lyon|M|1930|j335747|j390401|
j335442|Casterari|M|1930|||
j335660|Requiebro|M|1930|||
j338878|Hyperion|M|1930|j334816|j388664|
j386503|Tolerate|F|1930|||
j386912|Artistic|F|1930|j334816|j403542|
j386918|Assignation|F|1930|j334918|j391198|
j387040|Black Queen|F|1930|j335336|j399972|
j387996|Lavendula|F|1930|j334856|j388843|
j388122|Mauretania|F|1930|||
j388165|Miss Bunting|F|1930|||
j388511|Quickly|F|1930|j335519|j388786|
j388720|Sister Sarah|F|1930|j338378|j390319|
j388997|Una|F|1930|j334797|j388996|
j390309|La Chica|F|1930|j335086|j393553|
j390634|Finnoise|F|1930|||
j333075|プリメロ|M|1931|||
j334078|Admiral Drake|M|1931|j334975|j388440|
j334921|Maravedis|M|1931|j334922|j389469|
j334988|Brantome|M|1931|||
j335048|Badruddin|M|1931|||
j335470|Discovery|M|1931|j335471|j386899|
j336671|Peace Chance|M|1931|j336062|j394772|
j385370|Rosy Legend|F|1931|||
j387142|Campanula|F|1931|||
j387317|Dalmary|F|1931|j334784|j391052|
j387832|Instantaneous|F|1931|j338907|j390412|
j388120|Mata Hari|F|1931|||
j388930|Tofanella|F|1931|||
j389724|Bread Card|F|1931|||
j390419|Incandescent|F|1931|||
j392511|Occult|F|1931|j336487|j392510|
j401546|Nine|F|1931|||
j333123|月友|M|1932|||
j333161|セフト|M|1932|||
j334245|Fair Trial|M|1932|j334876|j387937|
j334842|Bahram|M|1932|||
j334873|Balladier|M|1932|||
j335615|Omaha|M|1932|j335058|j387572|
j386953|Banish Fear|F|1932|j335120|j390632|
j387049|Bloodroot|F|1932|||
j387229|Clairvoyante|F|1932|||
j387408|Dulce|F|1932|||
mumtazbegum|ムムタズベガム|F|1932|j334824|j388234|
j388248|Myrtlewood|F|1932|j335120|j393001|
j388867|Tara|F|1932|||
j389343|Nandi|F|1932|||
j390320|Lady Sarah|F|1932|||
j334428|Precipitation|M|1933|j338907|j387396|
j334489|Sind|M|1933|||
j334823|Mahmoud|M|1933|j334824|j388069|
j334901|Vatellor|M|1933|||
j335057|Flares|M|1933|j335058|j387572|
j335060|Bold Venture|M|1933|j335706|j395410|
j335097|Abjer|M|1933|j334955|j390478|
j338864|Mieuxce|M|1933|||
j386913|Art Paper|F|1933|j334973|j390321|
j387206|Chevalerie|F|1933|||
j387276|Cosquilla|F|1933|j335627|j388512|
j387380|Djezima|F|1933|||
j387539|Feola|F|1933|||
j387575|Flaming Swords|F|1933|j334825|j387478|
j387745|Harina|F|1933|||
j387904|Kong|F|1933|||
j388630|Sansonnet|F|1933|||
j388793|Stop Watch|F|1933|||
j388915|Tide-way|F|1933|||
j400473|Forever Yours|F|1933|||
j334218|Donatello|M|1934|j334824|j387339|
j334576|War Admiral|M|1934|j334825|j387113|
j335118|Atys|M|1934|||
j335441|Case Ace|M|1934|j334918|j390506|
j335477|El Greco|M|1934|||
j336190|Formor|M|1934|j334889|j393171|
j386446|Savage Beauty|F|1934|||
j386971|Batika|F|1934|||
j387226|Cinquepace|F|1934|j336612|j386918|
j387933|Lady Glory|F|1934|j336012|j391256|
j388171|Miss Dolphin|F|1934|||
j390413|Rockfoil|F|1934|||
j390635|Tarentella|F|1934|||
j390996|La Favorite|F|1934|j338888|j392588|
j391053|Broad Ripple|F|1934|||
j393046|Rouge et Noir|F|1934|j335706|j390398|
j334138|Bois Roussel|M|1935|j334882|j388440|
nearco|ネアルコ|M|1935|j334856|j388301|
j334854|Unbreakable|M|1935|j334855|j390044|
j334943|Bull Lea|M|1935|j339289|j388579|
j334979|Bunty Lawless|M|1935|||
j334983|Fighting Fox|M|1935|j334984|j390624|
j335008|Menow|M|1935|j335009|j386838|
j335555|Legend of France|M|1935|||
j336237|Foxglove|M|1935|||
j387026|Biologie|F|1935|||
j387269|Coronis|F|1935|j338418|j387757|
j387291|Creole Maid|F|1935|||
j388199|Miyako|F|1935|j335091|j390309|
j388648|Schiaparelli|F|1935|||
j388758|Sparkle|F|1935|||
j388838|Sweet Aloe|F|1935|||
j389103|Wild Violet|F|1935|||
j395662|Rare Bloom|F|1935|||
j334145|Bozzetto|M|1936|j334856|j387118|
j334291|Heliopolis|M|1936|||
j334418|Pharis|M|1936|j334856|j387160|
j334596|Birikil|M|1936|||
j335050|Eight Thirty|M|1936|j335051|j387365|
j335104|Equestrian|M|1936|||
j335540|Johnstown|M|1936|j335538|j387957|
j336893|Fox Cub|M|1936|||
j347464|Blue Peter|M|1936|||
j386855|Alms|F|1936|j336045|j392506|
j386929|Aurora|F|1936|||
j387039|Black Polly|F|1936|j335993|j387040|
j387097|Bramouse|F|1936|||
j387385|Dolly Whisk|F|1936|||
j388353|Outdone|F|1936|j335336|j390314|
j388637|Sarita|F|1936|j338888|j390320|
j388698|Sif|F|1936|||
j389788|Skerweather|F|1936|j335688|j390046|
j390530|Otra|F|1936|j339366|j390529|
j390636|Avella|F|1936|||
j393156|Mi Condesa|F|1936|||
j401484|Avena|F|1936|j334784|j386923|
j401584|Inquisition|F|1936|j334919|j387879|
j334130|Bimelech|M|1937|||
j334947|Bellini|M|1937|||
j335033|Roman|M|1937|j334984|j387114|
j338460|Djebel|M|1937|j338418|j388032|
j376113|第弐スターカツプ|F|1937|||
j386856|Alpoise|F|1937|||
j386960|Barbara Burrini|F|1937|||
j387087|Boola Brook|F|1937|||
j387812|Igual|F|1937|j339366|j390419|
j387919|La Diva|F|1937|||
j388214|Montagnana|F|1937|j334988|j388122|
j388315|Now What|F|1937|||
j388471|Pretty Girl|F|1937|||
j388510|Quick Arrow|F|1937|j335442|j391150|
j388819|Sun Mixa|F|1937|j335712|j400225|
sunprincess|サンプリンセス|F|1937|j338902|mumtazbegum|
j389152|Arbitrator|F|1937|j336671|j392508|
j389900|Queen of Shiraz|F|1937|||
j389996|Veronique|F|1937|||
j393158|Marcellina|F|1937|||
j95|神正|F|1938|||
j334384|Niccolo Dell'Arca|M|1938|||
j334401|Orthodox|M|1938|||
j334403|Owen Tudor|M|1938|||
j334904|Alibhai|M|1938|j338878|j388887|
j335573|Magnat|M|1938|||
imperatrice|アンペラトリス|F|1938|j335440|j387226|
j385421|Sempronia|F|1938|||
j387023|Big Event|F|1938|||
j387043|Blade of Time|F|1938|||
j387092|Boudoir|F|1938|||
j387248|Commotion|F|1938|j338864|j390499|
j387613|Fragment|F|1938|||
j388400|Perfume|F|1938|j335048|j387996|
j388620|Salecraft|F|1938|||
j388950|Traffic Court|F|1938|j335470|j388949|
j389008|Uvira|F|1938|||
j391691|Blue Castle|F|1938|||
j334129|Big Game|M|1939|||
j334256|First Fiddle|M|1939|j335071|j388603|
j334972|Fine Art|M|1939|j334973|j390634|
j335018|Sun Again|M|1939|||
j335024|Ticino|M|1939|||
j387123|Businesslike|F|1939|j335120|j387993|
j387507|Fairy Jane|F|1939|||
j388081|Majideh|F|1939|||
j388170|Miss Dogwood|F|1939|j339289|j388248|
j388631|Sans Tares|F|1939|j334489|j388867|
j388749|Sonibai|F|1939|j338902|j388995|
j390289|The Squaw|F|1939|||
j400548|Aster|F|1939|||
j333151|ハロウエー|M|1940|||
j334072|Wild Risk|M|1940|j334959|j389103|
j334169|Chop Chop|M|1940|j335057|j388646|
nasrullah|ナスルーラ|M|1940|nearco|mumtazbegum|
j334414|Persian Gulf|M|1940|||
j335047|Count Fleet|M|1940|j334871|j388511|
j335133|Advocate|M|1940|j334245|j391115|
j335418|Blue Swords|M|1940|j335120|j387575|
princequillo|プリンスキロ|M|1940|j334885|j387276|
j384589|Chenille|F|1940|j335089|j388838|
j384642|Dark Brocade|F|1940|||
j386939|Babylon|F|1940|j334842|j387229|
j387135|Calonice|F|1940|j335097|j387269|
j388352|Our Page|F|1940|j335120|j392511|
sourcesucree|ソースサクレ|F|1940|j334078|j387996|
j388816|Sun Helmet|F|1940|||
j388964|Tropical Sun|F|1940|||
j389035|Veneta|F|1940|j336237|j392958|
j390400|Loan|F|1940|||
j334073|Abbots Fell|M|1941|||
j334143|Borealis|M|1941|j334958|j386929|
j334174|Coastal Traffic|M|1941|||
j334508|Stymie|M|1941|j335104|j388793|
j334971|Deux-Pour-Cent|M|1941|||
j335611|Occupy|M|1941|j339289|j388165|
j335650|Prince Bio|M|1941|j334885|j387026|
j336897|Free France|M|1941|||
j386987|Bee Mac|F|1941|||
j387046|Bleebok|F|1941|j335120|j390513|
j387527|Fascine|F|1941|||
j387576|Flaming Top|F|1941|j335615|j387562|
j387975|La Patrice|F|1941|||
j388538|Red Sunset|F|1941|||
j388789|Stepwisely|F|1941|||
j389379|Quillerie|F|1941|||
j390331|Satanella|F|1941|j334823|j390636|
j391189|Dark Display|F|1941|||
j401513|Knights Daughter|F|1941|||
j333157|ライジングライト|M|1942|j338878|j389724|
j334160|Chamossaire|M|1942|||
j334162|Chanteur|M|1942|j334838|j387919|
j334188|Court Martial|M|1942|j334245|j387832|
j334606|Preciptic|M|1942|j334428|j386912|
j334853|Polynesian|M|1942|j334854|j387039|
royalcharger|ロイヤルチャージャー|M|1942|nearco|sunprincess|
j335067|Coaraze|M|1942|||
j385200|Oatflake|F|1942|j335259|j401484|
j386360|Sweet Cygnet|F|1942|||
j386815|Admiral's Lady|F|1942|j334576|j387087|
j386988|Be Faithful|F|1942|j334130|j387049|
j387636|Gaga|F|1942|j339289|j386856|
j387740|Happy Grace|F|1942|||
j387835|Iribelle|F|1942|j336016|j400470|
j388070|Mahmoudess|F|1942|j334823|j400473|
j388097|Marcelette|F|1942|||
j388618|Sakountala|F|1942|||
j388662|Segula|F|1942|j335540|j388663|
j388693|Sicily|F|1942|||
j388888|Terka|F|1942|||
j388908|Thorn Wood|F|1942|j334138|j388446|
j389758|Neberna|F|1942|||
j390287|Ghazni|F|1942|j334823|j391733|
j391038|Feale Bridge|F|1942|j334945|j386503|
j400647|Fairvale|F|1942|||
j401817|Borobella|F|1942|||
j161|コロナ|F|1943|||
j172|アスエ|F|1943|||
j333922|Vandale|M|1943|||
j334284|Gulf Stream|M|1943|j338878|j388915|
j334319|Khaled|M|1943|||
j334433|Prince Chevalier|M|1943|j334885|j387206|
j334501|Spy Song|M|1943|j334873|j388120|
j334571|Vilmorin|M|1943|||
j334978|Windfields|M|1943|j334979|j389343|
j335119|Revoked|M|1943|||
j384509|Blue Grail|F|1943|||
j385354|Rock Goddess|F|1943|j338878|j390413|
j386165|Athenia|F|1943|||
j386217|Cutaway|F|1943|||
j386738|Spring Offensive|F|1943|j335555|j386971|
j387056|Blue Gem|F|1943|j347464|j388758|
j387644|Galla Colors|F|1943|j334984|j393046|
j387667|Geisha|F|1943|j335470|j388199|
j387934|Lady Grand|F|1943|||
j388149|Mimi|F|1943|||
j388369|Papila|F|1943|j335660|j388367|
j388564|Rivaz|F|1943|||
j388781|Steady Aim|F|1943|j335037|j388510|
j388942|Toupie|F|1943|j334901|j390635|
j390704|Calluna|F|1943|j338878|j387142|
j401598|Hypericum|F|1943|j338878|j387539|
j401973|Romanella|F|1943|j335477|j386960|
j333986|Double Jay|M|1944|||
j333989|Tudor Minstrel|M|1944|j334403|j388630|
j334354|Masthead|M|1944|||
j334362|Migoli|M|1944|||
j334416|Petition|M|1944|j334245|j386913|
j334479|Sayajirao|M|1944|nearco|j385370|
j334527|Tenerani|M|1944|j334947|j388930|
j334551|Tourment|M|1944|j338418|j387613|
cosmicbomb|コスミックボム|M|1944|j335009|j386953|
j335781|Menetrier|M|1944|||
j384507|Blue Eyed Momo|F|1944|j334576|j387023|
ladyangela|レディアンジェラ|F|1944|j338878|j388720|
missdisco|ミスディスコ|F|1944|j335470|j388353|
j388271|Neocracy|F|1944|nearco|j387745|
j388357|Pagan Queen|F|1944|||
j388588|Rough Shod|F|1944|j334945|j387317|
j388715|Singing Grass|F|1944|||
j388734|Snow Bunny|F|1944|||
j393759|Khanum|F|1944|||
j394640|Louisiana Lou|F|1944|j335514|j387291|
j401502|Netherton Maid|F|1944|||
j255|ブリユーリボン|F|1945|||
j334092|Alycidon|M|1945|j334218|j386929|
j334212|Djeddah|M|1945|j338460|j387380|
j334371|My Babu|M|1945|j338460|j388400|
j335409|Birkhahn|M|1945|j335128|j387097|
j335802|Tournoi|M|1945|||
j384418|Angelola|F|1945|||
j385626|Vertencia|F|1945|||
j387416|Dynamo|F|1945|||
j387440|Emali|F|1945|||
j387689|Golden Apple|F|1945|||
j387999|Lea Lark|F|1945|||
j388688|Shimmer|F|1945|j335057|j391053|
j391287|Circassia|F|1945|||
j391817|Aralia|F|1945|j335128|j400548|
j394162|Allie's Pal|F|1945|||
j402122|Chubin|F|1945|||
j433799|Flawless Pearl|F|1945|||
j285|シラオキ|F|1946|j333075|j376113|
j333190|ヒンドスタン|M|1946|j334138|j388749|
j334141|Bolero|M|1946|j335050|j388789|
j334397|Olympia|M|1946|j334291|j388171|
j334987|Fontenay|M|1946|||
j335790|Palestinian|M|1946|j335018|j387385|
j338908|Ambiorix|M|1946|j338418|j387996|
j386950|Ballynash|F|1946|||
j387589|Flower Bed|F|1946|j334844|j387092|
j388513|Quick Touch|F|1946|j335047|j386855|
j388521|Raise You|F|1946|j335441|j387933|
j388609|Run Honey|F|1946|||
j389224|Dulcimer|F|1946|j334218|j387408|
j389398|Sequence|F|1946|j335047|j388170|
j389428|Sunny Vale|F|1946|j335050|j388819|
j393157|Mignon|F|1946|j336893|j393156|
j393599|First Rose|F|1946|j335008|j395662|
j395597|Asterblute|F|1946|||
j334050|Mossborough|M|1947|||
j334089|Alizier|M|1947|||
j334369|Mr. Trouble|M|1947|||
j334405|Palestine|M|1947|j334245|j388997|
j334523|Tantieme|M|1947|j334971|j388888|
j334591|Your Host|M|1947|||
j334602|Pan|M|1947|j335118|j388471|
j335017|Sunglow|M|1947|||
j335402|Beau Max|M|1947|j334943|j386987|
j335434|Bull Page|M|1947|j334943|j388352|
j338897|Vieux Manoir|M|1947|||
almahmoud|アルマームード|F|1947|j334823|j389152|
j387520|Farandole|F|1947|||
j387578|Flaring Top|F|1947|j335008|j387576|
j387813|Iltis|F|1947|||
j388245|My Recipe|F|1947|||
j388628|Sanlinea|F|1947|j334428|j388816|
j388723|Skylarking|F|1947|||
j388905|Thicket|F|1947|nasrullah|j388908|
j389645|Busanda|F|1947|j334576|j387123|
j390219|Schwarzblaurot|F|1947|||
j391916|Nuit de Folies|F|1947|||
j392194|Broomflight|F|1947|||
j418162|Albany Isle|F|1947|||
j333223|プライドオブキルデア|M|1948|||
greysov|Grey Sovereign|M|1948|nasrullah|j387904|
j334190|Crafty Admiral|M|1948|j334983|j386815|
j334310|Intent|M|1948|||
j334487|Sicambre|M|1948|||
j334862|Rough'n Tumble|M|1948|||
j335074|Aristophanes|M|1948|j338878|j387248|
j335578|Mat de Cocagne|M|1948|j334596|j387527|
j384558|Campanette|F|1948|j334245|j390704|
j385473|Spring Run|F|1948|||
j385534|Sylko|F|1948|nearco|j388620|
j385670|Wisteria|F|1948|||
j387073|Bold Irish|F|1948|||
j387116|Bull Poise|F|1948|j334943|j386856|
j387294|Crepuscule|F|1948|j338864|j388538|
j387801|How|F|1948|princequillo|j390289|
j388310|Not Afraid|F|1948|||
nothirdchance|ノーサードチャンス|F|1948|j335418|j387644|
j388472|Pretty Jo|F|1948|j334943|j387544|
j391826|Blue Moon|F|1948|j335050|j384509|
j393159|Dowager|F|1948|j336897|j393158|
j333243|ガーサント|M|1949|j334936|j388214|
j334071|Worden|M|1949|j334072|j388631|
j334254|Fine Top|M|1949|j334972|j388942|
j334545|Tom Fool|M|1949|j335008|j387636|
j376954|フィーナー|F|1949|j334401|j385421|
j384486|Belle Sauvage|F|1949|j334129|j388964|
j385393|Samaritaine|F|1949|j334921|j388637|
j386223|Your Hostess|F|1949|||
j387472|Europa|F|1949|j334943|j388693|
j388013|Life Sentence|F|1949|j334188|j401817|
j389245|Folie Douce|F|1949|||
j389382|Rarelea|F|1949|j334943|j387046|
j389558|Recess|F|1949|||
j390787|Miss Muffet|F|1949|||
j1197|ボストニアン|M|1950|j333161|j95|
j1319|フアイナルスコア|M|1950|||
j333932|Aureole|M|1950|j338878|j384418|
j334040|March Past|M|1950|j334416|j388097|
nativedancer|ネイティヴダンサー|M|1950|j334853|j387667|
j384419|Anguar|F|1950|||
j386965|Barley Corn|F|1950|j338878|j388648|
j387774|Highland Fling|F|1950|||
j387870|Jojo|F|1950|j334571|j387507|
j388112|Martial Loan|F|1950|j334188|j390400|
j388304|Noorani|F|1950|||
j389161|Barra|F|1950|j336190|j390996|
j389447|Warning|F|1950|j334162|j385626|
j390932|Fair Colleen|F|1950|j334606|j400647|
j391501|Lorelei|F|1950|j334433|j385354|
j391702|Tulle|F|1950|||
j396418|Slippy|F|1950|||
j1656|トモエ|F|1951|j333123|j172|
j1730|スヰート|F|1951|j334256|j384507|
j333233|ロイヤルチャレンヂャー|M|1951|royalcharger|j389788|
j334000|Never Say Die|M|1951|nasrullah|j388715|
j334030|Hasty Road|M|1951|j335033|j388950|
j334199|Darius|M|1951|||
j334356|Matrice|M|1951|j334354|j387975|
j334436|Princely Gift|M|1951|nasrullah|j387056|
turnto|ターントゥ|M|1951|royalcharger|sourcesucree|
j337278|Sea O Erin|M|1951|||
j387570|Flagette|F|1951|||
j388424|Phoenissa|F|1951|||
j388458|Pompilia|F|1951|j334073|j388357|
j388954|Trevisa|F|1951|j335133|j389035|
j389560|Coastal Trade|F|1951|j334174|j387416|
j389561|Triple R.|F|1951|||
j389974|Vieille Pierre|F|1951|||
j390917|Grass Shack|F|1951|||
j390933|Solar Display|F|1951|j335018|j391189|
j401545|Chimere Fabuleuse|F|1951|j335067|j401546|
j418795|Alameda|F|1951|j335573|j395597|
j433798|Spanglet|F|1951|j334904|j433799|
j333261|ヴィミー|M|1952|j334072|j388149|
j333977|Swaps|M|1952|||
j334077|Acropolis|M|1952|j334218|j386929|
j334297|Hillary|M|1952|j334319|j388734|
j334302|Hugh Lupus|M|1952|j338460|j388618|
j334323|Klairon|M|1952|||
nashua|ナシュア|M|1952|nasrullah|j388662|
j334457|Ribot|M|1952|j334527|j401973|
j334552|Traffic Judge|M|1952|||
j335656|Rasper|M|1952|||
j335778|Le Beau Prince|M|1952|j334987|j389379|
j336551|Jabneh|M|1952|||
j384536|Bride Elect|F|1952|j334129|j401502|
j384763|Feather Ball|F|1952|j334129|j386360|
j385961|Petitioner|F|1952|j334416|j388781|
j386241|Little Hut|F|1952|j335611|j386446|
j386258|Suncourt|F|1952|j338878|j401584|
j387217|Chorus Beauty|F|1952|j334162|j389758|
j387590|Flower Bowl|F|1952|j334904|j387589|
j387965|Lalun|F|1952|j334212|j386988|
j388652|Scollata|F|1952|j334384|j386217|
j388666|Senones|F|1952|j335650|j388698|
somethingroyal|サムシングロイヤル|F|1952|princequillo|imperatrice|
j389051|Victoriana|F|1952|j334978|j387835|
j389256|Gleam|F|1952|j335802|j387578|
j389296|Lea Lane|F|1952|nasrullah|j387999|
j389660|Olympia Lou|F|1952|j334397|j394640|
j334034|Hornbeam|M|1953|j338878|j388905|
j334048|Milesian|M|1953|j334371|j385200|
j334150|Buisson Ardent|M|1953|||
j334223|Dumpty Humpty|M|1953|||
j334435|Prince John|M|1953|princequillo|j388310|
j334517|Swoon's Son|M|1953|||
j335036|Nantallah|M|1953|nasrullah|j388688|
j336550|Bunty's Flight|M|1953|j334979|j392194|
j385295|Pretty Ways|F|1953|j334508|j388472|
j385619|Vareta|F|1953|j334571|j389996|
j386297|Virginia Water|F|1953|||
j386736|Attica|F|1953|j334369|j386165|
j386924|Atlantida|F|1953|||
cosmah|コスマー|F|1953|cosmicbomb|almahmoud|
j389359|Palariva|F|1953|j334405|j388564|
j389829|Paleo|F|1953|j334418|j387135|
j390120|Haze|F|1953|j334397|j391691|
j390752|Stolen Hour|F|1953|||
j391024|Miz Carol|F|1953|||
j391291|Equal Venture|F|1953|j335060|j387812|
j333945|Gallant Man|M|1954|j334362|j388081|
j334013|Ballymoss|M|1954|||
j334029|Promised Land|M|1954|j335790|j388070|
j334068|Red God|M|1954|nasrullah|j385473|
boldruler|ボールドルーラー|M|1954|nasrullah|missdisco|
j334192|Crepello|M|1954|j334218|j387294|
nearctic|ニアークティック|M|1954|nearco|ladyangela|
j334632|Mourne|M|1954|j338897|j386950|
j335571|Lucky Mel|M|1954|||
j345057|Round Table|M|1954|princequillo|j401513|
j385176|Nile Lily|F|1954|||
j388627|Sanelta|F|1954|j334551|j390331|
j389225|Dulzetta|F|1954|j334145|j389224|
j390019|Iberia|F|1954|||
j390218|Suleika|F|1954|j335024|j390219|
j391001|Light Arctic|F|1954|||
j391292|Sea-Change|F|1954|j335047|j388315|
j393760|Rififi|F|1954|j334050|j393759|
j333914|Alcide|M|1955|j334092|j384589|
j333973|Jester|M|1955|j334545|j387689|
j334095|Amerigo|M|1955|nearco|j388628|
j334585|Will Somers|M|1955|||
j336458|Agio|M|1955|j334523|j391817|
j384579|Chambord|F|1955|||
j388445|Pocahontas|F|1955|j335033|j387801|
j389653|Tularia|F|1955|||
j391039|Bridgework|F|1955|j335611|j391038|
j333371|セントクレスピン|M|1956|j333932|j388271|
j334197|Dan Cupid|M|1956|||
j334257|First Landing|M|1956|||
j334293|Herbager|M|1956|j333922|j387570|
j334311|Intentionally|M|1956|j334310|j388245|
j334477|Sallymount|M|1956|j333989|j389900|
j334518|Sword Dancer|M|1956|j335017|j387774|
j336176|New Providence|M|1956|j335434|j390932|
j336755|Trevieres|M|1956|||
j336896|Montparnasse|M|1956|j334284|j393157|
j385324|Quill|F|1956|princequillo|j388513|
j388202|Mlle. Somebody|F|1956|||
j388692|Sicalade|F|1956|||
j391503|Priddy Fair|F|1956|j334606|j384558|
j393145|Matchiche|F|1956|j335578|j401545|
j5123|スターロツチ|F|1957|j333151|j161|
j333239|テューダーペリオッド|M|1957|||
j333967|Charlottesville|M|1957|j334433|j388304|
j334264|Francis S.|M|1957|royalcharger|j384507|
j334352|Martial|M|1957|||
j335344|Victoria Park|M|1957|j334169|j389051|
j378226|ソシアルバターフライ|F|1957|j334591|j385670|
j378544|ダンスタイム|F|1957|j334405|j385393|
j378597|ヘザーランズ|F|1957|j334527|j384642|
j385396|Sans le Sou|F|1957|j333261|j388112|
j385402|Sash of Honour|F|1957|j334433|j385534|
natalma|ナタルマ|F|1957|nativedancer|almahmoud|
j386829|Aimee|F|1957|j333989|j387440|
j388212|Monarchy|F|1957|||
j388243|My Dear Girl|F|1957|j334862|j387813|
j389264|Happy Night|F|1957|j334089|j387740|
j389591|Sly Pola|F|1957|||
j389990|Solid Thought|F|1957|||
j390370|Silver Song|F|1957|||
j393934|Peseta|F|1957|||
j5709|スイートイン|F|1958|j333157|j376954|
j333247|ユアハイネス|M|1958|j334160|j387934|
j333972|The Axe|M|1958|||
j333985|Darling Boy|M|1958|||
j334031|Henry the Seventh|M|1958|||
j334094|Ambiopoise|M|1958|j338908|j387116|
j334240|Espresso|M|1958|j334077|j386939|
hailtoreason|ヘイルトゥリーズン|M|1958|turnto|nothirdchance|
j335848|Bronze Babu|M|1958|j334371|j389561|
speakjohn|スピークジョン|M|1958|j334435|j391916|princequillo
j386727|Rose Bower|F|1958|princequillo|j389296|
j387169|Catania|F|1958|j333223|j402122|
j387582|Flavia|F|1958|||
j387890|Kerala|F|1958|j334371|j387043|
j387968|La Menina|F|1958|royalcharger|j386223|
j388791|Sticky Case|F|1958|j334188|j388609|
j389258|Golden Trail|F|1958|j334030|j389428|
j389326|Missy Baba|F|1958|j334371|j389008|
j389443|Victoria Regina|F|1958|j335781|j389051|
j389975|Hermieres|F|1958|j334487|j389974|
j390528|Cap and Bells|F|1958|j334545|j390287|
j390531|Chocolate Beau|F|1958|j335402|j390530|
j390923|Highlight|F|1958|j334143|j401598|
j392795|Noris|F|1958|||
j393600|Bolero Rose|F|1958|j334141|j393599|
j401605|Admonish|F|1958|j334405|j389447|
j6628|トツプリユウ|F|1959|j1319|j255|
j6781|アサマユリ|F|1959|j1197|j1656|
j333259|アトランティス|M|1959|j334048|j386924|
j333301|ラークスパー|M|1959|||
j333346|フォルティノ|M|1959|||
j333456|スノッブ|M|1959|j334632|j388666|
j333921|Val de Loir|M|1959|||
j333950|Crimson Satan|M|1959|j334501|j388369|
j334079|Admiral's Voyage|M|1959|j334190|j389660|
j334294|Hethersett|M|1959|j334302|j384536|
j335850|Sir Gaylord|M|1959|turnto|somethingroyal|
j377621|風玲|F|1959|||
j379124|パロクサイド|F|1959|j334000|j384763|
j385195|Novitiate|F|1959|||
flamingpage|フレーミングページ|F|1959|j335434|j387578|
bramalea|ブラマリー|F|1959|nashua|j389382|
j390221|Fair Charmer|F|1959|||
j390788|Princess Revoked|F|1959|j335119|j390787|
j393160|Edelweiss|F|1959|j334297|j393159|
j412365|Fortunate Isle|F|1959|j338908|j396418|
j7710|ワカシラオキ|F|1960|||
j333254|ネヴァービート|M|1960|j334000|j384536|
partholon|パーソロン|M|1960|j334048|j389829|
j333287|オンリーフォアライフ|M|1960|j334162|j388013|
j334001|Never Bend|M|1960|nasrullah|j387965|
j334404|Pago Pago|M|1960|j334356|j388458|
j334445|Queen's Hussar|M|1960|j334040|j387870|
j334478|Sanctus|M|1960|j334254|j388627|
j335775|Involvement|M|1960|j334310|j389296|
j385183|Noblesse|F|1960|||
j385213|One Clear Call|F|1960|j333945|j387472|
j386642|Doronic|F|1960|j334071|j389225|
goofed|グーフド|F|1960|j334188|j389161|
j389365|Peroxide Blonde|F|1960|j334013|j389245|
j390873|Khairunissa|F|1960|j335650|j389359|
j391583|Soaring|F|1960|j333977|j388723|
j391972|Violet Bank|F|1960|||
j393761|Fiji|F|1960|j334077|j393760|
j394163|Palsy Walsy|F|1960|j337278|j394162|
j412936|Fair Astronomer|F|1960|||
j419322|Nasira|F|1960|j334414|j391287|
j333374|ファバージ|M|1961|j334436|j386738|
ndancer|ノーザンダンサー|M|1961|nearctic|natalma|
j334064|Le Fabuleux|M|1961|j334072|j384419|
raisenative|レイズアネイティヴ|M|1961|nativedancer|j388521|
j334070|Roan Rocket|M|1961|j334150|j387520|
j334152|Bupers|M|1961|j333986|j389645|
j334661|Lt. Stevens|M|1961|j335036|j388588|
j384582|Chanel|F|1961|j334602|j386965|
j386379|Mwanza|F|1961|||
j389106|Windmill Girl|F|1961|j334034|j387217|
j391285|Quaker Girl|F|1961|||
j412453|Reagent|F|1961|j335656|j418162|
j418785|Promised Lady|F|1961|j334433|j384486|
j333964|Sea-Bird|M|1962|j334197|j388692|
j384617|Consentida|F|1962|j335402|j387968|
ladyvictoria|レディヴィクトリア|F|1962|j335344|ladyangela|
j387837|Irish Lass|F|1962|j334479|j388652|
j388608|Runaway Bride|F|1962|j334072|j386829|
j389320|Milan Mill|F|1962|princequillo|j386297|
golddigger|ゴールドディガー|F|1962|nashua|j389398|
j390934|Shining Sun|F|1962|j334169|j390933|
j391087|Grand Splendor|F|1962|||
j391358|Swoon's Tune|F|1962|j334517|j389558|
j391598|Marshua|F|1962|||
j413466|Almyra|F|1962|j335409|j418795|
j10412|スピードシンボリ|M|1963|j333233|j5709|
j333299|テスコボーイ|M|1963|j334436|j386258|
j333476|シーホーク|M|1963|||
busted|バステッド|M|1963|j334192|j385396|
j334012|Buckpasser|M|1963|j334545|j389645|
forli|フォルリ|M|1963|j335074|j388954|
j334764|Poker|M|1963|||
j334999|Graustark|M|1963|j334457|j387590|
j335860|Boldnesian|M|1963|||
understanding|アンダースタンディング|M|1963|j334029|j385295|
j388565|River Lady|F|1963|j334435|j385176|
j389403|Shenanigans|F|1963|nativedancer|j387073|
j389628|Reason to Earn|F|1963|||
j11879|スターハイネス|F|1964|j333247|j5123|
j12320|ミスアシヤガワ|F|1964|j333190|j285|
j12444|メジロアイリス|F|1964|j333190|j6781|
j334660|Damascus|M|1964|j334518|j387890|
j334720|In Reality|M|1964|j334311|j388243|
j334860|Dr. Fager|M|1964|||
j335281|Luciano|M|1964|j334031|j391001|
j389349|Nice Princess|F|1964|j335778|j389264|
j389693|Thong|F|1964|j335036|j388588|
j389699|Fleur|F|1964|||
j391025|Regal Gleam|F|1964|hailtoreason|j391024|
j391293|Neriad|F|1964|princequillo|j391292|
j392195|Shakney|F|1964|j336551|j390917|
mountainflower|マウンテンフラワー|F|1964|j336896|j393160|
j393554|Mira Femme|F|1964|j334223|j388202|
j393935|Pia|F|1964|j334199|j393934|
j14076|ローズトウショウ|F|1965|j333239|j7710|
j333363|リマンド|M|1965|j333914|j401605|
j333614|ゼダーン|M|1965|greysov|j385619|
j333957|Sir Ivor|M|1965|j335850|j386736|
j334060|Luthier|M|1965|||
j334343|Lord Gayle|M|1965|j335850|j388791|
j334503|Stage Door Johnny|M|1965|j334435|j389365|
j335132|What a Pleasure|M|1965|||
j346844|Lorenzaccio|M|1965|j334323|j388424|
j387347|Dentrelic|F|1965|||
j388847|Sweet Tooth|F|1965|||
j390753|Best in Show|F|1965|j334552|j390752|
j391040|Sharp Queen|F|1965|princequillo|j391039|
severnbridge|セヴァーンブリッジ|F|1965|j334034|j391503|
j391765|Incantation|F|1965|||
j392153|Willowfield|F|1965|||
j393705|Syrian Sea|F|1965|boldruler|somethingroyal|
j394155|Foggy Note|F|1965|j333972|j390370|
j15913|トウカイクイン|F|1966|j333259|j6628|
mejiroasama|メジロアサマ|M|1966|partholon|j1730|
j334285|Habitat|M|1966|j335850|j386241|
j335413|Blakeney|M|1966|j334294|j389106|
j336070|Drone|M|1966|j335850|j390528|
j336500|Balidar|M|1966|j334585|j391972|
j380687|ロイヤルサッシュ|F|1966|j334436|j385402|
j389967|Princess Pout|F|1966|||
j390532|Olmec|F|1966|j334404|j390531|
j391286|Helen Nichols|F|1966|j334352|j391285|
j392843|Drumtop|F|1966|||
grisvitesse|グリヴィテス|F|1966|j334095|j393145|
j444675|Beau Darling|F|1966|j333985|j412936|
j18901|イコマエイカン|F|1967|j334477|j378597|
j333535|トライバルチーフ|M|1967|j334436|j386379|
dictus|ディクタス|M|1967|j334478|j386642|
nijinsky|ニジンスキー|M|1967|ndancer|flamingpage|
j334731|Caro|M|1967|j333346|j384579|
j336132|Vice Regent|M|1967|ndancer|j389443|
j336459|Lombard|M|1967|j336458|j418785|
j380822|クリアアンバー|F|1967|j334094|j385213|
j389590|Green Valley|F|1967|j333921|j389591|
j390244|Gay Missile|F|1967|||
j390789|My Bupers|F|1967|j334152|j390788|
southocean|サウスオーシャン|F|1967|j336176|j390934|
j391359|Song Sparrow|F|1967|j333989|j391358|
j391502|State Pension|F|1967|j333287|j391501|
j395268|Christmas Wind|F|1967|||
j334047|Mill Reef|M|1968|j334001|j389320|
j334746|Raja Baba|M|1968|boldruler|j389326|
boldreason|ボールドリーズン|M|1968|hailtoreason|j387965|
j335153|Hoist the Flag|M|1968|||
j335859|Bold Reasoning|M|1968|j335860|j389628|
j335990|His Majesty|M|1968|j334457|j387590|
j336404|Marshua's Dancer|M|1968|raisenative|j391598|
j386143|Flaxen|F|1968|j334999|j387582|
j386719|Dhow|F|1968|j335848|j389560|
pasdenom|パドノム|F|1968|j334079|j385961|
j390821|Belga|F|1968|||
j391703|Courtly Dee|F|1968|j334001|j391702|
j393181|Innocence|F|1968|j333476|j385195|
j394322|Khazaeen|F|1968|j333967|j386829|
j412454|Queen Louie|F|1968|j333950|j412453|
nicedancer|ナイスダンサー|M|1969|ndancer|j389349|
j334707|Riva Ridge|M|1969|j334257|j390019|
j334747|Icecapade|M|1969|nearctic|j389403|
lyphard|リファール|M|1969|ndancer|goofed|
halo|ヘイロー|M|1969|hailtoreason|cosmah|
roberto|ロベルト|M|1969|hailtoreason|bramalea|
j335664|Riverman|M|1969|j334001|j388565|
j336323|Prove Out|M|1969|j334999|j391291|
j336425|Tri Jet|M|1969|j333973|j390120|
j336555|Hold Your Peace|M|1969|speakjohn|j391826|
j386264|Coz o'Nijinsky|F|1969|j335775|j389256|
j389970|Cambrienne|F|1969|||
j390220|My Charmer|F|1969|j334764|j390221|
special|スペシャル|F|1969|forli|j389693|
j391026|Foreseer|F|1969|j345057|j391025|
j391618|Magic|F|1969|||
j392796|Tizna|F|1969|j336755|j392795|
j393601|Crimson Saint|F|1969|j333950|j393600|
j406124|Anatevka|F|1969|j334240|j413466|
j420554|Hail Proudly|F|1969|j334264|j433798|
j37537|アンジェリカ|F|1970|j333254|j11879|
secretariat|セクレタリアト|M|1970|boldruler|somethingroyal|
mrp|ミスタープロスペクター|M|1970|raisenative|golddigger|
j336161|Kalamoun|M|1970|j333614|j390873|
shill|シル|F|1970|j334012|j385324|
j390754|Sex Appeal|F|1970|j334012|j390753|
j391088|Killaloe|F|1970|j334860|j391087|
j391294|Santa Quilla|F|1970|j334478|j391293|
j392196|Mint Copy|F|1970|j336550|j392195|
j393205|Where You Lead|F|1970|raisenative|j385183|
j393936|Principia|F|1970|j334064|j393935|
j410077|Rock Garden|F|1970|j334070|j419322|
j417391|Varinessa|F|1970|||
northerntaste|ノーザンテースト|M|1971|ndancer|ladyvictoria|
j381167|スカーレットインク|F|1971|j333950|j384617|
j381553|シエリル|F|1971|j333456|j384582|
j390586|Hopespringseternal|F|1971|j334012|j386727|
highclere|ハイクレア|F|1971|j334445|j390923|
j392154|Victorian Queen|F|1971|j335344|j392153|
ladyrebecca|レディレベッカ|F|1971|j333957|j388445|
j395190|Lucky Spell|F|1971|j335571|j391765|
j398608|Perfect Pigeon|F|1971|||
j404647|Lisadell|F|1971|forli|j389693|
j415164|Laredo Lass|F|1971|boldruler|j412365|
j416343|Fortunate Bid|F|1971|||
sweetluna|スイートルナ|F|1972|j10412|j378544|
j51124|アイアンルビー|F|1972|j333301|j377621|
j333545|ダンディルート|M|1972|j334060|j387347|
j335293|Green Dancer|M|1972|nijinsky|j389590|
j335317|Whiskey Road|M|1972|||
j337142|Condorcet|M|1972|||
j381880|タニノシーバード|F|1972|j333964|j386143|
j395310|Classic Perfection|F|1972|j334001|j393554|
j404956|Moon Glitter|F|1972|j334720|j394155|
j61253|トウショウボーイ|M|1973|j333299|j378226|
j62813|シャダイフェザー|F|1973|j333243|j379124|
j335866|Honest Pleasure|M|1973|j335132|j389653|
j390957|Santa Luciana|F|1973|j335281|j390218|
j393070|Peacefully|F|1973|||
j393182|Balidaress|F|1973|j336500|j393181|
j393762|Pacific Princess|F|1973|j334660|j393761|
j411439|Pi Phi Gal|F|1973|raisenative|j391583|
maruzensky|マルゼンスキー|M|1974|nijinsky|shill|
royalski|ロイヤルスキー|M|1974|j334746|j386264|boldruler
j333732|クリスタルパレス|M|1974|j334731|j389975|
j335164|The Minstrel|M|1974|ndancer|j389699|
j335203|Alleged|M|1974|j335153|j389967|
j335274|Blushing Groom|M|1974|j334068|j388608|
seattleslew|シアトルスルー|M|1974|j335859|j390220|boldruler
j336340|Cormorant|M|1974|j335990|j391359|
j336769|Topsider|M|1974|ndancer|j392843|
j386798|Giftisa|F|1974|||
j389708|Squander|F|1974|||
navajoprincess|ナヴァジョプリンセス|F|1974|j336070|j390532|
j394654|Spring Adieu|F|1974|j334012|natalma|
j404841|Lassie Dear|F|1974|j334012|j390244|
j405351|State|F|1974|nijinsky|j388212|
j411927|Special Warmth|F|1974|||
j412534|Sea Drone|F|1974|||
trymybest|トライマイベスト|M|1975|ndancer|j390754|
j336305|Alydar|M|1975|raisenative|j388847|
j336322|Ahonoora|M|1975|j346844|j391286|
j336839|Star de Naskra|M|1975|||
j389971|Cambretta|F|1975|roberto|j389970|
fairybridge|フェアリーブリッジ|F|1975|boldreason|special|
wishingwell|ウィッシングウェル|F|1975|understanding|mountainflower|
j394168|I Will Follow|F|1975|j334293|j393205|
j409581|Querida|F|1975|j334285|j393936|
j444580|Lonely Dancer|F|1975|||
j91738|アグネスレディー|F|1976|j333363|j18901|
j333726|ジュニアス|M|1976|j334746|j389990|
j335976|Northern Prospect|M|1976|||
kampala|カンパラ|M|1976|j336161|j391502|greysov
j337275|Relaunch|M|1976|||
terlingua|テルリングア|F|1976|secretariat|j393601|
j394148|Charedi|F|1976|j334720|j391618|
j398656|Alada|F|1976|j334707|j393705|
j95371|トウカイミドリ|F|1977|j333374|j15913|
j100258|コーニストウショウ|F|1977|j333545|j14076|
danzig|ダンジグ|M|1977|ndancer|pasdenom|
nureyev|ヌレイエフ|M|1977|ndancer|special|
kriss|クリスエス|M|1977|roberto|j391040|
fappiano|ファピアノ|M|1977|mrp|j391088|
j340721|Argument|M|1977|||
j382617|グランマスティーヴンス|F|1977|j334661|j386719|
j383512|ベルドリーヌ|F|1977|j336404|j394163|
kelleysday|ケリーズデイ|F|1977|j334999|j389258|
burghclere|バーグクレア|F|1977|busted|highclere|
j394676|Mill Princess|F|1977|j334047|j387837|
j395269|アラビアII|F|1977|j334660|j395268|
j405632|The Dancer|F|1977|j335293|j394322|
j406101|Rosa Mundi|F|1977|||
j408139|Monroe|F|1977|j333957|j390753|
ladyshiraoki|レディーシラオキ|F|1978|j333371|j12320|
j109576|トクノエイティー|F|1978|j333535|j51124|
mejirotitan|メジロティターン|M|1978|mejiroasama|j381553|
mejiroaurora|メジロオーロラ|F|1978|j333363|j12444|
stormbird|ストームバード|M|1978|ndancer|southocean|
miswaki|ミスワキ|M|1978|mrp|j390586|
j352327|Classic Go Go|M|1978|j334404|j395310|
j383604|コレラ|F|1978|roberto|j387169|
allegretta|アレグレッタ|F|1978|j336459|j406124|
j411440|Graceful Touch|F|1978|j335990|j411439|
j417392|Condessa|F|1978|j337142|j417391|
dynasash|ダイナサッシュ|F|1979|northerntaste|j380687|
j120594|Strawberry Road|M|1979|j335317|j386798|
silverhawk|シルヴァーホーク|M|1979|roberto|grisvitesse|
deputy|Deputy Minister|M|1979|j336132|j392196|
pasadoble|パサドブル|F|1979|j336323|j391294|
j391704|Foreign Courier|F|1979|j333957|j391703|
j391985|Pound Foolish|F|1979|j333957|j389708|
j433190|Rockfest|F|1979|j334503|j410077|
dynacarle|ダイナカール|F|1980|northerntaste|j62813|
j333724|プルラリズム|M|1980|j335164|j389971|
j333796|リファーズスペシャル|M|1980|lyphard|j390789|
caerleon|カーリアン|M|1980|nijinsky|j391026|
alzao|アルザオ|M|1980|lyphard|ladyrebecca|
weekendsurprise|ウィークエンドサプライズ|F|1980|secretariat|j404841|
j405352|Narrate|F|1980|j335866|j405351|
rudolf|シンボリルドルフ|M|1981|partholon|sweetluna|
j336450|Seattle Song|M|1981|||
sadlers|サドラーズウェルズ|M|1981|ndancer|fairybridge|
j336924|El Gran Senor|M|1981|ndancer|j390754|
rousillon|ルション|M|1981|j335664|j383512|nasrullah
rainbowquest|レインボウクエスト|M|1981|j335274|j394168|nasrullah
j340603|Fortunate Prospect|M|1981|j335976|j416343|
j383041|テイズリー|F|1981|lyphard|j392796|
j394149|Gana Facil|F|1981|j334064|j394148|
razyana|ラジヤーナ|F|1981|j335990|j394654|
j415152|バジー|F|1981|||
j415165|Mitterand|F|1981|j336555|j415164|
sakurayutaka|サクラユタカオー|M|1982|j333299|j37537|nasrullah
tokainatural|トウカイナチュラル|F|1982|nicedancer|j95371|
j344896|Gold Meridian|M|1982|seattleslew|j412454|
j382927|ブランシユレイン|F|1982|nureyev|j390821|
j404957|Ruby Slippers|F|1982|nijinsky|j404956|
j404993|Super Luna|F|1982|j334720|j398656|
j415580|Zaizafon|F|1982|||
j416199|Park Appeal|F|1982|j336322|j393182|
j433247|Tri Argo|F|1982|j336425|j420554|
tonybin|トニービン|M|1983|kampala|severnbridge|
j333822|ジャッジアンジェルーチ|M|1983|j335866|j392154|
greendesert|グリーンデザート|M|1983|danzig|j391704|
dancingbrave|ダンシングブレーヴ|M|1983|lyphard|navajoprincess|
stormcat|ストームキャット|M|1983|stormbird|terlingua|
lasttycoon|ラストタイクーン|M|1983|trymybest|j394676|
j382926|ビューパーダンス|F|1983|lyphard|j390789|
j404708|Eliza Blue|F|1983|j334747|j383604|
j412535|Storm and Sunshine|F|1983|j336839|j412534|
j423919|Trolley Song|F|1983|j334731|j395190|
pilotbird|パイロットバード|F|1983|j335413|j405632|
j444674|June Darling|F|1983|j333726|j444675|
sakurahagoromo|サクラハゴロモ|F|1984|northerntaste|j380822|
j337432|Gone West|M|1984|||
j340350|Sword Dance|M|1984|nijinsky|j406101|
j396612|Pink Dove|F|1984|j340721|j398608|
miesque|ミエスク|F|1984|nureyev|pasadoble|
j436040|Syrian Summer|F|1984|j334660|j411927|
brianstime|ブライアンズタイム|M|1985|roberto|kelleysday|
goodbyehalo|グッバイヘイロー|F|1985|halo|j391985|
j383652|アグサン|F|1985|j334343|j390957|
electroart|エレクトロアート|F|1986|northerntaste|j382617|
sunday|サンデーサイレンス|M|1986|halo|wishingwell|
danehill|デインヒル|M|1986|danzig|razyana|
j397190|Glenveagh|F|1986|seattleslew|j404647|
j411104|Tersa|F|1986|mrp|j393070|
j444579|Cee's Song|F|1986|j336450|j444580|
campaigngirl|キャンペンガール|F|1987|maruzensky|ladyshiraoki|
agnesflora|アグネスフローラ|F|1987|royalski|j91738|
j202389|パストラリズム|F|1987|j333724|j109576|
j202788|エナジートウショウ|F|1987|j61253|j100258|
mcqueen|メジロマックイーン|M|1987|mejirotitan|mejiroaurora|
j337563|Red Ransom|M|1987|roberto|j395269|
unbridled|アンブライドルド|M|1987|fappiano|j394149|
j341817|Cee's Tizzy|M|1987|j337275|j383041|
teio|トウカイテイオー|M|1988|rudolf|tokainatural|
j212372|タニノクリスタル|F|1988|j333732|j381880|
scarletbouquet|スカーレットブーケ|F|1988|northerntaste|j381167|
goldensash|ゴールデンサッシュ|F|1988|dictus|dynasash|
j430565|Jeano|F|1988|fappiano|j415152|
j444673|Cal Norma's Lady|F|1988|j333796|j444674|
j225234|メゾンブランシュ|F|1989|j335203|j382927|
sakurabakushin|サクラバクシンオー|M|1989|sakurayutaka|sakurahagoromo|
urbansea|アーバンシー|F|1989|miswaki|allegretta|
apindy|エーピーインディ|M|1989|seattleslew|weekendsurprise|
ameriflora|アメリフローラ|F|1989|danzig|j411440|
saddlersgal|サドラーズギャル|F|1989|sadlers|j397190|
saratogadew|サラトガデュー|F|1989|j336340|j404993|
j405353|Preach|F|1989|mrp|j405352|
j419744|Aquilegia|F|1989|j336305|j391703|
j233095|オトメゴコロ|F|1990|j333822|j383041|
irishdance|アイリッシュダンス|F|1990|tonybin|j382926|
j347622|Zafonic|M|1990|j337432|j415580|
kingmambo|キングマンボ|M|1990|mrp|miesque|
catequil|キャットクイル|F|1990|stormcat|j393762|
kirovpremiere|キロフプリミエール|F|1990|sadlers|j409581|
rainbowlake|レインボウレイク|F|1990|rainbowquest|j433190|
blueavenue|ブルーアヴェニュー|F|1990|j352327|j404708|
j383775|ウェイブウインド|F|1991|j336769|j412535|
windinherhair|ウインドインハーヘア|F|1991|alzao|burghclere|
teekay|ティーケイ|F|1991|j344896|j433247|
manfath|マンファス|F|1991|lasttycoon|pilotbird|
frenchdeputy|フレンチデピュティ|M|1992|deputy|j415165|deputy
lottalace|ロッタレース|F|1992|nureyev|j390754|
taninosister|タニノシスター|F|1993|rousillon|j202788|
airgroove|エアグルーヴ|F|1993|tonybin|dynacarle|
biwaheidi|ビワハイジ|F|1993|caerleon|j383652|
unbridledssong|アンブライドルズソング|M|1993|unbridled|j423919|
j362858|Marlin|M|1993|j340350|j436040|
j787554|Morning Dove|F|1993|j340603|j396612|
staygold|ステイゴールド|M|1994|sunday|goldensash|
pulpit|プルピット|M|1994|apindy|j405353|
capecross|ケープクロス|M|1994|greendesert|j416199|
j440379|Milva|F|1994|j120594|j411104|
specialweek|スペシャルウィーク|M|1995|sunday|campaigngirl|
kinghalo|キングヘイロー|M|1995|dancingbrave|goodbyehalo|
grasswonder|グラスワンダー|M|1995|silverhawk|ameriflora|
elcondor|エルコンドルパサー|M|1995|kingmambo|saddlersgal|
j368610|ザール|M|1995|j347622|j408139|
ladyblossom|レディブラッサム|F|1996|stormcat|saratogadew|
shirayukihime|シラユキヒメ|F|1996|sunday|j383775|
bertolini|ベルトリーニ|M|1996|danzig|j419744|
j447042|Tap Your Heels|F|1996|unbridled|j404957|
orientalart|オリエンタルアート|F|1997|mcqueen|electroart|
j621100|Tiznow|M|1997|j341817|j444579|
j624632|Condescendance|F|1997|j336924|j417392|
tachyon|アグネスタキオン|M|1998|sunday|agnesflora|
j325260|ブランシェリー|F|1998|tonybin|j225234|
pointflag|ポイントフラッグ|F|1998|mcqueen|j202389|
kurofune|クロフネ|M|1998|frenchdeputy|blueavenue|
galileo|ガリレオ|M|1998|sadlers|urbansea|
j795543|Contrive|F|1998|stormcat|j430565|
taninogimlet|タニノギムレット|M|1999|brianstime|j212372|
symbolikriss|シンボリクリスエス|M|1999|kriss|teekay|
j792766|Flying Marlin|F|1999|j362858|j787554|
admiregroove|アドマイヤグルーヴ|F|2000|sunday|airgroove|
heartscry|ハーツクライ|M|2001|sunday|irishdance|
blacktide|ブラックタイド|M|2001|sunday|windinherhair|
kingkame|キングカメハメハ|M|2001|kingmambo|manfath|
tapit|タピット|M|2001|pulpit|j447042|
kind|カインド|F|2001|danehill|rainbowlake|
deep|ディープインパクト|M|2002|sunday|windinherhair|
cesario|シーザリオ|F|2002|specialweek|kirovpremiere|
fusaichipandora|フサイチパンドラ|F|2003|sunday|lottalace|
j906032|Folklore|F|2003|j621100|j795543|
donnablini|ドナブリーニ|F|2003|bertolini|j444673|
daiwascarlet|ダイワスカーレット|F|2004|tachyon|scarletbouquet|
vodka|ウオッカ|F|2004|taninogimlet|taninosister|
j1033694|Condesaar|F|2004|j368610|j624632|
sugarheart|シュガーハート|F|2005|sakurabakushin|j233095|
allamerican|オールアメリカン|M|2005|j337563|j440379|
buenavista|ブエナビスタ|F|2006|specialweek|biwaheidi|
seathestars|シーザスターズ|M|2006|capecross|urbansea|
tapitsfly|タピッツフライ|F|2007|tapit|j792766|
kanaloa|ロードカナロア|M|2008|kingkame|ladyblossom|
orfevre|オルフェーヴル|M|2008|staygold|orientalart|
frankel|フランケル|M|2008|galileo|kind|
goldship|ゴールドシップ|M|2009|staygold|pointflag|
gentildonna|ジェンティルドンナ|F|2009|deep|donnablini|
chateaublanche|シャトーブランシュ|F|2010|kinghalo|j325260|
kizuna|キズナ|M|2010|deep|catequil|
epiphaneia|エピファネイア|M|2010|symbolikriss|cesario|
rhodochrosite|ロードクロサイト|F|2010|unbridledssong|j906032|
buchiko|ブチコ|F|2012|kingkame|shirayukihime|
duramente|ドゥラメンテ|M|2012|kingkame|admiregroove|
kitasan|キタサンブラック|M|2012|blacktide|sugarheart|
yankeerose|ヤンキーローズ|F|2013|allamerican|j1033694|
almondeye|アーモンドアイ|F|2015|kanaloa|fusaichipandora|
granalegria|グランアレグリア|F|2016|deep|tapitsfly|
contrail|コントレイル|M|2017|deep|rhodochrosite|
sodashi|ソダシ|F|2018|kurofune|buchiko|
equinox|イクイノックス|M|2019|kitasan|chateaublanche|
libertyisland|リバティアイランド|F|2020|duramente|yankeerose|
`;
