# API Reference (Phase 1 & Phase 2)

## Response Envelope Conventions

Every endpoint returns a consistent JSON envelope with correlation metadata (`meta.requestId`, `meta.timestamp`).

State-changing authenticated endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid `HttpOnly` `caseno_sid` cookie AND matching `X-CSRF-Token` header.

## System Endpoints (Phase 1)

- `GET /api/health` — Liveness probe (`200 OK`).
- `GET /api/ready` — Readiness probe (`200 OK` when PostgreSQL responds to `SELECT 1`; `503` when `DATABASE_URL` is unconfigured or unreachable).

## Authentication & MFA Endpoints (Phase 2)

### `POST /api/auth/login`
Authenticates via `{ username, password }`. Rate-limited per IP and username. Sets `HttpOnly` `caseno_sid` cookie and returns `{ user, session, csrfToken }`.

### `POST /api/auth/logout`
Requires `requireAuth` + CSRF. Revokes the current database session, clears `caseno_sid`, and writes `AUTH_LOGOUT` audit log.

### `GET /api/auth/me`
Requires `requireAuth`. Returns sanitized `{ user, session, permissions, csrfToken }`. Never leaks `passwordHash`, `tokenHash`, or MFA secrets.

### `POST /api/auth/change-password`
Requires `requireAuth`, `requireActiveAccount`, `requireMfaVerified`, and CSRF. Validates `{ currentPassword, newPassword }` against `passwordPolicySchema`, updates Argon2id hash, revokes all prior sessions, rotates current session cookie, and returns fresh `csrfToken`.

### `GET /api/auth/sessions`
Requires `requireAuth`, `requireActiveAccount`, `requireMfaVerified`, `requirePasswordChanged`. Lists active non-revoked sessions owned by the current user (`{ sessions }`).

### `DELETE /api/auth/sessions/:sessionId`
Requires `requireAuth`, `requireActiveAccount`, `requireMfaVerified`, `requirePasswordChanged`, CSRF, and `requireResourceOwnership`. Revokes the specified session immediately.

### `POST /api/auth/mfa/enroll/start`
`SUPER_ADMIN` only (`requireAuth`, `requireActiveAccount`, `requireRole('SUPER_ADMIN')`, `requirePasswordChanged`, CSRF). Generates encrypted pending TOTP secret and returns `{ issuer, accountName, secretBase32, otpauthUri }`.

### `POST /api/auth/mfa/enroll/confirm`
`SUPER_ADMIN` only. Validates `{ code }` (6-digit TOTP), activates MFA, stores 8 hashed one-time recovery codes, rotates session cookie with `mfaVerified = true`, and returns `{ mfaEnabled: true, recoveryCodes, csrfToken }`.

### `POST /api/auth/mfa/verify`
`SUPER_ADMIN` only (`requireAuth`, `requireActiveAccount`, `requireRole('SUPER_ADMIN')`, CSRF). Rate-limited. Verifies 6-digit TOTP (with replay-step protection) or single-use recovery code, rotates session cookie with `mfaVerified = true`, and returns `{ user, session, csrfToken }`.

### `POST /api/auth/password-reset/confirm`
Rate-limited. Consumes an admin-issued `{ token, newPassword }` reset token, updates Argon2id hash, and revokes all active sessions.

---

## Super Admin Endpoints (Phase 3)

All `/api/super-admin/*` endpoints enforce:
`requireAuth` → `requireActiveAccount` → `requireRole('SUPER_ADMIN')` → `requireMfaVerified` → `requirePasswordChanged`, plus CSRF validation and PostgreSQL-backed rate limiting on state-changing requests.

### Dashboard & Security
- `GET /api/super-admin/dashboard` — Aggregate Admin/Player counts, recent accounts, recent audit logs, security alerts, maintenance/config status, and Phase 5 virtual coin placeholder.
- `GET /api/super-admin/security` — Super Admin account info, active sessions, recent login/failed login audit events, lockout policy, and read-only `SECURITY_POLICY` summary.

