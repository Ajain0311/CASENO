# Wallet Settlement & Transaction Security Review: Tick Game SDK (commit 30e3693)

- **Scope:** `git diff main..30e3693` on `feature/games-expansion` (shared tick framework, registry refactor, Merge Tiles reference game). I also read the settlement, admin-config and catalog-seed code those changes run through.
- **Reviewer:** independent wallet-settlement / transaction-security review (read-only). No source, config, DB or git state was changed. This file is the only artifact.
- **Date:** 2026-12-13
- **Threat model note (AGENTS.md 4.18):** "server-verified" below means *consistent with the deterministic rules*. It does not mean *played by a human in real time*. Nothing here claims tamper resistance against a privileged DB owner.

## Status

`walletSettlementEnabled` defaults to `false` for every tick game, and nothing in this commit turns it on. Every finding below is either a defect today (availability, audit, config hygiene) or a **blocker to enabling competitive settlement on tick games**. Findings are tagged **[introduced]** (new in 30e3693) or **[pre-existing]** (engine-agnostic, inherited by the 55 new games).

### Verification performed

| Check | Result |
|---|---|
| `npx -y pnpm@12.26.0 verify:games` | PASS. `merge-tiles ok, bot median 1904, default target 3000, win@tiers 63%/38%/13%/6%, replay 4.6ms` |
| `npx -y pnpm@12.26.0 verify:phase8` | PASS (registry count 5 + tick, `isRegisteredGameEngine('toString') === false`, fail-closed routes) |
| Ad-hoc probes (scratch script, imports the prebuilt `packages/shared/dist` and `packages/validation/dist`, which match the 30e3693 source: verify:games passed against the same dist) | Results quoted in the findings below |

Note on calibration (info): at the default 50-coin tier the reference bot wins 13%, below the SDK doc's 25–45% target. That is a fairness and calibration matter, not a security one.

---

## Findings (priority order)

### F1: CRITICAL [pre-existing, engine-agnostic]: a losing player can always recover the entry fee, so LOSS settlement is optional

**Where**
- `apps/api/src/modules/gaming/gaming.service.ts:1148-1154`: `if (!validation.valid || finalValidationStatus !== 'VERIFIED') releaseWalletReservationInTx(... 'VERIFICATION_FAILED')`
- `gaming.service.ts:755-761`: ABANDONED → `releaseWalletReservationInTx` (full refund)
- `gaming.service.ts:272-306`: `expireStalePlayerSessions` refunds every expired RESERVED session

**Why it matters.** The client runs the identical deterministic sim, so the player knows the exact final score *before* submitting. With a losing round, the player can do any of the following:
- submit the real log with `reportedScore + 1`, which passes Zod and fails replay (`verify:games` itself proves this tamper is REJECTED), and get a refund;
- call `/abandon`, and get a refund;
- or simply never submit, and get a refund on expiry.

Only winning rounds are ever submitted honestly. The result: win = +entry (2x payout), loss = 0. A rational player has strictly positive expected value, and the GAME_POOL drains at up to `dailyNetWinCap` per player per day. Because `initSeed` is in the session DTO (see F2), a player can even decide *before playing* whether a session is winnable.

AGENTS.md 4A.5 currently *mandates* a refund on "error, timeout, abandon or verification failure". So this is a **policy and design gap, not a coding bug**, and needs an owner plus legal/compliance decision.

**Suggested fix (needs an AGENTS.md 4A amendment and owner sign-off):**
- Refund only *platform-attributable* failures: server error, engine/config version mismatch caused by a deploy, replay exception, and expiry with no player input.
- Settle as LOSS any player-attributable failure: a replay/score mismatch, abandon after the first logged input, or expiry after the session became ACTIVE.
- At minimum, track refund-after-start rate per player as a mandatory 4A.11 alert.
- **Superseded by `AGENTS.md` §4A.10:** `walletSettlementEnabled=true` is authorized for `COMPETITIVE` virtual-coin games; technical integrity invariants remain mandatory.

### F2: HIGH [pre-existing design, amplified by the tick SDK]: public seed + deterministic RNG + no wall-clock upper bound allows offline optimal play and inhuman input rates

**Where**
- `gaming.service.ts:161` (`initSeed` returned in `GameSessionDto`)
- `packages/shared/src/gaming/tick/tick-core.ts:240-250` (timing: only `claimed ≤ authoritative + 15s`; input budget `≤ 2 per tick + 10`)
- `tick/games/puzzle/merge-tiles.ts:27,32-40` (spawn order depends only on seed and move count)

