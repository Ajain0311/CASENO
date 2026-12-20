ARCHIVED, outdated, do not follow

# Agent Task Tracker

Lead architect / integration owner: main Claude session (owns registry, SDK, API, shell, shared files, docs).
Rules: agents work in isolated git worktrees, edit only their owned files, never touch wallet/ledger,
migrations, auth, security-critical shared code or the central registry. Lead reviews every change before merging.

| Agent | Scope | Owned files | Depends on | Status | Tests executed | Blockers | Integration |
|---|---|---|---|---|---|---|---|
| lead (SDK) | Tick framework, registry refactor, API wiring, seed batching, client host, verify:games, reference game | `packages/shared/src/gaming/{tick/tick-core.ts,tick/ids.ts,tick/catalog.ts,registry.ts,types.ts,index.ts}`, `apps/api/src/modules/gaming/*`, `apps/web/src/games/{tick/TickCanvasGame.tsx,tick/fx.ts,tick/client-types.ts,registry/*}`, shell | — | Done | typecheck, verify:phase8, verify:games | — | on branch |
| puzzle | 9 puzzle games (sudoku-sprint, pair-flip, block-fit, gem-swap, liquid-sort, maze-escape, word-hunt, slide-tiles, number-drop) | `tick/games/puzzle/**`, `web/games/tick/puzzle/**`, `categories/puzzle.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| arcade | 8 arcade games (snake-rush, sky-hopper, stack-tower, ball-bounce, neon-runner, coin-collector, jump-master, endless-road) | `tick/games/arcade/**`, `web/games/tick/arcade/**`, `categories/arcade.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| shooting | 8 ocean & shooting games (galaxy-defender, alien-attack, bubble-burst, asteroid-blast, shark-hunter, target-master, submarine-battle, deep-sea-dive) | `tick/games/shooting/**`, `web/games/tick/shooting/**`, `categories/shooting.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| racing | 10 racing & action games (highway-racer, rocket-dash, ninja-run, bike-rush, drift-master, traffic-escape, boat-racing, zombie-escape, tank-battle, hill-rider) | `tick/games/racing/**`, `web/games/tick/racing/**`, `categories/racing.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| strategy | 9 board & strategy games (four-in-a-row, mine-sweep, tic-tac-toe-plus, checkers-duel, klondike-solitaire, sea-battle, mahjong-tiles, ludo-race, chess-duel) | `tick/games/strategy/**`, `web/games/tick/strategy/**`, `categories/strategy.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| sports | 10 sports & skill games (hoop-shot, darts-pro, archery-pro, penalty-kick, bowling-strike, mini-golf, cricket-hit, air-hockey, table-tennis, pool-shot) | `tick/games/sports/**`, `web/games/tick/sports/**`, `categories/sports.ts`, banners | SDK | Running (worktree) | — | — | pending review |
| ui | Premium player lobby: search, filters, categories, favourites, recently played, cards, states | `pages/player/{PlayerLobbyPage,PlayerGamesPage,PlayerFavoritesPage}.tsx`, `components/player/GameCard.tsx`, `components/player/lobby/**` | registry `getGameArt` | Done | web typecheck + build (agent); lead re-ran typecheck after merge | Not browser-checked (needs API+DB); API gaps: 100-game page cap, no recently-played endpoint, favourite-toggle flicker in hook, theme token mismatch | Merged (6428628) after lead review |
| wallet-security | Read-only review of settlement path, payouts, replay validator, registry refactor, admin config, seed | `docs/WALLET_SETTLEMENT_REVIEW.md` (only) | SDK commit 30e3693 | Done | verify:games, verify:phase8, probe scripts | F1 (loss→refund via deliberate mismatch, existing code + AGENTS 4A.5) needs owner/compliance decision | Findings F3, F4, F7, F8 fixed by lead in 88ff19b; F1, F2, F5, F6 open |
| testing (wave 2) | Browser verification of every integrated game (portrait/landscape, touch), replay end-to-end | scratchpad harness only | integration | Not started | — | waits for game agents | — |
| perf-review (wave 2) | Bundle/perf measurement + independent code review of integrated branch | report docs only | integration | Not started | — | waits for game agents | — |
