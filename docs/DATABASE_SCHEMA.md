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
18. **`coin_reconciliation_runs` & `coin_reconciliation_issues`**: Serverless-compatible reconciliation audit runs and detected discrepancies (including Phase 6 `RESERVATION_MISMATCH`, `RESERVATION_BOUNDS_VIOLATION`, and `RETURN_SETTLEMENT_MISMATCH`).
19. **`coin_return_requests`**: Player-to-Parent Admin non-monetary return workflow (`PENDING`, `APPROVED`, `COMPLETED`, `REJECTED`, `CANCELLED`, `EXPIRED`), snapshotted `processing_mode` / `policy_snapshot`, `idempotency_key`, unique `settlement_transaction_id`, and server-side `expires_at`.
20. **`coin_return_status_history`**: Append-only state transition audit trail protected by `trg_prevent_coin_return_history_mutation`.
21. **`coin_reservations`**: 1:1 reservation lock per pending manual request (`ACTIVE`, `CONSUMED`, `RELEASED`) paired with `coin_wallets.reserved_balance` and `trg_prevent_reservation_double_settlement`.
22. **`temporary_upload_sessions` & `attachments`**: Staged direct-to-storage upload metadata (`mime_type`, `byte_size`, `width`, `height`, `sha256_checksum`, `exif_stripped`) with 1:1 attachment uniqueness and `trg_prevent_attached_attachment_tampering`.
23. **`notifications`**: User-scoped in-app notifications (`RETURN_REQUEST_*` events) indexed by `(recipient_user_id, is_read, created_at)`.
24. **`game_categories`** (Phase 7): Configurable ordered free-play game categories (`slug`, `name`, `description`, `icon_key`, `display_order`, `is_enabled`) pre-seeded with `card`, `puzzle`, `arcade`, `strategy`, `board`, `memory`, `number`, and `casual`.
25. **`player_game_favorites`** (Phase 7): Player-specific favorite game bindings with unique constraint `(player_user_id, game_id)` and cascading cleanup.
26. **`platform_announcements`** (Phase 7): Time-windowed plain-text platform announcements (`INFO`, `NOTICE`, `MAINTENANCE`) managed by Super Admin.
27. **`player_preferences`** (Phase 7): Per-Player persisted UI preferences (`theme_preference`, `language`, `reduced_motion`).
28. **`game_catalog` extensions** (Phase 7): Adds `is_featured`, `instructions`, and `accessibility_info` while keeping `is_playable` locked `false` until Phase 8.

See [COIN_LEDGER_ARCHITECTURE.md](file:///D:/Projects/CASENO/docs/COIN_LEDGER_ARCHITECTURE.md), [COIN_RETURN_WORKFLOW.md](file:///D:/Projects/CASENO/docs/COIN_RETURN_WORKFLOW.md), [ATTACHMENT_SECURITY.md](file:///D:/Projects/CASENO/docs/ATTACHMENT_SECURITY.md), [PLAYER_WEBSITE_ARCHITECTURE.md](file:///D:/Projects/CASENO/docs/PLAYER_WEBSITE_ARCHITECTURE.md), and [DATABASE_PRIVILEGES.md](file:///D:/Projects/CASENO/docs/DATABASE_PRIVILEGES.md) for full details.

## 2. Separate Runtime vs Migration Privileges

To adhere to least-privilege database access:

- **Migration Role (`DIRECT_DATABASE_URL`)**: Used exclusively during CI/CD or controlled schema migrations (`prisma migrate deploy`). Owns schema DDL privileges (`CREATE`, `ALTER`, `DROP`).
- **Runtime Role (`DATABASE_URL`)**: Used by `apps/api` at runtime through Neon's connection pooler. Restricted to DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE` on non-append-only tables; `SELECT`, `INSERT` only on `audit_logs` and future `coin_ledger_entries`), with **no DDL privileges**.

## 3. Future Gaming Tables (Phase 8+)

Phase 8 adds modular non-monetary free-play gaming models via `20261208140000_phase8_gaming_engine_sessions_achievements/migration.sql` and `prisma/privileges/phase8_roles_and_privileges.sql`:
- `game_catalog` extensions: `engine_key`, `engine_version`, `achievements_enabled` (`is_playable` remains locked `false` unless linked to a registered Phase 8 engine).
- `game_configuration_versions`: Immutable snapshotted parameter and difficulty history (`UNIQUE (game_id, version)`).
- `game_sessions`: Player-owned authorized free-play session lifecycle (`CREATED | ACTIVE | PAUSED | COMPLETED | ABANDONED | EXPIRED | INVALIDATED`), server `init_seed`, snapshotted config, server timestamps, and unique `(player_user_id, idempotency_key)`.
- `game_results`: Append-only completion record (`UNIQUE (session_id)`, DB trigger `trg_prevent_game_result_mutation` blocking `UPDATE`/`DELETE`, `CHECK` constraints on scores/duration/outcome). Strictly isolated from `coin_wallets`, `coin_transactions`, and `coin_ledger_entries`.
- `player_game_stats`: Per-(Player, Game) aggregate session counts and personal best verified/reported scores.
- `achievement_definitions` & `player_achievements`: Non-monetary configurable milestone definitions (8 seeded idempotently) and duplicate-safe per-player unlocks (`UNIQUE (player_user_id, achievement_id)`).

## 4. Phase 9 Query Indexing & Projection Hygiene

- No schema mutations or unverified migrations were added in Phase 9.
- Existing Prisma indexes support Phase 9 optimizations: audit log queries project explicit `AUDIT_LOG_ITEM_SELECT` columns omitting large `metadata` JSONB and `userAgent` blobs in list endpoints, `backfillMissingUserWallets` batches `CoinWallet` creation via `createMany({ skipDuplicates: true })`, and `listPlayerGames` pushes default pagination & `count` queries directly to PostgreSQL.
