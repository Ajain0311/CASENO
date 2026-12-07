# Database Privilege Separation

## 1. Role Separation Design (`prisma/privileges/phase5_roles_and_privileges.sql`)

| Role | Connection String | Permitted Operations | Prohibited Operations |
| --- | --- | --- | --- |
| `caseno_migrator` (owner) | `DIRECT_DATABASE_URL` | DDL migrations (`prisma migrate deploy`), privilege setup | Never used by runtime API |
| `caseno_runtime` | `DATABASE_URL` (pooled) | `SELECT`/`INSERT`/`UPDATE` on operational tables, `SELECT`/`INSERT` only on append-only audit/ledger tables, `EXECUTE` on `caseno_apply_wallet_delta` | No DDL, no `TRUNCATE`, no `UPDATE`/`DELETE` on `audit_logs` or ledger history, no direct `UPDATE` on `coin_wallets` |
| `caseno_readonly` | Reporting / Audit export | `SELECT` on non-secret operational, audit, and ledger tables | No writes, no access to `users` password hashes, `sessions`, `mfa_recovery_codes`, `password_reset_tokens` |

## 2. `SECURITY DEFINER` Function Hardening

`public.caseno_apply_wallet_delta(p_wallet_id UUID, p_expected_version INTEGER, p_delta BIGINT)`:
- Configured with `SET search_path = pg_catalog, public` to prevent search-path hijacking.
- Uses fully qualified `public."coin_wallets"` table references and zero dynamic SQL.
- Validates non-null arguments and non-zero delta (`22023`).
- Locks row with `FOR UPDATE` matching optimistic `version`, enforces non-negative balance for non-contra wallets, and atomically increments `version`.
- `REVOKE ALL FROM PUBLIC`, `GRANT EXECUTE` exclusively to `caseno_runtime`.

## 3. Provisioning & Migration Execution Order (Phase 11)
1. Run `pnpm db:migrate:deploy` using `DIRECT_DATABASE_URL` (migration role).
2. Execute `prisma/privileges/phase5_roles_and_privileges.sql` once as database owner, and assign a strong password to the login role backing `caseno_runtime`.
3. Set `DATABASE_URL` in Vercel / runtime environment to the `caseno_runtime` pooled Neon connection string.
4. Run `pnpm verify:phase5` and live privilege verification checks in `docs/PENDING_VERIFICATION.md`.
