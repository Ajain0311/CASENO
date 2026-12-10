-- Allow singleton GAME_POOL wallet with NULL owner_user_id
ALTER TABLE "coin_wallets" DROP CONSTRAINT "coin_wallets_owner_consistency";
ALTER TABLE "coin_wallets" ADD CONSTRAINT "coin_wallets_owner_consistency" CHECK (
  ("account_type" IN ('TREASURY', 'ISSUANCE_CONTRA', 'GAME_POOL') AND "owner_user_id" IS NULL) OR
  ("account_type" IN ('ADMIN', 'PLAYER') AND "owner_user_id" IS NOT NULL)
);
