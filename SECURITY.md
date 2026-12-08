# SECURITY.md — Security Architecture & Invariants

## 1. Platform Security Principles

CASENO is built with a security-first posture from Phase 1. All protected administrative and player workflows fail closed until Phase 2 authentication and role-based access control are implemented and verified.

### Threat Model Disclaimer

While the platform enforces strict application-layer, API-layer, and database-level constraints (including least-privilege runtime database roles), **we do not claim absolute tamper resistance against a privileged database owner** or infrastructure root administrator.

## 2. Mandatory Virtual Coin Security Invariants

These invariants are binding across Phase 5 (Secure Virtual Coin Ledger), Phase 6 (Coin Return Requests), Phase 8 (Free-Play Gaming Engine), and all future phases:

- **No generic wallet balance update endpoint**: Balances can only change through explicit, domain-specific workflow operations (allocation, approved return, server-settled free-play).
- **No direct balance modification from the frontend**: The client never sends a target balance or authoritative delta.
- **No client-authoritative game results**: Game logic, difficulty rules, and virtual coin settlements execute exclusively on the server.
- **No unauthorized coin creation**: Coin issuance and allocation follow verified hierarchy authority (`SUPER_ADMIN -> ADMIN -> PLAYER`).
- **No cross-Admin wallet access**: Every Admin query and mutation is scoped by verified `UserHierarchy` ownership.
- **No negative virtual coin balances**: Enforced via atomic transactions and PostgreSQL `CHECK (balance >= 0)` constraints.
- **No duplicate transaction processing**: Enforced via mandatory idempotency keys with database uniqueness constraints.
- **No editable historical ledger records through application APIs**: The ledger is append-only; reversals or corrections are recorded as new compensating entries.
- **No unaudited balance corrections**: Every coin movement generates a correlated `AuditLog` record with `requestId` and `actorUserId`.
- **Atomic database transactions**: Debits, credits, ledger writes, and audit writes occur atomically within a single database transaction.
- **Database-level integrity constraints**: Foreign keys, `NOT NULL`, `CHECK`, and `UNIQUE` constraints backstop application checks.
- **Concurrency protection**: Pessimistic row locking (`SELECT ... FOR UPDATE`) or serializable/versioned updates prevent race conditions and double-spending.
- **Idempotency protection**: Repeated network submissions with the same idempotency key return the original outcome without re-applying mutations.
- **Integer-based virtual coin accounting**: Virtual coins are represented as integers (`BIGINT`), avoiding floating-point precision loss.
- **Independent audit and reconciliation capabilities**: Wallet balances must reconcile exactly with `SUM(ledger_entries)` for each wallet.
- **Restricted database access**: Separate runtime database credentials (DML only on application tables, no `DDL`) from migration credentials.
- **Super Admin restriction**: Even the `SUPER_ADMIN` must **not** have an unrestricted balance overwrite feature.

## 3. Phase 1 & Phase 2 Implemented Security Safeguards

