# Game Transaction Security Review (Section 4A)

- **Date**: 2026-12-10
- **Scope**: Competitive Game Settlement (`GAME_ENTRY`, `GAME_PAYOUT`, `GAME_REFUND`, `GAME_POOL` wallet, `CoinReservation` lifecycle, `GameSession` settlement).

## 1. Security Controls Verified
1. **Atomic Entry Reservation**: `startPlayerGameSession` reserves `entryFee` via `reserveWalletBalanceInTx` with `Serializable` isolation and mandatory `idempotencyKey` (`(playerUserId, idempotencyKey)` unique constraint). Insufficient available balance rejects session creation (`422 INSUFFICIENT_AVAILABLE_BALANCE`).
2. **Atomic Win/Loss Settlement**: `completePlayerGameSession` settles `GAME_ENTRY` (`consumeReservation`) and `GAME_PAYOUT` (from `GAME_POOL` to player wallet) inside ONE `Serializable` `prisma.$transaction` using `executeDoubleEntryMovementInTx` with deterministic UUID-ordered `FOR UPDATE` wallet locks.
3. **Fail-Safe Refund**: Session abandonment, expiration, or failed/unverified score validation (`validationStatus !== 'VERIFIED'`) releases the reservation in full via `releaseWalletReservationInTx` (`settlementStatus: 'REFUNDED'`).
4. **Idempotency & Concurrency**: Duplicate completion requests fail with `409 DUPLICATE_COMPLETION` (locked `FOR UPDATE` on `game_sessions`) and ledger movements use unique `(actorUserId, idempotencyScope, idempotencyKey)` constraints.
5. **No Bypass**: `coin_wallets` mutations remain exclusively inside `coin-ledger.engine.ts` (`SECURITY DEFINER` DB functions), with `caseno_runtime` least-privilege DB role preserved.

## 2. Feature Gate Status (Section 4A Rule 10)
- `walletSettlementEnabled` defaults to **`false`** until:
  - Legal/compliance sign-off is recorded in `docs/GAMING_COMPLIANCE_REVIEW.md`.
  - Isolated preview-environment testing and owner written approval are recorded in `docs/PENDING_VERIFICATION.md`.
  - `GAME_POOL` account is funded by Super Admin issuance.
