# Ocean Hunter — Server-Authoritative Result Validation

- **Status**: Implemented (`walletSettlementEnabled = false` — feature-gated per `AGENTS.md` Section 4A Rule 10).
- **Engine**: `ocean-hunter` (`OceanHunterSim`, `OCEAN_HUNTER_ENGINE_VERSION = 1.0.0`).

## 1. Deterministic Replay Architecture
1. **Session Start**: Server generates a 128-bit random `initSeed` and captures an immutable `configSnapshot` (`GameConfigurationVersion`).
2. **Client Execution & Input Log**: `OceanHunterScene.ts` runs `OceanHunterSim(seed, config)` at a fixed `20ms` (`50 Hz`) timestep. On each shot, the client records `{ tMs, angle, power, multiShot }` in a local `shotLog` (zero per-frame or per-shot API calls).
3. **Session End Replay**: Client submits `{ reportedScore, durationSeconds, shots, clientOutcome }` to `POST /api/player/game-sessions/:id/complete`.
4. **Server Verification**: `validateAndScoreOceanHunter` validates:
   - Timing against server wall-clock `authoritativeElapsedSeconds` (`<= authoritativeElapsedSeconds + 15s` and `<= sessionDurationSeconds + 15s`).
   - Monotonic `tMs`, `fireRateMs` spacing (`tMs - prevTMs >= fireRateMs - 10`), `maxShotsPerMinute` total cap, `angle ∈ [-π, 0]`, and `power ∈ [1, 5]`.
   - Deterministic replay of `OceanHunterSim(seed, config)` with the submitted `shots`.
   - Exact score equality (`sim.score === reportedScore`). Any mismatch or anomaly marks the result `REJECTED` (`validatedScore = 0`, `INVALIDATED`, and refunds any `RESERVED` entry). Matching replays store `validationStatus = 'VERIFIED'` (`SERVER_VERIFIED`) with `validatedScore = sim.score`.

## 2. Cross-Environment Determinism Audit
- **PRNG**: `createSeededRng(seed)` (FNV-1a + Mulberry32 using 32-bit integer bitwise ops).
- **Clock**: Integer millisecond counter (`elapsedMs += 20`), zero accumulated float drift.
- **Trigonometry & Positions**: Replaced `Math.sin`/`Math.cos` inside `OceanHunterSim` with a 1024-entry integer-scaled lookup table (`SIN_TABLE`, `TRIG_SCALE = 10000`) and `0.01` rounding on bolt/fish positions and velocities (`detSin`, `detCos`) to eliminate cross-CPU/cross-JS-engine IEEE-754 trig ULP divergence.
- **Verification**: Two independent Node `OceanHunterSim` replays with identical `seed + config + shots` produced bit-for-bit identical `score`, `shotsFired`, `shotsHit`, and `fishCapturedBySpecies`. Live browser-vs-Node cross-engine execution remains `NOT VERIFIED` pending manual browser QA.

## 3. Anomaly Signals, Rate Limits & Super Admin Review
- **Per-Session Anomaly Signals** (stored in `game_results.payload_summary`):
  - `accuracyPct` (`shotsHit / shotsFired * 100`)
  - `shotsPerMinute` (`shotsFired / effectiveDurationSec * 60`)
  - `playerWinRatePct` (rolling per-player win percentage)
  - `anomalyDetected` (flags `accuracyPct >= 95%` with `>= 20` shots, `playerWinRatePct >= 85%` with `>= 10` sessions, or any `REJECTED` replay)
- **Server-Side Limits**: `sessionCooldown` and `dailyEntryLimit` are enforced in `startPlayerGameSession` for all sessions regardless of `walletSettlementEnabled`.
- **Super Admin Review UI**: `GET /api/super-admin/games/flagged-sessions` and the **Flagged Sessions** tab in `GameCatalogPage.tsx` display all `FLAGGED` / `REJECTED` sessions with their anomaly signals and validation notes.

## 4. Simulated `targetScore` Recommendations (180s Medium Config)
Simulations ran 10 seeds per profile on `OceanHunterSim` (`sessionDurationSeconds = 180`, `medium` preset, `targetScore` evaluation only):

| Profile | Fire Cadence | Aim Jitter | Power | Min | Median | Avg | Max |
| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |
| Casual | ~1.4 shots/s | ±0.28 rad | 1x | 1,570 | 2,410 | 2,331 | 3,465 |
| Average | ~2.2 shots/s | ±0.14 rad | 1x | 5,085 | 7,300 | 7,215 | 8,715 |
| Skilled Bot | ~3.1 shots/s | ±0.05 rad | 2x | 36,655 | 43,910 | 43,860 | 53,060 |

