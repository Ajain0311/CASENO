# Database Privilege Separation

## 1. Role Separation Design (`prisma/privileges/phase5_roles_and_privileges.sql` & `phase6_roles_and_privileges.sql`)

| Role | Connection String | Permitted Operations | Prohibited Operations |
| --- | --- | --- | --- |
| `caseno_migrator` (owner) | `DIRECT_DATABASE_URL` | DDL migrations (`prisma migrate deploy`), privilege setup | Never used by runtime API |
| `caseno_runtime` | `DATABASE_URL` (pooled) | `SELECT`/`INSERT`/`UPDATE` on operational tables (plus `DELETE` on user `notifications`), `SELECT`/`INSERT` only on append-only audit/ledger/return-history tables, `EXECUTE` on `caseno_apply_wallet_delta`, `caseno_apply_wallet_reservation_delta`, and `caseno_settle_reserved_wallet_debit` | No DDL, no `TRUNCATE`, no `UPDATE`/`DELETE` on `audit_logs`, `coin_ledger_entries`, `coin_transactions`, `coin_issuance_records`, or `coin_return_status_history`; no direct `UPDATE` on `coin_wallets`; no `DELETE` on `coin_return_requests`, `coin_reservations`, or `attachments` |
| `caseno_readonly` | Reporting / Audit export | `SELECT` on non-secret operational, audit, return, and ledger tables | No writes, no access to `users` password hashes, `sessions`, `mfa_recovery_codes`, `password_reset_tokens` |

## 2. `SECURITY DEFINER` Function Hardening

- `public.caseno_apply_wallet_delta(p_wallet_id, p_expected_version, p_delta)` (updated in Phase 6 so debits cannot reduce `balance` below `reserved_balance`).
- `public.caseno_apply_wallet_reservation_delta(p_wallet_id, p_expected_version, p_reserved_delta)` (Phase 6 atomic reservation & release on `PLAYER` wallets enforcing `0 <= reserved_balance <= balance`).
- `public.caseno_settle_reserved_wallet_debit(p_wallet_id, p_expected_version, p_debit_amount)` (Phase 6 atomic settlement decrementing both `balance` and `reserved_balance` in one version-checked `UPDATE`).

All functions configure `SET search_path = pg_catalog, public`, use explicit `FOR UPDATE` locking, revoke `PUBLIC` execute, and grant `EXECUTE` exclusively to `caseno_runtime`.

## 3. Provisioning & Migration Execution Order (Phase 11)
1. Run `pnpm db:migrate:deploy` using `DIRECT_DATABASE_URL` (migration role).
2. Execute `prisma/privileges/phase5_roles_and_privileges.sql` followed by `prisma/privileges/phase6_roles_and_privileges.sql` once as database owner, and assign a strong password to the login role backing `caseno_runtime`.
3. Set `DATABASE_URL` in Vercel / runtime environment to the `caseno_runtime` pooled Neon connection string.
4. Run `pnpm verify:phase5`, `pnpm verify:phase6`, and live privilege verification checks in `docs/PENDING_VERIFICATION.md`.