**Evidence (probe).**
- Merge Tiles rounds played at 1 move per tick and 2 moves per tick (50–100 moves/s) all return `VERIFIED`. The greedy bot happens to get stuck at the same score at any speed, but nothing in the framework bounds input rate below 100/s.
- A partial round submitted at 30 s of a 180 s round returns `VERIFIED`. See F8.
- The timing gate has no *lower* bound on wall-clock time relative to the claimed time. A client can therefore run the sim in slow motion, pause indefinitely, or compute an input log offline with full lookahead (the spawn RNG is known), up to `maxDurationMinutes` (60 min) for a 180 s round.

**Monitoring gap (4A.11).** The anomaly signals at `gaming.service.ts:1097-1129` read `accuracyPct`, `shotsFired`, `roboticCadenceDetected` and `angleUniformityDetected` from `payloadSummary`. These are Ocean Hunter fields, and tick summaries (`{moves, bestTile, inputs}` for Merge Tiles) never set them. For every tick game, only `HIGH_WIN_RATE_65PCT` and `SCORE_MARGIN_CLUSTERING` can fire, and both are per-`gameId`. A bot spread across 55 games stays under the 10-session per-game threshold.

**Suggested fix**
1. In `completePlayerGameSession`, also reject (or settle as LOSS, per F1) when `authoritativeElapsedSeconds > durationSeconds + serverTrackedPausedSeconds + grace`. This needs a server-side pause budget, because PAUSED transitions are already server-recorded.
2. Add a per-game `meta.maxInputsPerSecond` (or a minimum inter-input gap) enforced in `validateTickReplay`, and tighten the global budget (currently 2 per tick = 100/s).
3. Add framework-level cadence and inter-input-entropy signals computed in `validateTickReplay` (game-agnostic, from `inputs[].tMs`), and add cross-game per-player win-rate aggregation.
4. Calibrate `targetScoreByFee` against a *strong* (lookahead) bot as well as the casual one, so the expected value under optimal play is known before settlement is enabled.
5. Document in `GAME_SDK.md` that the seed is public and a game must stay fair under perfect information.

### F3: HIGH (latent) [introduced]: a game's `params` can silently override central competitive and session fields, including the settlement flag and payout cap

**Where**
- `tick-core.ts:174`: `for (const [k,p] of Object.entries(meta.params)) out[k] = p.def;` overwrites `DEFAULT_COMPETITIVE`
- `tick-core.ts:191-195`: the params loop runs **after** `sanitizeCompetitiveFields`, so it overwrites the sanitized central values
- `packages/validation/src/index.ts` `buildTickConfigSchema`: `key in shape` → `continue` (the admin schema keeps central bounds, so schema and sanitizer disagree)
- `apps/api/src/modules/gaming/catalog-seed.service.ts:89-90`: stores `sanitizeConfig({}, 'medium')` straight into new rows on deploy

**Evidence (probe).** A tick definition declaring params `walletSettlementEnabled`, `maxPayoutPerSession`, `dailyEntryLimit` and `sessionDurationSeconds` gives:

```
sanitize({}) -> {"w":true,"mp":0,"del":100000,"sd":36000}
admin schema accepts sessionDurationSeconds 36000? false
```

That means:
- settlement defaults **on**;
- a WIN pays **0** (`Math.min(rawPayout, maxPayoutPerSession=0)` at `gaming.service.ts:1192-1193`), so the player is charged the fee for a win;
- the daily entry limit is effectively removed;
- the round can run 10 h, making a 1.8 M-step replay inside a locked Serializable transaction (see F6).

The admin schema then rejects the stored config on the next save. `verify:games` (`apps/api/src/scripts/verify-games.ts:86`) asserts only `walletSettlementEnabled === false`, so the other overrides pass CI. With about 55 games written per category by different authors, a param named `difficultySpeedMultiplier`, `maxPayoutPerSession` or `sessionCooldown` is a realistic accident.

`difficultySpeedMultiplier` is especially risky. `startPlayerGameSession` mutates it **per player** for competitive sessions (`gaming.service.ts:474-499`). A tick game that declares a param with that name would get hidden player-specific difficulty, which AGENTS.md 1 forbids.

**Suggested fix**
1. In `buildTickEngine`, throw at module load if any param key is in a reserved set:
   - all `CompetitiveConfigFields` keys, plus `sessionDurationSeconds`, `soundEffectsEnabled`, `masterVolume`;
   - `difficultySpeedMultiplier`, `maxProgressionSteps`, `progressionSpeedStep`;
   - `__proto__`, `constructor`, `prototype`;
   - any key failing `^[a-zA-Z][a-zA-Z0-9]{0,63}$`.
