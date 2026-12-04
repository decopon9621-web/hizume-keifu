// 海外のセール（js/core/world.js の海外のセール。js/core/sales.js の SALES に足す）。手で書いた表
// 成績は各社と業界紙の発表（2026年11月24日に調べた。docs/design/world.md に出どころ）。2025年の成績（イングリス・イースターは2026年）
'use strict';

// k: 鍵、nm: 名前、ctry: 国（world.js の OVS_TRIP・OVS_IMPORT）、cur: 通貨、md: 2026年の開催日（初日と最終日。〜 は2025年の日程からのおおよそ）、
// what: 1（1歳）・'mare'（繁殖牝馬と当歳）、med・mean・top: 落札額の中央値・平均・最高（現地の通貨。タタソールズはギニー）、rate: 売却率、
// prem: 買い手の手数料（落札額に対する割合。アルカナ・ゴフスは6%。米国と豪州は売り手が払う）、gns: ギニー（1ギニー＝1.05ポンド。差は手数料）、tax: 買い手の払う消費税（豪州 10%）
// sell: 自分の馬を出すときに売り手が払う手数料の割合（米国・豪州 5%、ギニーのセールはギニーの差の5%、アルカナ・ゴフスは 5%）
const OVS_SALES = [
  { k: 'mmgc', nm: 'マジックミリオンズ・ゴールドコースト1歳セール', ctry: '豪州', cur: 'AUD', md: ['0113', '0119'], what: 1, med: 150000, mean: 214623, top: 3200000, rate: 0.80, prem: 0, tax: 0.10, sell: 0.05 },
  { k: 'easter', nm: 'イングリス・イースター1歳セール', ctry: '豪州', cur: 'AUD', md: ['0329', '0330'], what: 1, med: 350000, mean: 464108, top: 3000000, rate: 0.76, prem: 0, tax: 0.10, sell: 0.05 },
  { k: 'ftsar', nm: 'ファシグティプトン・サラトガ1歳セール', ctry: '米国', cur: 'USD', md: ['0803', '0804'], what: 1, med: 450000, mean: 626366, top: 4100000, rate: 0.80, prem: 0, sell: 0.05 },
  { k: 'arqaug', nm: 'アルカナ・8月1歳セール', ctry: 'フランス', cur: 'EUR', md: ['0815', '0817'], what: 1, med: 170000, mean: 266576, top: 3000000, rate: 0.80, prem: 0.06, sell: 0.05 },
  { k: 'keesep', nm: 'キーンランド・セプテンバー1歳セール', ctry: '米国', cur: 'USD', md: ['0914', '0926'], what: 1, med: 80000, mean: 173134, top: 3300000, rate: 0.78, prem: 0, sell: 0.05 },
  { k: 'orby', nm: 'ゴフス・オービー1歳セール', ctry: 'アイルランド', cur: 'EUR', md: ['0928', '0929'], what: 1, med: 98000, mean: 134000, top: 1900000, rate: 0.89, prem: 0.06, sell: 0.05 },
  { k: 'tatoct', nm: 'タタソールズ・10月1歳セール（ブック1）', ctry: '英国', cur: 'GBP', md: ['1006', '1008'], what: 1, med: 210000, mean: 322091, top: 3700000, rate: 0.85, gns: 1, prem: 0, sell: 0.05 },
  { k: 'keenov', nm: 'キーンランド・11月繁殖馬セール', ctry: '米国', cur: 'USD', md: ['1102', '1110'], what: 'mare', med: 60000, mean: 124444, top: 3700000, rate: 0.80, prem: 0, sell: 0.05 },
  { k: 'tatdec', nm: 'タタソールズ・12月繁殖牝馬セール', ctry: '英国', cur: 'GBP', md: ['1130', '1203'], what: 'mare', med: 40500, mean: 140661, top: 4500000, rate: 0.81, gns: 1, prem: 0, sell: 0.05 },
  { k: 'arqdec', nm: 'アルカナ・12月繁殖馬セール', ctry: 'フランス', cur: 'EUR', md: ['1205', '1208'], what: 'mare', med: 28000, mean: 70850, top: 2600000, rate: 0.80, prem: 0.06, sell: 0.05 },
];