### Admin Management
- `GET /api/super-admin/admins` — Paginated, searchable, filterable, sortable Admin list with Player counts.
- `POST /api/super-admin/admins` — Atomically creates Admin + `SUPER_ADMIN → ADMIN` hierarchy link; optional generated temporary password returned once (`mustChangePassword: true`).
- `GET /api/super-admin/admins/:id` — Admin details, assigned Players, active session count, recent audit logs, and Phase 5 wallet notice.
- `PATCH /api/super-admin/admins/:id/profile` — Updates permitted profile fields (`displayName`, `email`, `mobileNumber`, `adminNotes`) only.
- `POST /api/super-admin/admins/:id/suspend` — Suspends Admin with reason, revokes all Admin sessions, and applies effective restriction on assigned Players without mutating Player statuses.
- `POST /api/super-admin/admins/:id/activate` — Reactivates Admin (does not reactivate individually suspended Players).
- `POST /api/super-admin/admins/:id/reset-password` — Issues temporary password (`mustChangePassword: true`) and revokes all Admin sessions.
- `POST /api/super-admin/admins/:id/revoke-sessions` — Revokes all active sessions for the Admin.

### Global Player Management
- `GET /api/super-admin/players` — Paginated global Player directory across all Admins with `effectiveStatus` and `parentAdminId` filter.
- `GET /api/super-admin/players/:id` — Player detail, verified parent Admin, active sessions, and audit history.
- `POST /api/super-admin/players/:id/suspend` — Suspends Player with reason and revokes active sessions.
- `POST /api/super-admin/players/:id/activate` — Reactivates Player account.
- `POST /api/super-admin/players/:id/revoke-sessions` — Revokes active sessions for the Player.

### Centralized Business Settings
- `GET /api/super-admin/settings` — Lists all registered settings merged with persisted DB overrides and version numbers.
- `GET /api/super-admin/settings/:key/history` — Returns `system_setting_history` audit trail for a setting key.
- `PATCH /api/super-admin/settings/:key` — Validates against `BUSINESS_SETTINGS_MAP`, checks `expectedVersion`, updates value, records history & audit log.
- `POST /api/super-admin/settings/:key/reset` — Restores documented default and records history & audit log.

### Game Catalog Foundation
- `GET /api/super-admin/games` — Lists catalog entries ordered by `displayOrder`.
- `POST /api/super-admin/games` — Creates game catalog entry (`isPlayable` locked `false` until Phase 8).
- `PATCH /api/super-admin/games/reorder` — Atomically updates `displayOrder` for all catalog items.
- `PATCH /api/super-admin/games/:id` — Updates metadata/difficulties/config and increments `configVersion`.
- `POST /api/super-admin/games/:id/enable` / `POST /api/super-admin/games/:id/disable` — Toggles catalog availability.

### Audit Logs
- `GET /api/super-admin/audit-logs` — Paginated read-only audit query (actor, action, target, date range, `requestId`).
- `GET /api/super-admin/audit-logs/:id` — Detailed sanitized audit log record.

---

## Admin Endpoints (Phase 4)

All `/api/admin/*` endpoints enforce:
`requireAuth` → `requireActiveAccount` → `requireRole('ADMIN')` → `requireMfaVerified` → `requirePasswordChanged`, plus CSRF validation, `.strict()` Zod schemas (rejecting unknown/unauthorized fields), PostgreSQL-backed rate limiting on writes (`admin_write:<userId>`), and strict `user_hierarchy` (`parentUserId = actor.userId`, `hierarchyDepth = 2`) ownership verification returning uniform `404` on nonexistent or cross-Admin Player IDs.

- `GET /api/admin/dashboard` — Scoped Player counts, remaining capacity, recent Players, scoped Player/security activity, Admin & parent Super Admin info, maintenance status, and Phase 5–6 virtual coin boundaries.
- `GET /api/admin/players` — Server-side paginated, searchable, filterable (`status`, `effectiveStatus`, dates), sortable Player list scoped strictly to the authenticated Admin.
- `POST /api/admin/players` — Concurrency-safe (`SELECT ... FOR UPDATE` on Admin row) Player creation enforcing `account.max_players_per_admin`, `account.creation_enabled`, `general.maintenance_mode`, username length bounds, Argon2id hashing, `mustChangePassword: true`, atomic `UserHierarchy` creation, and `PLAYER_CREATED` audit log.
- `GET /api/admin/players/:id` — Owned Player detail with `effectiveStatus`, active session count, audit history, and Phase 5/8 placeholders.
- `PATCH /api/admin/players/:id/profile` — Updates permitted Player profile fields (`displayName`, `email`, `mobileNumber`, `adminNotes`).
- `POST /api/admin/players/:id/suspend` — Suspends owned Player with reason and revokes active Player sessions.
- `POST /api/admin/players/:id/activate` — Reactivates owned Player.
- `POST /api/admin/players/:id/reset-password` — Issues temporary password (`mustChangePassword: true`), revokes all active Player sessions, and logs `PLAYER_PASSWORD_RESET`.
- `POST /api/admin/players/:id/revoke-sessions` — Revokes all active sessions for owned Player.
- `GET /api/admin/players/:id/activity` — Paginated audit activity scoped to owned Player.
- `GET /api/admin/profile` / `PATCH /api/admin/profile` — View and edit permitted Admin own profile fields (`displayName`, `email`, `mobileNumber`).
- `GET /api/admin/activity` — Paginated read-only activity & security history scoped strictly to the Admin and their owned Players.
- `GET /api/admin/settings` — Read-only effective business settings (`account.*`, `general.maintenance_mode`, `virtual_coin.*`, `return_request.*`).