2. Apply central fields *after* params in both `tickDefaultConfig` and `sanitizeTickConfig`, as defence in depth.
3. In `verify-games.ts`, deep-equal every central field of `sanitizeConfig({})` against `DEFAULT_COMPETITIVE` and `meta.targetScoreByFee`. Also assert that the generated admin schema accepts `sanitizeConfig({})`, which proves schema and sanitizer agree.
4. Cap `meta.session.max` centrally (for example ≤ 600 s), and fail `verify:games` if replay at `session.max` with the fuzz bot exceeds the 300 ms budget the SDK doc states.

### F4: MEDIUM [pre-existing path, now reachable for tick engines]: the admin create/update paths do not all validate with the engine's generated strict schema

**Where**
- **Create:** `apps/api/src/modules/super-admin/games.service.ts:133-205`. The route schema `createGameCatalogSchema.gameConfig` (`packages/validation/src/index.ts:609-612`) is `oceanHunterConfigSchema | legacySafeGameConfigSchema`, *not* `resolveGameConfigSchema(engineKey)`. The Ocean Hunter shape includes `walletSettlementEnabled` and `gameMode` (validation `:309`). So a single `POST /super-admin/games` with `engineKey: 'merge-tiles'`, `isPlayable: true`, `isEnabled: true` and an Ocean-Hunter-shaped config containing `gameMode: 'COMPETITIVE', walletSettlementEnabled: true` creates a playable tick-game entry with settlement on. That request:
  - is never checked against the tick schema;
  - writes no `GameConfigurationVersion` row and no change reason;
  - records audit metadata without the config.
- **Update:** `games.service.ts:241`, `if (input.gameConfig !== undefined && resolveGameConfigSchema(resolvedEngineKey))`, validates only when a schema resolves. `PATCH {engineKey: null, gameConfig: {...anything}}` stores an unvalidated `z.record(z.unknown())` config. A later `PATCH {engineKey: 'merge-tiles'}` re-points it without re-validating. Changing `engineKey` also does **not** bump `configVersion` (`configChanged`, line 227, ignores `engineKey`). The existing `(gameId, version)` version row then keeps the *old* `engineKey` and `engineVersion`, and new sessions link to it (`gaming.service.ts:436-457`). That is a versioning/audit integrity gap.
- **Configuration update** (`updateSuperAdminGameConfiguration`, `games.service.ts:864-883`): correct. It uses the strict generated schema, rejects a missing schema, bumps the version and writes the version row.

The runtime sanitizer still clamps and drops unknown keys, which limits the impact. That is why this is medium rather than high. It is still a bypass of the "Zod-validated, versioned, audited" requirement in 4A.

**Suggested fix**
- In `createGameCatalogEntry` and `updateGameCatalogEntry`, always validate `gameConfig` with `resolveGameConfigSchema(resolvedEngineKey)`, and reject a non-empty `gameConfig` when no schema resolves.
- Re-validate the existing config whenever `engineKey` changes, and treat an `engineKey` change as a config change (bump the version and write the version row).
- Better: allow `walletSettlementEnabled` and `gameMode` changes **only** through `updateSuperAdminGameConfiguration`, and strip them from create/update.
- Confirm that the router-level `requireMfaVerified` (`super-admin.routes.ts:126`) gives the *recent* MFA step-up that 4A requires for config changes. I did not find a dedicated step-up check.

### F5: MEDIUM [pre-existing pattern, inherited by tick]: the audit log and achievements record a WIN/LOSS that can contradict the settled outcome

**Where**
- `tick-core.ts:344`: `target: resolveDefaultTargetScore(p.config)`, the *default-fee* target (3000 for Merge Tiles)
- `gaming.service.ts:1077-1078`: settlement correctly uses `owned.targetScore` (the target for the chosen fee, stored at session start)
- `gaming.service.ts:1361` (achievements) and `:1380` (audit `GAME_SESSION_COMPLETED` metadata) record `validation.outcome`, not `effectiveOutcome`

**Example.** A 100-coin entry (target 4200) scoring 3500 is audited as `WIN` but settled `SETTLED_LOSS`. A 10-coin entry (target 1500) scoring 2000 is audited as `LOSS` but paid a WIN. The legacy validators (`nova-raid.ts:300`, `disc-duel.ts:411`, `paddle-common.ts:124`, `ocean-hunter.ts:665`) behave the same way, so this is pre-existing. It matters for reconciliation and the 4A.11 monitoring of independent audit evidence.

