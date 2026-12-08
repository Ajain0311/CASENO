# Game Launch Architecture & Phase 8 Integration Boundary

## 1. Phase 7 Boundary vs Phase 8 Implementation
- Phase 7 implements the complete Player browsing catalog, categories, favorites, game detail specifications, and the reusable `GameLaunchShell` container (`apps/web/src/components/player/GameLaunchShell.tsx`).
- **Strictly Non-Playable Until Phase 8**: All `GameCatalogItem` entries remain locked at `isPlayable = false` in backend responses (`apps/api/src/modules/super-admin/games.service.ts` and `player.service.ts`). No fake game sessions, mocked scores, or synthetic coin rewards exist in Phase 7.

## 2. Reusable Launch Contract (`GameLaunchShell`)
Prepared in `apps/web/src/components/player/GameLaunchShell.tsx` for Phase 8 free-play engines:
- **Game & Version Pinning**: Passes verified `game.id`, `game.slug`, `game.configVersion`, and validated difficulty (`selectedDifficulty` constrained to `game.supportedDifficulties`).
- **Authorized Session Boundary**: Accepts an `AuthorizedGameSessionBoundary | null` (`sessionId`, `configVersion`, `difficulty`, `expiresAt`) issued strictly by future Phase 8 backend session startup endpoints.
- **Controls & Recovery**: Provides fullscreen toggle (`requestFullscreen`), instructions disclosure panel, pause/resume control hooks, exit confirmation modal (`ConfirmDialog`), loading skeleton, expiration state, and error recovery callback (`onRetry`).
- **Accounting Invariant**: Phase 8 round outcomes and virtual coin settlements will route exclusively server-side through `executeDoubleEntryMovement` (`apps/api/src/modules/coins/coin-ledger.engine.ts`), never from client code.
