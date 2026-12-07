# Database Schema & Future Ledger Architecture

## 1. Phase 1 Implemented Schema (`prisma/schema.prisma`)

PostgreSQL via Prisma ORM, compatible with Neon Serverless PostgreSQL (`DATABASE_URL` pooled runtime + `DIRECT_DATABASE_URL` direct migration connection).

### Tables

1. **`roles`**: Canonical roles (`SUPER_ADMIN`, `ADMIN`, `PLAYER` via `RoleType` enum).
2. **`permissions`**: Granular permission keys (e.g., `coin.allocate`, `player.manage`).
3. **`role_permissions`**: Composite-PK join table (`role_id`, `permission_id`).
4. **`users`**: Platform accounts with `username` (unique), optional `email` (unique), `mobile_number`, `display_name`, `admin_notes`, `password_hash` (Argon2id PHC string), `status` (`AccountStatus`), `suspended_at`, `suspended_reason`, `suspended_by_user_id`, `role_id`, `failed_login_attempts`, `locked_until`, `last_login_at`, `must_change_password`, `temporary_password_expires_at`, `password_changed_at`, `mfa_enabled`, `mfa_secret_encrypted` (AES-256-GCM), `mfa_pending_secret_encrypted`, `mfa_last_used_step`, `mfa_failed_attempts`, `mfa_locked_until`, timestamps.
5. **`user_hierarchy`**: Enforces single-parent ownership (`child_user_id` unique), no self-links (`CHECK (parent_user_id <> child_user_id)`), and valid depth (`CHECK (hierarchy_depth IN (1, 2))`), reinforced by PostgreSQL trigger `trg_enforce_user_hierarchy_integrity` and `trg_enforce_single_super_admin`.
6. **`sessions`**: Database-backed sessions storing `token_hash` (unique), `csrf_token_hash`, `mfa_verified`, `expires_at`, `revoked_at`, `revoked_reason`, `ip_address`, `user_agent`, `last_activity_at`.
7. **`mfa_recovery_codes`**: Single-use hashed recovery codes (`user_id`, `code_hash`, `used_at`).
8. **`password_reset_tokens`**: Secure admin-issued password reset tokens (`token_hash`, `expires_at`, `used_at`, `issued_by_user_id`).
9. **`rate_limit_buckets`**: Atomic PostgreSQL serverless rate-limit counters (`key`, `count`, `window_expires_at`).
10. **`system_settings`**: Typed JSONB business configuration keyed by `key`, with `category`, `is_public`, optimistic `version`, and `updated_by_user_id`.
11. **`system_setting_history`**: Versioned audit history of every business setting modification (`setting_id`, `setting_key`, `previous_value`, `new_value`, `version`, `changed_by_user_id`, `change_reason`, `request_id`).
12. **`game_catalog`**: Super Admin game catalog foundation (`name`, unique `slug`, `category`, `description`, `thumbnail_ref`, `display_order`, `is_enabled`, `is_playable` locked `false` until Phase 8, `maintenance_mode`, `supported_difficulties`, `game_config`, `config_version`).
13. **`audit_logs`**: Append-only audit trail protected by PostgreSQL trigger `trg_prevent_audit_log_update_delete`.
14. **`coin_wallets`**: One primary `BIGINT` wallet per `ADMIN`/`PLAYER`, plus single system `TREASURY` and `ISSUANCE_CONTRA` wallets (`CHECK` constraints on spendable non-negativity and owner consistency).
15. **`coin_transactions`**: Double-entry transaction headers with `reference_code`, `transaction_type`, `status`, `amount` (`BIGINT > 0`), `idempotency_scope`, `idempotency_key`, `request_fingerprint`, `config_version`, `related_transaction_id`, and deferred commit balance-verification trigger.
16. **`coin_ledger_entries`**: Append-only `DEBIT`/`CREDIT` entries with `balance_after`, `prev_entry_hash`, and `entry_hash` SHA-256 chain.
17. **`coin_issuance_records`**: Immutable record of Super Admin treasury issuances (`reason`, `treasury_balance_after`, `total_issued_supply_after`).
18. **`coin_reconciliation_runs` & `coin_reconciliation_issues`**: Serverless-compatible reconciliation audit runs and detected discrepancies.

See [COIN_LEDGER_ARCHITECTURE.md](file:///D:/Projects/CASENO/docs/COIN_LEDGER_ARCHITECTURE.md) and [DATABASE_PRIVILEGES.md](file:///D:/Projects/CASENO/docs/DATABASE_PRIVILEGES.md) for the implemented double-entry constraints and role privilege script.

## 2. Separate Runtime vs Migration Privileges

To adhere to least-privilege database access:

- **Migration Role (`DIRECT_DATABASE_URL`)**: Used exclusively during CI/CD or controlled schema migrations (`prisma migrate deploy`). Owns schema DDL privileges (`CREATE`, `ALTER`, `DROP`).
- **Runtime Role (`DATABASE_URL`)**: Used by `apps/api` at runtime through Neon's connection pooler. Restricted to DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on non-append-only tables; `SELECT`, `INSERT` only on `audit_logs` and future `coin_ledger_entries`), with **no DDL privileges**.

## 3. Planned Virtual Coin Ledger Architecture (Phases 5 & 6)

The following tables are **not yet created in Phase 1** and will be introduced in Phase 5 and Phase 6:

- **`coin_wallets`**:
  - `id` (UUID PK), `user_id` (unique FK to `users`), `balance` (`BIGINT NOT NULL DEFAULT 0`), `version` (`INT`), `updated_at`.
  - Constraint: `CHECK (balance >= 0)`.
- **`coin_ledger_entries`** (strictly append-only):
  - `id` (UUID PK), `wallet_id` (FK), `counterparty_wallet_id` (nullable FK), `entry_type` (`ALLOCATION_IN`, `ALLOCATION_OUT`, `RETURN_OUT`, `RETURN_IN`, `GAME_STAKE`, `GAME_REWARD`, `AUDIT_ADJUSTMENT`), `amount` (`BIGINT NOT NULL`), `balance_after` (`BIGINT NOT NULL`), `idempotency_key` (`VARCHAR` unique per operation scope), `reference_type`, `reference_id`, `actor_user_id`, `request_id`, `created_at`.
  - Constraints: `CHECK (amount <> 0)`, `CHECK (balance_after >= 0)`, unique idempotency constraint.
- **`coin_return_requests`** (Phase 6):
  - `id` (UUID PK), `player_user_id`, `parent_admin_user_id`, `amount` (`BIGINT CHECK (amount > 0)`), `status` (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`), `remarks`, `reviewed_by_user_id`, `reviewed_at`, `idempotency_key`.
- **`attachments`** (Phase 6):
  - `id` (UUID PK), `owner_user_id`, `return_request_id`, `storage_provider`, `object_key` (private bucket key), `mime_type`, `size_bytes`, `sha256_hash`, `created_at`.

All wallet balance mutations will execute inside atomic `prisma.$transaction` blocks with row-level locks (`SELECT ... FOR UPDATE`), integer `BIGINT` arithmetic, idempotency verification, and correlated `AuditLog` entries.