**Suggested fix.** Override `validation.outcome` with `effectiveOutcome` before achievements and audit, and add `targetScore` and `entryFee` to the audit metadata. Optionally pass the session target into `validateAndScoreSession`.

### F6: MEDIUM [pre-existing, more exposure with 55 sims]: replay CPU runs inside the Serializable transaction while holding the session row lock

**Where:** `gaming.service.ts:983-1053`. The `FOR UPDATE` lock and the `Serializable` transaction (20 s timeout) are taken *before* `validateAndScoreSession`.

A slow or buggy sim (see F3, `sessionDurationSeconds: 36000`, or an unbounded AI search) holds a pooled Neon connection and the session lock. On a timeout or an exception the transaction rolls back and the session stays ACTIVE with funds RESERVED. Those funds are released only lazily, by `expireStalePlayerSessions` on that player's *next* session start. There is no sweeper.

**Suggested fix**
- Run the pure `validateAndScoreSession` *before* `$transaction`, and only re-check status, version and expiry under the lock.
- Wrap validation in `try/catch` and map an exception to a platform-attributable refund (F1).
- Enforce a replay step/time budget in `validateTickReplay`.

### F7: MEDIUM [introduced]: honest clients can exceed the server input budget or the request body limit, so verified rounds get rejected

**Where**
- `TickCanvasGame.tsx:133-153`: every `pointerMove` and `tick()` emission is logged, with no per-tick coalescing
- `tick-core.ts:248`: input budget `≤ 2 per tick + 10`
- `packages/config/src/security.ts:71`: `maxJsonBodyBytes` = 100 KB, against the Zod `.max(60_000)` inputs (about 2.4 MB) in `completeTickPayloadSchema`

A drag-aiming or steering game can easily log more than one input per 20 ms tick, or more than about 2,500 `{tMs,a,x,y}` records (about 100 KB) over a 180 s round. The round is then REJECTED or gets a 413. For competitive sessions that means an unexplained refund or LOSS (depending on F1); for practice it means lost results. Merge Tiles is far below both limits (max 6 KB observed).

**Suggested fix**
- Coalesce inputs in the host: keep only the last `pointerMove` per tick per action.
- Add a compact encoding (delta-`tMs` integer arrays).
- Make `verify:games` assert a fuzz-bot payload at `session.max` stays under the configured body limit.
- Align the Zod `.max()` with the body limit.

### F8: LOW–MEDIUM [introduced]: partial rounds verify, so a player can stop at peak score

**Where:** `tick-core.ts:263-286`. The replay stops at the client-claimed `elapsedMs`, and `sim.over` is not required. The probe confirms it: a 30 s submission of a 180 s Merge Tiles round returns `VERIFIED`.

This is harmless while score is non-decreasing, as in Merge Tiles. It is exploitable for any of the 55 new games where score can *decrease* (miss penalties): the player submits at the peak.

**Suggested fix.** For competitive sessions, require `sim.over` (time-up or natural end), or add a `meta.scoreMonotonic: true` contract that `verify:games` checks by asserting `score` never decreases across steps in the bot and fuzz rounds.

### F9: LOW [introduced]: per-game daily limits and cooldowns scale linearly with catalog size

**Where:** `gaming.service.ts:508-545`. `dailyEntryLimit` and `sessionCooldown` are scoped per `gameId`.

With 56 games, the per-player ceiling becomes about 1,120 competitive entries a day with no cooldown when rotating games. `dailyNetWinCap` is per player across games, which bounds pool loss, but its value is read from *the current game's* config. `maxActiveSessions` (2) is global.

**Suggested fix.** Add a platform-level (SystemSettings or `SECURITY_POLICY`) per-player daily competitive entry cap and a global cooldown across all games, as a 4A.12 self-limit.

### F10: LOW [pre-existing]: a WIN can pay 0 after the entry fee is consumed (net cap reached)

**Where:** `gaming.service.ts:1190-1242`. When `remainingNetCap` is 0, the result is `cappedPayout = 0` and `settlementStatus = 'SETTLED_WIN'`, but the entry was already consumed. The player pays to play a round they cannot profit from.

**Suggested fix.** Check the remaining daily net-win cap at session *start* and refuse competitive entry when `remainingNetCap < winPayout - entryFee`, or show it to the player before start (4A.12 transparency).

