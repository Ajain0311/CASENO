# CASENO Performance Report (Phase 9)

## 1. Bundle & Code-Splitting Optimization (`apps/web`)
Before Phase 9 (Phase 8 baseline build), the entire SPA, all three role workspaces, forms, UI primitives, and router compiled into a single oversized entry chunk triggering Vite's >500 kB chunk warning.

### Measured Production Build Comparison (`vite build`)
| Metric | Phase 8 Baseline (`task-1227`) | Phase 9 Post-Optimization (`task-1567`) |
| --- | --- | --- |
| Primary App Entry JS | `866.76 kB` (`226.65 kB` gzip) | `47.53 kB` (`12.98 kB` gzip) + `18.11 kB` (`4.47 kB` gzip) |
| Vite >500 kB Chunk Warnings | 1 (`index-*.js`) | **0 warnings** (`chunkSizeWarningLimit` kept at default `500 kB`) |
| Shared Vendor Chunks | Bundled in entry | `vendor-react`: `264.24 kB` (`83.95 kB` gzip)<br>`vendor-ui`: `111.93 kB` (`32.36 kB` gzip)<br>`vendor-forms`: `94.87 kB` (`26.73 kB` gzip)<br>`vendor-query`: `41.82 kB` (`12.48 kB` gzip) |
| CSS Bundle | `49.76 kB` (`9.19 kB` gzip) | `52.16 kB` (`9.59 kB` gzip) |
| Entry HTML | Measured in Phase 8 | `1.65 kB` (`0.79 kB` gzip) |
| Vite Build Time | — | `6.44s` (`1897` modules transformed) |

### Role Layouts & Lazy Page Chunks (`apps/web/src/app/App.tsx`)
All **48 routes** (47 production routes + dev-only `/dev/games-sandbox` tree-shaken in production builds) and all 3 role layouts (`SuperAdminLayout`, `AdminLayout`, `PlayerLayout`) now use `React.lazy` paired with route-level `<ErrorBoundary>` and `<Suspense>`:
- `SuperAdminLayout`: `6.09 kB` (`2.13 kB` gzip)
- `AdminLayout`: `5.89 kB` (`2.09 kB` gzip)
- `PlayerLayout`: `11.89 kB` (`3.19 kB` gzip)
- Public entry views: `LandingPage`: `6.72 kB` (`2.29 kB` gzip), `LoginPage`: `3.77 kB` (`1.55 kB` gzip)
- `MfaEnrollPage` (includes local client-side `qrcode` QR generator, loaded strictly for enrolling Super Admins): `31.09 kB` (`12.13 kB` gzip)
- Individual lazy free-play game components: `TicTacToeGame` (`3.54 kB`), `MemoryMatchGame` (`4.77 kB`), `Puzzle2048Game` (`5.04 kB`), `BrickBreakerGame` (`5.49 kB`), `SnakeGame` (`6.68 kB`), `SolitaireGame` (`8.57 kB`)

### Package Dependency Hygiene
- Audited `apps/web/package.json`: removed unused direct `"zod"` dependency; added MIT-licensed `qrcode@1.5.4` + `@types/qrcode@1.5.6` for privacy-preserving offline TOTP QR rendering (`17` total dependencies: `14` external + `3` workspace packages).
- Audited `apps/api/package.json`: minimal serverless runtime dependencies (`11` total dependencies: `8` external + `3` workspace packages).

## 2. TanStack Query, Network Polling & Cache Isolation (`apps/web`)
- Updated [`QueryProvider.tsx`](file:///D:/Projects/CASENO/apps/web/src/components/providers/QueryProvider.tsx) defaults: `staleTime: 30_000`, `gcTime: 300_000`, `refetchOnWindowFocus: false`, `retry: 1` (preventing unnecessary `/api/*` bursts on focus switching).
- Updated [`useNotifications.ts`](file:///D:/Projects/CASENO/apps/web/src/hooks/useNotifications.ts): unread badge polling runs at `staleTime: 30_000`, `refetchInterval: 60_000`, and `refetchIntervalInBackground: false` so background tabs do not wake serverless PostgreSQL.
- Updated [`useAuth.ts`](file:///D:/Projects/CASENO/apps/web/src/hooks/useAuth.ts) and `SessionExpirationListener` ([`App.tsx`](file:///D:/Projects/CASENO/apps/web/src/app/App.tsx)): invoke `queryClient.clear()` on logout, current session revocation, and session expiration for strict cross-account cache isolation.

## 3. Backend Prisma & Serverless Latency Optimizations (`apps/api`)
- **Batch Wallet Backfill ([`coin-wallet.service.ts`](file:///D:/Projects/CASENO/apps/api/src/modules/coins/coin-wallet.service.ts))**: Replaced N+1 loop in `backfillMissingUserWallets` with batched `prisma.coinWallet.createMany({ skipDuplicates: true })`.
- **Policy Snapshot Deduplication ([`coin-operations.service.ts`](file:///D:/Projects/CASENO/apps/api/src/modules/coins/coin-operations.service.ts))**: Reused already-loaded `policySnapshot` in `assertCoinMutationsAllowed`.
- **Return Expiration Batching ([`coin-return-expiration.service.ts`](file:///D:/Projects/CASENO/apps/api/src/modules/coin-returns/coin-return-expiration.service.ts), [`notifications.service.ts`](file:///D:/Projects/CASENO/apps/api/src/modules/notifications/notifications.service.ts))**: Hoisted return notification policy lookup outside the per-request transaction loop.
- **Audit Log Projection & Parallelism**: Added shared [`AUDIT_LOG_ITEM_SELECT`](file:///D:/Projects/CASENO/apps/api/src/utils/account-helpers.ts) (omitting unused `metadata` JSONB and `userAgent` columns on list endpoints) across `audit-query.service.ts`, `super-admin/dashboard.service.ts`, and `admin-dashboard.service.ts`, parallelized `getAdminDashboard` settings lookup and `getSuperAdminGameConfiguration` queries via `Promise.all`, and pushed standard `listPlayerGames` pagination/count queries to PostgreSQL when no difficulty filter is active.

## 4. Database Latency Verification Note
Static compilation, bundle verification, and endpoint schema validation passed cleanly. Live PostgreSQL query latency profiling (`EXPLAIN ANALYZE`) remains tracked in [`PENDING_VERIFICATION.md`](file:///D:/Projects/CASENO/docs/PENDING_VERIFICATION.md) until Neon PostgreSQL is connected.
