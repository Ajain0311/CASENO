# Game Development Tracker

Branch: `feature/games-expansion` (not merged to `main`, not deployed). Contract: `docs/GAME_SDK.md`.
Status keys: **Live** (on main before this branch) · **Done** (implemented + `verify:games` passing on branch) · **WIP** · **Planned**.

## Baseline (2026-12-13, before this branch)
- `pnpm -r typecheck` PASS · `pnpm build` PASS (web 13.9s) · `verify:phase1` PASS · `verify:phase8` PASS.
- Bundles (gzip): phaser 381 kB (Ocean Hunter / Nova Raid only, lazy) · vendor-react 84 kB · vendor-ui 32 kB · registry 12.2 kB · PaddleCanvasGame 4.0 kB · lobby 2.9 kB.
- 5 playable games on `main`: Ocean Hunter, Nova Raid, Disc Duel, Fruit Catch, Brick Blitz.

## Framework (lead) — Done
- Shared tick SDK (`packages/shared/src/gaming/tick/`): deterministic sim base, generic replay validator, config sanitizer from declared params, per-category ownership files.
- Registry refactor: every engine carries `validate` + `initPayload`; removed per-engine switches in shared and API. Legacy 5 engines unchanged (`verify:phase8` PASS).
- Generic strict completion schema + generated strict config schema per game (API `engine-schemas.ts`); unknown engine keys rejected by the API.
- Catalog seed batched (constant query count) + insert-only category rows.
- Client host `TickCanvasGame` (DPR canvas, fixed step, input log, HUD, opaque pause, fx/sfx) + registry-driven art/orientation/how-to.
- `pnpm verify:games`: schema, bot replay determinism, fuzz, tamper (score/clock/bounds/late input/wrong seed/timing), calibration.

## Roster (60)
Slugs avoid the retired list (`solitaire`, `puzzle-2048`, `snake`, `memory-match`, `tic-tac-toe`, `brick-breaker`).

| Category | Slot | Slug | Status |
|---|---|---|---|
| Ocean & Shooting | Ocean Hunter | `ocean-hunter` | Live |
| | Space Shooter | `nova-raid` (Nova Raid) | Live |
| | Shark Hunter | `shark-hunter` | Planned |
| | Deep Sea Adventure | `deep-sea-dive` | Planned |
| | Alien Attack | `alien-attack` | Planned |
| | Bubble Shooter | `bubble-burst` | Planned |
| | Galaxy Defender | `galaxy-defender` | Planned |
| | Asteroid Blast | `asteroid-blast` | Planned |
| | Target Master | `target-master` | Planned |
| | Submarine Battle | `submarine-battle` | Planned |
| Arcade | Fruit Catch | `fruit-catch` | Live |
| | Brick Blitz | `brick-blitz` | Live |
| | Snake | `snake-rush` | Planned |
| | Flying Obstacle | `sky-hopper` | Planned |
| | Stack Tower | `stack-tower` | Planned |
| | Ball Bounce | `ball-bounce` | Planned |
| | Neon Runner | `neon-runner` | Planned |
| | Coin Collector | `coin-collector` | Planned |
| | Jump Master | `jump-master` | Planned |
| | Endless Road | `endless-road` | Planned |
| Puzzle | 2048 | `merge-tiles` (Merge Tiles) | Done (reference game) |
| | Sudoku | `sudoku-sprint` | Planned |
| | Memory Match | `pair-flip` | Planned |
| | Block Puzzle | `block-fit` | Planned |
| | Jewel Match | `gem-swap` | Planned |
| | Water Sort | `liquid-sort` | Planned |
| | Maze Escape | `maze-escape` | Planned |
| | Word Search | `word-hunt` | Planned |
| | Sliding Puzzle | `slide-tiles` | Planned |
| | Number Merge | `number-drop` | Planned |
| Racing & Action | Highway Racer | `highway-racer` | Planned |
| | Bike Rush | `bike-rush` | Planned |
| | Drift Master | `drift-master` | Planned |
| | Traffic Escape | `traffic-escape` | Planned |
| | Boat Racing | `boat-racing` | Planned |
| | Hill Climb | `hill-rider` | Planned |
| | Ninja Run | `ninja-run` | Planned |
| | Zombie Escape | `zombie-escape` | Planned |
| | Tank Battle | `tank-battle` | Planned |
| | Rocket Dash | `rocket-dash` | Planned |
| Board & Strategy | Reversi | `disc-duel` (Disc Duel) | Live |
| | Chess | `chess-duel` | Planned |
| | Checkers | `checkers-duel` | Planned |
| | Ludo | `ludo-race` | Planned |
| | Tic-Tac-Toe | `tic-tac-toe-plus` | Planned |
| | Connect Four | `four-in-a-row` | Planned |
| | Solitaire | `klondike-solitaire` | Planned |
| | Minesweeper | `mine-sweep` | Planned |
| | Battleship | `sea-battle` | Planned |
| | Mahjong | `mahjong-tiles` | Planned |
| Sports & Skill | Basketball Shoot | `hoop-shot` | Planned |
| | Football Penalty | `penalty-kick` | Planned |
| | Cricket Hit | `cricket-hit` | Planned |
| | Bowling | `bowling-strike` | Planned |
| | Mini Golf | `mini-golf` | Planned |
| | Table Tennis | `table-tennis` | Planned |
| | Archery | `archery-pro` | Planned |
| | Air Hockey | `air-hockey` | Planned |
| | Pool | `pool-shot` | Planned |
| | Darts | `darts-pro` | Planned |

## Known limits (honest notes)
- Replay stops fake scores, not bots: perfect-information puzzles/board games can be solved by a program. Keep `walletSettlementEnabled` off until monitoring (AGENTS.md §4A rule 11) exists.
- Pause hides the board, but the client controls pausing; untimed thinking is possible for puzzles.
- Targets are calibrated against reference bots, not real players.
- Existing rows for Ocean Hunter / Nova Raid stay in category `arcade` (seed is insert-only); a Super Admin can move them to `shooting`.