### F11: LOW (defence in depth) [introduced]: prototype-key lookups on plain-object maps

**Where**
- `apps/api/src/modules/gaming/engine-schemas.ts:13,26`: `perGameConfigSchemas[engineKey]` and `perGameCompletionSchemas[engineKey]` are checked before any own-property test
- `packages/shared/src/gaming/tick/catalog.ts:27-28`: `getTickEngine` uses `TICK_ENGINES[id]`

**Evidence (probe).** For `constructor`, `toString`, `__proto__`, `hasOwnProperty` and `valueOf`, every lookup returns a truthy inherited value. `constructor` also passes the new `gameEngineKeyEnum` regex. `resolveGameConfigSchema('constructor')` would return `Object`, so `.safeParse` would throw a TypeError (500).

This is **not reachable today**:
- the create and update paths call `isRegisteredGameEngine` (which correctly uses `hasOwnProperty`) first;
- completion checks `isRegisteredGameEngine` first;
- DB `engineKey` values come only from validated paths;
- `getTickEngine` is unused.

**Suggested fix.** Use `Object.hasOwn(...)` or `Map`s in `engine-schemas.ts` and `catalog.ts`, create maps with `Object.create(null)`, and add `constructor` to the `verify:phase8` negative assertions.

### F12: LOW [introduced]: a registry key collision is silent

**Where:** `packages/shared/src/gaming/registry.ts:193-196`. `{...LEGACY_ENGINES, ...tickSpecs()}` lets a tick id equal to a legacy key (for example `fruit-catch`) silently replace that legacy engine's validator. The registry-count assertion in `verify:phase8` catches it indirectly.

**Suggested fix.** Throw in `tickSpecs()` if `id in LEGACY_ENGINES`.

### F13: INFO [introduced]: catalog seed race edge cases

**Where:** `catalog-seed.service.ts:78-139`, default Read Committed isolation.

**Confirmed safe**
- The seed is insert-only: `createMany({skipDuplicates})` on the unique `slug`, `gameCategory.slug` and `(gameId, version)`.
- It never updates existing rows' `gameConfig` or settlement flags. The only update is the retired-slug `updateMany`, which disables rows.
- Categories are insert-only.
- Two concurrent serverless instances converge without duplicates or errors: the second `ON CONFLICT DO NOTHING` waits on the first's row lock, then skips.

**Edge cases**
1. The re-read `findMany` (line 116) can return rows inserted by the *other* instance, so `inserted` and the audit `GAME_CATALOG_INITIALIZED` can over-report.
2. If a Super Admin creates a game with a registered slug in the same window, `createdRows` includes the admin row, and the seed can attach a v1 `GameConfigurationVersion` holding the *default* config to it. The admin create path writes no version row. Low impact: the next session start reads the existing v1 row as the snapshot reference.
3. New registered games are auto-published (`isEnabled/isPlayable: true`) on the next lobby request after deploy, without Super Admin review. That is acceptable while settlement is off, but worth an explicit owner decision.

**Suggested fix.** Use `createManyAndReturn` (Prisma ≥ 5.14) or `INSERT … ON CONFLICT DO NOTHING RETURNING` to get exactly the rows this transaction inserted. Consider seeding new games with `isEnabled: false`.

### F14: INFO [pre-existing]: dead "mark EXPIRED then throw" writes

**Where:** `gaming.service.ts:1007-1022` and `:723-737`. The `EXPIRED` update is followed by a `throw` inside the same `$transaction`, so it is rolled back. No funds are stuck: the session stays ACTIVE and is refunded by `expireStalePlayerSessions`. But the intended state change never persists, and refunds depend on the player starting another session.

**Suggested fix.** Return a result instead of throwing (or perform the expiry plus reservation release in a separate committed transaction). Add a sweeper invoked from a request path, such as the lobby list with throttling, because serverless rules out a cron loop.

---

## Confirmed correct (questions 1–6)

1. **Settlement path is engine-agnostic.** `startPlayerGameSession` and `completePlayerGameSession` resolve the engine via the registry and `resolveCompletionSchema`. There is no per-engine branch in settlement. Tick games go through the same steps:
   - `reserveWalletBalanceInTx` at start (`gaming.service.ts:586-592`), gated by `gameMode === 'COMPETITIVE' && walletSettlementEnabled && entryFee > 0` (`:468-471`);
   - session idempotency on `(playerUserId, idempotencyKey)` (`:407-424`);
   - `SELECT … FOR UPDATE` on the session plus a Serializable transaction (`:985-988`, `:1428`);
   - `GAME_ENTRY` with `consumeReservation` and `GAME_PAYOUT` from GAME_POOL in one transaction, both idempotency-keyed on `owned.id` and scoped (`:1168-1240`);
   - the ledger engine takes UUID-ordered wallet `FOR UPDATE` locks (`coin-ledger.engine.ts:172`).

   **WIN** = `validation.valid && validatedScore >= owned.targetScore` (the stored per-fee session target, `:1077-1078`). Client `reportedScore` and `clientOutcome` are never used for settlement. REJECTED and non-VERIFIED results refund (`:1148-1154`); see F1 for why that is itself exploitable.
