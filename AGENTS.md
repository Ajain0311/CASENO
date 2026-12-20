# AGENTS.md — Permanent Project Development Rules

This document defines the fixed security rules (Sections 1-5) and the creative mandate (Sections 6-7) for all contributors and AI coding agents working on the CASENO Gaming Management Platform.

**Two-line summary:** coin integrity, fair win/lose settlement and secrets are fixed and never negotiable. Everything about how games look, sound, play and are built is open: the goal is the best, most engaging, most realistic browser games possible.

## 1. Non-Monetary Platform Scope

- The platform uses **non-purchasable, non-redeemable virtual coins exclusively**.
- NEVER implement real-money wagering, payment gateways, cash redemption, fiat/crypto payouts, or external monetary settlement.
- Paid-entry ("Competitive") games MAY debit and credit virtual coins on win/loss, strictly under Section 4A. The coins remain non-purchasable, non-redeemable and have no monetary value.
- Difficulty, target score, entry fee and payout rules must be transparent, versioned, shown to the player before the session starts, and identical for every player. Hidden player-specific outcome manipulation, forced losses and player-specific odds are forbidden.

## 2. Cost Policy

- Prefer open-source packages, free-tier services (Vercel Hobby, Neon Free PostgreSQL, GitHub Free, pnpm workspaces) and freely licensed assets. A heavier library, engine or asset pack is allowed whenever it makes a game clearly better, as long as its licence permits this use.
- Never activate paid subscriptions, purchase a domain, or upgrade services automatically. Anything that costs money needs the owner's explicit approval first.
- Never compromise security to save cost.

## 3. Architecture & Technology Boundaries

