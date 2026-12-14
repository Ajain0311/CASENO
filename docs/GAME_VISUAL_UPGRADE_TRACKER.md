# Game Visual Upgrade Tracker (Phase 5A)

Status keys:
- **Individually upgraded + Visually verified**: Game-specific rendering/animation overhaul implemented AND before/after sandbox screenshots verified.
- **Individually upgraded**: Game-specific rendering/animation overhaul implemented; browser before/after screenshots pending.
- **Shared utilities only**: Benefits from `fx.ts` cached gradients, circular spark bursts, and impact rings; game-specific visual overhaul pending.

## Phase 5A.1 — Underwater & Bubble Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Ocean Hunter | `ocean-hunter` | `apps/web/src/games/ocean-hunter/OceanHunterScene.ts` | **Individually upgraded + Visually verified** | Distant reef silhouettes, animated sunlight rays, coral clusters, swaying kelp, drifting plankton, sinusoidal fish swimming oscillation | `docs/visual-review/phase-5a-1/ocean-hunter-{before,after}.png` |
| Deep Sea Dive | `deep-sea-dive` | `apps/web/src/games/tick/shooting/DeepSeaDiveGame.tsx` | **Individually upgraded + Visually verified** | Volumetric underwater light rays, rising ambient bubbles, sunken ruin pillars, swaying kelp, submersible propeller wake | `docs/visual-review/phase-5a-1/deep-sea-dive-{before,after}.png` |
| Shark Hunter | `shark-hunter` | `apps/web/src/games/tick/shooting/SharkHunterGame.tsx` | **Individually upgraded + Visually verified** | Distant patrolling shark silhouettes, seabed ridge, volumetric sunlight rays, swaying kelp | `docs/visual-review/phase-5a-1/shark-hunter-{before,after}.png` |
| Submarine Battle | `submarine-battle` | `apps/web/src/games/tick/shooting/SubmarineBattleGame.tsx` | **Individually upgraded + Visually verified** | Animated ocean surface wave, underwater light rays, rising bubbles, seabed kelp silhouettes | `docs/visual-review/phase-5a-1/submarine-battle-{before,after}.png` |
| Bubble Burst | `bubble-burst` | `apps/web/src/games/tick/shooting/BubbleBurstGame.tsx` | **Individually upgraded + Visually verified** | Glossy 3D bubbles with contact shadows, iridescent rims, inner caustic crescents, double specular highlights, background light rays | `docs/visual-review/phase-5a-1/bubble-burst-{before,after}.png` |

## Phase 5A.2 — Space & Arcade Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Nova Raid | `nova-raid` | `apps/web/src/games/nova-raid/NovaRaidScene.ts` | **Individually upgraded + Visually verified** | Procedural nebula clouds, distant ringed planet & orbital station silhouette, animated engine exhaust plume, banking tilt, shield ripple pulse | `docs/visual-review/phase-5a-2/nova-raid-{before,after}.png` |
| Galaxy Defender | `galaxy-defender` | `apps/web/src/games/tick/shooting/GalaxyDefenderGame.tsx` | **Individually upgraded + Visually verified** | Rotating spiral galaxy arms in purple/cyan, faceted rotating energy crystal pickups | `docs/visual-review/phase-5a-2/galaxy-defender-{before,after}.png` |
| Alien Attack | `alien-attack` | `apps/web/src/games/tick/shooting/AlienAttackGame.tsx` | **Individually upgraded + Visually verified** | Distant ringed alien moon, bioluminescent alien flora on horizon hills, pulsing UFO scanner beam | `docs/visual-review/phase-5a-2/alien-attack-{before,after}.png` |
| Asteroid Blast | `asteroid-blast` | `apps/web/src/games/tick/shooting/AsteroidBlastGame.tsx` | **Individually upgraded + Visually verified** | Distant ringed planet & drifting distant asteroid belt silhouettes | `docs/visual-review/phase-5a-2/asteroid-blast-{before,after}.png` |
| Target Master | `target-master` | `apps/web/src/games/tick/shooting/TargetMasterGame.tsx` | **Individually upgraded + Visually verified** | Sweeping arcade stage spotlight rays, illuminated counter rim | `docs/visual-review/phase-5a-2/target-master-{before,after}.png` |

