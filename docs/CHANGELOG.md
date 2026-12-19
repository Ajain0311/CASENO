# Changelog

## 2026-12-19 — Star collection expansion

- Added 100 original themed games: the initial three standalone puzzle variants and 97 additional variants across 13 shared skill-game families (reels, wheel timing, fishing, dash, rhythm, hunt, matching, maze routing, gem chains, bingo, number memory, card sums and card combinations).
- Permanent Star badge for the new collection, distinct from the existing administrator-controlled featured status.
- Each game has its own registered engine key, seed namespace, immutable target tiers, original artwork and lazy-loaded gameplay view.
- All new games use the established server-authoritative tick replay engine, strict schemas, automatic insert-only catalog sync and competitive virtual-coin config (10/20/50/100 entry tiers, fixed 2× payout). Existing catalog settings are not overwritten.
- The settlement rollout roster includes every registered game; HTTP integration catalog count derives from the registry. No live database change is made by this patch.
- See [STAR_COLLECTION.md](STAR_COLLECTION.md) for requested-theme mapping, mechanics, and deployment checks.

## [0.14.0] - 2026-12-11 (Fruit Catch + Brick Blitz, automatic catalog sync)

- **Fruit Catch** (arcade, portrait) and **Brick Blitz** (arcade, portrait): original paddle games on the shared deterministic server-replay path (`paddle-common.ts`). Same competitive config, goals and settlement path as the other games; settlement stays a per-game Super Admin switch.
- Both are mobile-first (touch drag, 3:4 canvas, upright-phone hint) and keyboard accessible.
- **Automatic catalog sync:** listing the catalog (Super Admin or player lobby) inserts any missing registered game rows (insert-only, never overwrites config, wallet settlement off for new rows). No manual seeding step after deploys.
- Bench (bot players, code defaults): Fruit Catch goal 2,200 at the 50-coin tier: strong bot ~33%, casual ~10%. Brick Blitz goal 2,800: strong bot ~25-30%, casual ~10%. All replays 40/40 verified, tampered scores rejected.
- Fixed: paddle targets are rounded inside the sim so the logged input equals the simulated input.

## [0.13.0] - 2026-12-11 (Two new games: Nova Raid and Disc Duel)

- **Nova Raid** (arcade, engine 1.0.0): original side-scrolling space shooter. Steer the ship, auto-fire, power/shield/bomb pickups, waves, mothership boss, combo scoring. Server replays the move/bomb log in a shared deterministic sim; any score mismatch is REJECTED (entry refunded).
- **Disc Duel** (strategy, engine 1.0.0): original 8x8 flip-and-capture board duel vs a fixed, seeded house AI. Score only counts for a finished game (leaving early scores 0). Server replays every move and the AI.
- Both use the shared competitive config (entry fee tiers, goal per tier, 2x payout, caps) and ignore per-player difficulty/progression, so odds are identical for every player. Settlement stays behind `walletSettlementEnabled` (off).
- Super Admin game config form is now engine-aware (generic typed editor for the new engines); lobby/card art for both games.
- Bench (code defaults, bots): Nova Raid goal 13,000 at the 50-coin tier: strong bot ~40-55%, casual bot ~0%. Disc Duel goal 3,200: depth-4 bot ~52%, depth-3 ~26%, greedy/random 0%. Goals are code defaults; stored DB config for new games is created by catalog seeding.
- Ops note: run catalog seeding (Super Admin or `pnpm seed:games`) once after deploy to create the two game rows.

## [0.12.0] - 2026-12-11 (Ocean Hunter 1.1.0: harder, richer gameplay + smoother launch flow)

### Gameplay (engine 1.0.0 -> 1.1.0, applies identically to every player)
- **Ink Octopus**: spawns periodically, dashes and squirts an ink cloud when wounded. Ink absorbs plasma bolts, so players must aim around it.
- **Shock Jellyfish hazard**: shooting one costs points (`jellyfishPenalty`), breaks the combo and jams the cannon (`jellyfishJamMs`).
- **Kraken boss** now squirts ink at the cannon on a fixed cadence.
- **Pacing**: faster wave speed ramp (`levelSpeedStep`), wider fish wobble per wave, tighter combo window (`comboWindowMs`), slower reload at higher cannon power (`powerCooldownStep`), final-seconds Frenzy (`frenzyFinalSeconds`).
- All new values are typed, bounded, Zod-validated config keys with defaults; stored configs without them fall back to the defaults on both client and server. The deterministic server replay simulates every mechanic, so scores stay server-verified.
- Bench (bot players, medium preset, 7,500 goal): previous build ~100% win for sloppy bots; new build vs the 14,000 goal: near-perfect aimbot ~76%, very good player ~35%, casual 0%.

