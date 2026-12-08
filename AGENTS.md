# AGENTS.md — Permanent Project Development Rules

This document defines mandatory engineering, architectural, and security rules for all contributors and AI coding agents working on the CASENO Gaming Management Platform.

## 1. Non-Monetary Platform Scope

- The platform uses **non-purchasable, non-redeemable virtual coins exclusively**.
- NEVER implement real-money wagering, payment gateways, cash redemption, fiat/crypto payouts, or external monetary settlement.
- Free-play difficulty settings apply strictly to transparent free-play mechanics and NEVER to hidden player-specific outcome manipulation.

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

## 5. Code Quality & Verification Discipline

- Keep TypeScript `strict: true` enabled across all packages; never disable type checks or security controls to force a build to pass.
- Validate all API inputs with Zod (`@caseno/validation`).
- Never store plaintext passwords, raw session tokens, plaintext MFA secrets, or plaintext recovery codes in the database.
- Never allow public self-registration, hardcoded admin credentials, or client-supplied role/parent IDs.
- Keep `SUPER_ADMIN -> ADMIN -> PLAYER` hierarchy rules enforced in both backend services and PostgreSQL triggers.
- Never allow arbitrary unregistered configuration keys in `SystemSettings`, and never permit arbitrary JavaScript execution in game catalog configuration.
- Route all virtual coin balance mutations exclusively through `apps/api/src/modules/coins/coin-ledger.engine.ts` (`executeDoubleEntryMovement`) and manage coin return reservations exclusively through its reservation helpers (`reserveWalletBalanceInTx`, `releaseWalletReservationInTx`, `consumeReservation`); never add generic wallet balance overwrite endpoints.
- Never store attachment image payloads as Base64 in PostgreSQL, never write uploads to persistent local filesystems, and never expose permanent public URLs for coin return attachments.
- Keep `GameCatalogItem.isPlayable = false` locked for unregistered/unimplemented titles; only titles linked to a verified engine in `GAME_ENGINE_REGISTRY` may launch Phase 8 sessions, and free-play game outcomes/scores/achievements must NEVER mutate `coin_wallets`, `coin_transactions`, or `coin_ledger_entries` (and never fabricate game sessions/outcomes or trust client-submitted Player profile identity/role/balance fields).
- Keep all styling centralized in CSS semantic tokens (`apps/web/src/styles/theme.css`), render MFA QR codes strictly locally client-side (`qrcode`), maintain strict TanStack Query cache clearing (`queryClient.clear()`) on logout/session expiration, and preserve route-level `React.lazy` splitting without weakening CSP or security boundaries.
- Never claim database connectivity, migrations, or deployments succeeded without verifying them directly; track deferred items in `docs/PENDING_CONFIGURATION.md` and `docs/PENDING_VERIFICATION.md`.
- After completing and locally verifying each phase, create a phase-scoped commit and push to `origin/main` (`https://github.com/Ajain0311/CASENO.git`), confirming no `.env` files, secrets, or ignored build artifacts are staged.
