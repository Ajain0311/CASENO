# CASENO Development Checkpoint (Phases 1–5A.12)

**Checkpoint Branch:** `feature/platform-upgrades` (branched from `main` at `ee485ab`)  
**Repository:** `https://github.com/Ajain0311/CASENO.git`  
**Node / pnpm:** Node `24.x`, `pnpm@12.26.0` (always invoke `npx -y pnpm@12.26.0`)  

---

## 1. Environment & Local Setup (Another PC)
```bash
git clone https://github.com/Ajain0311/CASENO.git
cd CASENO
git checkout feature/platform-upgrades
npx -y pnpm@12.26.0 install
npx -y pnpm@12.26.0 db:generate
npx -y pnpm@12.26.0 build
```
- **Dev servers:** `npx -y pnpm@12.26.0 dev:web` (Vite `http://localhost:5173`), `npx -y pnpm@12.26.0 dev:api` (Express `http://localhost:4000`).
- **Sandbox URL:** `/dev/games-sandbox?game=<slug>&seed=<seed>` (isolated client+replay verification without DB).
- **Required env vars (names only, no secrets):** `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, `CORS_ORIGIN`.
- **Database migrations:** `npx -y pnpm@12.26.0 db:migrate:deploy` (run against isolated dev/test DB only; never against production without explicit approval).

---

## 2. Completed Phases & Changes
- **Phase 1 (Launch Redesign & Target Sync):**
  - Replaced `GameCard -> Detail Page -> Scroll -> Play` with `GameCard -> GameLaunchOverlay -> GameLoadingScreen ("Get Ready!") -> GamePlayContainer (100dvh) -> GameResultOverlay`.
  - Synchronized server-authorized `targetScore` and `entryFee` through `GameEngineProps` across all 55 tick games (`TickCanvasGame.tsx`) and 5 legacy engines (`OceanHunterGame.tsx`, `NovaRaidGame.tsx`, `DiscDuelGame.tsx`, `PaddleCanvasGame.tsx`).
  - Added `preloadGameModule` in `apps/web/src/games/registry/game-client-registry.ts`.
- **Phase 2 (Wallet Reservation Recovery & Transaction Reliability):**
  - Fixed expired-session reservation leak in `apps/api/src/modules/gaming/gaming.service.ts` via `finalizeExpiredOrAbandonedSessionInTx` (`FOR UPDATE` row lock).
  - Added `IDEMPOTENCY_CONFLICT` parameter validation on session-start idempotency key reuse.
  - Added `runSerializableWithRetry` (max 3 attempts, exponential backoff + jitter for `40001`/`40P01`/`P2034`).
  - Created `apps/api/src/scripts/reconcile-reservations.ts` (dry-run default, `--apply --batch=50`).
- **Phase 3A & 3B (Performance & Bundle Optimization):**
  - Eliminated unconditional `ensureUserWallet` write transaction and duplicate category query in `player.service.ts` (`getPlayerHome`).
  - Tightened `auth.ts` (`requireAuth`) Prisma `select` (omitting password hashes & encrypted MFA secrets).
  - Consolidated `getAdminDashboard` (4 -> 1 hierarchy query) and `getSuperAdminDashboard` (8 -> 3 count/groupBy queries).
  - Moved `validateAndScoreSession` outside `Serializable` transaction in `completePlayerGameSession`.
  - Lazy-loaded `GameLaunchOverlay`, `GamePlayContainer`, and `GameResultOverlay` (`GameLaunchOverlay` chunk reduced from `17.91 kB` to `5.97 kB` gzip on demand).
- **Phase 3C (F1 Settlement Integrity & Completion Recovery):**
  - Added in-transaction snapshot/ownership revalidation, lost completion response recovery, and non-rolled-back expiry refunds in `gaming.service.ts`.
  - Added bounded completion retries in `GameLaunchOverlay.tsx`.
  - **F1 Status:** Superseded by `AGENTS.md` §4A.10 owner authorization (`walletSettlementEnabled=true` permitted for `COMPETITIVE` virtual-coin games; technical integrity invariants remain mandatory).
- **Phase 4 (Balancing & Calibration):**
  - Removed per-player cross-session `difficultySpeedMultiplier` mutation in `gaming.service.ts` (`AGENTS.md` §1 fairness).
  - Added `pnpm calibrate:games` (`apps/api/src/scripts/calibrate-games.ts`).
  - Calibrated 8 outlier games (`deep-sea-dive`, `merge-tiles`, `maze-escape`, `rocket-dash`, `traffic-escape`, `boat-racing`, `checkers-duel`, `chess-duel`) to 21%–41% bot win rate at the 50-coin tier. Full table in `docs/GAME_BALANCING_REPORT.md`.
- **Phase 5A.1–5A.12 (Complete 60-Game Visual Overhaul — 60 / 60 Games Individually Upgraded):**
  - Shared `fx.ts` cached `vgrad`, circular spark bursts, pooled impact rings (`api.ring`), `bevelRect`, `shadowCircle`, `drawLightRays`, `drawAmbientParticles`.
  - **5A.1 (5):** `ocean-hunter`, `deep-sea-dive`, `shark-hunter`, `submarine-battle`, `bubble-burst`.
  - **5A.2 (5):** `nova-raid`, `galaxy-defender`, `alien-attack`, `asteroid-blast`, `target-master`.
  - **5A.3 (5):** `highway-racer`, `bike-rush`, `drift-master`, `boat-racing`, `hill-rider`.
  - **5A.4 (5):** `ninja-run`, `zombie-escape`, `jump-master`, `sky-hopper`, `neon-runner`.
  - **5A.5 (6):** `merge-tiles`, `sudoku-sprint`, `pair-flip`, `block-fit`, `gem-swap`, `liquid-sort`.
  - **5A.6 (5):** `maze-escape`, `word-hunt`, `slide-tiles`, `number-drop`, `traffic-escape`.
  - **5A.7 (5):** `chess-duel`, `checkers-duel`, `disc-duel`, `tic-tac-toe-plus`, `mahjong-tiles`.
  - **5A.8 (5):** `snake-rush`, `stack-tower`, `ball-bounce`, `coin-collector`, `endless-road`.
  - **5A.9 (5):** `cricket-hit`, `penalty-kick`, `hoop-shot`, `bowling-strike`, `mini-golf`.
  - **5A.10 (5):** `darts-pro`, `archery-pro`, `air-hockey`, `table-tennis`, `pool-shot`.
  - **5A.11 (5):** `four-in-a-row`, `mine-sweep`, `klondike-solitaire`, `sea-battle`, `ludo-race`.
  - **5A.12 (4):** `fruit-catch`, `brick-blitz`, `rocket-dash`, `tank-battle`.
  - **Consolidated Evidence:** `docs/visual-review/ALL_60_GAMES_PREVIEW.png` and `docs/GAME_GRAPHICS_FINAL_REPORT.md`.
- **Phase 5B.1–5B.4 (Centralized Audio Engine & 60-Game Custom Audio — 60 / 60 Games):**
  - Consolidated all 6 legacy `AudioContext`s into `apps/web/src/games/audio/AudioEngine.ts` with `AudioMixer.ts` (4 independent channels), `AudioPreferences.ts` (`caseno.audio.prefs.v1`), `SoundLibrary.ts` (30 UI/Gameplay/Result recipes), `GameSoundBank.ts` (255 per-game SFX recipes across 60 games), `AmbientManager.ts` (40 ambient profiles with zero per-frame oscillator allocation), `MusicManager.ts`, and `useGameAudio.ts`.
  - Added `AudioSettingsPanel.tsx` in `PlayerProfilePage.tsx` and `GamePlayContainer.tsx`, confirmed-result audio gating in `GameResultOverlay.tsx`, and dev-only `/dev/audio-sandbox` (`60` games searchable + category-filtered).
  - Exported `OfflineAudioContext` WAV previews under `docs/audio-review/` including `CASENO_AUDIO_SHOWCASE.wav` and documented in `docs/GAME_AUDIO_FINAL_REPORT.md`.

---

## 3. Remaining Issues, Pending QA & Next Development Phases
- **Preserved Outstanding Issues:**
  - **F1 Settlement Integrity Blocker** (`docs/WALLET_SETTLEMENT_REVIEW.md`, superseded by `AGENTS.md` §4A.10 owner authorization).
  - **PostgreSQL Transaction Integration Tests & Reservation Reconciliation Verification** (`docs/FINAL_QA_PENDING.md` §2).
  - **Authentication & Session Recovery Integration Tests** (`docs/FINAL_QA_PENDING.md` §1, §5).
  - **Registry Bundle Optimization** (`registry` chunk currently `136.33 KB` gzip — metadata vs. simulation split pending).
  - **Mid-Action Animation Captures & Physical Android Device Testing** (`docs/FINAL_QA_PENDING.md` §6–§11).
  - **Remaining Graphics Quality Concerns:** Mid-action interaction states (e.g., Liquid Sort mid-pour, Disc Duel mid-flip, Klondike Solitaire card drag) require live interactive verification.
- **Next Development Phases:**
  - **Phase 5B:** Game sound effects and music.
  - **Phase 5C:** Mobile controls and responsiveness.
  - **Phase 6:** Platform-wide UI/UX improvements.
  - **Phase 7:** Security, settlement integrity and CI/CD.
  - **Phase 8:** Complete integrated QA and production readiness.

---

## 4. Reference Documents
- `AGENTS.md`
- `DEVELOPMENT_HANDOVER.md`
- `docs/FINAL_QA_PENDING.md`
- `docs/GAME_BALANCING_REPORT.md`
- `docs/GAME_GRAPHICS_FINAL_REPORT.md`
- `docs/GAME_VISUAL_UPGRADE_TRACKER.md`
- `docs/WALLET_SETTLEMENT_REVIEW.md`


---

## Owner Direction Update (2026-12-16)
- Updated `AGENTS.md` (4A.5, 4A.10) to authorize `walletSettlementEnabled=true` for closed virtual-coin competitive games and immediate atomic settlement.