## Phase 5A.3 — Racing Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Highway Racer | `highway-racer` | `apps/web/src/games/tick/racing/HighwayRacerGame.tsx` | **Individually upgraded + Visually verified** | Overhead highway gantry signboards, metallic guardrail posts, dual forward headlight cones | `docs/visual-review/phase-5a-3/highway-racer-{before,after}.png` |
| Bike Rush | `bike-rush` | `apps/web/src/games/tick/racing/BikeRushGame.tsx` | **Individually upgraded + Visually verified** | Distant urban skyline silhouettes, animated rear tire tread, dual exhaust pipes, fairing highlight, handlebars, helmet visor reflection | `docs/visual-review/phase-5a-3/bike-rush-{before,after}.png` |
| Drift Master | `drift-master` | `apps/web/src/games/tick/racing/DriftMasterGame.tsx` | **Individually upgraded + Visually verified** | Nighttime dark-grid backdrop, neon cyan/rose track boundaries, forward headlight cones, carbon rear wing & windshield reflection | `docs/visual-review/phase-5a-3/drift-master-{before,after}.png` |
| Boat Racing | `boat-racing` | `apps/web/src/games/tick/racing/BoatRacingGame.tsx` | **Individually upgraded + Visually verified** | Flowing water foam & sun glints, windshield specular glint, animated bow spray | `docs/visual-review/phase-5a-3/boat-racing-{before,after}.png` |
| Hill Rider | `hill-rider` | `apps/web/src/games/tick/racing/HillRiderGame.tsx` | **Individually upgraded + Visually verified** | Dynamic ground contact shadow scaling with jump height, grounded rear-wheel dust puffs, forward headlight cone | `docs/visual-review/phase-5a-3/hill-rider-{before,after}.png` |

## Phase 5A.4 — Running & Jumping Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Ninja Run | `ninja-run` | `apps/web/src/games/tick/racing/NinjaRunGame.tsx` | **Individually upgraded + Visually verified** | Warm glowing paper lanterns on pagoda silhouettes, rooftop & moonlight parallax | `docs/visual-review/phase-5a-4/ninja-run-{before,after}.png` |
| Zombie Escape | `zombie-escape` | `apps/web/src/games/tick/racing/ZombieEscapeGame.tsx` | **Individually upgraded + Visually verified** | Outstretched zombie arms & shuffling animation, survivor lantern aura & headlamp | `docs/visual-review/phase-5a-4/zombie-escape-{before,after}.png` |
| Jump Master | `jump-master` | `apps/web/src/games/tick/arcade/JumpMasterGame.tsx` | **Individually upgraded + Visually verified** | Velocity-based squash-and-stretch on hopper, rotating coins & crumble physics | `docs/visual-review/phase-5a-4/jump-master-{before,after}.png` |
| Sky Hopper | `sky-hopper` | `apps/web/src/games/tick/arcade/SkyHopperGame.tsx` | **Individually upgraded + Visually verified** | Sparkling wing trail behind flying character, expressive wing flap & tilt | `docs/visual-review/phase-5a-4/sky-hopper-{before,after}.png` |
| Neon Runner | `neon-runner` | `apps/web/src/games/tick/arcade/NeonRunnerGame.tsx` | **Individually upgraded + Visually verified** | Trailing cyan energy ribbons behind runner, cyberpunk skyline & neon grid | `docs/visual-review/phase-5a-4/neon-runner-{before,after}.png` |

