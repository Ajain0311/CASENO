-- =============================================================================
-- CASENO Gaming Platform — PostgreSQL Least-Privilege Role & Security Setup
--
-- Execution order during infrastructure provisioning (Phase 11):
--   1. Apply all Prisma migrations using the DDL-capable migration role
--      (DIRECT_DATABASE_URL / caseno_migrator).
--   2. Execute this privilege script once as the database owner / migrator.
--   3. Configure DATABASE_URL to connect as `caseno_runtime` (never db owner).
--
-- NOTE: Database-owner credentials remain privileged in PostgreSQL; this script
-- enforces privilege separation against ordinary runtime compromise.
-- =============================================================================

-- 1. Create dedicated roles if they do not exist (passwords must be injected securely via Neon console)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'caseno_runtime') THEN
    CREATE ROLE caseno_runtime NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'caseno_readonly') THEN
    CREATE ROLE caseno_readonly NOLOGIN;
  END IF;
END
$$;

-- 2. Revoke public defaults
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;

-- 3. Grant schema usage
GRANT USAGE ON SCHEMA public TO caseno_runtime;
GRANT USAGE ON SCHEMA public TO caseno_readonly;

-- 4. Runtime application privileges (DML only; NO DDL, NO TRUNCATE)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.sessions,
  public.rate_limit_buckets,
  public.mfa_recovery_codes,
  public.password_reset_tokens
TO caseno_runtime;

GRANT SELECT, INSERT, UPDATE ON TABLE
  public.users,
  public.user_hierarchy,
  public.roles,
  public.permissions,
  public.role_permissions,
  public.system_settings,
  public.game_catalog
TO caseno_runtime;

-- Append-only tables: SELECT + INSERT only (NO UPDATE, NO DELETE, NO TRUNCATE)
GRANT SELECT, INSERT ON TABLE
  public.audit_logs,
  public.system_setting_history,
  public.coin_transactions,
  public.coin_ledger_entries,
  public.coin_issuance_records,
  public.coin_reconciliation_runs,
  public.coin_reconciliation_issues
TO caseno_runtime;

-- Wallet table: runtime may SELECT and INSERT zero-balance wallets;
-- direct arbitrary balance UPDATE from runtime SQL is revoked when using the
-- narrowly scoped SECURITY DEFINER accounting function below.
GRANT SELECT, INSERT ON TABLE public.coin_wallets TO caseno_runtime;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.coin_wallets FROM caseno_runtime;

-- 5. Narrowly scoped SECURITY DEFINER function for audited wallet balance updates
--    Only updates balance + version when matching expected version and wallet ID.
CREATE OR REPLACE FUNCTION public.caseno_apply_wallet_delta(
  p_wallet_id UUID,
  p_expected_version INTEGER,
  p_delta BIGINT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_account_type public."CoinWalletAccountType";
  v_current_balance BIGINT;
  v_new_balance BIGINT;
BEGIN
  IF p_wallet_id IS NULL OR p_expected_version IS NULL OR p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Invalid arguments for caseno_apply_wallet_delta'
      USING ERRCODE = '22023';
  END IF;

  SELECT "account_type", "balance"
  INTO v_account_type, v_current_balance
  FROM public."coin_wallets"
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found or optimistic version mismatch (%).', p_wallet_id
      USING ERRCODE = '40001';
  END IF;

  v_new_balance := v_current_balance + p_delta;

  IF v_account_type <> 'ISSUANCE_CONTRA' AND v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient balance on wallet %.', p_wallet_id
      USING ERRCODE = '23514';
  END IF;

  UPDATE public."coin_wallets"
  SET "balance" = v_new_balance,
      "version" = "version" + 1,
      "updated_at" = NOW()
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version;

  RETURN v_new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.caseno_apply_wallet_delta(UUID, INTEGER, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.caseno_apply_wallet_delta(UUID, INTEGER, BIGINT) TO caseno_runtime;

-- Narrowly scoped SECURITY DEFINER helper to acquire deterministic FOR UPDATE locks on coin_wallets
-- without granting direct arbitrary UPDATE privilege on public.coin_wallets to caseno_runtime.
CREATE OR REPLACE FUNCTION public.caseno_lock_coin_wallets(
  p_wallet_ids UUID[]
)
RETURNS TABLE (
  "id" UUID,
  "account_type" TEXT,
  "balance" BIGINT,
  "reserved_balance" BIGINT,
  "version" INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_wallet_ids IS NULL OR cardinality(p_wallet_ids) = 0 THEN
    RAISE EXCEPTION 'Invalid arguments for caseno_lock_coin_wallets'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    w."id",
    w."account_type"::text AS "account_type",
    w."balance",
    w."reserved_balance",
    w."version"
  FROM public."coin_wallets" w
  WHERE w."id" = ANY(p_wallet_ids)
  ORDER BY w."id" ASC
  FOR UPDATE;
END;
$$;

REVOKE ALL ON FUNCTION public.caseno_lock_coin_wallets(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.caseno_lock_coin_wallets(UUID[]) TO caseno_runtime;

-- 6. Read-only reporting role (excludes sensitive auth credentials & secrets tables)
GRANT SELECT ON TABLE
  public.roles,
  public.user_hierarchy,
  public.system_settings,
  public.system_setting_history,
  public.game_catalog,
  public.audit_logs,
  public.coin_wallets,
  public.coin_transactions,
  public.coin_ledger_entries,
  public.coin_issuance_records,
  public.coin_reconciliation_runs,
  public.coin_reconciliation_issues
TO caseno_readonly;
