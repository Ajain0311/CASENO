# Game Balancing & Calibration Report (60 Games)

Calibration command: `pnpm calibrate:games --rounds=100` (offline deterministic reference bot, `skilled` profile, `medium` difficulty; simulated win rates do **not** guarantee human player win rates).

## Fairness Fix
- Removed per-player cross-session `difficultySpeedMultiplier` mutation in `apps/api/src/modules/gaming/gaming.service.ts` so all players receive identical published competitive rules (`AGENTS.md` §1).

## Existing Deployed Configuration Note
- Because `seed:games` is insert-only, existing deployed `game_catalog_items` rows for the 8 tuned games (`deep-sea-dive`, `merge-tiles`, `maze-escape`, `rocket-dash`, `traffic-escape`, `boat-racing`, `checkers-duel`, `chess-duel`) keep their prior `targetScoreByFee` until updated by a Super Admin via the configuration UI.

## All 60 Games

| Game | Slug | Previous Targets | Updated Targets | Rounds | Prev Bot Win% | Updated Bot Win% | Replay ms | Status |
|---|---|---|---|---|---|---|---|---|
| Galaxy Defender | `galaxy-defender` | 8800/10600/12300/14800 | 8800/10600/12300/14800 | 100 | 93/62/35/13 | 93/62/35/13 | 4.7ms | Replay verified |
| Alien Attack | `alien-attack` | 2100/2700/3250/4200 | 2100/2700/3250/4200 | 100 | 68/45/39/7 | 68/45/39/7 | 5.8ms | Replay verified |
| Bubble Burst | `bubble-burst` | 7000/9000/11600/14500 | 7000/9000/11600/14500 | 100 | 93/73/44/14 | 93/73/44/14 | 4.1ms | Replay verified |
| Asteroid Blast | `asteroid-blast` | 13000/15200/17200/19000 | 13000/15200/17200/19000 | 100 | 92/74/36/7 | 92/74/36/7 | 4.5ms | Replay verified |
| Shark Hunter | `shark-hunter` | 5400/6500/7650/9600 | 5400/6500/7650/9600 | 100 | 90/67/44/7 | 90/67/44/7 | 5.7ms | Replay verified |
| Target Master | `target-master` | 13000/15000/16500/18000 | 13000/15000/16500/18000 | 100 | 99/81/30/4 | 99/81/30/4 | 2.2ms | Replay verified |
| Submarine Battle | `submarine-battle` | 11000/14000/17700/20000 | 11000/14000/17700/20000 | 100 | 82/60/20/3 | 82/60/20/3 | 5.8ms | Replay verified |
| Deep Sea Adventure | `deep-sea-dive` | 1500/1620/1730/1980 | 1550/1750/1920/2060 | 100 | 83/76/64/14 | 79/61/41/10 | 1.8ms | Replay verified |
| Snake Rush | `snake-rush` | 1000/1600/2200/3200 | 1000/1600/2200/3200 | 100 | 70/47/29/11 | 70/47/29/11 | 3.2ms | Replay verified |
| Sky Hopper | `sky-hopper` | 450/600/770/950 | 450/600/770/950 | 100 | 80/58/40/19 | 80/58/40/19 | 0.7ms | Replay verified |
| Stack Tower | `stack-tower` | 290/345/395/450 | 290/345/395/450 | 100 | 90/64/38/18 | 90/64/38/18 | 0.3ms | Replay verified |
| Ball Bounce | `ball-bounce` | 700/950/1300/1800 | 700/950/1300/1800 | 100 | 70/48/28/23 | 70/48/28/23 | 1.9ms | Replay verified |
| Neon Runner | `neon-runner` | 1800/2400/3100/3900 | 1800/2400/3100/3900 | 100 | 73/57/34/19 | 73/57/34/19 | 2.1ms | Replay verified |
| Coin Collector | `coin-collector` | 500/800/1150/1500 | 500/800/1150/1500 | 100 | 76/51/31/7 | 76/51/31/7 | 1.7ms | Replay verified |
| Jump Master | `jump-master` | 550/750/1000/1300 | 550/750/1000/1300 | 100 | 84/60/38/14 | 84/60/38/14 | 2.7ms | Replay verified |
| Endless Road | `endless-road` | 300/460/620/780 | 300/460/620/780 | 100 | 78/58/37/18 | 78/58/37/18 | 0.7ms | Replay verified |
| Merge Tiles | `merge-tiles` | 1300/1700/2200/3000 | 1600/2400/3400/4100 | 100 | 87/75/58/35 | 79/53/25/10 | 1.4ms | Replay verified |
| Sudoku Sprint | `sudoku-sprint` | 1700/2100/2450/2750 | 1700/2100/2450/2750 | 100 | 88/73/37/17 | 88/73/37/17 | 4ms | Replay verified |
| Pair Flip | `pair-flip` | 2250/2600/2900/3150 | 2250/2600/2900/3150 | 100 | 94/66/28/14 | 94/66/28/14 | 2.1ms | Replay verified |
| Block Fit | `block-fit` | 700/950/1200/1450 | 700/950/1200/1450 | 100 | 67/53/28/4 | 67/53/28/4 | 1.8ms | Replay verified |
| Gem Swap | `gem-swap` | 3800/4600/5500/6600 | 3800/4600/5500/6600 | 100 | 94/72/42/15 | 94/72/42/15 | 2.1ms | Replay verified |
| Liquid Sort | `liquid-sort` | 1250/1600/1900/2500 | 1250/1600/1900/2500 | 100 | 90/73/38/7 | 90/73/38/7 | 3.1ms | Replay verified |
| Maze Escape | `maze-escape` | 2500/2800/3100/3450 | 2600/3000/3400/3600 | 100 | 98/87/57/17 | 96/70/25/9 | 2.4ms | Replay verified |
| Word Hunt | `word-hunt` | 1550/1950/2200/2400 | 1550/1950/2200/2400 | 100 | 84/72/40/16 | 84/72/40/16 | 2.3ms | Replay verified |
| Slide Tiles | `slide-tiles` | 1050/1300/1650/1980 | 1050/1300/1650/1980 | 100 | 83/83/44/20 | 83/83/44/20 | 1.7ms | Replay verified |
| Number Drop | `number-drop` | 3400/3900/4300/5100 | 3400/3900/4300/5100 | 100 | 76/53/29/10 | 76/53/29/10 | 1.2ms | Replay verified |
| Highway Racer | `highway-racer` | 3800/5000/6800/8800 | 3800/5000/6800/8800 | 100 | 91/74/47/21 | 91/74/47/21 | 2.8ms | Replay verified |
| Rocket Dash | `rocket-dash` | 2000/3000/4800/6200 | 3000/4800/6800/7700 | 100 | 88/78/51/35 | 78/51/26/6 | 2.8ms | Replay verified |
| Ninja Run | `ninja-run` | 1600/2300/3100/3800 | 1600/2300/3100/3800 | 100 | 88/63/37/19 | 88/63/37/19 | 2.4ms | Replay verified |
| Bike Rush | `bike-rush` | 3000/3900/4580/4800 | 3000/3900/4580/4800 | 100 | 78/67/45/30 | 78/67/45/30 | 6.4ms | Replay verified |
| Drift Master | `drift-master` | 3500/4200/4750/5200 | 3500/4200/4750/5200 | 100 | 100/79/46/20 | 100/79/46/20 | 3.3ms | Replay verified |
| Traffic Escape | `traffic-escape` | 1200/1450/1700/1850 | 900/1270/1540/1800 | 100 | 58/34/15/7 | 74/50/25/10 | 7.3ms | Replay verified |
| Boat Racing | `boat-racing` | 2800/2930/3180/3250 | 2680/2850/3070/3210 | 100 | 61/41/16/7 | 78/52/26/11 | 1.5ms | Replay verified |
| Hill Rider | `hill-rider` | 1655/1673/1698/1708 | 1655/1673/1698/1708 | 100 | 77/53/19/9 | 77/53/19/9 | 1.5ms | Replay verified |
| Zombie Escape | `zombie-escape` | 650/950/1300/1700 | 650/950/1300/1700 | 100 | 90/68/42/14 | 90/68/42/14 | 0.5ms | Replay verified |
| Tank Battle | `tank-battle` | 1150/1400/1750/2450 | 1150/1400/1750/2450 | 100 | 71/55/33/8 | 71/55/33/8 | 1.9ms | Replay verified |
| Four in a Row | `four-in-a-row` | 1000/1800/3000/3900 | 1000/1800/3000/3900 | 100 | 82/56/18/9 | 82/56/18/9 | 15ms | Replay verified |
| Mine Sweep | `mine-sweep` | 2800/4200/5200/6200 | 2800/4200/5200/6200 | 100 | 97/78/44/13 | 97/78/44/13 | 2.3ms | Replay verified |
| Tic-Tac-Toe Plus | `tic-tac-toe-plus` | 700/1100/1600/2300 | 700/1100/1600/2300 | 100 | 97/37/19/7 | 97/37/19/7 | 28.2ms | Replay verified |
| Checkers Duel | `checkers-duel` | 600/1200/2100/2900 | 600/1100/1850/2300 | 100 | 87/41/11/1 | 87/50/29/5 | 80.3ms | Replay verified |
| Klondike Solitaire | `klondike-solitaire` | 1300/2000/2700/3400 | 1300/2000/2700/3400 | 100 | 82/56/45/9 | 82/56/45/9 | 3ms | Replay verified |
| Sea Battle | `sea-battle` | 1800/2800/3300/4400 | 1800/2800/3300/4400 | 100 | 86/78/37/20 | 86/78/37/20 | 2.8ms | Replay verified |
| Mahjong Tiles | `mahjong-tiles` | 1500/1950/2290/2600 | 1500/1950/2290/2600 | 100 | 99/73/33/8 | 99/73/33/8 | 3.1ms | Replay verified |
| Ludo Race | `ludo-race` | 350/550/720/1100 | 350/550/720/1100 | 100 | 95/75/43/27 | 95/75/43/27 | 3ms | Replay verified |
| Chess Duel | `chess-duel` | 200/300/700/1300 | 100/200/300/1100 | 100 | 30/21/14/5 | 42/30/21/13 | 45.5ms | Replay verified |
| Hoop Shot | `hoop-shot` | 500/620/760/940 | 500/620/760/940 | 100 | 73/48/25/13 | 73/48/25/13 | 1.8ms | Replay verified |
| Darts Pro | `darts-pro` | 620/670/770/930 | 620/670/770/930 | 100 | 77/67/35/11 | 77/67/35/11 | 0.3ms | Replay verified |
| Archery Pro | `archery-pro` | 2530/2600/2660/2790 | 2530/2600/2660/2790 | 100 | 68/57/37/11 | 68/57/37/11 | 0.5ms | Replay verified |
| Penalty Kick | `penalty-kick` | 720/860/1050/1140 | 720/860/1050/1140 | 100 | 69/42/18/10 | 69/42/18/10 | 0.4ms | Replay verified |
| Bowling Strike | `bowling-strike` | 145/155/163/178 | 145/155/163/178 | 100 | 66/54/35/16 | 66/54/35/16 | 5.9ms | Replay verified |
| Mini Golf | `mini-golf` | 630/700/840/990 | 630/700/840/990 | 100 | 76/51/32/13 | 76/51/32/13 | 1.3ms | Replay verified |
| Cricket Hit | `cricket-hit` | 500/670/870/1080 | 500/670/870/1080 | 100 | 69/58/37/20 | 69/58/37/20 | 0.5ms | Replay verified |
| Air Hockey | `air-hockey` | 415/565/725/890 | 415/565/725/890 | 100 | 67/44/26/12 | 67/44/26/12 | 4.2ms | Replay verified |
| Table Tennis | `table-tennis` | 340/365/410/600 | 340/365/410/600 | 100 | 75/59/31/11 | 75/59/31/11 | 3.2ms | Replay verified |
| Pool Shot | `pool-shot` | 1575/1700/2025/2400 | 1575/1700/2025/2400 | 100 | 77/68/35/12 | 77/68/35/12 | 17.8ms | Replay verified |
| Ocean Hunter | `ocean-hunter` | 3500/5500/7500/11000 | 3500/5500/7500/11000 | — | — | — | — | Legacy Phaser engine (verify:phase8) |
| Nova Raid | `nova-raid` | 2500/4000/6000/9000 | 2500/4000/6000/9000 | — | — | — | — | Legacy Phaser engine |
| Disc Duel | `disc-duel` | 600/900/1200/1600 | 600/900/1200/1600 | — | — | — | — | Legacy board engine |
| Fruit Catch | `fruit-catch` | 400/650/900/1300 | 400/650/900/1300 | — | — | — | — | Legacy canvas engine |
| Brick Blitz | `brick-blitz` | 500/800/1100/1500 | 500/800/1100/1500 | — | — | — | — | Legacy canvas engine |
