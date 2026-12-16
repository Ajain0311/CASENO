# Pending Verification (Database-Dependent & Deferred Checks)

All TypeScript compilation, static builds, bundle secret-leakage checks, cryptographic unit checks, and fail-closed unconfigured-DB checks have been executed locally. The checks below **require a live PostgreSQL database** (and/or live cloud deployment) and remain **unverified** until `DATABASE_URL` and `DIRECT_DATABASE_URL` are provisioned.

## 1. Phase 1 & Phase 2 Database-Dependent Checks
- [ ] Apply migrations `20261207000000_phase1_foundation`, `20261207120000_phase2_auth_mfa_hierarchy`, and `20261207180000_phase3_super_admin` via `pnpm db:migrate:deploy`.
- [ ] Verify `GET /api/ready` returns HTTP `200` (`status: "ready"`) against Neon PostgreSQL.
- [ ] Run `pnpm bootstrap:super-admin` and verify single `SUPER_ADMIN` creation + `SUPER_ADMIN_BOOTSTRAPPED` audit entry + duplicate Super Admin rejection (including concurrent execution).
- [ ] Verify `POST /api/auth/login` (valid password, `HttpOnly` cookie, timing-safe invalid password rejection, lockout after 5 failures).
- [ ] Verify `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:sessionId`, and `POST /api/auth/change-password` (including session rotation & CSRF enforcement).
- [ ] Verify `SUPER_ADMIN` TOTP MFA enrollment, confirmation, recovery code single-use consumption, replay step rejection (`mfa_last_used_step`), and production mandatory MFA enforcement.
- [ ] Verify PostgreSQL triggers: `trg_enforce_single_super_admin`, `trg_enforce_user_hierarchy_integrity`, and `trg_prevent_audit_log_update_delete`.

## 2. Phase 3 Database-Dependent Checks (Super Admin Panel)
- [ ] Verify `GET /api/super-admin/dashboard` aggregate counts, recent accounts, security alerts, and maintenance mode indicator.
- [ ] Verify Admin lifecycle (`POST /api/super-admin/admins`, `GET /api/super-admin/admins`, `GET /api/super-admin/admins/:id`, `PATCH /api/super-admin/admins/:id/profile`, `POST /api/super-admin/admins/:id/reset-password`, `POST /api/super-admin/admins/:id/revoke-sessions`).
- [ ] Verify Admin suspension (`POST /api/super-admin/admins/:id/suspend`) immediately revokes Admin sessions and restricts assigned Players (`403 PARENT_ADMIN_SUSPENDED`) without mutating individual Player `users.status`.
- [ ] Verify Admin reactivation (`POST /api/super-admin/admins/:id/activate`) does **not** automatically reactivate individually suspended Players.
- [ ] Verify Global Player management (`GET /api/super-admin/players`, `GET /api/super-admin/players/:id`, suspend/activate/revoke-sessions).
- [ ] Verify Business Settings CRUD (`GET /api/super-admin/settings`, `PATCH /api/super-admin/settings/:key` with optimistic `expectedVersion` conflict check, `POST /api/super-admin/settings/:key/reset`, `GET /api/super-admin/settings/:key/history`).
- [ ] Verify Game Catalog CRUD, enable/disable, display reordering, `configVersion` increments, and `isPlayable === false` invariant.
- [ ] Verify Audit Log filtering (`GET /api/super-admin/audit-logs`, `GET /api/super-admin/audit-logs/:id`) and `GET /api/super-admin/security`.
- [ ] Verify wrong-role (`ADMIN`/`PLAYER`) rejection (`403`) and unauthenticated rejection (`401`/`503`) across all `/api/super-admin/*` routes against live DB.

