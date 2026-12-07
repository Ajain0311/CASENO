# Virtual Coin Ledger Architecture

## 1. Non-Monetary Double-Entry Model

CASENO tracks non-purchasable, non-redeemable virtual demonstration points using a centralized, integer-only (`BIGINT`) double-entry ledger inside PostgreSQL (`apps/api/src/modules/coins/`).

### Account Hierarchy & Wallet Types
- **`ISSUANCE_CONTRA`**: Single system contra-equity account (`owner_user_id IS NULL`). Its negative balance (`-balance`) represents cumulative issued demonstration supply.
- **`TREASURY`**: Single platform treasury wallet (`owner_user_id IS NULL`, `balance >= 0`). Holds unallocated demonstration points.
- **`ADMIN`**: One primary wallet per `ADMIN` user (`balance >= 0`).
- **`PLAYER`**: One primary wallet per `PLAYER` user (`balance >= 0`).

Across all wallets in the database:
`ISSUANCE_CONTRA + TREASURY + SUM(ADMIN) + SUM(PLAYER) == 0`

## 2. Transaction Flows (Phases 5 & 6)
1. **Treasury Issuance (`TREASURY_ISSUANCE`)**: `DEBIT ISSUANCE_CONTRA` / `CREDIT TREASURY` (Super Admin + MFA + documented reason + supply/daily caps).
2. **Super Admin Allocation (`SUPER_ADMIN_ALLOCATION`)**: `DEBIT TREASURY` / `CREDIT ADMIN` (active assigned Admin).
3. **Admin Allocation (`ADMIN_ALLOCATION`)**: `DEBIT ADMIN` / `CREDIT PLAYER` (strictly verified via `user_hierarchy`, active Admin and Player).
4. **Coin Return (`COIN_RETURN`, Phase 6)**: `DEBIT PLAYER` / `CREDIT ADMIN` (verified parent Admin derived from `user_hierarchy`; supports `MANUAL_APPROVAL` via atomic `CoinReservation` + `caseno_settle_reserved_wallet_debit`, or `AUTOMATIC` direct double-entry settlement).
5. **Compensating Adjustment (`COMPENSATING_ADJUSTMENT`)**: Balanced reverse double-entry linked to an existing `COMPLETED` `related_transaction_id` with documented reason (Super Admin only). Historical ledger rows are never modified or deleted.

### Balance Reservation Extension (Phase 6)
- `coin_wallets.reserved_balance` tracks virtual points locked by active `MANUAL_APPROVAL` return requests (`CHECK (reserved_balance >= 0 AND reserved_balance <= balance)`).
- Spendable balance is always `balance - reserved_balance`. Neither ordinary `caseno_apply_wallet_delta` debits nor new return reservations can spend reserved funds.
- Reservations transition atomically once (`ACTIVE -> CONSUMED` via `caseno_settle_reserved_wallet_debit` inside `executeDoubleEntryMovement`, or `ACTIVE -> RELEASED` via `caseno_apply_wallet_reservation_delta` on rejection/cancellation/expiration).
- See [COIN_RETURN_WORKFLOW.md](file:///D:/Projects/CASENO/docs/COIN_RETURN_WORKFLOW.md) for the complete return lifecycle.

## 3. Authoritative Engine & Concurrency Guarantees
All mutations pass exclusively through `executeDoubleEntryMovement` (`apps/api/src/modules/coins/coin-ledger.engine.ts`):
- `Serializable` PostgreSQL transaction isolation with bounded retry (`MAX_SERIALIZATION_RETRIES = 3`) on `40001` / `40P01`.
- Deterministic UUID-lexicographical `SELECT ... FOR UPDATE` row locking on both participating wallets to prevent deadlocks and race conditions.
- Wallet balance updates executed via `public.caseno_apply_wallet_delta(wallet_id, expected_version, delta)`.
- Unique idempotency constraint `(actor_user_id, idempotency_scope, idempotency_key)` + canonical SHA-256 `request_fingerprint` verification.
- Per-wallet SHA-256 `entry_hash` chain (`prev_entry_hash` → `entry_hash`) for tamper-evident auditability.

## 4. Wallet Provisioning & Backfill
- `createAdminAccount` and `createAdminPlayer` atomically provision zero-balance wallets via `ensureUserWallet`.
- `POST /api/super-admin/coins/wallets/backfill` idempotently provisions zero-balance wallets for accounts created during Phases 1–4.
