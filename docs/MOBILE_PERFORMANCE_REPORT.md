# CASENO — Mobile Performance, Adaptive Graphics & Haptics Report (Phase 5C.3)

**Branch:** `feature/platform-upgrades`
**Verification Script:** `apps/web/scripts/verify-mobile-5c3.mjs`

## 1. Haptic Feedback Engine
- **Files:** `apps/web/src/games/haptics/HapticPreferences.ts`, `HapticEngine.ts`, `useGameHaptics.ts`.
- **Capabilities:** Feature-detected `navigator.vibrate`, `localStorage` persistence (`caseno.haptic.prefs.v1`), `low`/`medium`/`high` intensity scaling, per-event cooldowns, overlap prevention, and automatic `stopAll()` on pause, exit, and `visibilitychange`.
- **Integration:** Wired into `TickCanvasGame.tsx` (`drainFx` for all 55 tick games) and `GameResultOverlay.tsx` (authoritative `SETTLED_WIN` victory & reward). Decoupled from audio mute state.

## 2. Adaptive Graphics & Power-Saving Mode
- **Files:** `apps/web/src/games/graphics/GraphicsPreferences.ts`, `AdaptiveQuality.ts`, `DevPerfMonitor.tsx` (dev-only).
- **Capabilities:** `auto` / `high` / `medium` / `low` quality modes, `60` / `30` FPS target, `powerSaving` mode, DPR capping (`low`: `1`, `medium`: `<= 1.5`, `high`: `<= 2`), particle/shake suppression on `low`, and frame-interval hysteresis in `AdaptiveQualityMonitor`.
- **Simulation Independence:** `TickCanvasGame.tsx` continues stepping `sim.step(TICK_STEP_MS)` independently of 30 FPS / power-saving render frame skipping.

## 3. Browser Verification Results (`verify-mobile-5c3.mjs`)
- **60-Game High/Low Quality Matrix:** `60 / 60` passed (`0` failures, `0` console errors, `0` page errors).
- **20 Launch/Exit Cycles:** `20 / 20` completed (`heapStartMb: 260.4`, `heapEndMb: 218.5` — no unbounded heap growth).
- **Deep Performance (4x CPU Throttling, Chromium Headless):**
  - `cricket-hit`, `chess-duel`, `liquid-sort`, `fruit-catch`, `brick-blitz`, `pool-shot`: `16.7ms` avg, `0` long frames.
  - `nova-raid`: `19.6ms` avg, `33.9ms` p95, `1` long frame.
  - `highway-racer`: `18.6ms` avg, `49.9ms` p95, `2` long frames.
  - `gem-swap`: `18.8ms` avg, `21.9ms` p95, `1` long frame.
  - `ocean-hunter` (Phaser): `49ms` avg, `249.8ms` p95, `7` long frames (initial scene/texture warmup).
- **Vibration Stub:** Verified `navigator.vibrate` call interception in browser (`callsBefore: 1`, `callsAfter: 2`). Physical device vibration hardware remains pending real-device QA.

## 4. Phase 5C.4 — Ocean Hunter, Legacy Hosts & Consistency (`verify-mobile-5c4.mjs`)
- **Ocean Hunter (4x CPU Throttling):**
  - `high`: `firstFrameMs: 3716ms`, `warmupAvgMs: 17.2ms`, `sustainedAvgMs: 17.2ms`, `sustainedP95Ms: 16.8ms`, `sustainedLongFrames: 1`.
  - `low` / power-saving: `firstFrameMs: 2338ms`, `warmupAvgMs: 20.7ms`, `sustainedAvgMs: 17.2ms`, `sustainedP95Ms: 17.3ms`, `sustainedLongFrames: 0`.
- **Haptic Regression Assertions:** `5 / 5` passed (`disabled_zero_calls`, `intensity_scaling`, `cooldown_suppresses_repeat`, `stopAll_cancels_vibration`, `unsupported_no_throw`).
- **30/60 FPS Simulation Consistency:** `identical: true` for `cricket-hit` deterministic replay validation.
- **Next Phase:** Phase 6A (Platform UI Redesign).
