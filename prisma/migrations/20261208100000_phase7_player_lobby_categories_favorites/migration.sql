-- CASENO Gaming Platform - Phase 7 Migration
-- Player Website, Configurable Game Categories, Player Favorites, Announcements & Preferences

-- 1. Extend game_catalog safely without modifying Phase 3 columns
ALTER TABLE "game_catalog"
  ADD COLUMN "instructions" TEXT,
  ADD COLUMN "accessibility_info" VARCHAR(500),
  ADD COLUMN "is_featured" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "game_catalog_is_featured_idx" ON "game_catalog"("is_featured");

-- 2. CreateTable: game_categories
CREATE TABLE "game_categories" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "icon_key" VARCHAR(40),
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "game_categories_slug_key" ON "game_categories"("slug");
CREATE INDEX "game_categories_is_enabled_display_order_idx" ON "game_categories"("is_enabled", "display_order");

-- 3. CreateTable: player_game_favorites
CREATE TABLE "player_game_favorites" (
    "id" UUID NOT NULL,
    "player_user_id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_game_favorites_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "player_game_favorites_player_user_id_game_id_key" ON "player_game_favorites"("player_user_id", "game_id");
CREATE INDEX "player_game_favorites_player_user_id_created_at_idx" ON "player_game_favorites"("player_user_id", "created_at");
CREATE INDEX "player_game_favorites_game_id_idx" ON "player_game_favorites"("game_id");

ALTER TABLE "player_game_favorites"
  ADD CONSTRAINT "player_game_favorites_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "player_game_favorites"
  ADD CONSTRAINT "player_game_favorites_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. CreateTable: platform_announcements
CREATE TABLE "platform_announcements" (
    "id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(1000) NOT NULL,
    "severity" VARCHAR(24) NOT NULL DEFAULT 'INFO',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMPTZ(6),
    "expires_at" TIMESTAMPTZ(6),
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_announcements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_announcements_severity_check" CHECK ("severity" IN ('INFO', 'NOTICE', 'MAINTENANCE'))
);

CREATE INDEX "platform_announcements_is_active_created_at_idx" ON "platform_announcements"("is_active", "created_at");
CREATE INDEX "platform_announcements_starts_at_expires_at_idx" ON "platform_announcements"("starts_at", "expires_at");

ALTER TABLE "platform_announcements"
  ADD CONSTRAINT "platform_announcements_created_by_user_id_fkey"
  FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. CreateTable: player_preferences
CREATE TABLE "player_preferences" (
    "id" UUID NOT NULL,
    "player_user_id" UUID NOT NULL,
    "theme_preference" VARCHAR(20) NOT NULL DEFAULT 'dark',
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "reduced_motion" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_preferences_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "player_preferences_theme_check" CHECK ("theme_preference" IN ('light', 'dark', 'system'))
);

CREATE UNIQUE INDEX "player_preferences_player_user_id_key" ON "player_preferences"("player_user_id");

ALTER TABLE "player_preferences"
  ADD CONSTRAINT "player_preferences_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 6. Seed default free-play game categories idempotently
INSERT INTO "game_categories" ("id", "slug", "name", "description", "icon_key", "display_order", "is_enabled")
VALUES
  (gen_random_uuid(), 'card', 'Card Games', 'Free-play virtual card challenges and table mechanics.', 'spade', 1, true),
  (gen_random_uuid(), 'puzzle', 'Puzzle Games', 'Logic, tile, and spatial reasoning challenges.', 'puzzle', 2, true),
  (gen_random_uuid(), 'arcade', 'Arcade Games', 'Fast-paced timed and reflex virtual games.', 'zap', 3, true),
  (gen_random_uuid(), 'strategy', 'Strategy Games', 'Tactical planning and turn-based matchups.', 'compass', 4, true),
  (gen_random_uuid(), 'board', 'Board Games', 'Classic grid and board free-play formats.', 'grid', 5, true),
  (gen_random_uuid(), 'memory', 'Memory Games', 'Pattern recall and sequence training rounds.', 'brain', 6, true),
  (gen_random_uuid(), 'number', 'Number Games', 'Probability, arithmetic, and sequence challenges.', 'hash', 7, true),
  (gen_random_uuid(), 'casual', 'Casual Games', 'Accessible quick-session free-play games.', 'sparkles', 8, true)
ON CONFLICT ("slug") DO NOTHING;