## Phase 5A.5 — Puzzle Games (Complete)
| Game | Slug | Rendering File | Status | Key Upgrades | Screenshots |
|---|---|---|---|---|---|
| Sudoku Sprint | `sudoku-sprint` | `apps/web/src/games/tick/puzzle/SudokuSprintGame.tsx` | **Individually upgraded + Visually verified** | Dimensional beveled board frame, alternating 3x3 section shading, board completion progress bar, beveled keypad buttons | `docs/visual-review/phase-5a-5/sudoku-sprint-{before,after}.png` |
| Pair Flip | `pair-flip` | `apps/web/src/games/tick/puzzle/PairFlipGame.tsx` | **Individually upgraded + Visually verified** | Soft card contact shadows, flip-lift elevation, metallic inner card-back frames | `docs/visual-review/phase-5a-5/pair-flip-{before,after}.png` |
| Block Fit | `block-fit` | `apps/web/src/games/tick/puzzle/BlockFitGame.tsx` | **Individually upgraded + Visually verified** | Recessed 3D board slots, block contact shadows, inner beveled facets & specular highlights | `docs/visual-review/phase-5a-5/block-fit-{before,after}.png` |
| Gem Swap | `gem-swap` | `apps/web/src/games/tick/puzzle/GemSwapGame.tsx` | **Individually upgraded + Visually verified** | Multi-faceted crystal crown tables, gem contact shadows, animated sparkle glints, gold-trimmed jewel-box frame | `docs/visual-review/phase-5a-5/gem-swap-{before,after}.png` |
| Liquid Sort | `liquid-sort` | `apps/web/src/games/tick/puzzle/LiquidSortGame.tsx` | **Individually upgraded + Visually verified** | Tube contact shadows, flared glass top lips, dual vertical glass reflections, animated liquid surface wave | `docs/visual-review/phase-5a-5/liquid-sort-{before,after}.png` |

## Phase 5A.6 — Logic & Puzzle Game Graphics (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `maze-escape` | `apps/web/src/games/tick/puzzle/MazeEscapeGame.tsx` | Textured stone dungeon floor tiles, dimensional walls, explorer with directional eyes & ground shadow, glowing portal & gems | Rotating dashed destination portal ring, flickering torchlight aura around player, smooth cell-interpolation movement & sparkle trail | `docs/visual-review/phase-5a-6/maze-escape-before.png`, `maze-escape-after.png` |
| `word-hunt` | `apps/web/src/games/tick/puzzle/WordHuntGame.tsx` | Beveled tabletop wooden letter tiles with contact shadows, engraved typography, framed board | Animated tile selection & connecting path, horizontal miss-flash shake animation, found-word celebration burst | `docs/visual-review/phase-5a-6/word-hunt-before.png`, `word-hunt-after.png` |
| `slide-tiles` | `apps/web/src/games/tick/puzzle/SlideTilesGame.tsx` | Metallic ceramic number tiles with top specular highlights, contact shadows, home-slot indicator dot | Smooth tile sliding interpolation, slide-lift elevation & dynamic drop shadow, completion ripple | `docs/visual-review/phase-5a-6/slide-tiles-before.png`, `slide-tiles-after.png` |
| `number-drop` | `apps/web/src/games/tick/puzzle/NumberDropGame.tsx` | Glossy dimensional numbered blocks with distinct palette, dark recessed playing field, DROP/NEXT capsules | Pulsing DROP preview capsule, landing squash-and-stretch compression animation, merge expansion & chain sparks | `docs/visual-review/phase-5a-6/number-drop-before.png`, `number-drop-after.png` |
| `traffic-escape` | `apps/web/src/games/tick/racing/TrafficEscapeGame.tsx` | Miniature city sidewalks, greenery, trees, asphalt grain, lane arrows, detailed vehicles with mirrors, shadows & headlight cones | Tap/hold/exit expanding pulse ripples, exhaust dust puffs on moving cars, impatient car jitter & pulsing lane beacons | `docs/visual-review/phase-5a-6/traffic-escape-before.png`, `traffic-escape-after.png` |