---

## Virtual Coin Ledger Endpoints (Phase 5)

All integer coin balances and amounts are serialized as decimal strings (`BIGINT`). Generic balance-overwrite endpoints (`PATCH /wallet/balance`, `PUT /wallet/set-balance`, `POST /wallet/arbitrary-credit`) do not exist.

### Super Admin Coins (`/api/super-admin/coins/*`)
- `GET /api/super-admin/coins/overview` — Platform supply, treasury balance, distributed totals, latest reconciliation, and accounting alerts.
- `GET /api/super-admin/coins/wallets` — Paginated wallet overview (`TREASURY`, `ISSUANCE_CONTRA`, `ADMIN`, `PLAYER`).
- `POST /api/super-admin/coins/wallets/backfill` — Idempotently provisions zero-balance wallets for pre-Phase-5 accounts.
- `GET /api/super-admin/coins/issuances` — Paginated treasury issuance history.
- `POST /api/super-admin/coins/issue` — Restricted demonstration coin issuance (`ISSUANCE_CONTRA -> TREASURY`) requiring `amount`, `reason`, and `idempotencyKey`.
- `POST /api/super-admin/coins/allocate` — Allocates from `TREASURY` to an active `ADMIN` (`idempotencyKey` required).
- `GET /api/super-admin/coins/transactions` & `GET /api/super-admin/coins/transactions/:id` — Transaction history and balanced double-entry detail.
- `POST /api/super-admin/coins/compensating-adjustments` — Posts a balanced reverse double-entry referencing `originalTransactionId` and `reason`.
- `GET /api/super-admin/coins/reconciliation/runs` & `POST /api/super-admin/coins/reconciliation/run` — Lists and executes ledger reconciliation runs.

### Admin Coins (`/api/admin/coins/*`)
- `GET /api/admin/coins/overview` — Own wallet balance, daily allocation cap & usage, and assigned Players total (never exposes treasury or other Admins).
- `GET /api/admin/coins/wallets` — Paginated wallets of assigned Players only.
- `POST /api/admin/coins/allocate` — Allocates from Admin's own wallet to an active owned Player (`idempotencyKey` required).
- `GET /api/admin/coins/transactions` & `GET /api/admin/coins/transactions/:id` — Scoped transaction history and detail (never leaks treasury issuances or other Admin networks).

### Player Read-Only Wallet (`/api/player/wallet/*`)
- `GET /api/player/wallet` — Read-only posted, reserved, and available virtual coin balance, verified parent Admin summary, and non-monetary notice.
- `GET /api/player/wallet/transactions` & `GET /api/player/wallet/transactions/:id` — Read-only own transaction history and ledger detail.

---

## Coin Return, Attachment & Notification Endpoints (Phase 6)

All Phase 6 endpoints enforce authentication, active account status (including `PARENT_ADMIN_SUSPENDED`), MFA verification, mandatory password change completion, CSRF on state-changing routes, strict `.strict()` Zod validation, rate limiting, and backend resource ownership.

### Player Coin Returns (`/api/player/coin-returns/*`)
- `GET /api/player/coin-returns/overview` — Available vs reserved balance, verified parent Admin, snapshotted policy limits, and remaining daily quota.
- `GET /api/player/coin-returns` — Server-side paginated own coin return history (filterable by `status`, `search`, dates).
- `POST /api/player/coin-returns` — Submits a coin return (`amount`, optional `remarks`, optional staged `attachmentId`, required `idempotencyKey`); creates a `PENDING` request with atomic reservation in manual mode OR settles atomically via ledger in automatic mode.
- `GET /api/player/coin-returns/:id` — Own request detail with lifecycle timeline (`CoinReturnStatusHistory`), reservation info, attachment metadata, and settlement transaction reference.
- `POST /api/player/coin-returns/:id/cancel` — Cancels own `PENDING` request (if allowed by current & snapshotted policy) and releases its reservation once.

