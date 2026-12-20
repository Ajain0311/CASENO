-- CASENO virtual-coin rollout. Run this entire statement once in PostgreSQL.
-- Locks and versions catalog settings only. Does not mint or transfer coins.
DO $rollout$
DECLARE
  roster CONSTANT jsonb := $roster$[
{"slug":"ocean-hunter","engine":"1.1.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2500,5000,7500,12000],"defaultEntryFee":50}},
{"slug":"nova-raid","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8000,10500,13000,17000],"defaultEntryFee":50}},
{"slug":"disc-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2000,2600,3200,3800],"defaultEntryFee":50}},
{"slug":"fruit-catch","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1400,1800,2200,2800],"defaultEntryFee":50}},
{"slug":"brick-blitz","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1700,2200,2800,3500],"defaultEntryFee":50}},
{"slug":"galaxy-defender","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15070,16470,18540,20067],"defaultEntryFee":50}},
{"slug":"alien-attack","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[4729,5157,5528,6124],"defaultEntryFee":50}},
{"slug":"bubble-burst","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[13947,18566,20948,25454],"defaultEntryFee":50}},
{"slug":"asteroid-blast","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[24070,25460,26828,28100],"defaultEntryFee":50}},
{"slug":"shark-hunter","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8340,9464,10059,11349],"defaultEntryFee":50}},
{"slug":"target-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[25871,26973,27793,28622],"defaultEntryFee":50}},
{"slug":"submarine-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[28328,30940,31522,32274],"defaultEntryFee":50}},
{"slug":"deep-sea-dive","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2770,3200,3296,3570],"defaultEntryFee":50}},
{"slug":"snake-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2825,3725,4415,5525],"defaultEntryFee":50}},
{"slug":"sky-hopper","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3140,3220,3316,3465],"defaultEntryFee":50}},
{"slug":"stack-tower","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2495,2635,2686,2770],"defaultEntryFee":50}},
{"slug":"ball-bounce","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3179,3222,3300,3467],"defaultEntryFee":50}},
{"slug":"neon-runner","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6721,6866,6944,7070],"defaultEntryFee":50}},
{"slug":"coin-collector","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1780,2315,2588,2875],"defaultEntryFee":50}},
{"slug":"jump-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2347,3516,3665,3896],"defaultEntryFee":50}},
{"slug":"endless-road","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2590,2810,2894,3010],"defaultEntryFee":50}},
{"slug":"merge-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6220,6536,6661,7312],"defaultEntryFee":50}},
{"slug":"sudoku-sprint","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1005,1460,1496,1590],"defaultEntryFee":50}},
{"slug":"pair-flip","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2420,2565,2679,2925],"defaultEntryFee":50}},
{"slug":"block-fit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[685,773,843,969],"defaultEntryFee":50}},
{"slug":"gem-swap","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5620,6390,6816,8340],"defaultEntryFee":50}},
{"slug":"liquid-sort","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1126,1294,1732,1871],"defaultEntryFee":50}},
{"slug":"maze-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2938,3047,3172,3436],"defaultEntryFee":50}},
{"slug":"word-hunt","engine":"1.0.1","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1904,2012,2180,2316],"defaultEntryFee":50}},
{"slug":"slide-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1864,1900,2376,2380],"defaultEntryFee":50}},
{"slug":"number-drop","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7716,8972,9790,11184],"defaultEntryFee":50}},
{"slug":"highway-racer","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[34416,35897,37146,40318],"defaultEntryFee":50}},
{"slug":"rocket-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14898,15647,15821,16117],"defaultEntryFee":50}},
{"slug":"ninja-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[11815,12030,12169,12535],"defaultEntryFee":50}},
{"slug":"bike-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[10854,11214,11382,11726],"defaultEntryFee":50}},
{"slug":"drift-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8743,9048,10077,10563],"defaultEntryFee":50}},
{"slug":"traffic-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2857,2981,3118,3282],"defaultEntryFee":50}},
{"slug":"boat-racing","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7685,7948,8182,8433],"defaultEntryFee":50}},
{"slug":"hill-rider","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6668,6743,6782,6854],"defaultEntryFee":50}},
{"slug":"zombie-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1515,2960,3923,5200],"defaultEntryFee":50}},
{"slug":"tank-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6215,6980,7187,7640],"defaultEntryFee":50}},
{"slug":"four-in-a-row","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[690,1362,1566,2539],"defaultEntryFee":50}},
{"slug":"mine-sweep","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3992,4498,5220,5962],"defaultEntryFee":50}},
{"slug":"tic-tac-toe-plus","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[480,481,552,720],"defaultEntryFee":50}},
{"slug":"checkers-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[180,420,480,580],"defaultEntryFee":50}},
{"slug":"klondike-solitaire","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[670,820,1664,2396],"defaultEntryFee":50}},
{"slug":"sea-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[905,1020,1083,2375],"defaultEntryFee":50}},
{"slug":"mahjong-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[875,995,1293,1583],"defaultEntryFee":50}},
{"slug":"ludo-race","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[266,406,702,1014],"defaultEntryFee":50}},
{"slug":"chess-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[549,824,964,1157],"defaultEntryFee":50}},
{"slug":"hoop-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[950,1120,1228,1420],"defaultEntryFee":50}},
{"slug":"darts-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3451,3670,3881,4196],"defaultEntryFee":50}},
{"slug":"archery-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8905,9094,9147,9288],"defaultEntryFee":50}},
{"slug":"penalty-kick","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[4020,4810,4876,5010],"defaultEntryFee":50}},
{"slug":"bowling-strike","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[322,343,356,384],"defaultEntryFee":50}},
{"slug":"mini-golf","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2790,3165,3300,3465],"defaultEntryFee":50}},
{"slug":"cricket-hit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1610,1710,1794,2110],"defaultEntryFee":50}},
{"slug":"air-hockey","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[586,732,895,1171],"defaultEntryFee":50}},
{"slug":"table-tennis","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[404,480,505,676],"defaultEntryFee":50}},
{"slug":"pool-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1400,1625,1850,2190],"defaultEntryFee":50}},
{"slug":"leopard-relic-hunt","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[74488,82753,86818,95616],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"moonwolf-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3063,3496,4279,6753],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"piggy-vault-puzzle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[25065,28215,29166,30660],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"mummy-relic-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[82773,86564,91398,98070],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ember-imp-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[94713,96444,96580,97923],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"lucky-hog-savings","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[20671,21539,21990,22565],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crimson-bull-charge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[59039,64743,71365,79650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"pepper-triple-heat","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92904,95214,96653,98347],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"velocity-breakpoint","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85903,89872,91159,96531],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"river-angler-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[91724,94349,96062,98847],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twin-orbit-timing","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[190,1195,1480,3545],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"cat-relic-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[88448,91853,93972,98450],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ducky-pond-rescue","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[91491,94887,96366,98950],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"fox-crystal-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[81611,85008,90003,94037],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"triple-orbit-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[79923,87328,91953,93421],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jade-palace-relics","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[60810,66600,70695,76020],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"desert-lantern-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[83450,88460,91169,96850],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"cavern-gold-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[58499,70815,77300,98138],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"winter-gift-workshop","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[51072,63648,76815,98746],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sunstone-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[75148,79244,81792,85924],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"fiesta-tile-parade","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[79439,87080,89077,98551],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"global-football-cup","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[52219,61732,73247,98348],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"snowfall-parcel-hunt","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15860,16800,17860,20140],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jade-toad-jump","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87109,90364,93950,98474],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"golden-wyrm-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[81296,90958,92889,97693],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"coral-crown-expedition","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87528,92860,95102,98661],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"celestial-qilin-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[83818,86169,88687,92886],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"deep-tentacle-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[95943,96869,97080,98223],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"solar-firebird-realm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85145,90659,93144,97773],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"last-light-outpost","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[33830,45005,49355,55510],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bengal-tiger-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[86618,90311,92860,97950],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"emberwing-flight","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92356,95578,96488,98098],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"eight-armed-reef-rescue","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[49655,58519,61706,68000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"prairie-bison-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85472,90727,93529,98517],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tiger-guardian-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[71176,77729,78564,83654],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ancient-shark-chase","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[82117,88762,91272,96850],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bone-beat-festival","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[27177,29385,31646,37308],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"citadel-siege-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[48427,52210,53053,60153],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wyrm-sentinel-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[82035,85620,88167,90025],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"serpent-temple-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85329,86830,91789,97760],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"celestial-fortune-seals","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87064,92563,95193,98249],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"marble-legion-route","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[80769,89167,93797,96363],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sandstone-prince-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[50502,60948,62689,69736],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"number-constellation","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[81213,90099,92429,98733],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bison-triple-stamp","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[47558,63990,73944,97802],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"winter-surprise-search","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14610,16660,17818,19175],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"island-compass-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[83269,85993,88500,96468],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"festival-beat-party","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[12592,13257,14092,17265],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"retro-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[61590,68440,70012,72915],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sunny-duck-pond","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[74040,81195,86151,93405],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"orchard-cluster-party","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[39145,44075,47936,52800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"capital-debate-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[31527,32472,32999,33803],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twenty-one-studio","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[20843,22106,22569,23410],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jazz-crown-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[18959,19968,20488,21565],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wyrm-crystal-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[84827,89661,91367,97866],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"yuletide-tile-lights","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[49937,55852,56787,59686],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"coral-circuit-trials","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92194,95823,96655,98620],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"number-galaxy-memory","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87546,91404,93607,97850],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"balance-dragon-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[62345,63795,65880,69775],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"vintage-symbol-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[26226,28591,32632,37808],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"gilded-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[10592,13704,15424,18425],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"polar-compass-board","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[94532,95445,96602,97735],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"spring-rabbit-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[26044,31201,34974,39667],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"midnight-outbreak-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[80360,81380,82856,84500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"city-block-route","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[94456,97297,97512,98903],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"color-orbit-precision","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85761,88447,91981,97890],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"feather-frenzy","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92839,94832,96664,98026],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"thunder-crown-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[73517,77787,80186,83063],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"carnival-wild-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[20681,21252,21693,22549],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"savanna-trail-ride","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[48519,52245,53657,56291],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"molten-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[91418,94198,95693,97162],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"lantern-festival-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87372,90782,92928,98496],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bright-star-constellations","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[91134,93711,95880,98157],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"haunted-relic-search","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[75250,80545,84004,88730],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jewel-cluster-gallery","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[10136,12385,13493,15020],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"buccaneer-map-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[82395,87410,90449,95955],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"emerald-clover-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85295,87113,90495,97709],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wildlife-tracker-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92014,95110,96151,98106],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"pumpkin-light-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[87173,91517,93446,98140],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crown-combination-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[20889,21621,22142,23183],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"diamond-vault-clusters","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85870,87536,91806,96038],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"gorilla-canopy-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[35496,38371,39618,44465],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"skeleton-rock-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[46725,50635,53062,59400],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crystal-chain-crusher","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[57095,65590,69073,74695],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"prosperity-puzzle-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[32161,32769,33344,34757],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"piglet-savings-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[10653,14621,16110,19598],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"serpent-temple-expedition","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[77205,84038,87199,91759],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tropical-fruit-clusters","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[92513,95399,96296,97944],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"quantum-symbol-circuit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[75741,79512,81171,87357],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twin-crystal-alignment","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[45310,48745,51982,55295],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"neon-night-beat","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[58307,59874,61203,62062],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tropical-parade-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[45262,47045,47601,48809],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crown-jewel-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[81047,87055,89665,93922],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"moonlight-bingo-grid","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[9323,11469,12341,17579],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"starlight-number-memory","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85074,90408,93508,98666],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"night-citadel-maze","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[88875,90818,93914,98110],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"midnight-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[73601,79962,83422,87785],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"golden-celestial-seal","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[70441,76123,82390,86071],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"clover-duck-pond","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[93944,95700,96378,97679],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"capitol-strategy-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[20933,21611,22358,23735],"defaultEntryFee":50,"sessionDurationSeconds":60}}]$roster$;
  single_slug text := nullif(current_setting('caseno.game_slug', true), '');
  deploy boolean := coalesce(current_setting('caseno.deploy_once', true), '') = 'yes';
  marker CONSTANT text := 'CASENO_STAR_TIER9_V6';
  item record;
  cfg jsonb;
  next_version integer;
  changed integer := 0;
  matched integer := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(6412091601);
  IF deploy AND EXISTS (SELECT 1 FROM public.audit_logs WHERE action = marker) THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.coin_wallets WHERE account_type = 'GAME_POOL' AND balance > reserved_balance) THEN
    RAISE EXCEPTION 'Fund GAME_POOL through the Super Admin workflow first';
  END IF;
  IF to_regprocedure('public.caseno_apply_wallet_reservation_delta(uuid,integer,bigint)') IS NULL
     OR to_regprocedure('public.caseno_settle_reserved_wallet_debit(uuid,integer,bigint)') IS NULL
     OR to_regprocedure('public.caseno_lock_coin_wallets(uuid[])') IS NULL
     OR to_regprocedure('public.caseno_apply_wallet_delta(uuid,integer,bigint)') IS NULL THEN
    RAISE EXCEPTION 'Missing wallet SQL functions. Apply the repository privilege scripts first';
  END IF;
  FOR item IN
    SELECT g.*, r.defaults, r.engine FROM public.game_catalog g
    JOIN jsonb_to_recordset(roster) AS r(slug text, defaults jsonb, engine text) ON r.slug = g.slug
    WHERE single_slug IS NULL OR g.slug = single_slug
    ORDER BY g.slug FOR UPDATE OF g
  LOOP
    matched := matched + 1;
    IF coalesce(item.engine_key,item.slug) <> item.slug OR jsonb_typeof(item.game_config) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Unexpected engine or config in %', item.slug;
    END IF;
    cfg := item.game_config || item.defaults || '{"gameMode":"COMPETITIVE","walletSettlementEnabled":true}'::jsonb;
    IF jsonb_array_length(cfg->'entryFeeOptions') IS DISTINCT FROM 4 OR
       jsonb_array_length(cfg->'targetScoreByFee') IS DISTINCT FROM 4 THEN
      RAISE EXCEPTION 'Review fee and target tiers for %', item.slug;
    END IF;
    IF cfg = item.game_config THEN CONTINUE; END IF;
    SELECT greatest(item.config_version, coalesce(max(version),0)) + 1 INTO next_version
      FROM public.game_configuration_versions WHERE game_id = item.id;
    INSERT INTO public.game_configuration_versions
      (id,game_id,version,engine_key,engine_version,supported_difficulties,game_config,
       max_session_duration_minutes,achievements_enabled,change_reason)
    VALUES (gen_random_uuid(),item.id,next_version,item.slug,coalesce(item.engine_version,item.engine),
       item.supported_difficulties,cfg,
       coalesce((SELECT max_session_duration_minutes FROM public.game_configuration_versions
                 WHERE game_id = item.id AND version = item.config_version),60),
       item.achievements_enabled,'Enable competitive virtual-coin rounds');
    UPDATE public.game_catalog SET game_config = cfg, config_version = next_version,
      updated_at = now() WHERE id = item.id;
    INSERT INTO public.audit_logs(id,action,target_type,target_id,metadata)
    VALUES (gen_random_uuid(),'GAME_CONFIG_SETTLEMENT_ENABLED','game_catalog',item.id::text,
      jsonb_build_object('slug',item.slug,'versionBefore',item.config_version,'versionAfter',next_version));
    changed := changed + 1;
  END LOOP;
  IF matched <> (CASE WHEN single_slug IS NULL THEN jsonb_array_length(roster) ELSE 1 END) THEN
    RAISE EXCEPTION 'Found % matching games. Seed the catalog first or check the slug.',matched;
  END IF;
  IF single_slug IS NULL AND NOT EXISTS (SELECT 1 FROM public.audit_logs WHERE action = marker) THEN
    INSERT INTO public.audit_logs(id,action,target_type,target_id,metadata)
      VALUES (gen_random_uuid(),marker,'game_catalog','registered_games',jsonb_build_object('changed',changed));
  END IF;
  RAISE NOTICE 'Matched % games and updated %',matched,changed;
END;
$rollout$;
