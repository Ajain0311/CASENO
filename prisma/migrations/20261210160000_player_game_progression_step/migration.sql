-- Add server-tracked per-player game progression step
ALTER TABLE "player_game_stats"
ADD COLUMN IF NOT EXISTS "progression_step" INTEGER NOT NULL DEFAULT 0;