## Phase 5A.7 — Board & Strategy Game Graphics (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `chess-duel` | `apps/web/src/games/tick/strategy/ChessDuelGame.tsx` | Cached walnut/maple wood-grain board, mahogany frame with brass trim, multi-stop ivory/ebony Staunton pieces with collar/base rings | Piece selection elevation & shadow, smooth square-to-square movement, capture shockwave rings, check radial pulse | `docs/visual-review/phase-5a-7/chess-duel-before.png`, `chess-duel-after.png` |
| `checkers-duel` | `apps/web/src/games/tick/strategy/CheckersDuelGame.tsx` | Cached wood-grain board & frame, 3D layered-edge pieces with glossy rim & colorblind center pip, outlined King crowns | Selected piece elevation, smooth multi-hop diagonal jump & capture fade, expanding golden King promotion ring | `docs/visual-review/phase-5a-7/checkers-duel-before.png`, `checkers-duel-after.png` |
| `disc-duel` | `apps/web/src/games/disc-duel/DiscDuelGame.tsx` | Walnut/mahogany frame with brass ring, emerald recessed tournament grid, glossy black & ivory discs with specular arcs & last-move pip | Tactile disc placement bounce, sequential 3D `rotateY` flip wave across captured discs, animated score counter | `docs/visual-review/phase-5a-7/disc-duel-before.png`, `disc-duel-after.png` |
| `tic-tac-toe-plus` | `apps/web/src/games/tick/strategy/TicTacToePlusGame.tsx` | Cached dark illuminated arena, recessed small-board wells, crisp neon X/O strokes & macro separators | Animated stroke drawing on placement, turn-transition border flash, animated winning macro line & pulsing winning symbols | `docs/visual-review/phase-5a-7/tic-tac-toe-plus-before.png`, `tic-tac-toe-plus-after.png` |
| `mahjong-tiles` | `apps/web/src/games/tick/strategy/MahjongTilesGame.tsx` | Lacquered felt table mat, carved ivory ceramic faces with top specular highlight, layered jade sides & contact shadows | Staggered deal animation, selected tile elevation & halo, blocked-tile shake, float-away match ghosts with sparkle particles | `docs/visual-review/phase-5a-7/mahjong-tiles-before.png`, `mahjong-tiles-after.png` |

## Phase 5A.8 — Arcade Game Graphics (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `snake-rush` | `apps/web/src/games/tick/arcade/SnakeRushGame.tsx` | Cached mossy jungle floor with grass tufts, flowers & corner ferns, moss-capped stone blocks, contact shadow & scale dots | Smooth step interpolation, animated forked tongue, eating neck-bulge pulse (`eatAt`), canopy firefly motes | `docs/visual-review/phase-5a-8/snake-rush-before.png`, `snake-rush-after.png` |
| `stack-tower` | `apps/web/src/games/tick/arcade/StackTowerGame.tsx` | Oblique 3D architectural blocks with window/seam accents, parallaxed distant city skyline with lit windows, clouds & stars | Smooth camera tracking, placement settle bounce (`placeAt`), falling sliced block fragments, expanding perfect-stack ripples | `docs/visual-review/phase-5a-8/stack-tower-before.png`, `stack-tower-after.png` |
| `ball-bounce` | `apps/web/src/games/tick/arcade/BallBounceGame.tsx` | Futuristic cyber-indigo arena with horizon grid, illuminated cyan/amber/spring landing pads, glossy rolling ball & contact shadow | Squash-and-stretch on impact, spring coil compression, expanding elliptical impact rings (`impacts`), directional ball trail | `docs/visual-review/phase-5a-8/ball-bounce-before.png`, `ball-bounce-after.png` |
| `coin-collector` | `apps/web/src/games/tick/arcade/CoinCollectorGame.tsx` | Cached carved treasure-temple floor with corner jewel medallions, engraved rotating gold coins with contact shadows | Coin 3D spin, sweeping torchlight, player walk bob & directional eyes, collection gold ring pulse (`collectAt`) | `docs/visual-review/phase-5a-8/coin-collector-before.png`, `coin-collector-after.png` |
| `endless-road` | `apps/web/src/games/tick/arcade/EndlessRoadGame.tsx` | Sunset horizon atmospheric wash, road guardrails, vehicles with tires, headlight cones, tail lights & roof speculars | Smooth hop arc & squash, expanding hop-dust rings (`hops`), animated river ripples & dust storm particles | `docs/visual-review/phase-5a-8/endless-road-before.png`, `endless-road-after.png` |