## 3. Phase 4 Database-Dependent Checks (Admin Panel & Cross-Admin Isolation)
- [ ] Verify Admin A cannot view Admin B's Players (`GET /api/admin/players`, `GET /api/admin/players/:id` → uniform `404` + `AUTHZ_VIOLATION` audit).
- [ ] Verify Admin A cannot modify Admin B's Players (`PATCH /api/admin/players/:id/profile`, `suspend`, `activate` → uniform `404`).
- [ ] Verify Admin A cannot reset Admin B's Player passwords (`POST /api/admin/players/:id/reset-password` → uniform `404`).
- [ ] Verify Admin A cannot revoke Admin B's Player sessions (`POST /api/admin/players/:id/revoke-sessions` → uniform `404`).
- [ ] Verify Admin A cannot access Admin B's audit history (`GET /api/admin/players/:id/activity`, `GET /api/admin/activity`).
- [ ] Verify concurrent Player creation (`POST /api/admin/players`) under row-level locking (`SELECT ... FOR UPDATE`) cannot exceed `account.max_players_per_admin`.
- [ ] Verify parent Admin suspension restricts Player access (`403 PARENT_ADMIN_SUSPENDED`) without mutating individual Player `users.status`.
- [ ] Verify Player suspension revokes existing Player sessions and blocks new logins.
- [ ] Verify Player password reset revokes active Player sessions and forces `mustChangePassword` on next login.
- [ ] Verify unauthorized `role`, `parentUserId`, `status`, or unknown fields in Admin/Player request bodies are rejected (`400 VALIDATION_ERROR`).
- [ ] Verify `GET /api/admin/dashboard`, `GET/PATCH /api/admin/profile`, `GET /api/admin/settings`, and `/api/super-admin/*` role isolation (`403` for `ADMIN` / `PLAYER`).

## 4. Phase 5 Database-Dependent Security Verification (Mandatory Before Public Deploy)
- [ ] Unauthorized wallet mutation attempts (missing auth, wrong role, forged fields rejected).
- [ ] Cross-Admin wallet access (Admin A cannot view or allocate to Admin B's Players or view Admin B's transactions).
- [ ] Negative amount rejection (`-10` rejected at Zod, service, and PostgreSQL `CHECK` layers).
- [ ] Fractional amount rejection (`10.5` rejected).
- [ ] Integer overflow rejection (`> 9000000000000000000` rejected).
- [ ] Insufficient balance rejection (`422 INSUFFICIENT_BALANCE` when source wallet lacks funds).
- [ ] Concurrent allocation requests (parallel allocations from same wallet serialized without negative balance or lost updates).
- [ ] Concurrent duplicate requests (parallel identical requests with same `idempotencyKey` produce exactly one transaction).
- [ ] Idempotency payload mismatch (reusing `idempotencyKey` with different amount/recipient fails with `409 IDEMPOTENCY_PAYLOAD_MISMATCH` and logs `COIN_DUPLICATE_CONFLICT`).
- [ ] Atomic rollback after simulated failures (no partial wallet updates or orphaned ledger entries).
- [ ] Ledger debit and credit equality (verified by `trg_verify_completed_coin_transaction_balanced` and reconciliation).
- [ ] Unauthorized direct SQL balance modification using `caseno_runtime` credentials rejected by PostgreSQL permissions.
- [ ] Unauthorized ledger `UPDATE` and `DELETE` rejected by `trg_prevent_coin_ledger_entry_mutation` / `trg_prevent_coin_transaction_mutation` / `trg_prevent_coin_issuance_mutation` and role privileges.
- [ ] Suspended account transaction rejection (both suspended Admin and suspended Player allocations fail).
- [ ] Parent suspension enforcement (Players under suspended Admin blocked from protected wallet/game actions).
- [ ] Configuration limit enforcement (`minAllocationAmount`, `maxAllocationAmount`, `maxIssuancePerOperation`, `maxDemonstrationSupply`).
- [ ] Concurrent daily limit enforcement (`dailyAdminAllocationLimit`, `dailySuperAdminAllocationLimit`, `dailySuperAdminIssuanceLimit`).
- [ ] Wallet provisioning duplication prevention (at most one primary wallet per user, one `TREASURY`, one `ISSUANCE_CONTRA`).
- [ ] Supply reconciliation (`-ISSUANCE_CONTRA == TREASURY + ADMIN + PLAYER == SUM(issuances)`).
- [ ] Cached balance discrepancy detection (tampered test wallet balance detected by `runCoinReconciliation` as `BALANCE_MISMATCH` without silent overwrite).
- [ ] Compensating transaction integrity (balanced reverse double-entry referencing `relatedTransactionId`, rejecting duplicate compensation).
- [ ] Database privilege verification (`caseno_runtime` vs `caseno_migrator` vs `caseno_readonly`).
- [ ] Audit completeness (`COIN_ISSUED`, `COIN_ALLOCATED`, `COIN_OPERATION_REJECTED`, `COIN_DUPLICATE_CONFLICT`, `COIN_RECONCILIATION_RUN`, `COIN_DISCREPANCY_DETECTED`, `COIN_COMPENSATING_ADJUSTMENT`).

