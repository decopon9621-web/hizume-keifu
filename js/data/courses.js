// 実在コースのデータ（37場）。tools/courses で再生成する
'use strict';

// 実在コース: 競馬場 → 回り(L/R), loops: コース → [1周距離, 最後の直線, ゴールから1角まで], d: 距離 → 発走地点
// st: main=本線 / pocket=ポケット / turf_start=芝スタート / straight=直線コース, ch=本線に合流するまで, c1=最初のコーナーまで
const COURSE_DATA = {
  '東京': { dir: 'L', loops: { 'ダ': [1899, 501.6, 39], '芝': [2083.1, 525.9, 33] }, src: ['https://www.jra.go.jp/facilities/race/tokyo/course/index.html', 'https://www.jra.go.jp/facilities/race/tokyo/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/keiba/g1/feb.html'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面' },
      'ダ1300': { lp: 'ダ', st: 'main', ch: null, c1: 340, fc: '3コーナー', cn: 2, area: '向正面半ば' },
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 440, fc: '3コーナー', cn: 2, area: 'バックストレッチ入口付近（向こう正面、2コーナーの出口付近）' },
      'ダ1600': { lp: 'ダ', st: 'turf_start', ch: 150, c1: 640, fc: '3コーナー', cn: 2, area: '2コーナー奥（芝のポケット）からのスタート' },
      'ダ2100': { lp: 'ダ', st: 'main', ch: null, c1: 240, fc: '1コーナー', cn: 4, area: '正面スタンド前（スタンド側のちょうど真ん中）' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: 540, fc: '1コーナー', cn: 4, area: 'スタンド前、4コーナーからちょうど直線に向いたあたり' },
      '芝1400': { lp: '芝', st: 'main', ch: null, c1: 340, fc: '3コーナー', cn: 2, area: 'バックストレッチ半ば（向正面の半ば）' },
      '芝1600': { lp: '芝', st: 'main', ch: null, c1: 540, fc: '3コーナー', cn: 2, area: '2コーナー付近（向正面の2コーナー出口付近）' },
      '芝1800': { lp: '芝', st: 'pocket', ch: 150, c1: 160, fc: '2コーナー', cn: 3, area: '2コーナー付近に設けられたポケット地点（1～2コーナー中間の斜めのポケット）' },
      '芝2000': { lp: '芝', st: 'pocket', ch: 100, c1: 100, fc: '2コーナー', cn: 3, area: '1コーナー奥の引き込み線（ポケット）' },
      '芝2300': { lp: '芝', st: 'main', ch: null, c1: 250, fc: '1コーナー', cn: 4, area: 'ホームストレッチの途中' },
      '芝2400': { lp: '芝', st: 'main', ch: null, c1: 350, fc: '1コーナー', cn: 4, area: 'スタンド前直線の半ば、坂を上りきったあたり（ホームストレッチの半ば）' },
      '芝2500': { lp: '芝', st: 'main', ch: null, c1: 450, fc: '1コーナー', cn: 4, area: '芝2400メートルのスタート地点を4コーナー方面に100メートル移した位置（スタンド前の上り坂の途中）' },
      '芝2600': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り' },
      '芝3400': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: 'バックストレッチの中間（向こう正面の真ん中）' }
    } },
  '中山': { dir: 'R', loops: { 'ダ': [1493, 308, 68], '芝内': [1667.1, 310, 72], '芝外': [1839.7, 310, 72] }, src: ['https://www.jra.go.jp/facilities/race/nakayama/course/index.html', 'https://www.jra.go.jp/keiba/baba/overview/2026_4_nakayama.html', 'https://www.jra.go.jp/facilities/race/nakayama/course/img/pic_course_durt.gif'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面の2コーナー出口付近' },
      'ダ1200': { lp: 'ダ', st: 'turf_start', ch: null, c1: 502, fc: '3コーナー', cn: 2, area: '向正面２コーナー奥の芝地点' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: null, area: 'スタンド前直線' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 375, fc: '1コーナー', cn: 4, area: 'スタンド前直線の入り口' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: 209, fc: '3コーナー', cn: 6, area: '向正面直線の中間地点あたり' },
      'ダ2500': { lp: 'ダ', st: 'main', ch: null, c1: 309, fc: '3コーナー', cn: 6, area: '向正面直線の左' },
      '芝1200': { lp: '芝外', st: 'main', ch: null, c1: 275.1, fc: '3コーナー', cn: 2, area: '外回りコースの一番奥深いあたり' },
      '芝1600': { lp: '芝外', st: 'pocket', ch: null, c1: 240, fc: '2コーナー', cn: 3, area: '１コーナー横のポケット地点' },
      '芝1800': { lp: '芝内', st: 'main', ch: null, c1: 205, fc: '1コーナー', cn: 4, area: '正面スタンド前直線の半ば' },
      '芝2000': { lp: '芝内', st: 'main', ch: null, c1: 404.9, fc: '1コーナー', cn: 4, area: '直線の入口付近' },
      '芝2200': { lp: '芝外', st: 'main', ch: null, c1: 432, fc: '1コーナー', cn: 4, area: '４コーナーを曲がり終えたホームストレッチの右端' },
      '芝2500': { lp: '芝内', st: 'main', ch: null, c1: 192, fc: '4コーナー', cn: 6, area: '外回りの3コーナー付近' },
      '芝2600': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '外回りコース3コーナー付近（JRAコース平面図の「2,600m(外)」の位置' },
      '芝3200': { lp: '芝内', st: 'pocket', ch: null, c1: null, fc: '', cn: null, area: '1コーナー横のポケット（JRAコース平面図の「3,200m(外内)」の位置' },
      '芝3600': { lp: '芝内', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 8, area: '正面スタンド前直線の真ん中よりやや右' },
      '芝4000': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: null, area: 'ホームストレッチ（JRAコース平面図の「4,000m(外)」の位置' }
    } },
  '京都': { dir: 'R', loops: { 'ダ': [1607.6, 329.1, 93.6], '芝内': [1782.8, 328.4, 91.5], '芝外': [1894.3, 403.7, 91.6] }, src: ['https://www.jra.go.jp/facilities/race/kyoto/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/kyoto/course/index.html', 'https://www.jra.go.jp/keiba/g1/eliza.html'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      'ダ1100': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: 400, fc: '3コーナー', cn: null, area: '向正面側の2コーナー終了付近' },
      'ダ1400': { lp: 'ダ', st: 'turf_start', ch: 200, c1: 600, fc: '3コーナー', cn: null, area: '2コーナー奥のポケット（芝スタート）' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 286, fc: '1コーナー', cn: null, area: 'スタンド前の直線半ば' },
      'ダ1900': { lp: 'ダ', st: 'main', ch: null, c1: 380, fc: '1コーナー', cn: 4, area: '4コーナーの出口付近（ダート1800mのスタート地点から100m後方）' },
      'ダ2600': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      '芝1100': { lp: '芝内', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面（JRAコース平面図では、3,200m(外)より3コーナー寄りで、3,000m(外)より手前の向正面上）' },
      '芝1200': { lp: '芝内', st: 'main', ch: null, c1: 320, fc: '3コーナー', cn: null, area: '向こう正面中央やや左' },
      '芝1400内': { lp: '芝内', st: 'pocket', ch: null, c1: 510, fc: '3コーナー', cn: null, area: '2コーナー奥のポケット（引き込み線）の、本線との合流地点の少し手前', alt: 1 },
      '芝1400': { lp: '芝外', st: 'main', ch: null, c1: 512, fc: '3コーナー', cn: null, area: '向こう正面2コーナー出口付近' },
      '芝1600内': { lp: '芝内', st: 'pocket', ch: null, c1: 700, fc: '3コーナー', cn: null, area: '2コーナー奥の引き込み線（向正面左手の奥深い地点）', alt: 1 },
      '芝1600': { lp: '芝外', st: 'pocket', ch: null, c1: 700, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線' },
      '芝1800': { lp: '芝外', st: 'pocket', ch: null, c1: 900, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線（向正面左手の奥深い地点）' },
      '芝2000': { lp: '芝内', st: 'main', ch: null, c1: 308.7, fc: '1コーナー', cn: 4, area: 'スタンド前の直線の半ばあたり' },
      '芝2000外': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: null, area: 'スタンド前直線（JRA平面図では、ゴール板のすぐ右で、2,000m(内)よりゴール寄り）', alt: 1 },
      '芝2200': { lp: '芝外', st: 'main', ch: null, c1: 397.3, fc: '1コーナー', cn: 4, area: 'スタンド前の直線の4コーナー寄りの地点' },
      '芝2400': { lp: '芝外', st: 'pocket', ch: null, c1: 597.3, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット' },
      '芝3000': { lp: '芝外', st: 'main', ch: null, c1: 200, fc: '3コーナー', cn: 6, area: '3コーナー手前' },
      '芝3200': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面半ば' }
    } },
  '阪神': { dir: 'R', loops: { 'ダ': [1517.6, 352.7, 15.8], '芝内': [1689, 356.5, 19.5], '芝外': [2089, 473.6, 19.5] }, src: ['https://www.jra.go.jp/facilities/race/hanshin/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/hanshin/course/index.html', 'https://www.jra.go.jp/keiba/race/088.html'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: 342, fc: '3コーナー', cn: 2, area: '2コーナーから向正面に入ってすぐ、足元がダートからのスタート' },
      'ダ1400': { lp: 'ダ', st: 'turf_start', ch: 200, c1: 542, fc: '3コーナー', cn: 2, area: '2コーナー奥ポケット地点からの芝スタート' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: '正面スタンド前、最後の直線走路に設けられた急坂の手前' },
      'ダ2000': { lp: 'ダ', st: 'turf_start', ch: 78, c1: 498.2, fc: '1コーナー', cn: 4, area: '芝内回りコースの4コーナー奥に設けられたポケット' },
      'ダ2600': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      '芝1200': { lp: '芝内', st: 'main', ch: null, c1: 250, fc: '3コーナー', cn: 2, area: '向正面の中ほど' },
      '芝1400': { lp: '芝内', st: 'pocket', ch: null, c1: 450, fc: '3コーナー', cn: 2, area: '2コーナー付近のポケット' },
      '芝1400外': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面', alt: 1 },
      '芝1600': { lp: '芝外', st: 'main', ch: null, c1: 444, fc: '3コーナー', cn: 2, area: '向正面半ば' },
      '芝1800': { lp: '芝外', st: 'pocket', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線' },
      '芝2000': { lp: '芝内', st: 'main', ch: null, c1: 325, fc: '1コーナー', cn: 4, area: 'スタンド前' },
      '芝2200': { lp: '芝内', st: 'main', ch: null, c1: 530.5, fc: '1コーナー', cn: 4, area: '外回りの4コーナー付近' },
      '芝2400': { lp: '芝外', st: 'main', ch: null, c1: 325, fc: '1コーナー', cn: 4, area: 'ゴール前直線の4コーナー寄りで、内回りの芝2,000メートルと同じ' },
      '芝2600': { lp: '芝外', st: 'main', ch: null, c1: 530.5, fc: '1コーナー', cn: 4, area: '芝2200mと同じ地点' },
      '芝3000': { lp: '芝内', st: 'main', ch: null, c1: 350, fc: '3コーナー', cn: 6, area: 'バックストレッチの入口' },
      '芝3200': { lp: '芝内', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面' }
    } },
  '中京': { dir: 'L', loops: { 'ダ': [1530, 410.7, 21.8], '芝': [1705.9, 412.5, 19.9] }, src: ['https://www.jra.go.jp/facilities/race/chukyo/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/chukyo/course/index.html', 'https://www.jra.go.jp/keiba/baba/overview/2026_1_chukyo.html'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: 407, fc: '3コーナー', cn: 2, area: '2コーナーから向正面に入った地点' },
      'ダ1400': { lp: 'ダ', st: 'turf_start', ch: 200, c1: 600, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線（芝の部分）からのスタート' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 291.8, fc: '1コーナー', cn: 4, area: 'スタンド前直線の中ほど' },
      'ダ1900': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: 'ホームストレッチ左' },
      'ダ2500': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      '芝1200': { lp: '芝', st: 'main', ch: null, c1: 315.5, fc: '3コーナー', cn: 2, area: '向正面' },
      '芝1300': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      '芝1400': { lp: '芝', st: 'pocket', ch: null, c1: 500, fc: '3コーナー', cn: 2, area: '2コーナー付近に設けられたポケット' },
      '芝1600': { lp: '芝', st: 'pocket', ch: 200, c1: null, fc: '2コーナー', cn: 3, area: '1コーナーと2コーナーの中間付近にある引き込み線' },
      '芝2000': { lp: '芝', st: 'main', ch: null, c1: 314, fc: '1コーナー', cn: 4, area: 'ホームストレッチの坂の途中' },
      '芝2200': { lp: '芝', st: 'pocket', ch: null, c1: 514, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット' },
      '芝3000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向こう正面の2コーナー出口付近' }
    } },
  '新潟': { dir: 'L', loops: { 'ダ': [1472.5, 353.9, 61.5], '芝内': [1623, 358.7, 59], '芝外': [2223, 658.7, 59], '芝直': [0, 1000, null] }, src: ['https://www.jra.go.jp/facilities/race/niigata/course/index.html', 'https://news.netkeiba.com/?no=174318&pid=news_view', 'https://www.jra.go.jp/facilities/race/niigata/course/img/pic_course_heimenzu.gif'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面' },
      'ダ1200': { lp: 'ダ', st: 'turf_start', ch: 100, c1: 525, fc: '3コーナー', cn: 2, area: '2コーナーのポケット（芝コースが発走地点、向こう正面の芝ポケット）' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: 'スタンド前直線' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 389, fc: '1コーナー', cn: 4, area: 'スタンド前直線の4コーナー寄り（スタンド側4コーナー出口付近）' },
      'ダ2500': { lp: 'ダ', st: 'main', ch: null, c1: 350, fc: '3コーナー', cn: 6, area: '向正面直線の2コーナー寄り' },
      '芝1000': { lp: '芝直', st: 'straight', ch: null, c1: null, fc: '', cn: 0, area: 'ホームストレッチの一番左端（4コーナーポケット奥、直線コース専用のポケット）' },
      '芝1200': { lp: '芝内', st: 'main', ch: null, c1: 448, fc: '3コーナー', cn: 2, area: '向正面の直線の入り口（2コーナーから向正面の入り口付近）' },
      '芝1400': { lp: '芝内', st: 'pocket', ch: null, c1: 648, fc: '3コーナー', cn: 2, area: '向正面直線の右奥の2コーナーポケット（芝1200mの発走地点から200m延長）' },
      '芝1400外': { lp: '芝外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面（JRAコース平面図で芝1,600m(外)の発走地点より3コーナー寄り、内外回り分岐点の手前）', alt: 1 },
      '芝1600': { lp: '芝外', st: 'main', ch: null, c1: 548, fc: '3コーナー', cn: 2, area: '向正面の中央からやや右寄りの地点（向こう正面の中ほど）' },
      '芝1800': { lp: '芝外', st: 'main', ch: null, c1: 748, fc: '3コーナー', cn: 2, area: '2コーナーとその奥のポケット地点との合流付近（芝1200m(内)と同じ場所、2コーナーの出口付近）' },
      '芝2000外': { lp: '芝外', st: 'pocket', ch: null, c1: 948, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット地点（芝1400m(内)と同じ地点）', alt: 1 },
      '芝2000': { lp: '芝内', st: 'main', ch: null, c1: 436, fc: '1コーナー', cn: 4, area: 'スタンド前直線の外回りコースと内回りコースの合流地点（厳密には内回りコースの4コーナー出口）' },
      '芝2200': { lp: '芝内', st: 'main', ch: null, c1: 636, fc: '1コーナー', cn: 4, area: 'スタンド前の直線（外回りコースの4コーナーと内回りコースの合流地点の間）' },
      '芝2400': { lp: '芝内', st: 'pocket', ch: null, c1: 836, fc: '1コーナー', cn: 4, area: '外回りコースの4コーナーのポケット（芝1000mのコースから本線に合流する手前あたり、芝2200mの発走地点から200m後方）' },
      '芝3000': { lp: '芝外', st: 'pocket', ch: null, c1: null, fc: '1コーナー', cn: 4, area: '外回り4コーナー奥のポケット（JRAコース平面図で芝2,400m(内)と同じ地点）' },
      '芝3200': { lp: '芝外', st: 'pocket', ch: null, c1: null, fc: '1コーナー', cn: 4, area: '直線コース上、芝1,000m(直線)発走地点のすぐゴール寄り' }
    } },
  '札幌': { dir: 'R', loops: { 'ダ': [1487, 264.3, 27], '芝': [1640.9, 266.1, 26] }, src: ['https://www.jra.go.jp/facilities/race/sapporo/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/sapporo/course/index.html', 'https://www.jra.go.jp/facilities/race/sapporo/course/img/pic_course_durt.gif'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: 284, fc: '3コーナー', cn: 2, area: '向正面左の2コーナー出口付近（バックストレッチ側の2コーナー終点）' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 240, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面の半ば' },
      '芝1000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面' },
      '芝1200': { lp: '芝', st: 'pocket', ch: null, c1: 400, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット' },
      '芝1500': { lp: '芝', st: 'pocket', ch: null, c1: 170, fc: '2コーナー', cn: 3, area: '1コーナー奥のポケット（引き込み線）' },
      '芝1800': { lp: '芝', st: 'main', ch: null, c1: 185.1, fc: '1コーナー', cn: 4, area: 'スタンド前の直線の半ば（ホームストレッチの中ほど）' },
      '芝2000': { lp: '芝', st: 'pocket', ch: null, c1: 380, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット' },
      '芝2600': { lp: '芝', st: 'main', ch: null, c1: 160, fc: '3コーナー', cn: 6, area: '向正面の真ん中あたり' }
    } },
  '函館': { dir: 'R', loops: { 'ダ': [1475.8, 260.3, 105], '芝': [1626.6, 262.1, 97] }, src: ['https://www.jra.go.jp/facilities/race/hakodate/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/hakodate/course/index.html', 'https://www.jra.go.jp/keiba/baba/overview/2026_1_hakodate.html'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: 366, fc: '3コーナー', cn: 2, area: '向正面、2コーナー出口付近' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 329, fc: '1コーナー', cn: 4, area: 'スタンド前直線の4コーナー出口付近（正面スタンド前右端）' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面、第2コーナーが終わって少し進んだところ' },
      '芝1000': { lp: '芝', st: 'main', ch: null, c1: 290, fc: '3コーナー', cn: 2, area: '向正面の前半、2コーナー寄り' },
      '芝1200': { lp: '芝', st: 'pocket', ch: null, c1: 490, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット' },
      '芝1700': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: null, area: 'スタンド前直線、ゴール板の少し手前' },
      '芝1800': { lp: '芝', st: 'main', ch: null, c1: 275, fc: '1コーナー', cn: 4, area: '正面スタンド前（ホームストレッチのやや4コーナー寄り）' },
      '芝2000': { lp: '芝', st: 'pocket', ch: null, c1: 470, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット' },
      '芝2600': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面半ば' }
    } },
  '福島': { dir: 'R', loops: { 'ダ': [1444.6, 295.7, 83], '芝': [1600, 292, 100] }, src: ['https://www.jra.go.jp/facilities/race/fukushima/course/index.html', 'https://www.jra.go.jp/keiba/baba/overview/2026_3_fukushima.html', 'https://www.jra.go.jp/facilities/race/fukushima/course/img/pic_course_durt.gif'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: 334, fc: '3コーナー', cn: 2, area: '向正面の中間' },
      'ダ1150': { lp: 'ダ', st: 'turf_start', ch: 100, c1: 484, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケットにある芝部分' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 338, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナーの出口付近' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向こう正面やや左の位置' },
      '芝1000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: null, area: '向正面' },
      '芝1200': { lp: '芝', st: 'pocket', ch: null, c1: 412, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット' },
      '芝1700': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: null, area: 'スタンド前直線（ゴール手前）' },
      '芝1800': { lp: '芝', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り' },
      '芝2000': { lp: '芝', st: 'pocket', ch: null, c1: 500, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチ側）' },
      '芝2600': { lp: '芝', st: 'main', ch: null, c1: 212, fc: '3コーナー', cn: 6, area: '向こう正面の真ん中、スタンドから見て正面付近' }
    } },
  '小倉': { dir: 'R', loops: { 'ダ': [1445.4, 291.3, 88.2], '芝': [1615.1, 293, 86.6] }, src: ['https://www.jra.go.jp/facilities/race/kokura/course/img/pic_course_heimenzu.gif', 'https://www.jra.go.jp/facilities/race/kokura/course/index.html', 'https://www.jra.go.jp/facilities/race/kokura/course/img/pic_course_durt.gif'],
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: 365, fc: '3コーナー', cn: 2, area: '2コーナー出口' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 343, fc: '1コーナー', cn: 4, area: '正面スタンド前直線の右端、4コーナーの出口' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: 320, fc: '3コーナー', cn: 6, area: '2コーナー出口' },
      '芝1000': { lp: '芝', st: 'main', ch: null, c1: 280, fc: '3コーナー', cn: 2, area: '向正面直線の真ん中より左' },
      '芝1200': { lp: '芝', st: 'pocket', ch: null, c1: 480, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット' },
      '芝1700': { lp: '芝', st: 'main', ch: null, c1: 171, fc: '1コーナー', cn: 4, area: 'スタンド前の直線真ん中辺り' },
      '芝1800': { lp: '芝', st: 'main', ch: null, c1: 272, fc: '1コーナー', cn: 4, area: '直線半ば' },
      '芝2000': { lp: '芝', st: 'pocket', ch: null, c1: 472, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット' },
      '芝2600': { lp: '芝', st: 'main', ch: null, c1: 244, fc: '3コーナー', cn: 6, area: '向正面直線の半ばよりやや左' }
    } },
  '大井': { dir: 'R', loops: { 'ダ内': [1400, 286, 100], 'ダ外': [1600, 386, 100] }, src: ['https://ja.wikipedia.org/wiki/大井競馬場', 'https://web.archive.org/web/20211101052622/https://www.tokyocitykeiba.com/special_page/left_turn_2021/', 'https://www.keiba.go.jp/guide/course/'],
    d: {
      'ダ1000': { lp: 'ダ外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の中ほど' },
      'ダ1200': { lp: 'ダ外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の2コーナー寄り、2コーナーの終わり' },
      'ダ1400': { lp: 'ダ外', st: 'pocket', ch: null, c1: 150, fc: '2コーナー', cn: 3, area: '2コーナー奥の引き込み線（ポケット）' },
      'ダ1500': { lp: 'ダ内', st: 'main', ch: null, c1: 200, fc: '1コーナー', cn: 4, area: 'ホームストレッチのゴール寄り' },
      'ダ1600': { lp: 'ダ内', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: 'ホームストレッチ' },
      'ダ1700': { lp: 'ダ外', st: 'main', ch: null, c1: 200, fc: '1コーナー', cn: 4, area: 'ホームストレッチのゴール寄り' },
      'ダ1800': { lp: 'ダ外', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: 'ホームストレッチ' },
      'ダ2000': { lp: 'ダ外', st: 'main', ch: null, c1: 500, fc: '1コーナー', cn: 4, area: 'ゴールまで400m地点' },
      'ダ2400': { lp: 'ダ外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面の3コーナー寄り' },
      'ダ2600': { lp: 'ダ外', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面の中ほど' }
    } },
  'パリロンシャン': { dir: 'R', loops: { '芝': [2750, 533, null], '芝直': [0, 1000, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/france/longchamp.html', 'https://ja.wikipedia.org/wiki/パリロンシャン競馬場', 'https://www.france-galop.com/en/hippodromelongchamp'],
    d: {
      '芝1000': { lp: '芝直', st: 'straight', ch: null, c1: null, fc: '', cn: 0, area: '向正面の直線コース' },
      '芝1600': { lp: '芝', st: 'main', ch: null, c1: 400, fc: '3コーナー', cn: 2, area: '向こう正面のプチボワ（小さな森）と呼ばれる木立のあたり' },
      '芝1850': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝1950': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝2000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝2100': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝2200': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝2400': { lp: '芝', st: 'pocket', ch: null, c1: 1000, fc: '3コーナー', cn: 2, area: 'スタンドから見て左奥にある風車の付近' },
      '芝2500': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝2800': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝3000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝3100': { lp: '芝', st: 'main', ch: null, c1: null, fc: '', cn: null, area: '' },
      '芝4000': { lp: '芝', st: 'pocket', ch: null, c1: null, fc: '', cn: null, area: '新コース（Nouvelle piste）上' }
    } },
  '船橋': { dir: 'L', loops: { 'ダ': [1400, 308, 54] }, src: ['https://ja.wikipedia.org/wiki/船橋競馬場', 'https://japanracing.jp/cn/common/pdf/cn_nar_course_01.pdf', 'https://nikkankeiba.co.jp/koei/courses/funabashi/'],
    // 1000・1200・1500・1700・2200 は南関東の地元のレース（js/core/local.js）。出どころは docs/design/nar/funabashi-research.md（Wikipedia・日刊競馬のコース紹介）
    d: {
      'ダ1000': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の2コーナー出口（2400mと同じ位置）' },
      'ダ1200': { lp: 'ダ', st: 'pocket', ch: 100, c1: null, fc: '3コーナー', cn: 2, area: '2コーナー奥のポケット' },
      'ダ1500': { lp: 'ダ', st: 'main', ch: null, c1: 150, fc: '1コーナー', cn: 4, area: 'ホームストレッチのゴール手前約100m' },
      'ダ1600': { lp: 'ダ', st: 'main', ch: null, c1: 250, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り（ゴール手前約200m）' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 350, fc: '1コーナー', cn: 4, area: '4コーナーを回った直線の入り口（ゴール手前約300m）' },
      'ダ1800': { lp: 'ダ', st: 'pocket', ch: 92, c1: 450, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長、スタンドから見て左端）' },
      'ダ2200': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面（2400mより約200m先）' },
      'ダ2400': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面の2コーナー出口（1000mと同じ位置）' }
    } },
  '浦和': { dir: 'L', loops: { 'ダ': [1200, 220, 80] }, src: ['https://ja.wikipedia.org/wiki/浦和競馬場', 'https://japanracing.jp/cn/common/pdf/cn_nar_course_15.pdf', 'https://nikkankeiba.co.jp/koei/courses/urawa/'],
    // 800・1300・1500 は南関東の地元のレース（js/core/local.js）。出どころは docs/design/nar/urawa-research.md
    d: {
      'ダ800': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の2コーナー出口（2000mと同じ位置）' },
      'ダ1300': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: 'スタンド前の中ほど（1周と100m）' },
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り（ゴール手前約200m、直線入り口）' },
      'ダ1500': { lp: 'ダ', st: 'pocket', ch: 100, c1: 100, fc: '4コーナー', cn: 5, area: '4コーナー奥のポケット（約100mで4コーナー）' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 300, fc: '3コーナー', cn: 6, area: '向正面の2コーナー出口（800mと同じ位置）' }
    } },
  '川崎': { dir: 'L', loops: { 'ダ': [1200, 300, 100] }, src: ['https://ja.wikipedia.org/wiki/川崎競馬場', 'https://japanracing.jp/cn/common/pdf/cn_nar_course_05.pdf', 'https://nikkankeiba.co.jp/koei/courses/kawasaki/'],
    // 900・1400・1500・2000 は南関東の地元のレース（js/core/local.js）。出どころは docs/design/nar/kawasaki-research.md
    d: {
      'ダ900': { lp: 'ダ', st: 'main', ch: null, c1: 400, fc: '3コーナー', cn: 2, area: '向正面の2コーナー出口（2100mと同じ位置）' },
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 280, fc: '1コーナー', cn: 4, area: 'ホームストレッチ（3号スタンド前）' },
      'ダ1500': { lp: 'ダ', st: 'main', ch: null, c1: 400, fc: '1コーナー', cn: 4, area: '4コーナーを回った直線の入り口' },
      'ダ1600': { lp: 'ダ', st: 'pocket', ch: 100, c1: 500, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長、スタンドから見て左端）' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 280, fc: '3コーナー', cn: 6, area: '向正面の中ほど' },
      'ダ2100': { lp: 'ダ', st: 'main', ch: null, c1: 400, fc: '3コーナー', cn: 6, area: '向正面の2コーナー出口（900mと同じ位置）' }
    } },
  '門別': { dir: 'R', loops: { 'ダ内': [1376, 218, 70], 'ダ外': [1600, 330, 70] }, src: ['https://ja.wikipedia.org/wiki/門別競馬場', 'https://www.keiba.go.jp/guide/course/', 'https://www.oddspark.com/keiba/racetrack/06/course.html'],
    // 1000・1100・1500・1600・1700・2600 は門別の地元のレース（js/core/local.js）。出どころと、※の発走地点の推定は docs/design/nar/monbetsu-research.md の「コース」
    d: {
      'ダ1000': { lp: 'ダ外', st: 'main', ch: null, c1: 270, fc: '3コーナー', cn: 2, area: '向正面の中ほど' },
      'ダ1100': { lp: 'ダ外', st: 'main', ch: null, c1: 370, fc: '3コーナー', cn: 2, area: '向正面の2コーナー寄り（1000mの100m後ろ。2歳戦だけ）' },
      'ダ1200': { lp: 'ダ外', st: 'pocket', ch: null, c1: 470, fc: '3コーナー', cn: 2, area: '向正面の2コーナー奥のポケット' },
      'ダ1500': { lp: 'ダ内', st: 'main', ch: null, c1: 194, fc: '1コーナー', cn: 4, area: 'ホームストレッチのゴール寄り（内回り）' },
      'ダ1600': { lp: 'ダ内', st: 'main', ch: null, c1: 294, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄り（内回り）' },
      'ダ1700': { lp: 'ダ外', st: 'main', ch: null, c1: 170, fc: '1コーナー', cn: 4, area: 'ホームストレッチのゴール寄り（ゴール板の前を通る）' },
      'ダ1800': { lp: 'ダ外', st: 'main', ch: null, c1: 270, fc: '1コーナー', cn: 4, area: 'ホームストレッチの中ほど（ゴール前200m地点）' },
      'ダ2000': { lp: 'ダ外', st: 'pocket', ch: 70, c1: 470, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長、スタンドから見て右端）' },
      'ダ2600': { lp: 'ダ外', st: 'main', ch: null, c1: 270, fc: '3コーナー', cn: 6, area: '向正面の中ほど（1000mと同じ地点）' }
    } },
  '盛岡': { dir: 'L', loops: { 'ダ': [1600, 300, 100] }, src: ['https://ja.wikipedia.org/wiki/盛岡競馬場', 'https://japanracing.jp/cn/common/pdf/cn_nar_course_09.pdf', 'https://www.iwatekeiba.or.jp/guide/moriokakeiba/oro_06'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'pocket', ch: null, c1: 500, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線（ポケット）の出口、本線との合流点の少し奥' },
      'ダ1600': { lp: 'ダ', st: 'pocket', ch: null, c1: 900, fc: '3コーナー', cn: 2, area: '2コーナー奥の引き込み線の一番奥' },
      'ダ2000': { lp: 'ダ', st: 'pocket', ch: 100, c1: 500, fc: '1コーナー', cn: 4, area: '4コーナー終点付近のポケット（ホームストレッチの延長、スタンドから見て左端）' }
    } },
  '名古屋': { dir: 'R', loops: { 'ダ': [1180, 240, 60] }, src: ['https://ja.wikipedia.org/wiki/名古屋競馬場', 'https://www.keiba.go.jp/guide/course/', 'https://www.keiba.go.jp/img/guide/11/course_coursepic.png'],
    d: {
      'ダ1500': { lp: 'ダ', st: 'pocket', ch: 80, c1: 380, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長）' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 250, fc: '3コーナー', cn: 6, area: '向正面の2コーナー出口付近' },
      'ダ2100': { lp: 'ダ', st: 'pocket', ch: null, c1: 350, fc: '3コーナー', cn: 6, area: '2コーナー奥のポケット（向正面の延長）' }
    } },
  '園田': { dir: 'R', loops: { 'ダ': [1051, 213, 28] }, src: ['https://ja.wikipedia.org/wiki/園田競馬場', 'https://www.keiba.go.jp/guide/course/', 'https://www.keiba.go.jp/img/guide/12/course_coursepic.png'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'pocket', ch: 136, c1: 377, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長）' },
      'ダ1870': { lp: 'ダ', st: 'pocket', ch: 67, c1: 313, fc: '3コーナー', cn: 6, area: '2コーナー出口の短いポケット（向正面の延長）' }
    } },
  '金沢': { dir: 'R', loops: { 'ダ': [1200, 236, 50] }, src: ['https://www.kanazawakeiba.com/com/img/race/course.png', 'https://www.kanazawakeiba.com/race/course/', 'https://www.keiba.go.jp/guide/course/'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 250, fc: '1コーナー', cn: 4, area: 'ホームストレッチ（ゴールの200m手前）' },
      'ダ1500': { lp: 'ダ', st: 'pocket', ch: 64, c1: 350, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長）' },
      'ダ2100': { lp: 'ダ', st: 'pocket', ch: null, c1: 350, fc: '3コーナー', cn: 6, area: '2コーナー奥のポケット（向正面の延長）' }
    } },
  '佐賀': { dir: 'R', loops: { 'ダ': [1100, 200, 50] }, src: ['https://www.keiba.go.jp/guide/course/', 'https://www.oddspark.com/service/access/saga/course.html', 'https://www.sagakeiba.net/raceinfo/course/'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'pocket', ch: 100, c1: 350, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長）' },
      'ダ2000': { lp: 'ダ', st: 'pocket', ch: null, c1: 400, fc: '3コーナー', cn: 6, area: '2コーナー奥のポケット（向正面の延長）' }
    } },
  '高知': { dir: 'R', loops: { 'ダ': [1100, 200, 30] }, src: ['https://ja.wikipedia.org/wiki/高知競馬場', 'https://www.keiba.go.jp/guide/course/', 'https://www.keiba.go.jp/img/guide/14/course_coursepic.png'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'pocket', ch: 100, c1: 330, fc: '1コーナー', cn: 4, area: '4コーナー奥のポケット（ホームストレッチの延長）' }
    } },
  'メイダン': { dir: 'L', loops: { 'ダ': [1750, 400, null], '芝': [2400, 450, null], '芝直': [0, 1200, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/uae/racecourse.html', 'https://ja.wikipedia.org/wiki/メイダン競馬場', 'https://www.drf.com/news/world-cups-new-home-stunner'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: 350, fc: '3コーナー', cn: 2, area: '向正面' },
      'ダ1900': { lp: 'ダ', st: 'main', ch: null, c1: 200, fc: '1コーナー', cn: 4, area: 'スタンド前' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 300, fc: '1コーナー', cn: 4, area: 'スタンド前（ゴール手前約250m）' },
      '芝1200': { lp: '芝直', st: 'straight', ch: null, c1: null, fc: '', cn: 0, area: '4コーナー奥のシュート上（直線コース）' },
      '芝1800': { lp: '芝', st: 'pocket', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '2コーナー奥のシュート' },
      '芝2410': { lp: '芝', st: 'main', ch: null, c1: 250, fc: '1コーナー', cn: 4, area: 'スタンド前（ゴール手前約10m）' }
    } },
  'キングアブドゥルアジーズ': { dir: 'L', loops: { 'ダ': [2000, 400, null], '芝': [1800, 400, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/sau/racecourse.html', 'https://en.wikipedia.org/wiki/King_Abdulaziz_Racetrack', 'https://ja.wikipedia.org/wiki/キングアブドゥルアジーズ競馬場'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: 200, fc: '3コーナー', cn: 2, area: '向正面' },
      'ダ1600': { lp: 'ダ', st: 'pocket', ch: 100, c1: 600, fc: '3コーナー', cn: 2, area: '2コーナーから引き込むシュート上' },
      'ダ1800': { lp: 'ダ', st: 'pocket', ch: 300, c1: 800, fc: '3コーナー', cn: 2, area: '2コーナーの出口で合流するシュートを300mほど入った所' },
      '芝1351': { lp: '芝', st: 'main', ch: null, c1: 438, fc: '3コーナー', cn: 2, area: '向正面の2コーナー側の端（向正面をいっぱいに使った位置）' },
      '芝2100': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: 'ホームストレッチ上' },
      '芝3000': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面' }
    } },
  'シャティン': { dir: 'R', loops: { '芝': [1899, 430, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/hongkong/img/course/course_shanti_2000.png', 'https://www.jra.go.jp/keiba/overseas/country/hongkong/racecourse.html', 'https://en.netkeiba.com/library/detail.html?no=202'],
    d: {
      '芝1200': { lp: '芝', st: 'main', ch: null, c1: 300, fc: '3コーナー', cn: 2, area: '向正面の中ほど' },
      '芝1600': { lp: '芝', st: 'pocket', ch: null, c1: 700, fc: '3コーナー', cn: 2, area: '2コーナー奥のシュート（2コーナーへ合流する引き込みコース）' },
      '芝2000': { lp: '芝', st: 'main', ch: null, c1: 170, fc: '1コーナー', cn: 4, area: 'スタンド前（ゴール手前約100m）' },
      '芝2400': { lp: '芝', st: 'pocket', ch: 71, c1: 500, fc: '1コーナー', cn: 4, area: '4コーナーへ合流する引き込みコース上（直線1000mコースのシュート）' }
    } },
  'ソウル': { dir: 'L', loops: { 'ダ': [1800, 400, null] }, src: ['https://ko.wikipedia.org/wiki/렛츠런파크_서울', 'https://namu.wiki/w/렛츠런파크%20서울', 'https://www.koreacup.kr/KoreaCup'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '本走路（外周）の向正面、2コーナー寄り' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: '内周のスタンド前直線の中ほど' }
    } },
  'フレミントン': { dir: 'L', loops: { '芝': [2312, 450, null], '芝直': [0, 1200, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/australia/flemington.html', 'https://en.wikipedia.org/wiki/Flemington_Racecourse', 'https://ja.wikipedia.org/wiki/フレミントン競馬場'],
    d: {
      '芝2040': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: 'マリバーノン川側の向正面（従来の2000m発走地点のわずか後ろ）' },
      '芝3200': { lp: '芝', st: 'pocket', ch: 438, c1: 900, fc: '1コーナー', cn: 4, area: 'ザ・ストレート・シックス（直線コース）上、ゴールから約900m地点' }
    } },
  'アスコット': { dir: 'R', loops: { '芝': [2816, 500, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/gbr/ascot.html', 'https://www.jra.go.jp/keiba/overseas/country/gbr/img/course/course_ascot.png', 'https://www.jra.go.jp/keiba/overseas/country/gbr/img/course/course_ascot_2390.png'],
    d: {
      '芝1990': { lp: '芝', st: 'main', ch: null, c1: 400, fc: '3コーナー', cn: 2, area: '周回コースの左上にある直線の半ば' },
      '芝2390': { lp: '芝', st: 'main', ch: null, c1: 800, fc: '3コーナー', cn: 2, area: '周回コースの左下（左側の斜辺の下端付近）' }
    } },
  'ヨーク': { dir: 'L', loops: { '芝': [3200, 900, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/gbr/img/course/course_york_2050.png', 'https://www.jra.go.jp/keiba/overseas/country/gbr/york.html', 'http://www.jairs.jp/contents/courses/eng.html'],
    d: {
      '芝2050': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面（スタート直後に緩い左カーブ）' }
    } },
  'レパーズタウン': { dir: 'L', loops: { '芝': [2816, 400, null] }, src: ['https://www.jra.go.jp/keiba/overseas/country/ire/leopardstown.html', 'http://www.jairs.jp/contents/courses/ire.html', 'https://www.racingpost.com/profile/course/187/leopardstown/course-map/'],
    d: {
      '芝2000': { lp: '芝', st: 'main', ch: null, c1: 800, fc: '3コーナー', cn: 2, area: '向正面の右奥にあるコーナーの半ば（2コーナー途中）' }
    } },
  'チャーチルダウンズ': { dir: 'L', loops: { 'ダ': [1609.3, 376.3, 39.3] }, src: ['https://www.jra.go.jp/keiba/overseas/country/america/churchilldowns.html', 'https://www.jra.go.jp/keiba/overseas/country/america/img/course/course_churchilldowns.png', 'http://www.jairs.jp/contents/courses/us.html'],
    d: {
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 441.7, fc: '1コーナー', cn: 4, area: '4コーナー出口付近、4分の1マイル標（ゴール前約402m）' }
    } },
  'サラトガ': { dir: 'L', loops: { 'ダ': [1810.5, 348.7, 103.9] }, src: ['http://www.jairs.jp/contents/courses/us.html', 'https://en.wikipedia.org/wiki/Saratoga_Race_Course', 'https://www.americasbestracing.net/node/61345'],
    d: {
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 305.1, fc: '1コーナー', cn: 4, area: 'ホームストレッチの中ほど、グランドスタンド正面（ゴール前約201m）' }
    } },
  'キーンランド': { dir: 'L', loops: { 'ダ': [1709.8, 376.7, 77.1], '芝': [1508.8, 362.7, null] }, src: ['http://www.jairs.jp/contents/courses/us.html', 'https://en.wikipedia.org/wiki/Keeneland', 'https://www.drf.com/news/king-handicapping-tips-keeneland-configuration'],
    d: {
      'ダ1200': { lp: 'ダ', st: 'pocket', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の7ハロン用シュート内（合流点の手前と推定）' },
      'ダ1400': { lp: 'ダ', st: 'pocket', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '向正面の7ハロン用シュート（2コーナー外側に延びる）' },
      'ダ1600': { lp: 'ダ', st: 'main', ch: null, c1: 77.1, fc: '1コーナー', cn: 4, area: '本ゴール板（計時開始点）' },
      'ダ1700': { lp: 'ダ', st: 'main', ch: null, c1: 177.7, fc: '1コーナー', cn: 4, area: '直線の16分の1マイル標（第2ゴール）' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 177.7, fc: '1コーナー', cn: 4, area: '直線の16分の1マイル標付近（本ゴール前約101m）' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 379, fc: '1コーナー', cn: 4, area: '直線入口から約75m入った直線上（本ゴール前約302m）' },
      '芝1100': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 2, area: '' },
      '芝1600': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: '直線上、ゴール前約100m（計算値）' },
      '芝1900': { lp: '芝', st: 'main', ch: null, c1: null, fc: '1コーナー', cn: 4, area: '最終コーナーの終わり（直線入口の約40m手前）' },
      '芝2400': { lp: '芝', st: 'main', ch: null, c1: null, fc: '3コーナー', cn: 6, area: '向正面（計算上はゴール前約905m）' }
    } },
  'ガルフストリームパーク': { dir: 'L', loops: { 'ダ': [1810.5, 273.7, 100.6] }, src: ['http://www.jairs.jp/contents/courses/us.html', 'https://en.wikipedia.org/wiki/Gulfstream_Park', 'https://wcms.drf.com/news/gulfstream-changes-two-run-distances-including-fountain-youth'],
    d: {
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 100.6, fc: '1コーナー', cn: 4, area: 'ゴール板（計時開始点）' }
    } },
  '水沢': { dir: 'R', loops: { 'ダ': [1200, 245, 72] }, src: ['https://ja.wikipedia.org/wiki/水沢競馬場', 'https://japanracing.jp/en/racing/go_racing/local_racecourses/n08.html', 'https://www.iwatekeiba.or.jp/mizu_01'],
    d: {
      'ダ1300': { lp: 'ダ', st: 'main', ch: null, c1: 172, fc: '1コーナー', cn: 4, area: 'ホームストレッチの中ほど、ゴールの100m手前' },
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 272, fc: '1コーナー', cn: 4, area: 'ホームストレッチの4コーナー寄りの端、直線の入口付近（1300mのスタートより100m後ろ）' },
      'ダ1600': { lp: 'ダ', st: 'pocket', ch: null, c1: 150, fc: '4コーナー', cn: 5, area: '4コーナー奥のポケット' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 72, fc: '3コーナー', cn: 6, area: 'バックストレッチの3コーナー手前' },
      'ダ1900': { lp: 'ダ', st: 'main', ch: null, c1: 172, fc: '3コーナー', cn: 6, area: 'バックストレッチの中ほど' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 272, fc: '3コーナー', cn: 6, area: 'バックストレッチの2コーナー寄り' },
      'ダ2500': { lp: 'ダ', st: 'main', ch: null, c1: 172, fc: '1コーナー', cn: 8, area: 'ホームストレッチのゴール100m手前と推定' },
      'ダ850': { lp: 'ダ', st: 'main', ch: null, c1: 322, fc: '3コーナー', cn: 2, area: '向正面（バックストレッチ）の2コーナー出口付近' }
    } },
  '笠松': { dir: 'R', loops: { 'ダ': [1100, 201, 37] }, src: ['https://dic.nicovideo.jp/a/%E7%AC%A0%E6%9D%BE%E7%AB%B6%E9%A6%AC%E5%A0%B4', 'https://ja.wikipedia.org/wiki/笠松競馬場', 'https://japanracing.jp/cn/common/pdf/cn_nar_course_04.pdf'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'pocket', ch: 99, c1: 337, fc: '1コーナー', cn: 4, area: '4コーナーの奥、ホームストレッチを延ばした小さなシュート（ポケット）' },
      'ダ1580': { lp: 'ダ', st: 'pocket', ch: null, c1: 180, fc: '4コーナー', cn: 5, area: '3・4コーナーの外へ斜めに伸びる引き込み線（3コーナー奥のポケット）の先端' },
      'ダ1600': { lp: 'ダ', st: 'pocket', ch: null, c1: 200, fc: '4コーナー', cn: 5, area: '1580mと同じ引き込み線で、20m奥から発走していた（2026年3月29日まで）' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 187, fc: '3コーナー', cn: 6, area: '向正面の真ん中より少し2コーナー寄り' },
      'ダ1900': { lp: 'ダ', st: 'main', ch: null, c1: 287, fc: '3コーナー', cn: 6, area: '2コーナーの終わり付近、向正面の入口（800mと同じ地点）' },
      'ダ2500': { lp: 'ダ', st: 'pocket', ch: 99, c1: 337, fc: '1コーナー', cn: 8, area: '1400mと同じ4コーナー奥のポケット（ホームストレッチの延長上）' },
      'ダ800': { lp: 'ダ', st: 'main', ch: null, c1: 287, fc: '3コーナー', cn: 2, area: '向正面の入口、2コーナーを出たところ（2コーナーの終わり付近）' }
    } },
  '姫路': { dir: 'R', loops: { 'ダ': [1200, 230, 120] }, src: ['https://ja.wikipedia.org/wiki/姫路競馬場', 'https://japanracing.jp/en/racing/go_racing/local_racecourses/n18.html', 'https://keibaniki.com/entry/coursegaido-himeji'],
    d: {
      'ダ1400': { lp: 'ダ', st: 'main', ch: null, c1: 320, fc: '1コーナー', cn: 4, area: 'ホームストレッチの入口付近（4コーナー出口から約30m、ゴール手前200m）' },
      'ダ1500': { lp: 'ダ', st: 'pocket', ch: 70, c1: 420, fc: '1コーナー', cn: 4, area: '4コーナー奥の引き込み線（ポケット）' },
      'ダ1800': { lp: 'ダ', st: 'main', ch: null, c1: 120, fc: '3コーナー', cn: 6, area: '向正面（バックストレッチ）の3コーナー手前' },
      'ダ2000': { lp: 'ダ', st: 'main', ch: null, c1: 320, fc: '3コーナー', cn: 6, area: '向正面（バックストレッチ）の2コーナー出口付近' },
      'ダ800': { lp: 'ダ', st: 'main', ch: null, c1: 320, fc: '3コーナー', cn: 2, area: '向正面（バックストレッチ）の2コーナー出口付近' }
    } }
};