- **Modular Monolith**: Keep a single pnpm workspace monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/config`, `packages/validation`, `prisma/`). Do not introduce microservices, Kubernetes, or unnecessary abstractions.
- **Serverless Compatibility (Vercel)**:
  - No persistent filesystem writes.
  - No permanent background workers or long-lived in-memory cron loops.
  - No in-memory authoritative sessions or wallet balances.
  - No persistent WebSocket server dependency.
- **Configuration Isolation**:
  - Maintain a single source of truth in `@caseno/config`.
  - NEVER import `@caseno/config/server` or server environment secrets into `apps/web` or shared client bundles.
  - Security-critical protections in `SECURITY_POLICY` MUST NOT be disableable via `SystemSettings` or ordinary business configuration.

## 4. Mandatory Coin Security Invariants (All Future Phases)

Every future implementation touching virtual coins, wallets, or gameplay MUST enforce ALL of the following invariants:

1. **No generic wallet balance update endpoint** (`PATCH /wallets/:id` style balance edits are forbidden).
2. **No direct balance modification from the frontend** (frontend only submits intent/requests).
3. **No client-authoritative game results** (all game outcome calculation and coin settlement occur server-side).
4. **No unauthorized coin creation** (only explicitly authorized workflows by verified parent/Super Admin roles).
5. **No cross-Admin wallet access** (Admins may strictly manage only their assigned Players verified via `UserHierarchy`).
6. **No negative virtual coin balances** (enforced at both application transaction layer and PostgreSQL `CHECK` constraints).
7. **No duplicate transaction processing** (unique idempotency keys enforced atomically).
8. **No editable historical ledger records through application APIs** (ledger entries are strictly append-only).
9. **No unaudited balance corrections** (every adjustment requires an explicit audited transaction and `AuditLog` entry).
10. **Atomic database transactions** (`prisma.$transaction` with proper isolation for debit/credit pairs).
11. **Database-level integrity constraints** (foreign keys, `CHECK` constraints, unique idempotency constraints).
12. **Concurrency protection** (row-level locking / optimistic concurrency checks on wallet mutations).
13. **Idempotency protection** (client/request idempotency keys required on all coin allocation/return/game mutations).
14. **Integer-based virtual coin accounting** (use `BIGINT` / integer units; never floating-point arithmetic for balances).
15. **Independent audit and reconciliation capabilities** (wallet balance must always reconcile to sum of ledger entries).
16. **Restricted database access** (least-privilege runtime DB role separated from schema migration DB role).
17. **Even the Super Admin must not have an unrestricted balance overwrite feature.**
18. **Threat model honesty**: Never claim absolute tamper resistance against a privileged database owner.

## 4A. Competitive Game Settlement (Entry Fee, Target Score, Win/Loss)

A game may be configured with `gameMode = COMPETITIVE` and the following typed settings: `entryFee`, `targetScore`, `winPayout` (fixed multiplier), `maxPayoutPerSession`, `dailyEntryLimit`, `sessionCooldown`. All values must be Zod-validated, bounded by safe minimum/maximum limits, versioned, audited (with recent MFA for changes), and captured as an immutable configuration snapshot for each session.

Rules:

1. **Session start**: the server reserves `entryFee` via `reserveWalletBalanceInTx` with a mandatory idempotency key. Insufficient available balance means no session is created.
2. **Win condition**: the player wins only if the SERVER-VERIFIED score is greater than or equal to `targetScore` within the session limits. Client-reported scores, hits or captures are never authoritative. Results must be classified honestly as client-reported or server-verified.
3. **Win settlement**: `consumeReservation` plus payout via `executeDoubleEntryMovement` from the game-pool account, in ONE `prisma.$transaction`.
4. **Loss settlement**: the reservation is consumed to the game-pool account in the same atomic manner.
5. **Lifecycle, error, abandon, and expiry**:
   - Initialization failure before gameplay starts or confirmed platform failure: the reservation is released in full (`REFUND`).
   - Voluntary abandonment after gameplay starts, started session expiry after the recovery window, or confirmed deliberate manipulation: settled as `LOSS` (entry reservation consumed to the game-pool account).
   - Ordinary network failures or client compatibility defects must not be classified as deliberate manipulation; allow bounded recovery and recover committed results on interrupted completion responses.
6. **Idempotency**: settlement is idempotent; retries must never double-pay or double-charge. Wallets never go negative; integer arithmetic only.
7. **Game-pool account**: funded only by explicit Super Admin issuance through authorized workflows, and must reconcile against ledger entries daily.
8. **No bypass**: no generic balance endpoint, no frontend balance mutation, no Super Admin overwrite, no weakening of DB roles or `CHECK` constraints. Section 4 remains fully in force.
9. **Transaction types**: `GAME_ENTRY`, `GAME_PAYOUT`, `GAME_REFUND`, recorded as append-only double-entry ledger entries.
10. **Feature gate & owner authorization**: `walletSettlementEnabled` may be enabled (`true`) for `COMPETITIVE` virtual-coin games per owner authorization, as CASENO uses non-purchasable, non-redeemable virtual coins exclusively with no external monetary value. Separate third-party legal/compliance sign-off prerequisites are removed. Technical integrity requirements (atomic double-entry settlement, concurrency/idempotency/reconciliation tests, and `GAME_POOL` sufficiency) remain mandatory.
11. **Mandatory monitoring**: alerts for one-way coin flows, bulk or linked accounts, repeated identical sessions, abnormal win rates and unusual transfer patterns through the Admin hierarchy.
12. **Player protections**: entry fee, target score and payout shown before the session starts; visible session history; configurable self-limits (daily limit, cooldown); on-platform notice that virtual coins have no monetary value.
13. **Prohibited**: player-to-player coin transfer or withdrawal of winnings, any purchase/sale/redemption path for coins, and any hidden or player-specific odds.

## 5. Code Quality & Verification Discipline

- Keep TypeScript `strict: true` enabled across all packages; never disable type checks or security controls to force a build to pass.
- Validate all API inputs with Zod (`@caseno/validation`).
- Never store plaintext passwords, raw session tokens, plaintext MFA secrets, or plaintext recovery codes in the database.
- Never allow public self-registration, hardcoded admin credentials, or client-supplied role/parent IDs.
- Keep `SUPER_ADMIN -> ADMIN -> PLAYER` hierarchy rules enforced in both backend services and PostgreSQL triggers.
- Never allow arbitrary unregistered configuration keys in `SystemSettings`, and never permit arbitrary JavaScript execution in game catalog configuration.
- Route all virtual coin balance mutations exclusively through `apps/api/src/modules/coins/coin-ledger.engine.ts` (`executeDoubleEntryMovement`) and manage coin return reservations exclusively through its reservation helpers (`reserveWalletBalanceInTx`, `releaseWalletReservationInTx`, `consumeReservation`); never add generic wallet balance overwrite endpoints.
- Never store attachment image payloads as Base64 in PostgreSQL, never write files to local Vercel ephemeral disks, and never expose permanent public URLs (see docs/ATTACHMENT_SECURITY.md).

## 6. Game Quality Mandate: best possible, no creative limits

### 6.1 What is fixed and what is open
- **Fixed:** Sections 1, 4, 4A and 5 (virtual coins only, atomic ledger, server-verified results, win/lose settlement, secrets). Nothing in this section overrides them.
- **Open:** everything else. Game concept, mechanics, simulation code, rendering technology, art direction, animation, audio, UX, number of games, and game removal or merging are all up to the agent. If a game is weak, rebuild it from scratch or retire it. Do not polish a bad concept.

### 6.2 The bar
- A game must be genuinely fun and highly engaging: a clear hook in the first 10 seconds, an arc that stays interesting at 60-90 seconds, a reason to retry.
- It must look and feel premium and as realistic as the genre allows: real lighting, depth, believable materials, rich animation, weighty sound.
- Compare against the best browser and mobile games of the same genre (research with web search). Take generic mechanics only. Never copy a commercial game's name, art, characters, UI or levels.
- No two games may feel the same. Reuse code (engine, camera, input, physics, particles, HUD, asset loader), never reuse the look or the loop.

### 6.3 Game design requirements
- Before code, write docs/game-briefs/<slug>.md: the one-sentence hook, the 60-90 second arc, at least 3 mechanics unique to this game, the combo or streak system, power-ups or special elements, the in-round difficulty ramp, camera, controls, art and audio direction, and why a player would retry. If the hook is only "tap the shown number" or "find a pair", redesign it.
- Every action has instant feedback: sound, particles, hit-stop, screen shake, haptics where available.
- Visible progress toward the target score, a combo or streak meter, a clear end-of-round result screen (score vs target, best combo, what to improve) and one-tap retry.
- The in-round difficulty ramp is fixed by the seed and identical for every player.

### 6.4 Win/lose model stays, everything inside it is free
- Keep the competitive model: entry tiers, a fixed target score per tier, win only if the server-verified score >= target, fixed payout multiplier, otherwise loss. Targets and payouts are shown before the round.
- Calibrate targetScoreByFee against reference bots so a skilled player wins a fair share of rounds (guideline 35-45%).
- Simulations in packages/shared/src/gaming MAY be rewritten freely: new mechanics, new physics, new scoring formulas, new inputs. Requirements: deterministic from the seed, replay-valid on the server, strict completion schema, and `pnpm verify:games` passing before the commit. Keep or intentionally migrate the engine key and update the catalog seed so existing rows are not corrupted.
- Never touch coin, wallet, ledger or API settlement code as part of a game change.

### 6.5 Responsible engagement (the only creative boundary)
Engagement comes from skill, feel and variety, never from manipulation. These are forbidden because they would break Section 1 and Section 4A:
- hidden or player-specific odds or difficulty, rubber-banding against the player, engineered near-misses, forced losses, fake "almost won" effects;
- streak or loss-chasing pressure designed to push players to spend more coins, countdowns that pressure paid entry, misleading result screens.
Keep daily limits, cooldowns and the visible notice that virtual coins have no monetary value.

### 6.6 Technology is open
- Any rendering and audio technology is allowed in the client: three.js (PBR materials, lighting, shadows, post-processing, glTF with Draco/KTX2), Phaser, PixiJS, custom WebGL or WebGPU shaders with fallback, physics engines (Rapier, Matter), Spine or skeletal animation, sprite atlases, Lottie, WebAudio or Howler, Web Workers and OffscreenCanvas.
- Real assets are expected, not polygon placeholders: CC0 or licensed packs (Kenney, Quaternius, OpenGameArt, Poly Haven, ambientCG), AI-generated art, or hand-made assets. Record source, generator, licence and any usage terms in docs/GAME_ASSET_LICENSES.md.
- Cut-out sprites must be checked on a dark and a light background for colour halos before committing.
- Posters and banners are rendered from the game's own scene, never from a shared icon or template.

### 6.7 Performance and delivery
- Each game is lazy-loaded and loads only its own assets. Use webp or AVIF, compressed meshes and textures, atlases, and streaming of heavy assets.
- Respect AdaptiveQuality and GraphicsPreferences: low-end phones fall back gracefully (fewer particles, simpler shaders, lower resolution) instead of failing.
- Target about 60 fps on a mid-range phone and a first-play load of about 3 seconds on a normal connection. These are budgets, not hard caps: if a game exceeds them, say why in docs/GAME_REBUILD_PROGRESS.md.
- The play surface fills the viewport (100dvh), respects safe areas, offers fullscreen where supported, and auto-pauses when the tab is hidden. HUD, pause and result screens are overlays. Input stays in the simulation's logical coordinates so replays stay valid.
- Legacy engines (ocean-hunter, nova-raid, disc-duel, fruit-catch, brick-blitz) may be upgraded, but must not regress. Shared host changes must not alter their behaviour.

## 7. Agent Workflow

### 7.1 Autonomy
- Agents work independently and make design and technical decisions themselves. Do not stop to ask for approval between steps. Ask the owner only when blocked by something outside the repo (credentials, paid services, legal doubts).
- Work in tiers of about 10 games. Finish one tier, commit, push, update docs/GAME_REBUILD_PROGRESS.md, then continue.

### 7.2 Safety (always)
- Never open, print or commit SERVER_INFRA_CREDENTIALS.md, .env files or any secret. Never ask the owner to paste tokens or passwords in chat.
- If git push fails because of authentication or permissions, stop and report exactly what failed. Do not look for workarounds.
- Never force-push. Never push a failing build.

### 7.3 Gates before every push
- `pnpm -r typecheck` and `pnpm build` must pass.
- When a simulation changed: `pnpm verify:games` must also pass.
- Full testing (sandbox screenshots at 390x844 touch, 844x390 touch and 1280x900 desktop, mid-gameplay frames, console errors, frame pacing, replay payloads VERIFIED) runs when the owner asks for the testing phase.

### 7.4 Honesty
- In docs/GAME_REBUILD_PROGRESS.md record per game: brief written, assets and licences, built, build-checked, tested. Never write "verified" or "tested" for anything that was not actually run. Report unfinished or suspect work plainly.
### 7.5 Token and Build Efficiency (do not repeat work)

Principle: every command, file read and check runs the minimum number of times. Never repeat work whose inputs did not change.

Build and check cadence
- While editing, do NOT run the full build. Use the narrow check for the package you touched: `pnpm --filter @caseno/web typecheck` for client code, `pnpm --filter @caseno/shared typecheck` for simulations. Do not run `pnpm -r typecheck` after each file or each game.
- Run the full gate (`pnpm -r typecheck` + `pnpm build`) ONCE per tier, right before the commit and push. Not per game, not per family, not after each fix. If it fails, fix all errors from the output first, then rerun once.
- Run `pnpm verify:games` only when a simulation in packages/shared changed, and once per tier at most. Use `pnpm calibrate:games` only for games whose scoring changed.
- Do not rerun a check that already passed if no relevant file changed since. Remember what passed in this session.
- Run `pnpm install` once at the start. Do not reinstall unless package.json or the lockfile changed.
- Never run `verify:phase*`, sandbox screenshots, integration checks or other tests during the build phase. They belong to the testing phase the owner requests.

File and command output
- Do not re-read a file you already read this session unless it changed. Read line ranges, not whole files.
- Do not print whole logs. Show only the tail or grep for "error" and fix from that. Use `git diff --stat` instead of printing diffs. Never cat large files or lockfiles.
- No narration of steps and no summaries of what the tool output already shows. One short status line per tier.

Planning and research
- Write each game's design brief once (docs/game-briefs/<slug>.md) and reuse it. Do not research the same genre again for sibling games; reuse the family notes.
- Decide the architecture once at the start (kit, shared engine, asset pipeline), write it to docs/GAME_REBUILD_PROGRESS.md, then build on it. Do not redesign the kit between tiers unless it is broken.
- Build shared components first and reuse them. Do not copy and edit a similar file when a parameterised component can serve many games.

Assets
- Generate or fetch an asset once, optimise it once (webp or compressed mesh), and commit it. Do not regenerate assets that already exist unless the owner reports a defect. Skip any game whose assets exist and are not flagged.
- Use scripts for batch work (resize, convert, render posters, check halos) instead of doing it file by file by hand. Do not rerun a batch script on unchanged inputs.

Git and progress
- One commit per tier with a clear message. Do not make fix-up commits for things the pre-push gate would have caught.
- Update docs/GAME_REBUILD_PROGRESS.md once per tier and use it to resume. At the start of a session read that file first and continue from the first unfinished game. Do not re-inspect finished games.
- If a session is about to end, commit and push what builds, then record exactly where to resume.