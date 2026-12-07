-- CASENO Gaming Platform - Phase 5 Migration
-- Double-Entry Virtual Coin Ledger, Idempotency, Issuance & Reconciliation

-- CreateEnum
CREATE TYPE "CoinWalletAccountType" AS ENUM ('TREASURY', 'ISSUANCE_CONTRA', 'ADMIN', 'PLAYER');
CREATE TYPE "CoinTransactionType" AS ENUM ('TREASURY_ISSUANCE', 'SUPER_ADMIN_ALLOCATION', 'ADMIN_ALLOCATION', 'COMPENSATING_ADJUSTMENT');
CREATE TYPE "CoinTransactionStatus" AS ENUM ('COMPLETED', 'REJECTED');
CREATE TYPE "CoinLedgerEntryDirection" AS ENUM ('DEBIT', 'CREDIT');

-- CreateTable: coin_wallets
CREATE TABLE "coin_wallets" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID,
    "account_type" "CoinWalletAccountType" NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coin_wallets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_wallets_spendable_non_negative" CHECK ("account_type" = 'ISSUANCE_CONTRA' OR "balance" >= 0),
    CONSTRAINT "coin_wallets_owner_consistency" CHECK (
      ("account_type" IN ('TREASURY', 'ISSUANCE_CONTRA') AND "owner_user_id" IS NULL) OR
      ("account_type" IN ('ADMIN', 'PLAYER') AND "owner_user_id" IS NOT NULL)
    )
);

-- CreateTable: coin_transactions
CREATE TABLE "coin_transactions" (
    "id" UUID NOT NULL,
    "reference_code" VARCHAR(64) NOT NULL,
    "transaction_type" "CoinTransactionType" NOT NULL,
    "status" "CoinTransactionStatus" NOT NULL DEFAULT 'COMPLETED',
    "amount" BIGINT NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "source_wallet_id" UUID NOT NULL,
    "destination_wallet_id" UUID NOT NULL,
    "related_transaction_id" UUID,
    "idempotency_scope" VARCHAR(120) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "config_version" INTEGER NOT NULL DEFAULT 1,
    "remarks" VARCHAR(500),
    "request_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "coin_transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_transactions_positive_amount" CHECK ("amount" > 0),
    CONSTRAINT "coin_transactions_distinct_wallets" CHECK ("source_wallet_id" <> "destination_wallet_id")
);

-- CreateTable: coin_ledger_entries
CREATE TABLE "coin_ledger_entries" (
    "id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "direction" "CoinLedgerEntryDirection" NOT NULL,
    "amount" BIGINT NOT NULL,
    "balance_after" BIGINT NOT NULL,
    "prev_entry_hash" VARCHAR(128),
    "entry_hash" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_ledger_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_ledger_entries_positive_amount" CHECK ("amount" > 0)
);

-- CreateTable: coin_issuance_records
CREATE TABLE "coin_issuance_records" (
    "id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "treasury_balance_after" BIGINT NOT NULL,
    "total_issued_supply_after" BIGINT NOT NULL,
    "config_version" INTEGER NOT NULL DEFAULT 1,
    "request_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_issuance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_issuance_records_positive_amount" CHECK ("amount" > 0)
);