## 5. Phase 6 Database-Dependent & Private Storage Security Verification (Mandatory Before Public Deploy)
- [ ] Apply migration `20261207210000_phase6_coin_returns_attachments_notifications` and privilege script `prisma/privileges/phase6_roles_and_privileges.sql`.
- [ ] Return request exceeding available balance (`balance - reserved_balance`) rejected atomically (`422 INSUFFICIENT_AVAILABLE_BALANCE`).
- [ ] Concurrent return requests exceeding available balance serialized without negative available balance or over-reservation.
- [ ] Concurrent allocation / spend and reservation conflicts serialized via `FOR UPDATE` + `caseno_apply_wallet_delta` / `caseno_apply_wallet_reservation_delta` checks.
- [ ] Duplicate request submission with matching `idempotencyKey` replays original request; mismatched payload rejected (`409 IDEMPOTENCY_PAYLOAD_MISMATCH`).
- [ ] Duplicate Admin approval with different keys rejected (`409 RETURN_REQUEST_NOT_PENDING`), and same key replays completed settlement cleanly.
- [ ] Concurrent Admin approval and rejection conflicts serialize cleanly via `FOR UPDATE` row locking without double settlement or orphaned release.
- [ ] Concurrent Admin approval and Player cancellation conflicts serialize cleanly so at most one transition succeeds.
- [ ] Expired request approval rejected (`409 RETURN_REQUEST_EXPIRED`) while atomically transitioning request to `EXPIRED` and releasing reservation.
- [ ] Atomic rollback during return completion (simulated failure rolls back balance debit/credit, ledger entries, reservation consumption, return state, audit, and notification).
- [ ] Reservation release verified exactly once (rejected/cancelled/expired requests + `trg_prevent_reservation_double_settlement`).
- [ ] Reservation consumption verified exactly once (completed return requests + `trg_prevent_reservation_double_settlement`).
- [ ] Cross-Admin request access (`GET /api/admin/coin-returns/:id`, `approve`, `reject` on another Admin's Player) returns uniform `404` and logs `AUTHZ_VIOLATION`.
- [ ] Cross-Admin attachment access (`GET /api/attachments/:id/access`) returns `404` and logs `AUTHZ_VIOLATION`.
- [ ] Arbitrary recipient manipulation rejected (`createCoinReturnSchema` rejects `recipientUserId`; backend derives parent Admin strictly from `user_hierarchy`).
- [ ] Unauthorized amount modification on approve/reject rejected (`approveCoinReturnSchema` rejects `amount`).
- [ ] Suspended account restrictions (suspended Player cannot submit; suspended Admin cannot approve/reject; pending requests expire cleanly).
- [ ] Malicious file upload rejection against live storage (HTML/SVG/EXE/ZIP disguised with `.png`/`.jpg` rejected on `complete-upload` and deleted from bucket).
- [ ] Oversized image rejection enforced at signed upload intent and `headObject` verification (`> maxAttachmentSizeBytes` / `> 10 MB`).
- [ ] Invalid MIME type rejection enforced in schema, upload-intent, and `inspectAndValidateImageBuffer`.
- [ ] Image decompression abuse prevention verified against live crafted large-dimension images (`> 4096x4096` or `> 16,000,000` pixels).
- [ ] Unauthorized attachment claiming prevented (Player B cannot attach Player A's `attachmentId`; already `ATTACHED` attachment cannot be reused).
- [ ] Expired signed URL handling verified against live private storage (`120s` TTL expiration on read URL and `15m` on upload intent).
- [ ] Storage upload failure recovery verified (`PENDING_UPLOAD` expires cleanly without leaving orphaned active `CoinReturnRequest`).
- [ ] Orphaned attachment cleanup verified idempotently via `POST /api/super-admin/coin-returns/maintenance/cleanup` without ever deleting `ATTACHED` attachments.
- [ ] Ledger reconciliation (`POST /api/super-admin/coins/reconciliation/run`) verified after return completion, verifying `balance`, `reserved_balance`, and `settlement_transaction_id`.
- [ ] Notification ownership isolation verified (`GET /api/notifications`, `POST /api/notifications/:id/read` reject cross-user access with `404`).

## 6. Phase 7 Database-Dependent & Authenticated Browser Verification
- [ ] Apply migration `20261208100000_phase7_player_lobby_categories_favorites` and privilege script `prisma/privileges/phase7_roles_and_privileges.sql`.
- [ ] Player login and role-based redirection (`PLAYER` redirects to `/player` and enforces `mustChangePassword`).
- [ ] Player wallet ownership (`GET /api/player/wallet` returns only caller's `balance`, `reservedBalance`, `availableBalance`, `totalReceived`, `totalReturned`).
- [ ] Transaction history isolation (`GET /api/player/wallet/transactions` exposes only caller wallet movements).
- [ ] Favorite game persistence (`POST /api/player/favorites/:gameId` and `DELETE /api/player/favorites/:gameId` persist across page reloads).
- [ ] Favorite game duplicate prevention (`player_game_favorites_player_user_id_game_id_key` prevents duplicate favorites cleanly).
- [ ] Game catalog availability enforcement (`isEnabled = false` games excluded; `maintenanceMode = true` marked Maintenance; unimplemented `isPlayable = false` marked Coming Soon).
- [ ] Disabled game launch rejection (`GET /api/player/games/:id` returns `404` for disabled games or disabled categories).
- [ ] Player profile ownership (`GET/PATCH /api/player/profile` reads/updates only authenticated caller profile & `player_preferences`).
- [ ] Unknown profile field rejection (`PATCH /api/player/profile` rejects `username`, `role`, `status`, `balance`, `parentUserId` with `400`).
- [ ] Notification isolation (`GET /api/notifications`, `POST /api/notifications/:id/read`, `/player/notifications` strictly isolated per recipient).
- [ ] Coin return integration inside Player portal (`/player/coin-returns/new`, `/player/coin-returns`, `/player/coin-returns/:id`).
- [ ] Private attachment access inside Player portal (`AttachmentPreviewButton` + `GET /api/attachments/:id/access` ownership enforcement).
- [ ] Configuration persistence (`general.platform_logo_ref`, `general.player_default_theme`, `game.home_sections`, `game.wallet_display_prefs`, categories, announcements persisted in PostgreSQL).
- [ ] Maintenance restrictions (`general.maintenance_mode` reflects cleanly on Player Home & blocks coin return submissions).
- [ ] Suspended Player access rejection (`status !== 'ACTIVE'` blocked across all `/api/player/*` endpoints).
- [ ] Parent Admin suspension enforcement (`PARENT_ADMIN_SUSPENDED` blocks Player login and API access cleanly).
- [ ] Responsive authenticated screen verification across `320px`, `375px`, `390px`, tablet, standard desktop, and large desktop viewports in light & dark themes.
- [ ] Large integer balance display correctness (`64-bit BIGINT` balances formatted cleanly without JavaScript float truncation).

## 7. Phase 8 Database-Dependent & Live Gameplay Verification
- [ ] Apply migration `20261208140000_phase8_gaming_engine_sessions_achievements`, execute `prisma/privileges/phase8_roles_and_privileges.sql`, and run `pnpm seed:games` idempotently.
- [ ] Live game session creation (`POST /api/player/games/:id/sessions`) with `idempotencyKey` replay and concurrent cap enforcement (`game.max_active_sessions_per_player`).
- [ ] Disabled, unregistered (`isPlayable = false`), category-disabled, and maintenance-mode game launch rejection (`403`/`404`).
- [ ] Suspended Player game access rejection & `PARENT_ADMIN_SUSPENDED` enforcement across all `/api/player/games/*` & `/api/player/game-sessions/*` endpoints.
- [ ] Cross-Player session isolation (`GET/POST /api/player/game-sessions/:id/*` returns `404` + `AUTHZ_VIOLATION` audit log).
- [ ] Cross-Admin game history isolation (`GET /api/admin/players/:id/game-history` returns `404` + `AUTHZ_VIOLATION` audit log).
- [ ] Duplicate result submission & concurrent completion rejection (`SELECT ... FOR UPDATE` + `game_results_session_id_key` -> `409 DUPLICATE_COMPLETION`).
- [ ] Invalid game action rejection & impossible score detection (live DB session transitions to `INVALIDATED` with `validationStatus = 'REJECTED'`).
- [ ] Configuration snapshot integrity (`GameConfigurationVersion` preserved across active sessions when Super Admin increments `configVersion`).
- [ ] Expired session rejection (`EXPIRED` past `expiresAt`).
- [ ] Personal high-score consistency (`PlayerGameStats.bestVerifiedScore` / `bestReportedScore`) and duplicate achievement unlock prevention (`player_achievements_player_user_id_achievement_id_key`).
- [ ] Mobile touch/swipe & responsive layout verification across `320px`, `375px`, tablet, desktop viewports, resource cleanup (`requestAnimationFrame`/timers on exit), and lazy chunk loading verification in live authenticated sessions.
- [ ] Database-level confirmation that completing any Phase 8 game session produces zero changes to `coin_wallets`, `coin_transactions`, or `coin_ledger_entries`.

## 8. Phase 9 Database-Dependent & Live Authenticated UI/UX Verification
- [ ] Verify end-to-end authenticated UI across `/super-admin/*`, `/admin/*`, and `/player/*` at `320px`, `375px`, `768px`, `1280px`, and `1920px` in both dark and light themes with a running backend + PostgreSQL database.
- [ ] Verify live Super Admin TOTP MFA enrollment (`MfaEnrollPage`) QR scan (`qrcode.toDataURL`), 6-digit code confirmation, recovery code download, and session rotation against live PostgreSQL.
- [ ] Verify `queryClient.clear()` cross-account isolation by logging in sequentially as `SUPER_ADMIN`, `ADMIN`, and `PLAYER` in the same browser session without residual query data.
- [ ] Verify live performance & query latency of Phase 9 backend optimizations (`getAdminDashboard`, `getSuperAdminDashboard`, `listAuditLogs`, `getSuperAdminGameConfiguration`, `listPlayerGames`, `backfillMissingUserWallets`, `expireOverdueReturnRequests`) with representative PostgreSQL datasets.
- [ ] Run automated accessibility (Axe / Lighthouse) and keyboard screen-reader walkthroughs across all authenticated role pages once deployed against live data.

## 9. Business Analyst Confirmations Pending
- **Effective Hierarchy Suspension Rule**: Confirm with BA whether suspending an `ADMIN` should continue restricting their assigned `PLAYER`s at login/auth time (`PARENT_ADMIN_SUSPENDED`) without altering individual Player `users.status` rows (preserving each Player's own status upon Admin reactivation).
- **Pending Return Requests During Account Suspension**: Confirm proposed Phase 6 policy that `PENDING` requests belonging to suspended accounts are preserved for audit/monitoring (never deleted) and expire automatically at `expiresAt` to release reserved virtual coins back to `availableBalance`.
- **Return Processing Mode, Limits & Expiration Defaults**: Confirm initial Phase 6 defaults (`return_request.approval_required = true` / Manual Approval, `min_return_amount = 1`, `max_return_amount = 100,000`, `daily_player_return_limit = 200,000`, `max_pending_per_player = 3`, `player_cancellation_enabled = true`, `expiration_hours = 72`, `max_attachment_size_bytes = 5 MB`, `attachment_retention_days = 90`).
- **Player Capacity Limit Counting Rule**: Confirm whether suspended Players under an Admin should continue counting toward `account.max_players_per_admin` (current Phase 4 default: all non-archived assigned Players count).
- **Initial Demonstration Supply & Daily Limits**: Confirm initial defaults (`max_demonstration_supply = 1,000,000,000`, `max_issuance_per_operation = 10,000,000`, `daily_super_admin_issuance_limit = 100,000,000`, `daily_super_admin_allocation_limit = 50,000,000`, `daily_admin_allocation_limit = 1,000,000`) with BA before production launch.

## 10. Competitive Settlement Gate (AGENTS.md §4A rule 10): Nova Raid and Disc Duel
- [x] **Owner's written approval (recorded 2026-12-11):** the project owner instructed, in the development session, that Nova Raid and Disc Duel use exactly the same coin entry, payout and settlement system as Ocean Hunter, with no change to the transaction code. The flag is set per game by the Super Admin through the audited configuration form (`walletSettlementEnabled`); code defaults remain `false`.
- [ ] Independent transaction security review (`docs/GAME_TRANSACTION_SECURITY_REVIEW.md`): still open; not performed by the owner approval above.
- [ ] Legal/compliance sign-off (`docs/GAMING_COMPLIANCE_REVIEW.md`): still open.
- [ ] Double-settlement, concurrency, reconciliation and replay-attack test suite: still open (replay/tamper checks for both engines exist in `verify-phase8.ts`).
- [ ] Isolated preview-environment run with test wallets: still open.
- Note: no settlement or ledger code was changed for these games; they use the shared Ocean Hunter settlement path in `gaming.service.ts`.


---

## Owner Direction Update (2026-12-16)
- Separate legal/compliance sign-off and indefinite `walletSettlementEnabled=false` gates are removed per owner authorization for closed virtual-coin gameplay.
- Technical verification (PostgreSQL integration tests, concurrency, idempotency, reconciliation) remains required.
