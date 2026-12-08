# Player Website Architecture (Phase 7)

## 1. Customer-Facing Separation & Experience
The authenticated Player portal (`/player/*`) uses an independent gaming layout (`apps/web/src/layouts/PlayerLayout.tsx`) distinct from `/super-admin/*` and `/admin/*` management panels:
- **Desktop Layout**: Top navigation (`Home`, `Games`, `Favorites`, `Wallet`, `Returns`, `Activity`, `Support`), inline game search, toggleable category bar, live server-authoritative available virtual coin badge, `NotificationBell`, theme toggle, profile dropdown, and compact footer.
- **Mobile Layout**: Compact responsive header + 5-item accessible bottom navigation bar (`Home`, `Games`, `Wallet`, `Activity`, `Profile`) validated without horizontal overflow down to 320px screens.
- **Lazy Route Loading**: Newly added Player subpages load lazily through `React.lazy` + `Suspense` in `apps/web/src/app/App.tsx`.

## 2. Backend Integration & Ownership Boundaries
All `/api/player/*` routes (`apps/api/src/modules/player/player.routes.ts`) enforce `requireAuth`, `requireActiveAccount` (including `PARENT_ADMIN_SUSPENDED`), `requireRole('PLAYER')`, `requireMfaVerified`, `requirePasswordChanged`, CSRF on state-changing mutations, strict `.strict()` Zod schemas, and rate limiting.
- **Wallet & Coin Returns**: Directly reuses Phase 5 double-entry read-only queries (`GET /api/player/wallet*`) and Phase 6 return endpoints (`GET/POST /api/player/coin-returns*`) without creating duplicate accounting logic.
- **Favorites & Preferences**: Persisted in PostgreSQL (`player_game_favorites` with unique `[player_user_id, game_id]`, `player_preferences`), with TanStack Query optimistic updates rolling back automatically on backend rejection.
- **Support & Public Config**: `GET /api/public-config` returns only non-sensitive branding, default themes, and public enabled categories (never exposing private settings, users, wallets, or game configurations).
