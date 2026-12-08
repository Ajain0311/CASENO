-- CASENO Gaming Platform - Phase 8 Migration
-- Reusable Free-Play Gaming Engine, Game Sessions, Results, Player Stats, Config Versions & Non-Monetary Achievements

-- 1. CreateEnum
CREATE TYPE "GameSessionStatus" AS ENUM ('CREATED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED', 'EXPIRED', 'INVALIDATED');
CREATE TYPE "GameScoreValidationStatus" AS ENUM ('PENDING', 'VERIFIED', 'CLIENT_REPORTED', 'FLAGGED', 'REJECTED');

-- 2. Extend game_catalog safely without modifying previous phase columns
ALTER TABLE "game_catalog"
  ADD COLUMN "engine_key" VARCHAR(60),
  ADD COLUMN "engine_version" VARCHAR(32),
  ADD COLUMN "achievements_enabled" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "game_catalog_engine_key_idx" ON "game_catalog"("engine_key");

-- 3. CreateTable: game_configuration_versions
CREATE TABLE "game_configuration_versions" (
    "id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "engine_key" VARCHAR(60) NOT NULL,
    "engine_version" VARCHAR(32) NOT NULL,
    "supported_difficulties" JSONB NOT NULL,
    "game_config" JSONB NOT NULL,
    "max_session_duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "achievements_enabled" BOOLEAN NOT NULL DEFAULT true,
    "changed_by_user_id" UUID,
    "change_reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_configuration_versions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "game_configuration_versions_game_id_version_key" ON "game_configuration_versions"("game_id", "version");
CREATE INDEX "game_configuration_versions_game_id_created_at_idx" ON "game_configuration_versions"("game_id", "created_at");

ALTER TABLE "game_configuration_versions"
  ADD CONSTRAINT "game_configuration_versions_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "game_configuration_versions"
  ADD CONSTRAINT "game_configuration_versions_changed_by_user_id_fkey"
  FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. CreateTable: game_sessions
CREATE TABLE "game_sessions" (
    "id" UUID NOT NULL,
    "reference_code" VARCHAR(64) NOT NULL,
    "player_user_id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "configuration_version_id" UUID NOT NULL,
    "config_version" INTEGER NOT NULL,
    "engine_key" VARCHAR(60) NOT NULL,
    "engine_version" VARCHAR(32) NOT NULL,
    "difficulty" VARCHAR(24) NOT NULL,
    "status" "GameSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "config_snapshot" JSONB NOT NULL,
    "init_seed" VARCHAR(64) NOT NULL,
    "init_payload" JSONB NOT NULL,
    "max_duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "request_id" VARCHAR(128),
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paused_at" TIMESTAMPTZ(6),
    "last_activity_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "completion_reason" VARCHAR(64),
    "duration_seconds" INTEGER,
    "validated_score" INTEGER,
    "validation_status" "GameScoreValidationStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "game_sessions_duration_check" CHECK ("duration_seconds" IS NULL OR "duration_seconds" >= 0),
    CONSTRAINT "game_sessions_score_check" CHECK ("validated_score" IS NULL OR "validated_score" >= 0)
);

CREATE UNIQUE INDEX "game_sessions_reference_code_key" ON "game_sessions"("reference_code");
CREATE UNIQUE INDEX "game_sessions_player_user_id_idempotency_key_key" ON "game_sessions"("player_user_id", "idempotency_key");
CREATE INDEX "game_sessions_player_user_id_status_created_at_idx" ON "game_sessions"("player_user_id", "status", "created_at");
CREATE INDEX "game_sessions_player_user_id_game_id_created_at_idx" ON "game_sessions"("player_user_id", "game_id", "created_at");
CREATE INDEX "game_sessions_game_id_status_created_at_idx" ON "game_sessions"("game_id", "status", "created_at");
CREATE INDEX "game_sessions_status_expires_at_idx" ON "game_sessions"("status", "expires_at");

ALTER TABLE "game_sessions"
  ADD CONSTRAINT "game_sessions_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "game_sessions"
  ADD CONSTRAINT "game_sessions_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "game_sessions"
  ADD CONSTRAINT "game_sessions_configuration_version_id_fkey"
  FOREIGN KEY ("configuration_version_id") REFERENCES "game_configuration_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. CreateTable: game_results (Append-only verified/bounded score ledger per session)
CREATE TABLE "game_results" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "player_user_id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "difficulty" VARCHAR(24) NOT NULL,
    "engine_version" VARCHAR(32) NOT NULL,
    "config_version" INTEGER NOT NULL,
    "outcome" VARCHAR(24) NOT NULL,
    "reported_score" INTEGER NOT NULL,
    "validated_score" INTEGER NOT NULL,
    "validation_status" "GameScoreValidationStatus" NOT NULL,
    "validation_notes" VARCHAR(500),
    "is_personal_best" BOOLEAN NOT NULL DEFAULT false,
    "duration_seconds" INTEGER NOT NULL,
    "moves_count" INTEGER,
    "payload_summary" JSONB NOT NULL,
    "completed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "game_results_outcome_check" CHECK ("outcome" IN ('WIN', 'LOSS', 'DRAW', 'COMPLETED')),
    CONSTRAINT "game_results_reported_score_check" CHECK ("reported_score" >= 0),
    CONSTRAINT "game_results_validated_score_check" CHECK ("validated_score" >= 0),
    CONSTRAINT "game_results_duration_check" CHECK ("duration_seconds" >= 0)
);