1. **Fail-Closed Protected Routes**: `/super-admin/*`, `/admin/*`, and `/player/*` are guarded by `ProtectedRouteGuard` (`apps/web`) and independent backend middleware (`requireAuth`, `requireActiveAccount`, `requireMfaVerified`, `requirePasswordChanged`, `requireRole`, `requirePermission`, `requireResourceOwnership`, `requireHierarchyAccess`).
2. **Database-Backed Opaque Sessions & CSRF**: Session tokens are generated with 32 random bytes, stored solely as HMAC-SHA256 hashes (`sessions.token_hash`), delivered strictly via `HttpOnly` `caseno_sid` cookies (`Secure` in production, `SameSite=Lax`), rotated on privilege elevation/password change, and paired with session-bound `X-CSRF-Token` validation on state-changing requests.
3. **Argon2id Password Hashing & Lockout**: Passwords are hashed via `@noble/hashes` Argon2id (`m=19456`, `t=2`, `p=1`) with timing-safe dummy hashing on unknown usernames, temporary lockout after repeated failures, mandatory password change enforcement, and temporary credential expiration.
4. **Super Admin TOTP MFA**: AES-256-GCM encrypted TOTP secrets at rest (`HKDF-SHA256` derived key), verified before enrollment activation, replay-protected (`mfa_last_used_step`), single-use hashed recovery codes (`mfa_recovery_codes`), MFA lockout protection, and mandatory enforcement before production use.
5. **Single Super Admin & Hierarchy Integrity**: Enforced via centralized backend services (`hierarchy.service.ts`) and PostgreSQL triggers (`trg_enforce_single_super_admin`, `trg_enforce_user_hierarchy_integrity`).
6. **Append-Only Audit Logging**: Centralized `audit.service.ts` strips sensitive keys and PostgreSQL trigger `trg_prevent_audit_log_update_delete` prevents `UPDATE`/`DELETE` on `audit_logs`.
7. **Serverless PostgreSQL Rate Limiting**: Atomic `rate_limit_buckets` counters persist across Vercel cold starts without in-memory dependencies.
8. **HTTP Hardening & Secret Isolation**: `helmet` CSP/HSTS/referrer headers, `X-Powered-By` disabled, strict `ALLOWED_ORIGINS` CORS, `BODY_LIMIT_BYTES` cap, `pino` log redaction, production error masking, and `@caseno/config/server` isolation from `apps/web`.
9. **Non-Overridable Security Policy**: `SECURITY_POLICY` defaults and `SECURITY_BOUNDS` cannot be relaxed via `system_settings`.
10. **Phase 3 Super Admin & Hierarchy Protections**: Every `/api/super-admin/*` route enforces `requireAuth`, `requireActiveAccount`, `requireRole('SUPER_ADMIN')`, `requireMfaVerified`, `requirePasswordChanged`, CSRF validation, Zod validation, and rate limiting. Business settings allow only registered keys in `BUSINESS_SETTINGS_MAP` with optimistic version checks. Suspending an Admin revokes active Admin sessions and restricts assigned Players (`PARENT_ADMIN_SUSPENDED`) without mutating individual Player statuses. Game catalog entries cannot execute custom scripts and remain marked `isPlayable = false` until Phase 8.
11. **Phase 4 Strict Admin Isolation & Concurrency Controls**: Every `/api/admin/*` route enforces `requireAuth`, `requireActiveAccount`, `requireRole('ADMIN')`, `requireMfaVerified`, `requirePasswordChanged`, CSRF validation, `.strict()` Zod body validation (rejecting unknown `role`/`parentUserId`/`balance` fields), and `assertOwnedPlayer` verification against `user_hierarchy` (`parentUserId = actor.userId`, `hierarchyDepth = 2`). Cross-Admin or nonexistent Player IDs return uniform `404` while logging `AUTHZ_VIOLATION` to `audit_logs`. Concurrent Player creation serializes via `SELECT ... FOR UPDATE` on the parent Admin row inside `prisma.$transaction` to enforce `account.max_players_per_admin`.
12. **Phase 5 Double-Entry Virtual Coin Ledger & Privilege Separation**: All virtual coin mutations execute exclusively through `executeDoubleEntryMovement` (`Serializable` isolation, UUID-sorted `FOR UPDATE` locks, `caseno_apply_wallet_delta` `SECURITY DEFINER` function, SHA-256 entry hash chain, canonical `request_fingerprint` idempotency). PostgreSQL triggers enforce append-only history (`trg_prevent_coin_ledger_entry_mutation`, `trg_prevent_coin_transaction_mutation`, `trg_prevent_coin_issuance_mutation`), non-negative spendable balances (`coin_wallets_spendable_non_negative`), and balanced transactions at commit (`trg_verify_completed_coin_transaction_balanced`). See [COIN_SECURITY_INVARIANTS.md](file:///D:/Projects/CASENO/docs/COIN_SECURITY_INVARIANTS.md) and [DATABASE_PRIVILEGES.md](file:///D:/Projects/CASENO/docs/DATABASE_PRIVILEGES.md).
13. **Phase 6 Coin Return Requests, Atomic Balance Reservations & Private Attachments**: Manual coin return requests atomically reserve virtual coins via `coin_reservations` and `caseno_apply_wallet_reservation_delta` (`CHECK reserved_balance >= 0 AND reserved_balance <= balance`) so neither concurrent returns nor allocations can spend reserved funds. Approvals settle ledger debit/credit and consume the reservation in a single `Serializable` commit (`caseno_settle_reserved_wallet_debit`); rejections, cancellations, and expirations release reservations once (`trg_prevent_reservation_double_settlement`). Private photo attachments use a staged direct-to-storage workflow with magic-byte, decompression-pixel-bound, and metadata-stripping validation (`5 MB` default / `10 MB` hard cap), strict backend ownership checks (`Player` / `Parent Admin` / `Super Admin`) before ephemeral signed URLs, no Base64 blobs in PostgreSQL, no public URLs, and fail-closed `503 STORAGE_UNCONFIGURED` when unprovisioned. See [COIN_RETURN_WORKFLOW.md](file:///D:/Projects/CASENO/docs/COIN_RETURN_WORKFLOW.md) and [ATTACHMENT_SECURITY.md](file:///D:/Projects/CASENO/docs/ATTACHMENT_SECURITY.md).
14. **Phase 7 Player Website & Lobby Boundaries**: `GET /api/public-config` serves only non-sensitive branding and public enabled categories (never users, wallets, or private settings). All `/api/player/*` endpoints enforce `requireAuth`, `requireActiveAccount`, `requireRole('PLAYER')`, CSRF on mutations, strict `.strict()` Zod profile validation (forbidding `username`/`role`/`status`/`balance` edits), duplicate-safe DB-backed favorites, disabled-game exclusion, and locked `isPlayable = false` until Phase 8. See [PLAYER_WEBSITE_ARCHITECTURE.md](file:///D:/Projects/CASENO/docs/PLAYER_WEBSITE_ARCHITECTURE.md) and [GAME_LAUNCH_ARCHITECTURE.md](file:///D:/Projects/CASENO/docs/GAME_LAUNCH_ARCHITECTURE.md).

## 4. Reporting Security Issues

If a vulnerability or invariant violation is discovered during development, record it immediately, halt progression on dependent phases, and remediate before deployment.
