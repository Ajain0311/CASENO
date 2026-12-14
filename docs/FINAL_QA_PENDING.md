# Final QA Pending Checklist

This document tracks all outstanding verification items across Phases 1–3 before production rollout.

## 1. Phase 1 — Player Game Launch Redesign
- [ ] Live authenticated browser verification of `GameLaunchOverlay`, `CoinSelector`, `GameLoadingScreen`, `GamePlayContainer`, and `GameResultOverlay` across `360x800`, `390x844`, `844x390`, `768x1024`, and `1366x768`.
- [ ] Verify deep-link `/player/games/:id` opens `GameLaunchOverlay` and returns to `/player/lobby` on close.
- [ ] Verify lobby scroll position, search, category filters, and favorites are preserved on overlay close.
- [ ] Capture desktop and mobile screenshots of coin selection, loading, gameplay, victory, and loss overlays.
- [ ] Measure actual first-launch and cached-launch timings in production-like environment.

## 2. Phase 2 — Wallet Reservation Recovery & Transaction Reliability
- [ ] Run isolated PostgreSQL integration tests for:
  - Normal session expiry refund & previously expired stuck reservation recovery (`finalizeExpiredOrAbandonedSessionInTx`)
  - Double refund prevention & abandonment refund
  - `IDEMPOTENCY_CONFLICT` on same key + different game/difficulty/fee
  - Concurrent duplicate completion & concurrent expiry vs completion (`runSerializableWithRetry` on `40001`/`40P01`/`P2034`)
  - Insufficient `GAME_POOL` & insufficient player balance
  - `reconcile-reservations.ts` dry-run vs `--apply`

## 3. Phase 3 — Performance Optimization
- [ ] Measure warm API latencies (`/api/v1/player/home`, `/sessions`, `/complete`) against Neon PostgreSQL (Singapore region).
- [ ] Verify Vercel region alignment with Neon Singapore (`sin1`).
- [ ] Run `EXPLAIN ANALYZE` on `game_sessions`, `wallet_reservations`, and `coin_ledger_entries` under realistic data volume.
- [ ] Revalidate authoritative session state inside the transaction after precomputed replay validation.
- [ ] Confirm expiry and concurrent abandonment remain safe.
- [ ] Verify large Admin hierarchy dashboard memory usage.
- [ ] Measure real SQL query counts and database latency.

## 4. Phase 4 — Game Balancing & Calibration
- [ ] Review and optionally apply updated `targetScoreByFee` defaults to already-seeded database rows for the 8 tuned games (`deep-sea-dive`, `merge-tiles`, `maze-escape`, `rocket-dash`, `traffic-escape`, `boat-racing`, `checkers-duel`, `chess-duel`) via Super Admin configuration UI (never overwrite existing customized configs automatically).
- [ ] Run human-player playtesting for the 5 legacy engines (`ocean-hunter`, `nova-raid`, `disc-duel`, `fruit-catch`, `brick-blitz`) and chess/checkers AI balance.

## 5. Critical Settlement Blocker (F1)
- [ ] **F1 in `docs/WALLET_SETTLEMENT_REVIEW.md`:** `walletSettlementEnabled` MUST remain `false` until `AGENTS.md` §4A.5 is amended and owner/legal sign-off is recorded in `docs/PENDING_VERIFICATION.md`.
- [ ] **Phase 3C F1 Policy Decisions Required:**
  - Define whether player-attributable replay/score mismatches, post-start abandonment, and post-start expiry settle as `LOSS` instead of `REFUNDED`.
  - Distinguish platform-attributable failures (`CLIENT_INIT_FAILED`, deploy version mismatch, server error) for guaranteed refund.
  - Execute PostgreSQL integration tests for all 16 Phase 3C recovery/concurrency scenarios against an isolated test DB.