### Launch flow & performance
- Exit now ends the round and shows the verified score/result instead of abandoning it (a confirm appears only when coin settlement is on). The old confirm dialog rendered outside the fullscreen element, so in fullscreen it was invisible and Exit looked broken.
- Play always opens fullscreen (including Play Again); fullscreen is released on errors and on Return to Lobby.
- Fixed pause/resume restarting the round: the game is now keyed on the serialized config snapshot, not object identity.
- Fixed `setState`-during-render in the pause handler (could double-fire the pause API under StrictMode).
- Removed the Instructions panel, the paused banner (caused canvas resize jank) and the per-score shell re-render; compact HUD and a short pre-play legend replace them. Entry fee, goal, payout and the no-monetary-value notice remain visible before every round.
- In-flight sessions started on engine 1.0.0 before this deploy will fail replay and be refunded.

## [0.11.0] - 2026-12-09 (Ocean Hunter Arcade, Universal Typed Game Configuration & Premium Lobby)

### Added & Changed
- **Retired Legacy Casual Games**: Safely deactivated `solitaire`, `puzzle-2048`, `snake`, `memory-match`, `tic-tac-toe`, and `brick-breaker` in `game_catalog` (`isEnabled: false`, `isPlayable: false`, `isFeatured: false`) via `catalog-seed.service.ts` while preserving all historical session, result, and stats records; removed obsolete frontend and shared engine modules.
- **Ocean Hunter Phaser Engine**: Implemented `OceanHunterGame.tsx`, `OceanHunterScene.ts`, `ocean-textures.ts`, and `ocean-audio.ts` using `phaser@4.2.1` (lazy-loaded in its own Vite chunk) with 6 animated fish species, Leviathan Kraken boss battles, level progression, cannon power/multi-shot controls, Web Audio SFX + ambient music, mobile touch/desktop mouse/keyboard support, fullscreen, and pause/resume/exit lifecycle.
- **Universal Typed Game Configuration**: Added `oceanHunterConfigSchema` in `@caseno/validation`, `sanitizeOceanHunterConfig` & `validateAndScoreOceanHunter` in `@caseno/shared/gaming`, `TypedGameConfigForm.tsx`, and updated `GameCatalogPage.tsx` + `super-admin/games.service.ts` to replace raw JSON editing with validated, versioned, audited typed forms.
- **Premium Lobby & Artwork**: Added `/artwork/ocean-hunter-banner.svg` and the Featured Arcade Spotlight hero banner in `PlayerLobbyPage.tsx` and `GameCard.tsx` while keeping gameplay strictly non-monetary (`walletSettlementEnabled: false`).

## [0.10.0] - 2026-12-08 (Phase 10 — Infrastructure Configuration, Security Audit & Live Database Verification)

