-- Competitive Game Settlement Migration (Section 4A)
ALTER TYPE "CoinTransactionType" ADD VALUE 'GAME_ENTRY';
ALTER TYPE "CoinTransactionType" ADD VALUE 'GAME_PAYOUT';
ALTER TYPE "CoinTransactionType" ADD VALUE 'GAME_REFUND';

ALTER TYPE "CoinWalletAccountType" ADD VALUE 'GAME_POOL';

ALTER TABLE "coin_reservations"
  ADD COLUMN "game_session_id" UUID,
  ALTER COLUMN "return_request_id" DROP NOT NULL;

ALTER TABLE "coin_reservations"
  ADD CONSTRAINT "coin_reservations_target_check"
  CHECK ("return_request_id" IS NOT NULL OR "game_session_id" IS NOT NULL);

ALTER TABLE "game_sessions"
  ADD COLUMN "entry_fee" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN "game_mode" VARCHAR(24) NOT NULL DEFAULT 'FREE_PRACTICE',
  ADD COLUMN "payout_amount" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN "settlement_status" VARCHAR(24) NOT NULL DEFAULT 'NONE',
  ADD COLUMN "target_score" INTEGER NOT NULL DEFAULT 1000;

CREATE UNIQUE INDEX "coin_reservations_game_session_id_key" ON "coin_reservations"("game_session_id");

ALTER TABLE "coin_reservations"
  ADD CONSTRAINT "coin_reservations_game_session_id_fkey"
  FOREIGN KEY ("game_session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