### Admin Coin Returns (`/api/admin/coin-returns/*`)
- `GET /api/admin/coin-returns/overview` — Assigned Player queue counts and Admin wallet balance.
- `GET /api/admin/coin-returns` — Paginated assigned Player coin return requests (search, status, date filters; strict `user_hierarchy` scoping).
- `GET /api/admin/coin-returns/:id` — Assigned Player request detail (uniform `404` + `AUTHZ_VIOLATION` audit log for other Admins' requests).
- `POST /api/admin/coin-returns/:id/approve` — Atomically approves pending request, debits Player posted & reserved balances, credits Admin wallet, consumes reservation, records double-entry ledger rows, and updates status in one `Serializable` transaction (`idempotencyKey` required).
- `POST /api/admin/coin-returns/:id/reject` — Rejects pending request with mandatory `reason` and releases reservation back to Player's available balance once.

### Super Admin Coin Returns (`/api/super-admin/coin-returns/*`)
- `GET /api/super-admin/coin-returns/overview` — Platform-wide request status counts (monitoring only; no unrestricted balance/approval overrides).
- `GET /api/super-admin/coin-returns` — Platform-wide search and filtering across Admin, Player, status, dates, request reference, and transaction reference.
- `GET /api/super-admin/coin-returns/:id` — Full audit inspection view (timeline + authorized attachment access).
- `POST /api/super-admin/coin-returns/maintenance/cleanup` — Bounded serverless sweep expiring overdue `PENDING` requests and purging expired unclaimed temporary uploads.

### Private Staged Attachments (`/api/attachments/*`)
- `POST /api/attachments/upload-intent` — Authorizes a staged direct upload session (JPEG/PNG/WebP, 5 MB default / 10 MB hard ceiling, SHA-256 checksum & dimensions); returns `503 STORAGE_UNCONFIGURED` when storage is unprovisioned.
- `POST /api/attachments/complete-upload` — Verifies uploaded bytes in private storage (magic bytes, dimensions, max pixel bomb bound), strips EXIF/text metadata chunks, and stages `Attachment`.
- `GET /api/attachments/:id/access` — Authorizes owning `PLAYER`, parent `ADMIN`, or `SUPER_ADMIN` and returns a 120-second signed private read URL (cross-Admin access returns `404` + `AUTHZ_VIOLATION`).
- `DELETE /api/attachments/:id/unclaimed` — Discards a Player's unlinked `STAGED` attachment before request submission.

### In-App Notifications (`/api/notifications/*`)
- `GET /api/notifications` — Paginated user-scoped notifications (`unreadOnly` filter).
- `GET /api/notifications/unread-count` — Fast unread badge count.
- `POST /api/notifications/:id/read` — Marks single owned notification read.
- `POST /api/notifications/read-all` — Marks all caller notifications read.

---

## Player Website, Lobby, Favorites & Public Config Endpoints (Phase 7)

### Public Non-Sensitive Overview
- `GET /api/public-config` — Returns public branding (`platformName`, `platformDescription`, `brandingNotice`, `platformLogoRef`, `defaultTheme`, `playerDefaultTheme`, `maintenanceMode`) and enabled public categories without requiring DB connectivity (falls back cleanly to `APP_CONFIG` defaults). Never exposes private settings, users, or wallets.

### Player Website Endpoints (`/api/player/*`)
All endpoints enforce `requireAuth`, `requireActiveAccount`, `requireRole('PLAYER')`, `requireMfaVerified`, `requirePasswordChanged`, CSRF on mutations, strict `.strict()` Zod validation, and rate limiting:
- `GET /api/player/home` — Consolidated Player Home view (branding, preferences, wallet available/reserved balances, unread notification count, active announcements, categories, featured/new/favorite games, home section visibility).
- `GET /api/player/game-categories` — Enabled categories ordered by `displayOrder` with enabled game counts.
- `GET /api/player/games` — Server-paginated, searchable, filterable (`category`, `difficulty`, `availability`, `featuredOnly`), sortable game catalog (enabled titles only, `isPlayable: false`).
- `GET /api/player/games/:id` — Single enabled game detail by UUID or slug with category details, instructions, accessibility info, and fairness notice.
- `GET /api/player/favorites` — Paginated favorite enabled games owned by authenticated Player.
- `POST /api/player/favorites/:gameId` & `DELETE /api/player/favorites/:gameId` — Duplicate-safe Player favorite management.
- `GET /api/player/profile` & `PATCH /api/player/profile` — View profile/parent Admin/preferences; edit only permitted fields (`displayName`, `email`, `mobileNumber`, `themePreference`, `language`, `reducedMotion`).
- `GET /api/player/activity` — Unified paginated Player activity timeline across security audits, wallet transactions, coin returns, and notifications.
- `GET /api/player/announcements` — Active, scheduled platform announcements.
- `GET /api/player/support` — Configured support contact details, non-monetary FAQs, coin return guide, and security guidance.

### Super Admin Catalog Extensions (`/api/super-admin/*`)
- `GET/POST /api/super-admin/game-categories`, `PATCH /api/super-admin/game-categories/reorder`, `PATCH /api/super-admin/game-categories/:id`
- `GET/POST /api/super-admin/announcements`, `PATCH/DELETE /api/super-admin/announcements/:id`

---

## Reusable Free-Play Gaming Engine Endpoints (Phase 8)

All Phase 8 endpoints remain strictly non-monetary and never create wallet, ledger, or coin reservation mutations:

### Player Game Sessions, History & Achievements (`/api/player/*`)
- `POST /api/player/games/:id/sessions` — Validates authenticated active Player, maintenance/lobby/engine flags, difficulty, active session limit (`max_active_sessions_per_player`), and `idempotencyKey`; creates `GameSession` with server `initSeed` and snapshotted `GameConfigurationVersion`.
- `GET /api/player/game-sessions/:id` — Returns owned `GameSession` (`404` + `AUTHZ_VIOLATION` on cross-Player attempts) with lazy expiration enforcement.
- `POST /api/player/game-sessions/:id/pause` & `/resume` & `/abandon` — Enforces explicit lifecycle transitions (`ACTIVE <-> PAUSED`, `-> ABANDONED`).
- `POST /api/player/game-sessions/:id/complete` — Locks `GameSession` (`FOR UPDATE`), verifies engine/config version match and expiration window, validates payload against strict per-game Zod schema + `validateAndScoreSession(...)` (`VERIFIED` deterministic replay vs `CLIENT_REPORTED` bounded arcade check vs `REJECTED`), records append-only `GameResult`, updates `PlayerGameStats`, and unlocks non-monetary `PlayerAchievement` rows.
- `GET /api/player/game-history` — Server-paginated own sessions/results (`gameId`, `status`, `dateFrom`, `dateTo` filters).
- `GET /api/player/game-stats` — Per-game aggregates and personal bests.
- `GET /api/player/achievements` — Non-monetary progression overview & unlocked achievements.

### Admin Read-Only Scoped Game Activity (`/api/admin/*`)
- `GET /api/admin/game-activity` — Read-only aggregate and recent sessions scoped to calling Admin's `user_hierarchy` Players.
- `GET /api/admin/players/:id/game-history` — Paginated read-only game history for an owned Player (`404` + `AUTHZ_VIOLATION` cross-Admin).

### Super Admin Engine Management (`/api/super-admin/*`)
- `POST /api/super-admin/games/initialize-catalog` — Idempotently seeds missing entries for the 6 registered engines without overwriting modified records.
- `GET /api/super-admin/games/:id/statistics` — Live session status counts and validation failure metrics.
- `GET /api/super-admin/games/:id/configuration` & `PATCH /api/super-admin/games/:id/configuration` — Inspect version history/presets and save strict Zod-validated parameters incrementing `configVersion`.

---

## Phase 9 Payload & Route Notes

Phase 9 introduced zero breaking API contract changes. Existing list endpoints in `admin-dashboard`, `audit-query`, `super-admin/dashboard`, and `player.service` now omit unused `metadata`/`userAgent` payloads from `audit_logs` list projections, push standard pagination cleanly to PostgreSQL, and parallelize independent aggregates cleanly via `Promise.all`. Full route inventory lives in [ROUTE_INVENTORY.md](file:///D:/Projects/CASENO/docs/ROUTE_INVENTORY.md).
