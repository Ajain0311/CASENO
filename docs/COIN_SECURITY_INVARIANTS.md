# Virtual Coin Security Invariants

## 1. Mandatory Enforced Invariants

1. **No Generic Balance Endpoints**: No `PATCH /wallet/balance`, `PUT /wallet/set-balance`, or `POST /wallet/arbitrary-credit` exists.
2. **No Client-Authoritative Balances or Outcomes**: All balance validation, fee/limit checks, and settlements execute exclusively server-side.
3. **Integer-Only Accounting**: All amounts are PostgreSQL `BIGINT` values serialized across JSON APIs as decimal strings and validated strictly via `positiveBigIntStringSchema` (`1` to `9,000,000,000,000,000,000`).
4. **Non-Negative Spendable Balances**: Enforced in `coin-ledger.engine.ts`, `caseno_apply_wallet_delta`, and PostgreSQL `CHECK ("account_type" = 'ISSUANCE_CONTRA' OR "balance" >= 0)`.
5. **Cross-Row Balanced Transaction Integrity**: Deferred PostgreSQL constraint trigger `trg_verify_completed_coin_transaction_balanced` verifies at `COMMIT` that every `COMPLETED` transaction has `>= 2` entries and `SUM(CREDIT) == SUM(DEBIT) == transaction.amount`.
6. **Append-Only Ledger & Transaction History**: PostgreSQL triggers `trg_prevent_coin_ledger_entry_mutation`, `trg_prevent_coin_transaction_mutation`, and `trg_prevent_coin_issuance_mutation` reject `UPDATE` and `DELETE`.
7. **Idempotency & Payload Fingerprint Protection**: Duplicate requests with identical `(actorUserId, scope, key)` and matching SHA-256 fingerprint replay the original result; mismatched payloads fail with `409 IDEMPOTENCY_PAYLOAD_MISMATCH` and write `COIN_DUPLICATE_CONFLICT` audit entries.
8. **Strict Hierarchy Isolation**: Admins allocate exclusively to and review coin returns exclusively from active Players verified in `user_hierarchy`; cross-Admin requests return uniform `404` and log `AUTHZ_VIOLATION`.
9. **Super Admin Non-Overwrite Constraint**: Even `SUPER_ADMIN` cannot arbitrarily overwrite wallet balances or bypass coin return approval rules; corrections require a linked `COMPENSATING_ADJUSTMENT` referencing `related_transaction_id` and a documented reason.
10. **Atomic Reservation & Single Settlement**: Manual coin return reservations (`coin_reservations`) prevent concurrent requests from exceeding `balance - reserved_balance` and are protected by `trg_prevent_reservation_double_settlement` so each reservation is consumed or released at most once.
11. **Zero-Trust Attachment Controls**: Disallows Base64 DB storage, persistent filesystem storage, public URLs, and arbitrary recipient manipulation; enforces binary magic bytes, pixel decompression limits (`16 MP`), and role-verified ephemeral signed URLs (`120s`).

## 2. Threat Model Limitations (Hash Chain & DB Owner)

- Per-wallet SHA-256 `entry_hash` chaining provides **tamper evidence** against unauthorized row modifications when compared during audits or against offline backups.
- However, **a hash chain alone does not make a database immutable**: an attacker holding PostgreSQL database-owner credentials could alter rows and recompute subsequent hashes.
- Therefore, Phase 11 deployment must combine least-privilege runtime credentials (`caseno_runtime`), Neon automated/independent backups, and periodic off-database audit exports.