CREATE UNIQUE INDEX "game_results_session_id_key" ON "game_results"("session_id");
CREATE INDEX "game_results_player_user_id_game_id_validated_score_idx" ON "game_results"("player_user_id", "game_id", "validated_score");
CREATE INDEX "game_results_player_user_id_completed_at_idx" ON "game_results"("player_user_id", "completed_at");
CREATE INDEX "game_results_game_id_validation_status_idx" ON "game_results"("game_id", "validation_status");

ALTER TABLE "game_results"
  ADD CONSTRAINT "game_results_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "game_results"
  ADD CONSTRAINT "game_results_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "game_results"
  ADD CONSTRAINT "game_results_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 6. CreateTable: player_game_stats
CREATE TABLE "player_game_stats" (
    "id" UUID NOT NULL,
    "player_user_id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "sessions_started" INTEGER NOT NULL DEFAULT 0,
    "sessions_completed" INTEGER NOT NULL DEFAULT 0,
    "sessions_abandoned" INTEGER NOT NULL DEFAULT 0,
    "best_verified_score" INTEGER NOT NULL DEFAULT 0,
    "best_reported_score" INTEGER NOT NULL DEFAULT 0,
    "last_score" INTEGER NOT NULL DEFAULT 0,
    "total_duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "last_played_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_game_stats_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "player_game_stats_player_user_id_game_id_key" ON "player_game_stats"("player_user_id", "game_id");
CREATE INDEX "player_game_stats_player_user_id_last_played_at_idx" ON "player_game_stats"("player_user_id", "last_played_at");

ALTER TABLE "player_game_stats"
  ADD CONSTRAINT "player_game_stats_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "player_game_stats"
  ADD CONSTRAINT "player_game_stats_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7. CreateTable: achievement_definitions & player_achievements
CREATE TABLE "achievement_definitions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "game_id" UUID,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 10,
    "requires_verified_score" BOOLEAN NOT NULL DEFAULT true,
    "rule_config" JSONB NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "achievement_definitions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "achievement_definitions_points_check" CHECK ("points" >= 0)
);

CREATE UNIQUE INDEX "achievement_definitions_code_key" ON "achievement_definitions"("code");
CREATE INDEX "achievement_definitions_is_enabled_display_order_idx" ON "achievement_definitions"("is_enabled", "display_order");
CREATE INDEX "achievement_definitions_game_id_idx" ON "achievement_definitions"("game_id");