## Phase 5A.9 — Sports Game Graphics Part 1 (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `cricket-hit` | `apps/web/src/games/tick/sports/CricketHitGame.tsx` | Floodlit twilight stadium with 4 light towers & beams, sponsor banners, crowd tiers, batter with pads/gloves/helmet/bat & shadow | Rotating stitched cricket ball seam, struck ball flight trail, natural bat swing & bounce dust | `docs/visual-review/phase-5a-9/cricket-hit-before.png`, `cricket-hit-after.png` |
| `penalty-kick` | `apps/web/src/games/tick/sports/PenaltyKickGame.tsx` | Floodlit stadium pitch with stripes, dimensional goalposts & net, keeper with shorts/collar/gloves & contact shadow, paneled football | Rotating ball panels during flight, keeper dive tilt, animated goal net ripple (`netRippleAt`) | `docs/visual-review/phase-5a-9/penalty-kick-before.png`, `penalty-kick-after.png` |
| `hoop-shot` | `apps/web/src/games/tick/sports/HoopShotGame.tsx` | Cached indoor arena with spotlights, courtside LED banner, hardwood plank seams & reflection sheen, backboard shooter's square | Ball spin during flight, dynamic floor shadow, animated net swish & rim impact flash | `docs/visual-review/phase-5a-9/hoop-shot-before.png`, `hoop-shot-after.png` |
| `bowling-strike` | `apps/web/src/games/tick/sports/BowlingStrikeGame.tsx` | Cached wooden bowling lane with metallic gutter rails, oil sheen & target arrows, glossy ball with specular & finger holes | Rolling ball motion streak & finger-hole rotation, expanding pin collision ripples (`impacts`), strike/spare bursts | `docs/visual-review/phase-5a-9/bowling-strike-before.png`, `bowling-strike-after.png` |
| `mini-golf` | `apps/web/src/games/tick/sports/MiniGolfGame.tsx` | Scenic putting green with corner trees & shadows, wooden rails, animated water & slope chevrons, dimpled golf ball | Rolling ball dimple rotation, waving flag, animated aim guide, cup-entry celebration ripple (`sunkAt`) | `docs/visual-review/phase-5a-9/mini-golf-before.png`, `mini-golf-after.png` |

## Phase 5A.10 — Sports Game Graphics Part 2 (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `darts-pro` | `apps/web/src/games/tick/sports/DartsProGame.tsx` | Cached dark tournament stage (`renderStage`) with spotlights & audience silhouettes, brushed metallic board surround | Target zone pulse, dart flight tween, expanding scoring ripples (`ripples`) on dart land | `docs/visual-review/phase-5a-10/darts-pro-before.png`, `darts-pro-after.png` |
| `archery-pro` | `apps/web/src/games/tick/sports/ArcheryProGame.tsx` | Distant mountain range, wooden sports pavilion, tournament pennant flags, archer ground contact shadow | Drifting sky clouds, bow draw & arrow flight, expanding target-hit ring on `TARGET` inset (`hitAt`) | `docs/visual-review/phase-5a-10/archery-pro-before.png`, `archery-pro-after.png` |
| `air-hockey` | `apps/web/src/games/tick/sports/AirHockeyGame.tsx` | Glossy dark arcade table with cyan/magenta neon trim, high-contrast illuminated puck & recessed goals | Animated LED side rail strips, speed-responsive puck trail, collision & wall shockwave rings (`impacts`) | `docs/visual-review/phase-5a-10/air-hockey-before.png`, `air-hockey-after.png` |
| `table-tennis` | `apps/web/src/games/tick/sports/TableTennisGame.tsx` | Arena audience silhouettes, overhead spotlight wash, dimensional front table apron & net post clamps | Cosmetic ball height arc, speed-responsive ball trail (`trail`), expanding table bounce ripples (`bounces`) | `docs/visual-review/phase-5a-10/table-tennis-before.png`, `table-tennis-after.png` |
| `pool-shot` | `apps/web/src/games/tick/sports/PoolShotGame.tsx` | Felt weave texture, cushion bevel shadows, brass-trimmed pockets, solid vs. striped numbered balls | Rolling ball number-disc rotation, ball-to-ball & pocket-entry ripples (`ripples`), cue pullback | `docs/visual-review/phase-5a-10/pool-shot-before.png`, `pool-shot-after.png` |

