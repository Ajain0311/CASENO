# ROUTE_INVENTORY.md — Complete Application Route Inventory (Phase 9)

Every discovered frontend route across `apps/web/src/app/App.tsx` is inventoried below (**47 production routes** + **1 development-only preview route**):

| # | Route | Component | Authorized Role | Loading Strategy (Phase 9) |
| --- | --- | --- | --- | --- |
| 1 | `/` | `LandingPage` | Public | Lazy route chunk |
| 2 | `/login` | `LoginPage` | Public | Lazy route chunk |
| 3 | `/unauthorized` | `UnauthorizedPage` | Authenticated / Public | Lazy route chunk |
| 4 | `/mfa-verify` | `MfaVerifyPage` | `SUPER_ADMIN` (pending MFA) | Lazy route chunk |
| 5 | `/mfa-enroll` | `MfaEnrollPage` | `SUPER_ADMIN` (pending/active) | Lazy route chunk + local `qrcode` |
| 6 | `/change-password` | `ChangePasswordPage` | Authenticated (`mustChangePassword` or active) | Lazy route chunk |
| 7 | `/sessions` | `SessionsPage` | Authenticated | Lazy route chunk |
| 8 | `/super-admin` | `SuperAdminLayout` + `SuperAdminDashboardPage` | `SUPER_ADMIN` | Lazy layout & page chunks |
| 9 | `/super-admin/admins` | `AdminListPage` | `SUPER_ADMIN` | Lazy page chunk |
| 10 | `/super-admin/admins/:id` | `AdminDetailPage` | `SUPER_ADMIN` | Lazy page chunk |
| 11 | `/super-admin/players` | `GlobalPlayersPage` | `SUPER_ADMIN` | Lazy page chunk |
| 12 | `/super-admin/players/:id` | `GlobalPlayerDetailPage` | `SUPER_ADMIN` | Lazy page chunk |
| 13 | `/super-admin/coins` | `SuperAdminCoinsPage` | `SUPER_ADMIN` | Lazy page chunk |
| 14 | `/super-admin/coins/reconciliation` | `SuperAdminReconciliationPage` | `SUPER_ADMIN` | Lazy page chunk |
| 15 | `/super-admin/coin-returns` | `SuperAdminCoinReturnsPage` | `SUPER_ADMIN` | Lazy page chunk |
| 16 | `/super-admin/coin-returns/:id` | `SuperAdminCoinReturnDetailPage` | `SUPER_ADMIN` | Lazy page chunk |
| 17 | `/super-admin/games` | `GameCatalogPage` | `SUPER_ADMIN` | Lazy page chunk |
| 18 | `/super-admin/settings` | `PlatformSettingsPage` | `SUPER_ADMIN` | Lazy page chunk |
| 19 | `/super-admin/audit-logs` | `AuditLogsPage` | `SUPER_ADMIN` | Lazy page chunk |
| 20 | `/super-admin/security` | `SecurityOverviewPage` | `SUPER_ADMIN` | Lazy page chunk |
| 21 | `/super-admin/profile` | `ProfilePage` | `SUPER_ADMIN` | Lazy page chunk |
| 22 | `/admin` | `AdminLayout` + `AdminDashboardPage` | `ADMIN` | Lazy layout & page chunks |
| 23 | `/admin/players` | `AdminPlayersPage` | `ADMIN` | Lazy page chunk |
| 24 | `/admin/players/new` | `AdminCreatePlayerPage` | `ADMIN` | Lazy page chunk |
| 25 | `/admin/players/:id` | `AdminPlayerDetailPage` | `ADMIN` | Lazy page chunk |
| 26 | `/admin/coins` | `AdminCoinsPage` | `ADMIN` | Lazy page chunk |
| 27 | `/admin/coin-returns` | `AdminCoinReturnsPage` | `ADMIN` | Lazy page chunk |
| 28 | `/admin/coin-returns/:id` | `AdminCoinReturnDetailPage` | `ADMIN` | Lazy page chunk |
| 29 | `/admin/game-activity` | `AdminGameActivityPage` | `ADMIN` | Lazy page chunk |
| 30 | `/admin/activity` | `AdminActivityPage` | `ADMIN` | Lazy page chunk |
| 31 | `/admin/settings` | `AdminSettingsPage` | `ADMIN` | Lazy page chunk |
| 32 | `/admin/security` | `AdminSecurityPage` | `ADMIN` | Lazy page chunk |
| 33 | `/admin/profile` | `AdminProfilePage` | `ADMIN` | Lazy page chunk |
| 34 | `/player` | `PlayerLayout` + `PlayerLobbyPage` | `PLAYER` | Lazy layout & page chunks |
| 35 | `/player/games` | `PlayerGamesPage` | `PLAYER` | Lazy page chunk |
| 36 | `/player/games/:id` | `PlayerGameDetailPage` | `PLAYER` | Lazy page + dynamic game engine chunk |
| 37 | `/player/favorites` | `PlayerFavoritesPage` | `PLAYER` | Lazy page chunk |
| 38 | `/player/game-history` | `PlayerGameHistoryPage` | `PLAYER` | Lazy page chunk |
| 39 | `/player/achievements` | `PlayerAchievementsPage` | `PLAYER` | Lazy page chunk |
| 40 | `/player/wallet` | `PlayerWalletPage` | `PLAYER` | Lazy page chunk |
| 41 | `/player/coin-returns` | `PlayerCoinReturnsPage` | `PLAYER` | Lazy page chunk |
| 42 | `/player/coin-returns/new` | `PlayerCoinReturnNewPage` | `PLAYER` | Lazy page chunk |
| 43 | `/player/coin-returns/:id` | `PlayerCoinReturnDetailPage` | `PLAYER` | Lazy page chunk |
| 44 | `/player/activity` | `PlayerActivityPage` | `PLAYER` | Lazy page chunk |
| 45 | `/player/notifications` | `PlayerNotificationsPage` | `PLAYER` | Lazy page chunk |
| 46 | `/player/profile` | `PlayerProfilePage` | `PLAYER` | Lazy page chunk |
| 47 | `/player/support` | `PlayerSupportPage` | `PLAYER` | Lazy page chunk |
| 48 | `*` | `NotFoundPage` | Any | Lazy route chunk |
| Dev | `/dev/games-sandbox` | `DevGamesSandboxPage` | Dev-only (`import.meta.env.DEV`) | Tree-shaken from production |
