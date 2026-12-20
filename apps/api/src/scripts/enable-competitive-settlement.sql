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
{"slug":"galaxy-defender","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8800,10600,12300,14800],"defaultEntryFee":50}},
{"slug":"alien-attack","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2100,2700,3250,4200],"defaultEntryFee":50}},
{"slug":"bubble-burst","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7000,9000,11600,14500],"defaultEntryFee":50}},
{"slug":"asteroid-blast","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[13000,15200,17200,19000],"defaultEntryFee":50}},
{"slug":"shark-hunter","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,6500,7650,9600],"defaultEntryFee":50}},
{"slug":"target-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[13000,15000,16500,18000],"defaultEntryFee":50}},
{"slug":"submarine-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[11000,14000,17700,20000],"defaultEntryFee":50}},
{"slug":"deep-sea-dive","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1550,1750,1920,2060],"defaultEntryFee":50}},
{"slug":"snake-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1000,1600,2200,3200],"defaultEntryFee":50}},
{"slug":"sky-hopper","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[450,600,770,950],"defaultEntryFee":50}},
{"slug":"stack-tower","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[290,345,395,450],"defaultEntryFee":50}},
{"slug":"ball-bounce","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,950,1300,1800],"defaultEntryFee":50}},
{"slug":"neon-runner","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1800,2400,3100,3900],"defaultEntryFee":50}},
{"slug":"coin-collector","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,800,1150,1500],"defaultEntryFee":50}},
{"slug":"jump-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[550,750,1000,1300],"defaultEntryFee":50}},
{"slug":"endless-road","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[300,460,620,780],"defaultEntryFee":50}},
{"slug":"merge-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1600,2400,3400,4100],"defaultEntryFee":50}},
{"slug":"sudoku-sprint","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1700,2100,2450,2750],"defaultEntryFee":50}},
{"slug":"pair-flip","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2250,2600,2900,3150],"defaultEntryFee":50}},
{"slug":"block-fit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,950,1200,1450],"defaultEntryFee":50}},
{"slug":"gem-swap","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,4600,5500,6600],"defaultEntryFee":50}},
{"slug":"liquid-sort","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1250,1600,1900,2500],"defaultEntryFee":50}},
{"slug":"maze-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2600,3000,3400,3600],"defaultEntryFee":50}},
{"slug":"word-hunt","engine":"1.0.1","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1550,1950,2200,2400],"defaultEntryFee":50}},
{"slug":"slide-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1050,1300,1650,1980],"defaultEntryFee":50}},
{"slug":"number-drop","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3400,3900,4300,5100],"defaultEntryFee":50}},
{"slug":"highway-racer","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5000,6800,8800],"defaultEntryFee":50}},
{"slug":"rocket-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3000,4800,6800,7700],"defaultEntryFee":50}},
{"slug":"ninja-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1600,2300,3100,3800],"defaultEntryFee":50}},
{"slug":"bike-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3000,3900,4580,4800],"defaultEntryFee":50}},
{"slug":"drift-master","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3500,4200,4750,5200],"defaultEntryFee":50}},
{"slug":"traffic-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[900,1270,1540,1800],"defaultEntryFee":50}},
{"slug":"boat-racing","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2680,2850,3070,3210],"defaultEntryFee":50}},
{"slug":"hill-rider","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1655,1673,1698,1708],"defaultEntryFee":50}},
{"slug":"zombie-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[650,950,1300,1700],"defaultEntryFee":50}},
{"slug":"tank-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1150,1400,1750,2450],"defaultEntryFee":50}},
{"slug":"four-in-a-row","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1000,1800,3000,3900],"defaultEntryFee":50}},
{"slug":"mine-sweep","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2800,4200,5200,6200],"defaultEntryFee":50}},
{"slug":"tic-tac-toe-plus","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[700,1100,1600,2300],"defaultEntryFee":50}},
{"slug":"checkers-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[600,1100,1850,2300],"defaultEntryFee":50}},
{"slug":"klondike-solitaire","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1300,2000,2700,3400],"defaultEntryFee":50}},
{"slug":"sea-battle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1800,2800,3300,4400],"defaultEntryFee":50}},
{"slug":"mahjong-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1500,1950,2290,2600],"defaultEntryFee":50}},
{"slug":"ludo-race","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[350,550,720,1100],"defaultEntryFee":50}},
{"slug":"chess-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[100,200,300,1100],"defaultEntryFee":50}},
{"slug":"hoop-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,620,760,940],"defaultEntryFee":50}},
{"slug":"darts-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[620,670,770,930],"defaultEntryFee":50}},
{"slug":"archery-pro","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2530,2600,2660,2790],"defaultEntryFee":50}},
{"slug":"penalty-kick","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[720,860,1050,1140],"defaultEntryFee":50}},
{"slug":"bowling-strike","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[145,155,163,178],"defaultEntryFee":50}},
{"slug":"mini-golf","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[630,700,840,990],"defaultEntryFee":50}},
{"slug":"cricket-hit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[500,670,870,1080],"defaultEntryFee":50}},
{"slug":"air-hockey","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[415,565,725,890],"defaultEntryFee":50}},
{"slug":"table-tennis","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[340,365,410,600],"defaultEntryFee":50}},
{"slug":"pool-shot","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1575,1700,2025,2400],"defaultEntryFee":50}},
{"slug":"leopard-relic-hunt","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[76000,88000,97500,106000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"moonwolf-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[350,620,1050,1950],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"piggy-vault-puzzle","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3300,4100,5600,7900],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"mummy-relic-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,8600,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ember-imp-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[35500,37200,38200,38800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"lucky-hog-savings","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2400,3125,3875,4700],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crimson-bull-charge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[750,1250,1850,3400],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"pepper-triple-heat","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[32000,40500,48500,60000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"velocity-breakpoint","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[60000,82000,94000,99500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"river-angler-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[37000,44500,49200,51400],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twin-orbit-timing","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[450,750,1150,1650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"cat-relic-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14500,19800,24500,29500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ducky-pond-rescue","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[21500,24800,26800,28600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"fox-crystal-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5200,8200,12800,17500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"triple-orbit-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6000,8200,10800,13200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jade-palace-relics","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15500,17800,19500,23200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"desert-lantern-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[12500,17500,21200,27500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"cavern-gold-rush","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[28500,41500,49500,59500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"winter-gift-workshop","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[22000,30500,38500,47500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sunstone-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5600,7400,10200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"fiesta-tile-parade","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[27000,32000,35500,37200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"global-football-cup","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[22000,30500,38500,47500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"snowfall-parcel-hunt","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[4000,4600,5100,5700],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jade-toad-jump","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2200,5600,10800,16500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"golden-wyrm-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7600,11500,14200,18500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"coral-crown-expedition","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[31500,33500,37800,41800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"celestial-qilin-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2300,3500,4600,6200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"deep-tentacle-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[45500,48200,49800,51000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"solar-firebird-realm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14500,19800,24500,29500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"last-light-outpost","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6600,8600,10400,13800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bengal-tiger-trail","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[36000,39800,42200,43800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"emberwing-flight","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[32000,36500,38800,39900],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"eight-armed-reef-rescue","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[4200,7800,11200,15800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"prairie-bison-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[12000,34000,42000,48000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tiger-guardian-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5600,7400,10200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"ancient-shark-chase","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[8800,12200,16800,20500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bone-beat-festival","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5500,6500,8200,10800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"citadel-siege-run","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2300,3200,4200,5600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wyrm-sentinel-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3200,11500,17500,23200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"serpent-temple-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[21000,28000,33500,37500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"celestial-fortune-seals","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14500,19800,24500,29500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"marble-legion-route","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5000,8200,10800,14800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sandstone-prince-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5500,8200,10800,13000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"number-constellation","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[23000,38500,43800,46500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bison-triple-stamp","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[22000,30500,38500,47500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"winter-surprise-search","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[900,1350,1850,2900],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"island-compass-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5800,7800,10800,14800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"festival-beat-party","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1650,2550,3450,4650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"retro-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15500,17800,19500,23200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"sunny-duck-pond","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3500,5600,8800,10400],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"orchard-cluster-party","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2200,4200,5800,8200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"capital-debate-duel","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2400,3125,3875,4700],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twenty-one-studio","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1600,2075,2575,3125],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jazz-crown-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1575,2050,2525,3075],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wyrm-crystal-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[12000,16500,19800,26500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"yuletide-tile-lights","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[7200,8400,10000,11600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"coral-circuit-trials","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[32000,40500,48500,60000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"number-galaxy-memory","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[42000,49200,53000,58800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"balance-dragon-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15500,17800,19500,23200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"vintage-symbol-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5500,6500,8200,10800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"gilded-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1650,2550,3450,4650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"polar-compass-board","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[56800,58000,59800,61000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"spring-rabbit-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5500,6500,8200,10800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"midnight-outbreak-escape","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[26500,27600,28400,29600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"city-block-route","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[14500,18500,23500,28200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"color-orbit-precision","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[4500,7200,11200,16500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"feather-frenzy","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[85500,87200,89800,94000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"thunder-crown-trial","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5600,7400,10200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"carnival-wild-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1550,2050,2525,3050],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"savanna-trail-ride","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1500,2400,3400,4800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"molten-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[32000,40500,48500,60000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"lantern-festival-tiles","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[28500,30500,32800,35800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"bright-star-constellations","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[43500,45800,47000,49500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"haunted-relic-search","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[10500,14500,17500,20000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"jewel-cluster-gallery","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1800,2800,4200,5600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"buccaneer-map-quest","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[12000,20000,24200,26000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"emerald-clover-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,8600,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"wildlife-tracker-challenge","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[35800,37500,39200,40800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"pumpkin-light-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[16800,21200,25500,30800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crown-combination-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1575,2050,2550,3100],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"diamond-vault-clusters","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5200,8200,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"gorilla-canopy-dash","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2700,4300,6800,11500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"skeleton-rock-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2200,4200,5800,8200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crystal-chain-crusher","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15500,17800,19500,23200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"prosperity-puzzle-vault","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2375,3100,3825,4650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"piglet-savings-match","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1650,2550,3450,4650],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"serpent-temple-expedition","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5200,8200,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tropical-fruit-clusters","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[24500,45000,55000,65000],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"quantum-symbol-circuit","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,8600,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"twin-crystal-alignment","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2200,4200,5800,8200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"neon-night-beat","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[900,1175,1450,1775],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"tropical-parade-rhythm","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[875,1150,1425,1725],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"crown-jewel-cache","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[5400,8600,12400,16800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"moonlight-bingo-grid","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[1700,2225,2750,3350],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"starlight-number-memory","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[6000,8600,10400,13800],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"night-citadel-maze","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[15000,24500,30500,35500],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"midnight-triple-align","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5600,7400,10200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"golden-celestial-seal","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[3800,5600,7400,10200],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"clover-duck-pond","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[47800,49400,50600,51600],"defaultEntryFee":50,"sessionDurationSeconds":60}},
{"slug":"capitol-strategy-cards","engine":"1.0.0","defaults":{"entryFeeOptions":[10,20,50,100],"targetScoreByFee":[2400,3125,3875,4700],"defaultEntryFee":50,"sessionDurationSeconds":60}}]$roster$;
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
