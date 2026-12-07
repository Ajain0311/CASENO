-- CASENO Gaming Platform - Phase 3 Migration
-- Super Admin Profile Fields, Suspension Metadata, Config Versioning/History & Game Catalog

-- AlterTable: users
ALTER TABLE "users"
  ADD COLUMN "mobile_number" VARCHAR(32),
  ADD COLUMN "admin_notes" TEXT,
  ADD COLUMN "suspended_at" TIMESTAMPTZ(6),
  ADD COLUMN "suspended_reason" VARCHAR(500),
  ADD COLUMN "suspended_by_user_id" UUID;

-- AlterTable: system_settings
ALTER TABLE "system_settings"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable: system_setting_history
CREATE TABLE "system_setting_history" (
    "id" UUID NOT NULL,
    "setting_id" UUID NOT NULL,
    "setting_key" VARCHAR(100) NOT NULL,
    "previous_value" JSONB,
    "new_value" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "changed_by_user_id" UUID,
    "change_reason" VARCHAR(255),
    "request_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_setting_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable: game_catalog
CREATE TABLE "game_catalog" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "description" VARCHAR(1000),
    "thumbnail_ref" VARCHAR(500),
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "is_playable" BOOLEAN NOT NULL DEFAULT false,
    "maintenance_mode" BOOLEAN NOT NULL DEFAULT false,
    "supported_difficulties" JSONB NOT NULL,
    "game_config" JSONB NOT NULL,
    "config_version" INTEGER NOT NULL DEFAULT 1,
    "created_by_user_id" UUID,
    "updated_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "game_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "users_suspended_by_user_id_idx" ON "users"("suspended_by_user_id");
CREATE INDEX "system_setting_history_setting_key_created_at_idx" ON "system_setting_history"("setting_key", "created_at");
CREATE INDEX "system_setting_history_setting_id_version_idx" ON "system_setting_history"("setting_id", "version");
CREATE UNIQUE INDEX "game_catalog_slug_key" ON "game_catalog"("slug");
CREATE INDEX "game_catalog_display_order_idx" ON "game_catalog"("display_order");
CREATE INDEX "game_catalog_is_enabled_idx" ON "game_catalog"("is_enabled");
CREATE INDEX "game_catalog_category_idx" ON "game_catalog"("category");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_suspended_by_user_id_fkey" FOREIGN KEY ("suspended_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "system_setting_history" ADD CONSTRAINT "system_setting_history_setting_id_fkey" FOREIGN KEY ("setting_id") REFERENCES "system_settings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "system_setting_history" ADD CONSTRAINT "system_setting_history_changed_by_user_id_fkey" FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "game_catalog" ADD CONSTRAINT "game_catalog_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "game_catalog" ADD CONSTRAINT "game_catalog_updated_by_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