-- CreateTable: coin_reconciliation_runs
CREATE TABLE "coin_reconciliation_runs" (
    "id" UUID NOT NULL,
    "triggered_by_user_id" UUID,
    "status" VARCHAR(40) NOT NULL,
    "wallets_checked" INTEGER NOT NULL,
    "transactions_checked" INTEGER NOT NULL,
    "issues_found" INTEGER NOT NULL,
    "total_treasury_balance" BIGINT NOT NULL,
    "total_issued_supply" BIGINT NOT NULL,
    "total_distributed_balance" BIGINT NOT NULL,
    "request_id" VARCHAR(128),
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_reconciliation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: coin_reconciliation_issues
CREATE TABLE "coin_reconciliation_issues" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "issue_type" VARCHAR(60) NOT NULL,
    "severity" VARCHAR(20) NOT NULL,
    "wallet_id" UUID,
    "transaction_id" UUID,
    "expected_value" VARCHAR(128),
    "actual_value" VARCHAR(128),
    "description" VARCHAR(500) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_reconciliation_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "coin_wallets_owner_user_id_key" ON "coin_wallets"("owner_user_id");
CREATE UNIQUE INDEX "coin_wallets_single_system_account_idx" ON "coin_wallets"("account_type") WHERE "account_type" IN ('TREASURY', 'ISSUANCE_CONTRA');
CREATE INDEX "coin_wallets_account_type_idx" ON "coin_wallets"("account_type");
CREATE INDEX "coin_wallets_created_at_idx" ON "coin_wallets"("created_at");

CREATE UNIQUE INDEX "coin_transactions_reference_code_key" ON "coin_transactions"("reference_code");
CREATE UNIQUE INDEX "coin_transactions_actor_user_id_idempotency_scope_idempoten_key" ON "coin_transactions"("actor_user_id", "idempotency_scope", "idempotency_key");
CREATE INDEX "coin_transactions_transaction_type_created_at_idx" ON "coin_transactions"("transaction_type", "created_at");
CREATE INDEX "coin_transactions_actor_user_id_created_at_idx" ON "coin_transactions"("actor_user_id", "created_at");
CREATE INDEX "coin_transactions_source_wallet_id_created_at_idx" ON "coin_transactions"("source_wallet_id", "created_at");
CREATE INDEX "coin_transactions_destination_wallet_id_created_at_idx" ON "coin_transactions"("destination_wallet_id", "created_at");
CREATE INDEX "coin_transactions_related_transaction_id_idx" ON "coin_transactions"("related_transaction_id");
CREATE INDEX "coin_transactions_created_at_idx" ON "coin_transactions"("created_at");

CREATE INDEX "coin_ledger_entries_transaction_id_idx" ON "coin_ledger_entries"("transaction_id");
CREATE INDEX "coin_ledger_entries_wallet_id_created_at_idx" ON "coin_ledger_entries"("wallet_id", "created_at");
CREATE INDEX "coin_ledger_entries_created_at_idx" ON "coin_ledger_entries"("created_at");

CREATE UNIQUE INDEX "coin_issuance_records_transaction_id_key" ON "coin_issuance_records"("transaction_id");
CREATE INDEX "coin_issuance_records_actor_user_id_created_at_idx" ON "coin_issuance_records"("actor_user_id", "created_at");
CREATE INDEX "coin_issuance_records_created_at_idx" ON "coin_issuance_records"("created_at");

CREATE INDEX "coin_reconciliation_runs_started_at_idx" ON "coin_reconciliation_runs"("started_at");
CREATE INDEX "coin_reconciliation_runs_status_idx" ON "coin_reconciliation_runs"("status");
CREATE INDEX "coin_reconciliation_issues_run_id_idx" ON "coin_reconciliation_issues"("run_id");
CREATE INDEX "coin_reconciliation_issues_issue_type_idx" ON "coin_reconciliation_issues"("issue_type");

-- AddForeignKey
ALTER TABLE "coin_wallets" ADD CONSTRAINT "coin_wallets_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_source_wallet_id_fkey" FOREIGN KEY ("source_wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_destination_wallet_id_fkey" FOREIGN KEY ("destination_wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_related_transaction_id_fkey" FOREIGN KEY ("related_transaction_id") REFERENCES "coin_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_ledger_entries" ADD CONSTRAINT "coin_ledger_entries_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "coin_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_ledger_entries" ADD CONSTRAINT "coin_ledger_entries_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_issuance_records" ADD CONSTRAINT "coin_issuance_records_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "coin_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_issuance_records" ADD CONSTRAINT "coin_issuance_records_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_reconciliation_runs" ADD CONSTRAINT "coin_reconciliation_runs_triggered_by_user_id_fkey" FOREIGN KEY ("triggered_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "coin_reconciliation_issues" ADD CONSTRAINT "coin_reconciliation_issues_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "coin_reconciliation_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coin_reconciliation_issues" ADD CONSTRAINT "coin_reconciliation_issues_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "coin_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- Database-Level Accounting Immutability & Balanced Double-Entry Triggers
-- =============================================================================

-- 1. Prevent historical UPDATE/DELETE on coin_ledger_entries, coin_transactions, coin_issuance_records
CREATE OR REPLACE FUNCTION "prevent_coin_history_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Virtual coin accounting history (%) is append-only and cannot be modified or deleted.', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_prevent_coin_ledger_entry_mutation"
BEFORE UPDATE OR DELETE ON "coin_ledger_entries"
FOR EACH ROW
EXECUTE FUNCTION "prevent_coin_history_mutation"();

CREATE TRIGGER "trg_prevent_coin_transaction_mutation"
BEFORE UPDATE OR DELETE ON "coin_transactions"
FOR EACH ROW
EXECUTE FUNCTION "prevent_coin_history_mutation"();

CREATE TRIGGER "trg_prevent_coin_issuance_mutation"
BEFORE UPDATE OR DELETE ON "coin_issuance_records"
FOR EACH ROW
EXECUTE FUNCTION "prevent_coin_history_mutation"();

-- 2. Deferred constraint trigger verifying every COMPLETED transaction is balanced at COMMIT
CREATE OR REPLACE FUNCTION "verify_completed_coin_transaction_balanced"()
RETURNS TRIGGER AS $$
DECLARE
  credit_sum BIGINT;
  debit_sum BIGINT;
  entry_count INTEGER;
BEGIN
  IF NEW."status" <> 'COMPLETED' THEN
    RETURN NEW;
  END IF;

  SELECT
    COALESCE(SUM(CASE WHEN "direction" = 'CREDIT' THEN "amount" ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amount" ELSE 0 END), 0),
    COUNT(*)
  INTO credit_sum, debit_sum, entry_count
  FROM "coin_ledger_entries"
  WHERE "transaction_id" = NEW."id";

  IF entry_count < 2 OR credit_sum <> debit_sum OR credit_sum <> NEW."amount" THEN
    RAISE EXCEPTION 'Completed coin transaction % is unbalanced (entries=%, credit=%, debit=%, expected=%).',
      NEW."id", entry_count, credit_sum, debit_sum, NEW."amount"
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "trg_verify_completed_coin_transaction_balanced"
AFTER INSERT ON "coin_transactions"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION "verify_completed_coin_transaction_balanced"();

-- 3. Narrowly scoped SECURITY DEFINER wallet balance delta helper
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
