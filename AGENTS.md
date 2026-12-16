# AGENTS.md — Permanent Project Development Rules

This document defines mandatory engineering, architectural, and security rules for all contributors and AI coding agents working on the CASENO Gaming Management Platform.

## 1. Non-Monetary Platform Scope

- The platform uses **non-purchasable, non-redeemable virtual coins exclusively**.
- NEVER implement real-money wagering, payment gateways, cash redemption, fiat/crypto payouts, or external monetary settlement.
- Paid-entry ("Competitive") games MAY debit and credit virtual coins on win/loss, strictly under Section 4A. The coins remain non-purchasable, non-redeemable and have no monetary value.
- Difficulty, target score, entry fee and payout rules must be transparent, versioned, shown to the player before the session starts, and identical for every player. Hidden player-specific outcome manipulation, forced losses and player-specific odds are forbidden.

## 2. Zero-Cost Infrastructure Policy

- Maintain **zero initial infrastructure cost** using open-source packages and eligible free-tier services (Vercel Hobby for eligible non-commercial development/prototyping, Neon Free PostgreSQL, GitHub Free, pnpm workspaces).
- Never activate paid subscriptions, purchase a domain, or upgrade services automatically.
- Never compromise security to achieve zero cost.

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
- Never store attachment image payloads as Base64 in PostgreSQL, never