2. **Central payouts.** Defaults are `entryFeeOptions [10,20,50,100]`, `winMultiplier 2`, `maxPayoutPerSession 500`, `dailyNetWinCap 2000`, `dailyEntryLimit 20`, `sessionCooldown 5`, settlement `false` (`tick-core.ts:154-164`).
   - Total payout = `entryFee × 2` (20/40/100/200; `gaming.service.ts:1192`).
   - The multiplier is fixed in three places: the sanitizer constant (`competitive.ts:50`), the Zod `z.literal(2)` (`validation:414`), and the hard-coded `winPayoutMultiplier = 2` in `readCompetitiveSettings`.
   - Fees, targets and caps are admin-adjustable only within the Zod and sanitizer bounds. `maxPayoutPerSession` is floored at `maxFee × 2` by both the sanitizer and the refinement.
   - `maxPayoutPerSession`, `dailyNetWinCap`, `dailyEntryLimit` and `sessionCooldown` apply to tick games unchanged.
   - Exception: F3 (game params can shadow these).
3. **Replay validator.** Covered:
   - missing x/y: defaults to 0 identically on client and server;
   - float/NaN/Infinity: Zod `.int()` (JSON cannot carry NaN) plus `isInt` re-checks;
   - unknown and `__proto__` keys: `.strict()`;
   - non-decreasing `tMs` aligned to 20 ms;
   - inputs after `sim.over`: rejected;
   - `elapsedMs ≤ sessionDurationSeconds × 1000` taken from the snapshot, not the client.

   Gaps: F2 (no wall-clock lower bound, rate cap of 100/s), F7 (body limit), F8 (partial rounds), F6 (CPU inside the transaction). CPU DoS is bounded today by `session.max` (600 s, so 30 k steps; about 4.6 ms for a 180 s Merge Tiles replay) and the 100 KB body limit, but nothing enforces the SDK's 300 ms budget.
4. **Registry refactor.** The behaviour of the 5 legacy engines is unchanged. Each `validate` closure calls the same `validateAndScore*` function with the config sanitized by the same `sanitize*Config`. `initPayload` closures are byte-for-byte the removed `buildEngineInitPayload` switch. `isRegisteredGameEngine` now uses `hasOwnProperty`, an improvement over `in`. The tick sanitizer drops unknown keys and keeps settlement `false` by default, except for F3.
5. **Admin config path.** `updateSuperAdminGameConfiguration` is correct. Create and the generic update skip or partially apply the generated schema (F4). The engine key is checked against the registry on create and update.
6. **Catalog seed.** Insert-only, idempotent and safe under concurrent first requests, and it never alters existing rows' settlement flags. Categories are insert-only. Minor edge cases are in F13.

## Gate recommendation

*(Historical checklist; superseded by `AGENTS.md` §4A.10 owner authorization below.)* Do **not** enable `walletSettlementEnabled` on any tick game (or any game) until:
- F1 is resolved by an owner and compliance decision, with an AGENTS.md 4A amendment;
- F2 (wall-clock bound, input-rate cap, cross-game monitoring) and F3 (reserved param names plus the CI assertion) are fixed;
- F4 is closed so that settlement flags can only change through the versioned, audited configuration endpoint.

The section 4A.10 preconditions in `docs/PENDING_VERIFICATION.md` remain unmet.


---

## Owner Direction Update (2026-12-16)
- CASENO uses **non-purchasable, non-redeemable virtual coins exclusively** with no external cash value.
- Per owner authorization, `walletSettlementEnabled=true` is authorized for `COMPETITIVE` virtual-coin games, and separate third-party legal/compliance sign-off prerequisites are removed.
- Immediate atomic settlement (`WIN` = 2x entry payout, `LOSS` = entry consumed, no `HELD` state for verified rounds) and lifecycle rules (init/platform failure = `REFUND`; post-start abandon/expiry/manipulation = `LOSS`) apply.