**Assumptions**: 180s round duration, `medium` preset fish speeds/HP, auto-aimed toward active fish with uniform angular jitter, no multi-shot spread. Skilled bot prioritizes highest-score species and sustains high combo multipliers.

**Recommended `targetScoreByFee` Placeholders (`UNCALIBRATED`, `2x` Win Multiplier)**:
- **10 Coins**: `2,500` pts (UNCALIBRATED placeholder)
- **20 Coins**: `5,000` pts (UNCALIBRATED placeholder)
- **50 Coins**: `7,500` pts (UNCALIBRATED placeholder)
- **100 Coins**: `12,000` pts (UNCALIBRATED placeholder)

## 5. Targeted-Score Bot Simulation & Honest Detection Gap
Simulated a bot deliberately stopping shots right above each tier target (`target + 150` pts, `1x` power, ~53% accuracy):
- Fee `10` (target `2,500`): `2,730` pts, `53.24%` acc, `72` shots/min -> **Not caught** by accuracy or rate signals.
- Fee `20` (target `5,000`): `5,665` pts, `56.60%` acc, `70.67` shots/min -> **Not caught** by accuracy or rate signals.
- Fee `50` (target `7,500`): `7,660` pts, `52.66%` acc, `125.33` shots/min -> **Not caught** by accuracy or rate signals.
- Fee `100` (target `12,000`): `9,135` pts (fell short at `1x`), `53.20%` acc, `166.67` shots/min -> **Not caught**.

**Honest Assessment**: Single-session accuracy (`>= 95%`) and fire-rate checks do **not** catch a bot that plays at ~53% accuracy and stops firing once it passes the target. Only rolling `playerWinRatePct >= 85%` (`>= 10` sessions) flags sustained multi-session bots, and even that can be evaded if a bot intentionally loses ~20% of rounds.

## 6. `FLAGGED` Session Handling (`HELD` Payout Design — No Wallet Code)
- When a competitive session is marked `FLAGGED` at completion, `settlementStatus` must transition to **`HELD`** (no `GAME_PAYOUT` credit and no `GAME_ENTRY` settlement until Super Admin review).
- The player's `CoinReservation` remains `ACTIVE` (or locked in review) so funds cannot be double-spent.
- Super Admin reviews the session in **Flagged Sessions** (`accuracyPct`, `shotsPerMinute`, `playerWinRatePct`, replay diff) and either:
  1. **Clears & Approves**: executes atomic `GAME_ENTRY` + `GAME_PAYOUT` in one `Serializable` transaction with `AuditLog`.
  2. **Rejects / Confirms Anomaly**: releases reservation (`GAME_REFUND` / `REFUNDED`) or voids payout (`SETTLED_LOSS`) per policy, with mandatory `AuditLog`.

## 7. Per-Player Daily Net-Win Cap & Per-Session Max Payout Check (Design)
- **Per-Session Max Payout Check**: Enforced both in `oceanHunterConfigSchema` (`maxPayoutPerSession >= max(entryFeeOptions) * winMultiplier`) and at settlement (`payout = min(entryFee * winMultiplier, maxPayoutPerSession)`).
- **Per-Player Daily Net-Win Cap**: Before issuing `GAME_PAYOUT` in a competitive settlement transaction, compute `dailyNetWin = SUM(GAME_PAYOUT) - SUM(GAME_ENTRY)` for `playerUserId` over the current UTC day. If `dailyNetWin + payout > dailyNetWinCap`, either cap the session payout to `max(0, dailyNetWinCap - dailyNetWin)` or transition the session to `HELD` for Super Admin review.

## 8. Playtest Plan (20–30 Real Players) for ~20–25% Win Rate Calibration
- **Cohort**: 20–30 real players (balanced across mobile touch and desktop mouse/trackpad).
- **Protocol**: Each player plays 5–10 full `180s` rounds in `FREE_PRACTICE` (`walletSettlementEnabled = false`) across `easy`/`medium` presets.
- **Measurements**:
  - Score distribution (`p25`, `p50`, `p75`, `p80`, `p90`, `max`) by device type and difficulty.
  - Observed win rate per `targetScoreByFee` tier.
  - Accuracy %, shots/min, average combo multiplier, boss spawn & defeat rate.
- **Calibration Rule**: Set each `targetScoreByFee[i]` near the **`p75–p80`** observed score percentile for that tier's cohort so that ~**20–25%** of rounds achieve `WIN` (matching a sustainable `2x` payout curve).
