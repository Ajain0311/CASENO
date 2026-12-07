# Virtual Coin Reconciliation

## 1. Purpose & Serverless Execution

`runCoinReconciliation` (`apps/api/src/modules/coins/coin-reconciliation.service.ts`) performs an on-demand, Vercel-serverless-compatible integrity verification without background worker processes or permanent daemons.

## 2. Checks Executed Per Run
1. **Wallet Balance Parity**: Compares each `coin_wallets.balance` against `SUM(CREDIT) - SUM(DEBIT)` in `coin_ledger_entries` (`BALANCE_MISMATCH`).
2. **Spendable Non-Negativity**: Verifies no `TREASURY`, `ADMIN`, or `PLAYER` wallet has `balance < 0` (`BALANCE_MISMATCH`).
3. **Balanced Completed Transactions**: Verifies every `COMPLETED` `coin_transactions` row has `>= 2` entries and `SUM(CREDIT) == SUM(DEBIT) == amount` (`MISSING_LEDGER_ENTRIES` / `UNBALANCED_TRANSACTION`).
4. **Duplicate Reference Detection**: Checks `coin_transactions.reference_code` uniqueness (`DUPLICATE_REFERENCE`).
5. **Ownership Relationship Integrity**: Ensures all personal `ADMIN` / `PLAYER` wallets reference valid users (`INVALID_RELATIONSHIP`).
6. **Supply Conservation**: Verifies `-ISSUANCE_CONTRA == TREASURY + SUM(ADMIN) + SUM(PLAYER) == SUM(coin_issuance_records.amount)` (`SUPPLY_MISMATCH`).

## 3. Discrepancy Handling Policy
- Detected issues are persisted in `coin_reconciliation_runs` and `coin_reconciliation_issues` and logged to `audit_logs` (`COIN_DISCREPANCY_DETECTED`).
- **Balances are NEVER automatically overwritten** during reconciliation.
- Authorized remediation requires a Super Admin `COMPENSATING_ADJUSTMENT` referencing an existing transaction ID with a documented reason (or database-level forensic investigation if caused by external tampering).

## 4. Future Zero-Cost Scheduling Options (Phase 11)
- Vercel Cron Jobs (Hobby tier supports daily cron triggers calling a secured internal endpoint) or GitHub Actions scheduled workflow invoking an authenticated reconciliation check — deferred to Phase 11 without paid services.
