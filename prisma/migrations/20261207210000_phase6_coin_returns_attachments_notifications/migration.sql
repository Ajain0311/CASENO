-- CASENO Gaming Platform - Phase 6 Migration
-- Virtual Coin Return Requests, Atomic Balance Reservations, Staged Private Attachments & Notifications

-- 1. Extend CoinTransactionType
ALTER TYPE "CoinTransactionType" ADD VALUE IF NOT EXISTS 'COIN_RETURN';

-- 2. Phase 6 Enums
CREATE TYPE "CoinReturnRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED');
CREATE TYPE "CoinReturnProcessingMode" AS ENUM ('MANUAL_APPROVAL', 'AUTOMATIC');
CREATE TYPE "CoinReservationStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'RELEASED');
CREATE TYPE "TemporaryUploadSessionStatus" AS ENUM ('PENDING_UPLOAD', 'COMPLETED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "AttachmentStatus" AS ENUM ('STAGED', 'ATTACHED', 'EXPIRED', 'DELETED');
CREATE TYPE "NotificationCategory" AS ENUM ('RETURN_REQUEST', 'ACCOUNT_ACTIVITY', 'SYSTEM');
CREATE TYPE "NotificationEventType" AS ENUM (
  'RETURN_REQUEST_SUBMITTED',
  'RETURN_REQUEST_COMPLETED',
  'RETURN_REQUEST_REJECTED',
  'RETURN_REQUEST_CANCELLED',
  'RETURN_REQUEST_EXPIRED'
);

-- 3. Extend coin_wallets with reserved_balance and strict invariant CHECK
ALTER TABLE "coin_wallets"
  ADD COLUMN "reserved_balance" BIGINT NOT NULL DEFAULT 0;

ALTER TABLE "coin_wallets"
  ADD CONSTRAINT "coin_wallets_reserved_non_negative"
  CHECK (
    "reserved_balance" >= 0
    AND (
      ("account_type" = 'ISSUANCE_CONTRA' AND "reserved_balance" = 0)
      OR ("account_type" <> 'ISSUANCE_CONTRA' AND "reserved_balance" <= "balance")
    )
  );

-- 4. Update caseno_apply_wallet_delta so ordinary debits cannot spend reserved coins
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
  v_current_reserved BIGINT;
  v_new_balance BIGINT;
BEGIN
  IF p_wallet_id IS NULL OR p_expected_version IS NULL OR p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Invalid arguments for caseno_apply_wallet_delta'
      USING ERRCODE = '22023';
  END IF;

  SELECT "account_type", "balance", "reserved_balance"
  INTO v_account_type, v_current_balance, v_current_reserved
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

  IF v_account_type <> 'ISSUANCE_CONTRA' AND v_new_balance < v_current_reserved THEN
    RAISE EXCEPTION 'Operation cannot reduce wallet balance below reserved funds on wallet %.', p_wallet_id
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

-- 5. Narrowly scoped reservation delta helper (reserve +amount or release -amount)
CREATE OR REPLACE FUNCTION public.caseno_apply_wallet_reservation_delta(
  p_wallet_id UUID,
  p_expected_version INTEGER,
  p_reserved_delta BIGINT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_account_type public."CoinWalletAccountType";
  v_current_balance BIGINT;
  v_current_reserved BIGINT;
  v_new_reserved BIGINT;
BEGIN
  IF p_wallet_id IS NULL OR p_expected_version IS NULL OR p_reserved_delta IS NULL OR p_reserved_delta = 0 THEN
    RAISE EXCEPTION 'Invalid arguments for caseno_apply_wallet_reservation_delta'
      USING ERRCODE = '22023';
  END IF;

  SELECT "account_type", "balance", "reserved_balance"
  INTO v_account_type, v_current_balance, v_current_reserved
  FROM public."coin_wallets"
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found or optimistic version mismatch (%).', p_wallet_id
      USING ERRCODE = '40001';
  END IF;

  IF v_account_type <> 'PLAYER' THEN
    RAISE EXCEPTION 'Reservations are supported only on PLAYER wallets (%).', p_wallet_id
      USING ERRCODE = '22023';
  END IF;

  v_new_reserved := v_current_reserved + p_reserved_delta;

  IF v_new_reserved < 0 OR v_new_reserved > v_current_balance THEN
    RAISE EXCEPTION 'Reserved balance out of available bounds on wallet %.', p_wallet_id
      USING ERRCODE = '23514';
  END IF;

  UPDATE public."coin_wallets"
  SET "reserved_balance" = v_new_reserved,
      "version" = "version" + 1,
      "updated_at" = NOW()
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version;

  RETURN v_new_reserved;
END;
$$;

REVOKE ALL ON FUNCTION public.caseno_apply_wallet_reservation_delta(UUID, INTEGER, BIGINT) FROM PUBLIC;

-- 6. Atomic single-UPDATE reserved debit settlement (balance -= amt AND reserved_balance -= amt)
CREATE OR REPLACE FUNCTION public.caseno_settle_reserved_wallet_debit(
  p_wallet_id UUID,
  p_expected_version INTEGER,
  p_debit_amount BIGINT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_account_type public."CoinWalletAccountType";
  v_current_balance BIGINT;
  v_current_reserved BIGINT;
  v_new_balance BIGINT;
  v_new_reserved BIGINT;
BEGIN
  IF p_wallet_id IS NULL OR p_expected_version IS NULL OR p_debit_amount IS NULL OR p_debit_amount <= 0 THEN
    RAISE EXCEPTION 'Invalid arguments for caseno_settle_reserved_wallet_debit'
      USING ERRCODE = '22023';
  END IF;

  SELECT "account_type", "balance", "reserved_balance"
  INTO v_account_type, v_current_balance, v_current_reserved
  FROM public."coin_wallets"
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found or optimistic version mismatch (%).', p_wallet_id
      USING ERRCODE = '40001';
  END IF;

  IF v_account_type <> 'PLAYER' THEN
    RAISE EXCEPTION 'Reserved debit settlement applies only to PLAYER wallets (%).', p_wallet_id
      USING ERRCODE = '22023';
  END IF;

  v_new_balance := v_current_balance - p_debit_amount;
  v_new_reserved := v_current_reserved - p_debit_amount;

  IF v_new_reserved < 0 OR v_new_balance < 0 OR v_new_reserved > v_new_balance THEN
    RAISE EXCEPTION 'Insufficient reserved or total balance on wallet %.', p_wallet_id
      USING ERRCODE = '23514';
  END IF;

  UPDATE public."coin_wallets"
  SET "balance" = v_new_balance,
      "reserved_balance" = v_new_reserved,
      "version" = "version" + 1,
      "updated_at" = NOW()
  WHERE "id" = p_wallet_id
    AND "version" = p_expected_version;

  RETURN v_new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.caseno_settle_reserved_wallet_debit(UUID, INTEGER, BIGINT) FROM PUBLIC;

-- 7. CreateTable: coin_return_requests
CREATE TABLE "coin_return_requests" (
    "id" UUID NOT NULL,
    "reference_code" VARCHAR(64) NOT NULL,
    "status" "CoinReturnRequestStatus" NOT NULL DEFAULT 'PENDING',
    "processing_mode" "CoinReturnProcessingMode" NOT NULL,
    "amount" BIGINT NOT NULL,
    "player_user_id" UUID NOT NULL,
    "parent_admin_user_id" UUID NOT NULL,
    "source_wallet_id" UUID NOT NULL,
    "destination_wallet_id" UUID NOT NULL,
    "remarks" VARCHAR(500),
    "rejection_reason" VARCHAR(500),
    "cancellation_reason" VARCHAR(500),
    "reviewed_by_user_id" UUID,
    "cancelled_by_user_id" UUID,
    "settlement_transaction_id" UUID,
    "idempotency_scope" VARCHAR(120) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "request_fingerprint" VARCHAR(128) NOT NULL,
    "config_version" INTEGER NOT NULL DEFAULT 1,
    "policy_snapshot" JSONB NOT NULL,
    "request_id" VARCHAR(128),
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "approved_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "rejected_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "expired_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coin_return_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_return_requests_positive_amount" CHECK ("amount" > 0),
    CONSTRAINT "coin_return_requests_distinct_wallets" CHECK ("source_wallet_id" <> "destination_wallet_id"),
    CONSTRAINT "coin_return_requests_distinct_users" CHECK ("player_user_id" <> "parent_admin_user_id"),
    CONSTRAINT "coin_return_requests_completed_tx_check" CHECK (
      ("status" = 'COMPLETED' AND "settlement_transaction_id" IS NOT NULL)
      OR ("status" <> 'COMPLETED' AND "settlement_transaction_id" IS NULL)
    )
);

-- 8. CreateTable: coin_return_status_history
CREATE TABLE "coin_return_status_history" (
    "id" UUID NOT NULL,
    "return_request_id" UUID NOT NULL,
    "from_status" "CoinReturnRequestStatus",
    "to_status" "CoinReturnRequestStatus" NOT NULL,
    "actor_user_id" UUID,
    "reason" VARCHAR(500),
    "transaction_id" UUID,
    "request_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_return_status_history_pkey" PRIMARY KEY ("id")
);

-- 9. CreateTable: coin_reservations
CREATE TABLE "coin_reservations" (
    "id" UUID NOT NULL,
    "return_request_id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "status" "CoinReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "release_reason" VARCHAR(200),
    "consumed_transaction_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumed_at" TIMESTAMPTZ(6),
    "released_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "coin_reservations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coin_reservations_positive_amount" CHECK ("amount" > 0)
);

-- 10. CreateTable: temporary_upload_sessions
CREATE TABLE "temporary_upload_sessions" (
    "id" UUID NOT NULL,
    "uploader_user_id" UUID NOT NULL,
    "status" "TemporaryUploadSessionStatus" NOT NULL DEFAULT 'PENDING_UPLOAD',
    "storage_provider" VARCHAR(32) NOT NULL,
    "bucket" VARCHAR(128) NOT NULL,
    "object_key" VARCHAR(512) NOT NULL,
    "expected_mime_type" VARCHAR(64) NOT NULL,
    "max_byte_size" INTEGER NOT NULL,
    "original_filename" VARCHAR(120) NOT NULL,
    "expected_sha256" VARCHAR(64) NOT NULL,
    "expected_width" INTEGER,
    "expected_height" INTEGER,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "temporary_upload_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "temporary_upload_sessions_size_bounds" CHECK ("max_byte_size" > 0 AND "max_byte_size" <= 10485760)
);

-- 11. CreateTable: attachments
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "upload_session_id" UUID NOT NULL,
    "uploader_user_id" UUID NOT NULL,
    "return_request_id" UUID,
    "status" "AttachmentStatus" NOT NULL DEFAULT 'STAGED',
    "storage_provider" VARCHAR(32) NOT NULL,
    "bucket" VARCHAR(128) NOT NULL,
    "object_key" VARCHAR(512) NOT NULL,
    "mime_type" VARCHAR(64) NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "original_filename" VARCHAR(120) NOT NULL,
    "sha256_checksum" VARCHAR(64) NOT NULL,
    "exif_stripped" BOOLEAN NOT NULL DEFAULT false,
    "expires_at" TIMESTAMPTZ(6),
    "attached_at" TIMESTAMPTZ(6),
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attachments_byte_size_bounds" CHECK ("byte_size" > 0 AND "byte_size" <= 10485760),
    CONSTRAINT "attachments_linkage_consistency" CHECK (
      ("status" = 'ATTACHED' AND "return_request_id" IS NOT NULL)
      OR ("status" <> 'ATTACHED' AND "return_request_id" IS NULL)
    )
);

-- 12. CreateTable: notifications
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipient_user_id" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "event_type" "NotificationEventType" NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "message" VARCHAR(500) NOT NULL,
    "resource_type" VARCHAR(60),
    "resource_id" UUID,
    "action_url" VARCHAR(255),
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- 13. Indexes
CREATE UNIQUE INDEX "coin_return_requests_reference_code_key" ON "coin_return_requests"("reference_code");
CREATE UNIQUE INDEX "coin_return_requests_settlement_transaction_id_key" ON "coin_return_requests"("settlement_transaction_id");
CREATE UNIQUE INDEX "coin_return_requests_player_user_id_idempotency_scope_idemp_key" ON "coin_return_requests"("player_user_id", "idempotency_scope", "idempotency_key");
CREATE INDEX "coin_return_requests_player_user_id_status_created_at_idx" ON "coin_return_requests"("player_user_id", "status", "created_at");
CREATE INDEX "coin_return_requests_parent_admin_user_id_status_created_at_idx" ON "coin_return_requests"("parent_admin_user_id", "status", "created_at");
CREATE INDEX "coin_return_requests_status_expires_at_idx" ON "coin_return_requests"("status", "expires_at");
CREATE INDEX "coin_return_requests_submitted_at_idx" ON "coin_return_requests"("submitted_at");

CREATE INDEX "coin_return_status_history_return_request_id_created_at_idx" ON "coin_return_status_history"("return_request_id", "created_at");
CREATE INDEX "coin_return_status_history_created_at_idx" ON "coin_return_status_history"("created_at");

CREATE UNIQUE INDEX "coin_reservations_return_request_id_key" ON "coin_reservations"("return_request_id");
CREATE INDEX "coin_reservations_wallet_id_status_idx" ON "coin_reservations"("wallet_id", "status");
CREATE INDEX "coin_reservations_status_created_at_idx" ON "coin_reservations"("status", "created_at");

CREATE UNIQUE INDEX "temporary_upload_sessions_object_key_key" ON "temporary_upload_sessions"("object_key");
CREATE INDEX "temporary_upload_sessions_uploader_user_id_status_idx" ON "temporary_upload_sessions"("uploader_user_id", "status");
CREATE INDEX "temporary_upload_sessions_status_expires_at_idx" ON "temporary_upload_sessions"("status", "expires_at");

CREATE UNIQUE INDEX "attachments_upload_session_id_key" ON "attachments"("upload_session_id");
CREATE UNIQUE INDEX "attachments_return_request_id_key" ON "attachments"("return_request_id");
CREATE UNIQUE INDEX "attachments_object_key_key" ON "attachments"("object_key");
CREATE INDEX "attachments_uploader_user_id_status_idx" ON "attachments"("uploader_user_id", "status");
CREATE INDEX "attachments_status_expires_at_idx" ON "attachments"("status", "expires_at");

CREATE INDEX "notifications_recipient_user_id_is_read_created_at_idx" ON "notifications"("recipient_user_id", "is_read", "created_at");
CREATE INDEX "notifications_recipient_user_id_created_at_idx" ON "notifications"("recipient_user_id", "created_at");

-- 14. Foreign Keys
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_player_user_id_fkey" FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_parent_admin_user_id_fkey" FOREIGN KEY ("parent_admin_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_source_wallet_id_fkey" FOREIGN KEY ("source_wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_destination_wallet_id_fkey" FOREIGN KEY ("destination_wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_reviewed_by_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_cancelled_by_user_id_fkey" FOREIGN KEY ("cancelled_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "coin_return_requests" ADD CONSTRAINT "coin_return_requests_settlement_transaction_id_fkey" FOREIGN KEY ("settlement_transaction_id") REFERENCES "coin_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "coin_return_status_history" ADD CONSTRAINT "coin_return_status_history_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "coin_return_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_return_status_history" ADD CONSTRAINT "coin_return_status_history_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "coin_return_status_history" ADD CONSTRAINT "coin_return_status_history_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "coin_transactions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "coin_reservations" ADD CONSTRAINT "coin_reservations_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "coin_return_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "coin_reservations" ADD CONSTRAINT "coin_reservations_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "coin_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "temporary_upload_sessions" ADD CONSTRAINT "temporary_upload_sessions_uploader_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "attachments" ADD CONSTRAINT "attachments_upload_session_id_fkey" FOREIGN KEY ("upload_session_id") REFERENCES "temporary_upload_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_uploader_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_return_request_id_fkey" FOREIGN KEY ("return_request_id") REFERENCES "coin_return_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 15. Phase 6 Immutability & Reservation Single-Settlement Triggers
CREATE TRIGGER "trg_prevent_coin_return_history_mutation"
BEFORE UPDATE OR DELETE ON "coin_return_status_history"
FOR EACH ROW
EXECUTE FUNCTION "prevent_coin_history_mutation"();

CREATE OR REPLACE FUNCTION "prevent_reservation_double_settlement"()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD."status" <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Coin reservation % is already terminal (%) and cannot be modified.', OLD."id", OLD."status"
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_prevent_reservation_double_settlement"
BEFORE UPDATE ON "coin_reservations"
FOR EACH ROW
EXECUTE FUNCTION "prevent_reservation_double_settlement"();

CREATE OR REPLACE FUNCTION "prevent_attached_attachment_tampering"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" = 'ATTACHED' OR OLD."return_request_id" IS NOT NULL THEN
      RAISE EXCEPTION 'Attached attachment % cannot be deleted directly.', OLD."id"
        USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."status" = 'ATTACHED' THEN
    IF NEW."return_request_id" IS DISTINCT FROM OLD."return_request_id"
       OR NEW."object_key" IS DISTINCT FROM OLD."object_key"
       OR NEW."uploader_user_id" IS DISTINCT FROM OLD."uploader_user_id" THEN
      RAISE EXCEPTION 'Attachment % cannot be detached or reassigned once attached.', OLD."id"
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_prevent_attached_attachment_tampering"
BEFORE UPDATE OR DELETE ON "attachments"
FOR EACH ROW
EXECUTE FUNCTION "prevent_attached_attachment_tampering"();