ALTER TABLE "achievement_definitions"
  ADD CONSTRAINT "achievement_definitions_game_id_fkey"
  FOREIGN KEY ("game_id") REFERENCES "game_catalog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "player_achievements" (
    "id" UUID NOT NULL,
    "player_user_id" UUID NOT NULL,
    "achievement_id" UUID NOT NULL,
    "session_id" UUID,
    "unlocked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_achievements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "player_achievements_player_user_id_achievement_id_key" ON "player_achievements"("player_user_id", "achievement_id");
CREATE INDEX "player_achievements_player_user_id_unlocked_at_idx" ON "player_achievements"("player_user_id", "unlocked_at");

ALTER TABLE "player_achievements"
  ADD CONSTRAINT "player_achievements_player_user_id_fkey"
  FOREIGN KEY ("player_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "player_achievements"
  ADD CONSTRAINT "player_achievements_achievement_id_fkey"
  FOREIGN KEY ("achievement_id") REFERENCES "achievement_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "player_achievements"
  ADD CONSTRAINT "player_achievements_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 8. Prevent update/delete tampering on append-only game_results
CREATE OR REPLACE FUNCTION caseno_prevent_game_result_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'game_results is strictly append-only; UPDATE and DELETE are forbidden.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_game_result_mutation
BEFORE UPDATE OR DELETE ON "game_results"
FOR EACH ROW EXECUTE FUNCTION caseno_prevent_game_result_mutation();

-- 9. Seed initial non-monetary achievement definitions idempotently
INSERT INTO "achievement_definitions" ("id", "code", "game_id", "title", "description", "points", "requires_verified_score", "rule_config", "is_enabled", "display_order")
VALUES
  (gen_random_uuid(), 'first_completed_game', NULL, 'First Free-Play Finish', 'Complete your first authorized free-play game session.', 25, false, '{"type":"FIRST_COMPLETED_SESSION"}', true, 1),
  (gen_random_uuid(), 'verified_500_score', NULL, 'Verified Sharpshooter', 'Achieve a server-verified score of at least 500 points.', 50, true, '{"type":"MIN_SCORE","minScore":500}', true, 2),
  (gen_random_uuid(), 'hard_difficulty_victor', NULL, 'Challenge Conqueror', 'Win a server-verified game on Hard or Expert difficulty.', 75, true, '{"type":"HARD_DIFFICULTY_WIN","difficulties":["hard","expert"]}', true, 3),
  (gen_random_uuid(), 'solitaire_clear', NULL, 'Solitaire Strategist', 'Complete all four foundation suites in Klondike Solitaire.', 100, true, '{"type":"ENGINE_WIN","engineKey":"solitaire"}', true, 4),
  (gen_random_uuid(), '2048_winner', NULL, 'Tile Merger', 'Reach the target tile in 2048.', 100, true, '{"type":"ENGINE_WIN","engineKey":"puzzle-2048"}', true, 5),
  (gen_random_uuid(), 'memory_sharp', NULL, 'Photographic Recall', 'Match all card pairs within the time limit in Memory Match.', 60, true, '{"type":"ENGINE_WIN","engineKey":"memory-match"}', true, 6),
  (gen_random_uuid(), 'tic_tac_toe_strategist', NULL, 'Board Tactician', 'Defeat or draw against Hard Minimax AI in Tic-Tac-Toe.', 80, true, '{"type":"TIC_TAC_TOE_HARD_HOLD","engineKey":"tic-tac-toe"}', true, 7),
  (gen_random_uuid(), 'five_sessions_played', NULL, 'Returning Enthusiast', 'Complete 5 free-play game sessions.', 40, false, '{"type":"TOTAL_COMPLETED_SESSIONS","minCount":5}', true, 8)
ON CONFLICT ("code") DO NOTHING;
