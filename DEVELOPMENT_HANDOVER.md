# CASENO Development Handover

The development branch is `feature/games-expansion`. The fetched GitHub refs initially contained only `main` (`8a5589c`). All seven expected agent branches were present locally, as were Claude's worktrees. Recovery merge `2a7e4dd` was pushed to GitHub on the development branch.

## Recovered history

| Scope | Local agent branch | Recovered tip | Integration |
|---|---|---|---|
| Sports | `worktree-agent-a1aee7aae0f12fe76` | `34ecd64` | Pool Shot was the sole outstanding commit. Merged in `2a7e4dd`. The associated directory is now checked out on `main`. |
| Arcade | `worktree-agent-a30a5796d9cc28190` | `152010f` | Arcade payload caps, scoring copy and Sky Hopper presentation merged in `2a7e4dd`. |
| Racing | `worktree-agent-a8c03a0962e9902dd` | `58543c3` | Tip was already merged. Traffic Escape rules and partial registration recovered from working files. The preview HTML remains in Claude's worktree. |
| Shooting | `worktree-agent-aa58f0d271e026c00` | `646d871` | Tip was already merged. Submarine Battle rules, client, art and category entries recovered from working files. |
| Strategy | `worktree-agent-ada5f3b35e9ae601c` | `ae09047` | Tip was already merged. Chess Duel rules and partial registration recovered from working files. An unreachable earlier Ludo commit differs from the integrated commit only by a corrected string literal. |
| Player lobby | `worktree-agent-addd7f696654500d0` | `a3db9b7` | Already merged in `6428628`. |
| Puzzle | `worktree-agent-ae221c00daf24ad24` | `7c63416` | Word Hunt and earlier puzzle games were merged in `1f2ff81`. The reference `7e4bacc` is the shared fuzz input-cap fix and is also an ancestor. |

The original agent worktrees and branches remain available locally. Their committed tips are all ancestors of `2a7e4dd`. Older unreachable WIP snapshots examined during recovery contain registration and earlier gameplay edits already represented in the integrated history.

## Implementation and verification

- Continue using the existing shared tick SDK, category registries and replay validator documented in `docs/GAME_SDK.md`. `GAME_DEVELOPMENT_TRACKER.md` records roster and evidence by milestone.
- The first recovered implementation milestone brings the branch to 55 of 60 games. It completes Traffic Escape, Chess Duel, Submarine Battle, Slide Tiles and Number Drop and fixes Word Hunt's touch ownership and repeated paths.
- Pending roster work consists of Deep Sea Adventure, Boat Racing, Hill Rider, Zombie Escape and Tank Battle. Browser evidence is recorded separately from simulation evidence. The Chrome sandbox verifies real inputs and submitted replay payloads without a database or wallet.
- Use the repository's pinned pnpm 12.26.0. Local verification used Node 20.19.2 and the API's compiled output because the Windows sandbox blocked `tsx` user lookup. Run `pnpm build`, `pnpm typecheck` and `node apps/api/dist/scripts/verify-games.js` after integration. On a supported Node 24 setup, use `pnpm verify:games` directly. No lint script is configured.
- Keep competitive wallet settlement disabled. The expansion uses the common virtual-coin tiers and 2× total winning payout through shared configuration. The open security, legal, test, isolated preview and owner approval requirements in `AGENTS.md`, `docs/PENDING_VERIFICATION.md` and `docs/WALLET_SETTLEMENT_REVIEW.md` still govern enablement.