## Phase 5A.11 — Strategy & Card Game Graphics (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `four-in-a-row` | `apps/web/src/games/tick/strategy/FourInARowGame.tsx` | Cached molded board with hole bevels, decorative board supports & tournament pedestal, engraved gold/crimson discs with specular arcs | Gravity-inspired `easeOutBounce` disc drop, column hover preview, winning sequence pulse | `docs/visual-review/phase-5a-11/four-in-a-row-before.png`, `four-in-a-row-after.png` |
| `mine-sweep` | `apps/web/src/games/tick/strategy/MineSweepGame.tsx` | Raised beveled cells with top/bottom depth edges, recessed revealed cells, high-contrast numbers, stylized flags & mines | Cell press inset, cascading `openAt` reveal, flag pop-in scale (`flagAt`), expanding selection ripples (`ripples`) | `docs/visual-review/phase-5a-11/mine-sweep-before.png`, `mine-sweep-after.png` |
| `klondike-solitaire` | `apps/web/src/games/tick/strategy/KlondikeSolitaireGame.tsx`, `cards.ts` | Cached mahogany table frame & emerald felt lamp glow, gold-trimmed foundation slots, royal crown court-card crests & ornamental backs | Staggered deal, smooth card flip compression (`flipAt`), selection lift, foundation glow pulse (`foundAt`) | `docs/visual-review/phase-5a-11/klondike-solitaire-before.png`, `klondike-solitaire-after.png` |
| `sea-battle` | `apps/web/src/games/tick/strategy/SeaBattleGame.tsx` | Animated ocean waves, coordinate axes in setup & battle, miniature naval ships with water shadows, deck lines & bridge turrets | Moving ocean wave lines, splash water ripples (`splashes`), pulsing aim reticle & hit indicators | `docs/visual-review/phase-5a-11/sea-battle-before.png`, `sea-battle-after.png` |
| `ludo-race` | `apps/web/src/games/tick/strategy/LudoRaceGame.tsx` | Mahogany outer frame with gold trim, ornamental 4-player bases, safe-zone stars & center crown, glossy tokens with stack offsets | Synchronized dice roll tilt, step-by-step token hop bounce, home-entry golden ripple (`homeAt`) | `docs/visual-review/phase-5a-11/ludo-race-before.png`, `ludo-race-after.png` |

## Phase 5A.12 — Final Four Game Graphics (Individually Upgraded)

| Game ID | File | New Artwork & Visual Upgrades | Animations Implemented | Screenshot Evidence |
|---|---|---|---|---|
| `fruit-catch` | `apps/web/src/games/fruit-catch/FruitCatchGame.tsx`, `PaddleCanvasGame.tsx` | Cached tropical orchard backdrop with sunny sky, rolling hills, orchard trees & wildflowers; original illustrated fruits (zero emoji!); woven basket with rim, handle & contact shadow | Drifting sky clouds, falling fruit rotation, basket catch bounce & fruit collection sparks | `docs/visual-review/phase-5a-12/fruit-catch-before.png`, `fruit-catch-after.png` |
| `brick-blitz` | `apps/web/src/games/brick-blitz/BrickBlitzGame.tsx`, `PaddleCanvasGame.tsx` | Cached cyber-grid arena with recessed neon boundaries; dimensional beveled crystal bricks; metallic paddle with cyan core; glossy ball | Directional ball trail, paddle impact flash, expanding brick destruction rings & sparks | `docs/visual-review/phase-5a-12/brick-blitz-before.png`, `brick-blitz-after.png` |
| `rocket-dash` | `apps/web/src/games/tick/racing/RocketDashGame.tsx` | Twinkling parallax starfield, procedural nebula glow, distant ringed planet with atmospheric edge, detailed spacecraft with hull seam & cockpit reflection | Parallax star/crystal scrolling, animated engine exhaust, banking tilt & vapor trail | `docs/visual-review/phase-5a-12/rocket-dash-before.png`, `rocket-dash-after.png` |
| `tank-battle` | `apps/web/src/games/tick/racing/TankBattleGame.tsx` | Stylized arcade arena with corner foliage patches, bumper rings, distinct blue/pink team tanks with ground contact shadows | Animated tank tread cleats (`treadOff`), expanding bank/hit shockwave ripples (`ripples`) | `docs/visual-review/phase-5a-12/tank-battle-before.png`, `tank-battle-after.png` |

## Completion Summary
- **Cumulative Individually Upgraded**: **60 / 60** games across Phases 5A.1–5A.12 + `merge-tiles`.
- **Master Contact Sheet**: `docs/visual-review/ALL_60_GAMES_PREVIEW.png`.
- **Remaining Un-upgraded Games**: **0 / 60** (all 60 registered games now have individual rendering upgrades; mid-action animation captures and physical Android QA remain tracked in `docs/FINAL_QA_PENDING.md` and `docs/GAME_GRAPHICS_FINAL_REPORT.md`).
