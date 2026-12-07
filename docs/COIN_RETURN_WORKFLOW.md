# Virtual Coin Return Workflow & Balance Reservation Architecture

## 1. Non-Monetary Coin Return Terminology & Hierarchy
CASENO implements **non-monetary Coin Return** requests strictly within the verified account hierarchy:

`PLAYER → Assigned ADMIN` (derived strictly from `user_hierarchy`, `hierarchyDepth = 2`)

- **No arbitrary recipient**: The destination Admin wallet is never accepted from request parameters; it is derived exclusively from the authenticated Player's verified `user_hierarchy` link.
- **Zero-monetary compliance**: No bank accounts, UPI IDs, payment proofs, exchange rates, fiat/crypto payouts, or external cash settlement workflows exist anywhere in schema, API, or UI.

## 2. Explicit State Machine
States: `PENDING`, `APPROVED`, `COMPLETED`, `REJECTED`, `CANCELLED`, `EXPIRED`.

Permitted transitions (`apps/api/src/modules/coin-returns/coin-return-state.ts`):
- `PENDING → APPROVED` (manual Admin approval commit path)
- `PENDING → COMPLETED` (automatic processing mode)
- `PENDING → REJECTED` (assigned Admin rejection with mandatory reason)
- `PENDING → CANCELLED` (owning Player cancellation when permitted by snapshotted policy)
- `PENDING → EXPIRED` (server-side timestamp expiration `expiresAt <= NOW()`)
- `APPROVED → COMPLETED` (atomic same-transaction ledger settlement)
- Terminal states (`COMPLETED`, `REJECTED`, `CANCELLED`, `EXPIRED`): No further transitions permitted.

Every `COMPLETED` request references exactly one `COMPLETED` double-entry `CoinTransaction` (`settlement_transaction_id` unique FK + PostgreSQL `CHECK` constraint).

## 3. Approval Modes & Policy Snapshotting
Controlled centrally via `return_request.approval_required` (`true` initial default = `MANUAL_APPROVAL`; `false` = `AUTOMATIC`):
- **Manual Approval Mode (`MANUAL_APPROVAL`)**:
  1. Player submits request (`PENDING`).
  2. `CoinReservation` (`ACTIVE`) and `CoinWallet.reserved_balance` atomically lock `amount` so neither subsequent returns nor allocations/stakes can double-spend reserved points.
  3. Parent Admin either **approves** (atomically debiting Player balance + reserved balance via `caseno_settle_reserved_wallet_debit`, crediting Admin wallet via `caseno_apply_wallet_delta`, marking reservation `CONSUMED`, and moving request `PENDING → APPROVED → COMPLETED` in one `Serializable` commit) OR **rejects** (releasing reservation `ACTIVE → RELEASED` via `caseno_apply_wallet_reservation_delta` once).
- **Automatic Processing Mode (`AUTOMATIC`)**:
  1. Backend validates limits, hierarchy, active account status, remarks, and optional/required attachment.
  2. `executeDoubleEntryMovement` immediately settles `DEBIT PLAYER` / `CREDIT ADMIN` and records `CoinReturnRequest` as `COMPLETED` atomically with `COIN_RETURN_CREATED` & `COIN_RETURN_COMPLETED`.
- **Policy Snapshotting**: `configVersion`, `processingMode`, and `policySnapshot` JSONB are persisted at creation time so subsequent changes to `system_settings` never retroactively alter cancellation/approval rules of already-pending requests.

## 4. Serverless Expiration & Account Suspension Policy
- **Expiration (`expiration_hours`, default `72` hours)**: Server-side `expiresAt` is evaluated on every request read, list, approval attempt, cancellation, and via `POST /api/super-admin/coin-returns/maintenance/cleanup`. Lazy/bounded sweeps release reservations atomically without needing a background daemon.
- **Account Suspension Policy (Proposed — Pending BA Confirmation)**:
  - Suspended Players (`status !== 'ACTIVE'` or `PARENT_ADMIN_SUSPENDED`) cannot submit new requests (`403`), nor are existing requests silently deleted.
  - Suspended Admins cannot approve/reject requests (`403`).
  - Existing `PENDING` requests remain inspectable in read-only Super Admin monitoring and still **expire cleanly at `expiresAt`**, releasing reserved virtual coins back to `availableBalance` so funds are never permanently stranded.