### Added & Configured
- Linked Neon project `round-base-87547825` (`org-fancy-boat-70798700`) and created isolated testing branch `caseno-test` (`br-winter-pond-bij38kjr`, PostgreSQL 18).
- Applied all 7 Prisma migrations and `phase5`–`phase8` least-privilege SQL scripts to `caseno-test`, verifying `caseno_runtime` and `caseno_readonly` role boundaries.
- Added `public.caseno_lock_coin_wallets(UUID[])` (`SECURITY DEFINER`, `search_path=pg_catalog, public`) in `prisma/privileges/phase5_roles_and_privileges.sql` and routed `coin-ledger.engine.ts` `FOR UPDATE` locking through `lockCoinWalletsInTx` so `caseno_runtime` never needs direct table `UPDATE` privileges on `coin_wallets`.
- Added monorepo root-aware env loader `apps/api/src/config/load-env.ts` and fixed WAN interactive transaction timeouts in `hierarchy.service.ts` (batched `createMany`), `admin-players.service.ts`, `coin-ledger.engine.ts`, and `coin-returns.service.ts`.
- Linked Vercel Hobby project `caseno` (`prj_LvoulMF8GoQpH3RArK7OvkxEsUsp`) and configured separated `development`, `preview`, and `production` environment variables cleanly without exposing secrets or deploying publicly.
- Created [`SERVER_INFRA_CREDENTIALS.md`](file:///D:/Projects/CASENO/SERVER_INFRA_CREDENTIALS.md) and [`docs/DEPLOYMENT_CHECKLIST.md`](file:///D:/Projects/CASENO/docs/DEPLOYMENT_CHECKLIST.md), and passed all 9 live Phase 10 integration/security/concurrency/ledger/return/gaming suites on `caseno-test`.

## [0.9.0] - 2026-12-08 (Phase 9 — UI/UX Audit, Redesign & Performance Optimization)

### Added
- Created [`docs/ROUTE_INVENTORY.md`](file:///D:/Projects/CASENO/docs/ROUTE_INVENTORY.md), [`docs/UI_UX_AUDIT.md`](file:///D:/Projects/CASENO/docs/UI_UX_AUDIT.md), [`docs/PERFORMANCE_REPORT.md`](file:///D:/Projects/CASENO/docs/PERFORMANCE_REPORT.md), [`docs/RESPONSIVE_VERIFICATION.md`](file:///D:/Projects/CASENO/docs/RESPONSIVE_VERIFICATION.md), and [`docs/ACCESSIBILITY_REPORT.md`](file:///D:/Projects/CASENO/docs/ACCESSIBILITY_REPORT.md).
- Implemented route-level `React.lazy` code splitting across all 48 routes and 3 role layouts (`SuperAdminLayout`, `AdminLayout`, `PlayerLayout`) with manual vendor chunking in `apps/web/vite.config.ts` (reducing initial entry from `866.76 kB` with Vite warnings to `47.53 kB` + `18.11 kB` with 0 warnings).
- Added synchronous pre-hydration `caseno-theme` dark/light initialization and inline SVG data-URI favicon in `apps/web/index.html`.
- Integrated local client-side `qrcode@1.5.4` TOTP QR image rendering and local `.txt` recovery code download in `MfaEnrollPage.tsx`, while removing unused `"zod"` dependency from `apps/web/package.json`.

### Changed & Optimized
- Completed centralized semantic token contrast tokens in `apps/web/src/styles/theme.css` (`--status-success-fg`, `--status-warning-fg`, `--status-warning-border`, `--status-danger-fg`, `--status-danger-button`, `--status-gold`, `--accent-info`, crisp `#ffffff` button foregrounds on dark/light primary accents) and resolved undefined/low-contrast token uses across `NotificationBell.tsx`, `LandingPage.tsx`, `PlayerAchievementsPage.tsx`, `PlayerGameHistoryPage.tsx`, and `GameLaunchShell.tsx`.
- Enforced strict cross-account cache isolation via `queryClient.clear()` in `useAuth.ts` and `SessionExpirationListener`, and tuned `QueryProvider` (`staleTime: 30s`, `refetchOnWindowFocus: false`) and `useNotifications` (`60s`, no background polling).
- Added `#main-content` skip links, `aria-current="page"`, responsive header wrapping, `CardTitle as="h1"` semantic page headings across auth/system routes, and keyboard/screen-reader accessibility polish across shared UI components (`button`, `modal`, `confirm-dialog`, `table`, `states`, `toaster`, `primitives`, `form-controls`).
- Optimized backend Prisma queries: batched `backfillMissingUserWallets` via `createMany({ skipDuplicates: true })`, eliminated duplicate `getCoinMutationsPolicy` / `getCoinReturnPolicySnapshot` lookups in expiration & coin checks, added explicit `AUDIT_LOG_ITEM_SELECT` projection omitting `metadata`/`userAgent` in list queries, parallelized `getAdminDashboard` and `getSuperAdminGameConfiguration` via `Promise.all`, and pushed standard `listPlayerGames` pagination/count to PostgreSQL.
- Verified zero horizontal overflow (`scrollWidth <= innerWidth`) and 0 errors across public & sandbox routes (`320px`, `375px`, `1280px`, `1920px`) in headless Google Chrome; documented pending DB-authenticated UI/latency checks in `docs/PENDING_VERIFICATION.md`.

## [0.8.0] - 2026-12-08 (Phase 8 — Reusable Free-Play Gaming Engine & Six Playable Games)

### Added
- Created modular shared gaming core (`packages/shared/src/gaming/`) with subpath exports (`@caseno/shared/gaming/*`) covering seeded `mulberry32` RNG, lifecycle transition guards, `GAME_ENGINE_REGISTRY`, and deterministic/bounded validators for 6 non-monetary engines (`solitaire`, `puzzle-2048`, `snake`, `memory-match`, `tic-tac-toe`, `brick-breaker`).
- Added Phase 8 `game.*` configuration keys (`game.engine_enabled`, `game.max_active_sessions_per_player`, `game.history_enabled`, `game.achievements_enabled`, `game.require_verified_scores_for_achievements`, `game.default_sound_enabled`, `game.default_animations_enabled`) and strict per-game Zod schemas (`perGameConfigSchemas`, `perGameCompletionSchemas`).
- Added Prisma models (`GameConfigurationVersion`, `GameSession`, `GameResult`, `PlayerGameStats`, `AchievementDefinition`, `PlayerAchievement`), migration `20261208140000_phase8_gaming_engine_sessions_achievements` (with append-only `trg_prevent_game_result_mutation` trigger & 8 idempotent achievement seeds), and `prisma/privileges/phase8_roles_and_privileges.sql`.
- Implemented backend gaming API (`/api/player/games/:id/sessions`, `/game-sessions/:id/*`, `/game-history`, `/game-stats`, `/achievements`), read-only scoped `/api/admin/game-activity` & `/api/admin/players/:id/game-history`, Super Admin `/games/:id/statistics`, `/games/:id/configuration`, `/games/initialize-catalog`, and CLI script `pnpm seed:games`.
- Implemented 6 lazy-loaded frontend games under `apps/web/src/games/` (`SolitaireGame`, `Puzzle2048Game`, `SnakeGame`, `MemoryMatchGame`, `TicTacToeGame`, `BrickBreakerGame`), Web Audio mute/autoplay-compliant synthesizer, upgraded `GameLaunchShell` & `PlayerGameDetailPage`, plus `PlayerGameHistoryPage`, `PlayerAchievementsPage`, `AdminGameActivityPage`, extended `AdminPlayerDetailPage` & `GameCatalogPage`, and `pnpm verify:phase8`.
- Created `docs/GAMING_ENGINE_ARCHITECTURE.md`, `docs/GAME_DEVELOPMENT_GUIDE.md`, `docs/GAME_CONFIGURATION.md`, `docs/GAME_RESULT_VALIDATION.md`, and `docs/GAME_ASSET_LICENSES.md`.

## [0.7.0] - 2026-12-08 (Phase 7 — Complete Player Website & Gaming Lobby)

### Added
- Activated `BUSINESS_CONFIG_DEFAULTS.gameAvailability.lobbyEnabled: true` and extended `BUSINESS_SETTINGS_DEFINITIONS` (`general.platform_logo_ref`, `general.player_default_theme`, `game.home_sections`, `game.wallet_display_prefs`).
- Added Phase 7 Prisma models (`GameCategory`, `PlayerGameFavorite`, `PlatformAnnouncement`, `PlayerPreference`), extended `GameCatalogItem` (`isFeatured`, `instructions`, `accessibilityInfo`), created incremental migration `20261208100000_phase7_player_lobby_categories_favorites` (with idempotent category seeding), and created `prisma/privileges/phase7_roles_and_privileges.sql`.
- Implemented `/api/public-config` (non-sensitive fallback branding/category endpoint), `/api/player/*` (`home`, `games`, `games/:id`, `game-categories`, `favorites`, `profile`, `activity`, `announcements`, `support`), extended `getPlayerWalletOverview` with cumulative `totalReceived`/`totalReturned` totals and recent transactions, and added Super Admin category & announcement CRUD routes.
- Built centralized Player gaming theme CSS tokens (`--player-surface-hero`, `--player-surface-card`, `--player-accent-electric`) supporting dark/light themes and `reducedMotion` preferences, independent `PlayerLayout` (desktop search/category bar/profile menu/footer + 320px+ mobile 5-tab bar), reusable `GameCard` and Phase 8 `GameLaunchShell`.
- Implemented complete Player pages (`PlayerLobbyPage`, lazy-loaded `PlayerGamesPage`, `PlayerGameDetailPage`, `PlayerFavoritesPage`, upgraded `PlayerWalletPage`, `PlayerActivityPage`, `PlayerNotificationsPage`, `PlayerProfilePage`, `PlayerSupportPage`), extended `GameCatalogPage` with Categories & Announcements tabs, refreshed `LandingPage` and `LoginPage`, and added `pnpm verify:phase7`.
- Created `docs/PLAYER_WEBSITE_ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, and `docs/GAME_LAUNCH_ARCHITECTURE.md`.

## [0.6.0] - 2026-12-07 (Phase 6 — Secure Virtual Coin Return Requests & Private Attachments)

### Added
- Activated `APP_CONFIG.featureFlags.returnRequestsEnabled: true` and extended `BUSINESS_SETTINGS_DEFINITIONS` (`return_request.module_enabled`, `daily_player_return_limit`, `max_pending_per_player`, `player_cancellation_enabled`, `attachment_retention_days`; `max_attachment_size_bytes` default updated to 5 MB with non-overridable 10 MB / 16 MP security caps in `SECURITY_POLICY`).
- Added Phase 6 Prisma models (`CoinReturnRequest`, `CoinReturnStatusHistory`, `CoinReservation`, `TemporaryUploadSession`, `Attachment`, `Notification`), `CoinTransactionType.COIN_RETURN`, `CoinWallet.reservedBalance`, incremental SQL migration `20261207210000_phase6_coin_returns_attachments_notifications`, and PostgreSQL privilege script `prisma/privileges/phase6_roles_and_privileges.sql`.
- Extended centralized ledger (`coin-ledger.engine.ts`) and reconciliation (`coin-reconciliation.service.ts`) with atomic balance reservations (`caseno_apply_wallet_reservation_delta`), single-UPDATE reserved debit settlement (`caseno_settle_reserved_wallet_debit`), reservation balance integrity checks, and `RETURN_SETTLEMENT_MISMATCH` checks.
- Implemented Coin Return workflow (`apps/api/src/modules/coin-returns/`) supporting `PENDING -> APPROVED -> COMPLETED / REJECTED / CANCELLED / EXPIRED`, snapshotted approval policy (`MANUAL_APPROVAL` default vs `AUTOMATIC`), server-side lazy & bounded expiration, and strict hierarchy enforcement.
- Implemented Private Staged Attachment pipeline (`apps/api/src/modules/attachments/`) with `NoneStorageProvider` fail-closed (`503 STORAGE_UNCONFIGURED`), `SupabasePrivateStorageProvider`, pure-TS magic-byte & decompression-bomb validator, JPEG/PNG metadata stripping, scoped 120s signed read URLs, and bounded orphan cleanup.
- Implemented DB-backed In-App Notifications (`apps/api/src/modules/notifications/`) and mounted all Phase 6 routers (`/api/player/coin-returns/*`, `/api/admin/coin-returns/*`, `/api/super-admin/coin-returns/*`, `/api/attachments/*`, `/api/notifications/*`).
- Built Player Coin Returns pages (new request form, list, detail, cancellation, mobile image preview), Admin Coin Returns review queue & detail pages, Super Admin platform monitoring pages, Notification bell component across all role layouts, and updated `PlayerWalletPage`.
- Created `docs/COIN_RETURN_WORKFLOW.md`, `docs/ATTACHMENT_SECURITY.md`, `docs/NOTIFICATION_ARCHITECTURE.md`, and `pnpm verify:phase6`.

## [0.5.0] - 2026-12-07 (Phase 5 — Secure Virtual Coin Ledger & Transaction Engine)

### Added
- Activated `virtualCoinLedgerEnabled: true` and added Phase 5 `virtual_coin.*` settings (`module_enabled`, `max_demonstration_supply`, `max_issuance_per_operation`, `daily_super_admin_issuance_limit`, `daily_super_admin_allocation_limit`).
- Added Phase 5 Prisma models (`CoinWallet`, `CoinTransaction`, `CoinLedgerEntry`, `CoinIssuanceRecord`, `CoinReconciliationRun`, `CoinReconciliationIssue`), incremental SQL migration `20261207200000_phase5_virtual_coin_ledger`, PostgreSQL immutability & commit-time double-entry balance triggers, and `caseno_apply_wallet_delta` `SECURITY DEFINER` function.
- Created PostgreSQL least-privilege role setup script `prisma/privileges/phase5_roles_and_privileges.sql`.
- Implemented centralized virtual coin accounting engine (`apps/api/src/modules/coins/`): `Serializable` transaction isolation, deterministic UUID-sorted `FOR UPDATE` locking, canonical request-fingerprint idempotency, SHA-256 entry hash chain, supply & daily cap enforcement, compensating adjustments, and serverless reconciliation.
- Integrated automatic zero-balance wallet provisioning into Admin & Player creation (`admins.service.ts`, `admin-players.service.ts`) plus wallet backfill endpoint.
- Mounted `/api/super-admin/coins/*`, `/api/admin/coins/*`, and read-only `/api/player/wallet/*` endpoints.
- Built Super Admin Virtual Coins & Reconciliation pages, Admin Virtual Coins allocation page, and Player Lobby & read-only Wallet pages.
- Created `docs/COIN_LEDGER_ARCHITECTURE.md`, `docs/COIN_SECURITY_INVARIANTS.md`, `docs/DATABASE_PRIVILEGES.md`, `docs/COIN_RECONCILIATION.md`, and `pnpm verify:phase5`.

## [0.4.0] - 2026-12-07 (Phase 4 — Admin Panel & Player Management)

### Added
- Shared backend helpers in `apps/api/src/utils/account-helpers.ts` (reused by Super Admin and Admin modules).
- Phase 4 Admin DTOs (`@caseno/shared`) and `.strict()` Zod validation schemas (`@caseno/validation`) rejecting unknown or privileged fields.
- Strict Admin ownership & isolation service (`admin-ownership.service.ts`) enforcing `user_hierarchy` scoping with uniform `404` responses and `AUTHZ_VIOLATION` audit logging.
- Concurrency-safe Player creation (`admin-players.service.ts`) using PostgreSQL `SELECT ... FOR UPDATE` row-level locking on the parent Admin row to enforce `account.max_players_per_admin`, `account.creation_enabled`, `general.maintenance_mode`, and username length bounds.
- Complete `/api/admin/*` API endpoints (`dashboard`, scoped `players` CRUD/suspend/activate/reset-password/revoke-sessions/activity, `profile`, scoped `activity`, and read-only `settings`).
- Updated `AdminLayout` with collapsible sidebar, mobile drawer, breadcrumbs, and upcoming Phase 5–6 notices.
- Implemented all Admin frontend pages (`AdminDashboardPage`, `AdminPlayersPage`, `AdminCreatePlayerPage`, `AdminPlayerDetailPage`, `AdminActivityPage`, `AdminSettingsPage`, `AdminSecurityPage`, `AdminProfilePage`).
- Added `pnpm verify:phase4` (`apps/api/src/scripts/verify-phase4.ts`) and updated `docs/PENDING_VERIFICATION.md`.

## [0.3.0] - 2026-12-07 (Phase 3 — Complete Super Admin Management Panel)

### Added
- Created `docs/PENDING_CONFIGURATION.md` and `docs/PENDING_VERIFICATION.md` per deferred external-cloud development policy.
- Added `packages/config/src/settings-registry.ts` (`BUSINESS_SETTINGS_DEFINITIONS` / `BUSINESS_SETTINGS_MAP`) with typed, bounded schemas across General, Account, Virtual Coin, Return Request, Game, and Notification categories.
- Added Phase 3 DTOs and Zod schemas across `@caseno/shared` and `@caseno/validation`.
- Extended Prisma schema and added `20261207180000_phase3_super_admin/migration.sql` (`users` profile/suspension fields, `system_settings.version`, `system_setting_history`, `game_catalog`).
- Implemented effective hierarchy suspension enforcement (`PARENT_ADMIN_SUSPENDED`) in `auth.ts` and `auth.service.ts` without mutating individual Player `users.status`.
- Implemented `/api/super-admin/*` backend modules: dashboard aggregates, Admin lifecycle & temporary password generation, Global Player governance, versioned Business Settings with history & reset, Game Catalog CRUD/reorder (`isPlayable: false`), Audit Log query/detail, and Security Overview.
- Built full Super Admin React UI: collapsible sidebar + mobile drawer + breadcrumbs in `SuperAdminLayout`, Dashboard, Admin List/Create/Detail, Global Players List/Detail, Game Catalog, Platform Settings with history/reset, Audit Logs viewer, Security Overview, and Profile page.
- Added `pnpm verify:phase3` (`apps/api/src/scripts/verify-phase3.ts`).

## [0.2.0] - 2026-12-07 (Phase 2 — Secure Authentication, Authorization & User Hierarchy)

### Added
- Resolved `packageManager` (`pnpm@12.26.0`), `engines.node` (`24.x`), and `pnpm-workspace.yaml` (`allowBuilds`).
- Extended `@caseno/shared`, `@caseno/config`, and `@caseno/validation` with sanitized auth DTOs, `SECURITY_BOUNDS`, MFA/rate-limit policies, and Zod schemas.
- Added Phase 2 Prisma models (`mfa_recovery_codes`, `password_reset_tokens`, `rate_limit_buckets`), `users`/`sessions` security columns, and PostgreSQL triggers enforcing single primary `SUPER_ADMIN`, strict 3-tier hierarchy integrity, and append-only `audit_logs`.
- Implemented Argon2id password hashing (`@noble/hashes`), timing-safe dummy checks, HTTP-only database-backed sessions, session rotation, CSRF validation, PostgreSQL-backed serverless rate limiting, centralized append-only `audit.service.ts`, and `hierarchy.service.ts`.
- Implemented RBAC, ownership, hierarchy, active-account, password-change, and MFA authorization middlewares (`apps/api/src/middleware/auth.ts`).
- Implemented `/api/auth/*` endpoints including Super Admin TOTP MFA enrollment, verification, replay protection, and single-use recovery codes.
- Added explicit one-time Super Admin bootstrap CLI (`pnpm bootstrap:super-admin`).
- Implemented React login, MFA verification, MFA enrollment, password change, session management, unauthorized page, in-memory CSRF client handling, session-expiration watcher, and fail-closed `ProtectedRouteGuard` redirecting to role layouts.

## [0.1.0] - 2026-12-07 (Phase 1 — Project Foundation & Architecture)

### Added
- Initialized `pnpm` workspace monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/config`, `packages/validation`, `prisma/`).
- Configured TypeScript strict mode (`tsconfig.base.json`) across all packages and apps.
- Implemented centralized configuration in `@caseno/config` separating client-safe app/business/security defaults from server-only Zod-validated environment configuration.
- Created Prisma PostgreSQL schema and initial migration SQL (`roles`, `permissions`, `role_permissions`, `users`, `user_hierarchy`, `sessions`, `system_settings`, `audit_logs`) with Neon serverless compatibility.
- Built Express 5 serverless-compatible backend (`apps/api`) with `GET /api/health`, `GET /api/ready`, correlation IDs, Pino redacting logger, Helmet security headers, strict CORS allowlist, body size limits, Zod request validation, and production-safe error handling.
- Built React 19 + Vite 6 + Tailwind CSS v4 frontend (`apps/web`) with React Router, TanStack Query, Zustand store, centralized API client, light/dark `ThemeProvider`, `ErrorBoundary`, shared UI primitives, confirmation dialog, toast notifications, fail-closed `ProtectedRouteGuard`, and `SuperAdminLayout`, `AdminLayout`, and `PlayerLayout` foundations.
- Added Vercel single-project routing (`vercel.json` and `api/index.ts`).
- Created permanent engineering, security, architecture, database, configuration, API, and infrastructure documentation.
