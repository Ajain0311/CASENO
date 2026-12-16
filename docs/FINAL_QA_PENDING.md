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

## 6. Phase 5A.5 — Visual Interaction Verification Pending
- [ ] Liquid Sort pouring animation (mid-pour stream, tube tilt, and settling wave).
- [ ] Gem Swap cascading animation (match clear, gravity cascade, and chain combo glow).
- [ ] Block Fit placement animation (drag preview, valid/invalid highlight, and row-clear wave).
- [ ] Sudoku Sprint selection and completion animation (cell highlight, row/box completion pulse).
- [ ] Pair Flip matching and mismatch animations (perspective card flip, match glow, and mismatch return).

## 7. Phase 5A.7 — Visual Evidence Pending
- [ ] Disc Duel correct before screenshot (captured on `[aria-label="Disc Duel board"]`).
- [ ] Disc Duel mid-flipping animation capture.
- [ ] Chess Duel checkmate visual state capture.
- [ ] Checkers Duel King promotion animation capture.
- [ ] Mahjong Tiles pair matching animation capture.

## 8. Phase 5A.8 — Mid-Action Captures Pending
- [ ] Snake Rush consuming fruit / golden fruit capture.
- [ ] Stack Tower perfect placement ripple capture.
- [ ] Ball Bounce landing impact ring capture.
- [ ] Coin Collector coin collection pulse capture.
- [ ] Endless Road mid-hop / vehicle movement capture.

## 9. Phase 5A.9 — Mid-Action Captures Pending
- [ ] Cricket Hit ball contact / boundary celebration capture.
- [ ] Penalty Kick goal net ripple / goalkeeper dive capture.
- [ ] Hoop Shot ball entering hoop / net swish capture.
- [ ] Bowling Strike pin collision scatter capture.
- [ ] Mini Golf ball entering cup ripple capture.

## 10. Phase 5A.10 — Mid-Action Captures Pending
- [ ] Darts Pro dart impact scoring ripple capture.
- [ ] Archery Pro bullseye hit ring capture.
- [ ] Air Hockey goal / collision shockwave capture.
- [ ] Table Tennis table bounce ripple capture.
- [ ] Pool Shot ball pocket-entry ripple capture.

## 11. Phase 5A.11 & 5A.12 — Mid-Action Captures Pending
- [ ] Four in a Row disc dropping mid-fall capture.
- [ ] Mine Sweep cascading reveal capture.
- [ ] Klondike Solitaire card flipping / dragging capture.
- [ ] Sea Battle selection splash ripple capture.
- [ ] Ludo Race dice roll / token movement capture.
- [ ] Fruit Catch basket catch compression & sparks capture.
- [ ] Brick Blitz brick fragmentation & impact ring capture.
- [ ] Rocket Dash active thrust exhaust & planet parallax capture.
- [ ] Tank Battle bank-hit shockwave ripple capture.

## 12. Phase 5B — Game Audio Listening & Device QA Pending
- [ ] Subjective speaker/headphone listening review across all 60 games (`docs/audio-review/CASENO_AUDIO_SHOWCASE.wav` and live `/dev/audio-sandbox`).
- [ ] Real iOS Safari & Android Chrome mobile autoplay unlock, Bluetooth audio routing, and background-tab audio suspension verification.

## 13. Phase 5C.1 & 5C.2 — Physical Mobile Device QA Pending
- [ ] Real iOS Safari notch/Dynamic Island safe-area & dynamic bottom toolbar collapse/expand verification during active gameplay.
- [ ] Real Android Chrome hardware Back button & native `Fullscreen` + `screen.orientation.lock` verification across portrait (`cricket-hit`) and landscape (`ocean-hunter`, `nova-raid`) games.
- [ ] Physical touch ergonomics & gesture responsiveness check on small phones (`<= 360px` wide) across puzzle/board and arcade games.
- [ ] Physical device verification of `pointercancel` (incoming call/notification shade), multitouch palm rejection, and long-press context-menu suppression.

## 14. Phase 5C.3 — Physical Mobile Haptics & Thermal/Battery QA Pending
- [ ] Real Android Chrome hardware vibration (`navigator.vibrate`) intensity, cooldown, and pause/backgrounding cutoff verification.
- [ ] Real iOS Safari graceful no-op verification (confirming zero errors when `navigator.vibrate` is unsupported).
- [ ] Real low-end mobile device thermal/battery & sustained 30 FPS / Power-Saving Mode playtest on `ocean-hunter` and `nova-raid`.


---

## Owner Direction Update (2026-12-16)
- `walletSettlementEnabled=true` is authorized for `COMPETITIVE` virtual-coin games per owner direction; obsolete sign-off blockers removed.
