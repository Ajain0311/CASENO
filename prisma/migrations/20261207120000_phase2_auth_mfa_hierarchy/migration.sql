-- CASENO Gaming Platform - Phase 2 Migration
-- Authentication, Database Sessions, TOTP MFA, Rate Limiting & Hierarchy Integrity

-- AlterTable: users
ALTER TABLE "users"
  ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "temporary_password_expires_at" TIMESTAMPTZ(6),
  ADD COLUMN "password_changed_at" TIMESTAMPTZ(6),
  ADD COLUMN "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mfa_secret_encrypted" TEXT,
  ADD COLUMN "mfa_pending_secret_encrypted" TEXT,
  ADD COLUMN "mfa_last_used_step" BIGINT,
  ADD COLUMN "mfa_failed_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "mfa_locked_until" TIMESTAMPTZ(6);

-- AlterTable: sessions
ALTER TABLE "sessions"
  ADD COLUMN "csrf_token_hash" VARCHAR(128) NOT NULL DEFAULT '',
  ADD COLUMN "mfa_verified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "revoked_reason" VARCHAR(100);

ALTER TABLE "sessions"
  ALTER COLUMN "csrf_token_hash" DROP DEFAULT;

-- CreateTable: mfa_recovery_codes
CREATE TABLE "mfa_recovery_codes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" VARCHAR(128) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_recovery_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable: password_reset_tokens
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "issued_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable: rate_limit_buckets
CREATE TABLE "rate_limit_buckets" (
    "key" VARCHAR(255) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "window_expires_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rate_limit_buckets_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "mfa_recovery_codes_user_id_code_hash_key" ON "mfa_recovery_codes"("user_id", "code_hash");
CREATE INDEX "mfa_recovery_codes_user_id_used_at_idx" ON "mfa_recovery_codes"("user_id", "used_at");
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");
CREATE INDEX "password_reset_tokens_user_id_used_at_idx" ON "password_reset_tokens"("user_id", "used_at");
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");
CREATE INDEX "rate_limit_buckets_window_expires_at_idx" ON "rate_limit_buckets"("window_expires_at");

-- AddForeignKey
ALTER TABLE "mfa_recovery_codes" ADD CONSTRAINT "mfa_recovery_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_issued_by_user_id_fkey" FOREIGN KEY ("issued_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- Database-Level Security & Hierarchy Integrity Triggers
-- =============================================================================

-- 1. Enforce single primary SUPER_ADMIN account in PostgreSQL
CREATE OR REPLACE FUNCTION "enforce_single_super_admin"()
RETURNS TRIGGER AS $$
DECLARE
  new_role "RoleType";
  existing_count INTEGER;
BEGIN
  SELECT "name" INTO new_role FROM "roles" WHERE "id" = NEW."role_id";

  IF new_role = 'SUPER_ADMIN' THEN
    SELECT COUNT(*) INTO existing_count
    FROM "users" u
    JOIN "roles" r ON r."id" = u."role_id"
    WHERE r."name" = 'SUPER_ADMIN'
      AND u."id" <> NEW."id";

    IF existing_count > 0 THEN
      RAISE EXCEPTION 'Only one primary SUPER_ADMIN account is permitted.'
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_enforce_single_super_admin"
BEFORE INSERT OR UPDATE OF "role_id" ON "users"
FOR EACH ROW
EXECUTE FUNCTION "enforce_single_super_admin"();

-- 2. Enforce strict 3-tier hierarchy (SUPER_ADMIN -> ADMIN -> PLAYER), no cycles
CREATE OR REPLACE FUNCTION "enforce_user_hierarchy_integrity"()
RETURNS TRIGGER AS $$
DECLARE
  parent_role "RoleType";
  child_role "RoleType";
BEGIN
  IF NEW."parent_user_id" = NEW."child_user_id" THEN
    RAISE EXCEPTION 'A user cannot be their own parent.'
      USING ERRCODE = '23514';
  END IF;

  SELECT r."name" INTO parent_role
  FROM "users" u
  JOIN "roles" r ON r."id" = u."role_id"
  WHERE u."id" = NEW."parent_user_id";

  SELECT r."name" INTO child_role
  FROM "users" u
  JOIN "roles" r ON r."id" = u."role_id"
  WHERE u."id" = NEW."child_user_id";

  IF parent_role IS NULL OR child_role IS NULL THEN
    RAISE EXCEPTION 'Both parent and child users must exist with valid roles.'
      USING ERRCODE = '23503';
  END IF;

  IF child_role = 'SUPER_ADMIN' THEN
    RAISE EXCEPTION 'SUPER_ADMIN cannot have a parent user.'
      USING ERRCODE = '23514';
  ELSIF child_role = 'ADMIN' THEN
    IF parent_role <> 'SUPER_ADMIN' OR NEW."hierarchy_depth" <> 1 THEN
      RAISE EXCEPTION 'ADMIN accounts must have SUPER_ADMIN as parent with hierarchy_depth = 1.'
        USING ERRCODE = '23514';
    END IF;
  ELSIF child_role = 'PLAYER' THEN
    IF parent_role <> 'ADMIN' OR NEW."hierarchy_depth" <> 2 THEN
      RAISE EXCEPTION 'PLAYER accounts must have ADMIN as parent with hierarchy_depth = 2.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_enforce_user_hierarchy_integrity"
BEFORE INSERT OR UPDATE ON "user_hierarchy"
FOR EACH ROW
EXECUTE FUNCTION "enforce_user_hierarchy_integrity"();

-- 3. Enforce append-only audit_logs at database level
CREATE OR REPLACE FUNCTION "prevent_audit_log_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and historical records cannot be modified or deleted.'
    USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_prevent_audit_log_update_delete"
BEFORE UPDATE OR DELETE ON "audit_logs"
FOR EACH ROW
EXECUTE FUNCTION "prevent_audit_log_mutation"();
