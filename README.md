# CASENO Gaming Management Platform

> **Read [AGENTS.md](AGENTS.md) first** before making any changes to code, games, or documentation.

Multi-tier, non-monetary virtual-coin gaming management platform built as a Vercel-compatible modular monolith.

> **Important Policy Notice**: CASENO uses non-purchasable, non-redeemable virtual coins exclusively. Real-money wagering, payment processing, cash redemption, and external monetary settlement are strictly out of scope.

## Tech Stack

- **Monorepo**: pnpm workspaces + TypeScript (`strict: true`)
- **Frontend (`apps/web`)**: React 19, Vite 6 (route-level `React.lazy` code-splitting & vendor chunking), Tailwind CSS v4, shadcn/ui-style Radix primitives, Lucide React, local client-side `qrcode` (TOTP MFA QR), React Router, TanStack Query, Zustand, React Hook Form, Zod
- **Backend (`apps/api`)**: Node.js, Express 5, Prisma ORM, PostgreSQL (Neon serverless-compatible), Pino structured logging, Helmet, CORS, Zod
- **Shared Packages**: `@caseno/shared`, `@caseno/config`, `@caseno/validation`

See [docs/DESIGN_SYSTEM.md](file:///D:/Projects/CASENO/docs/DESIGN_SYSTEM.md), [docs/UI_UX_AUDIT.md](file:///D:/Projects/CASENO/docs/UI_UX_AUDIT.md), [docs/PERFORMANCE_REPORT.md](file:///D:/Projects/CASENO/docs/PERFORMANCE_REPORT.md), [docs/RESPONSIVE_VERIFICATION.md](file:///D:/Projects/CASENO/docs/RESPONSIVE_VERIFICATION.md), and [docs/ACCESSIBILITY_REPORT.md](file:///D:/Projects/CASENO/docs/ACCESSIBILITY_REPORT.md) for Phase 9 UI/UX, performance, responsiveness, and accessibility documentation.

## Project Structure

```text
CASENO/
├── api/                    # Vercel Functions serverless entry point (re-exports apps/api)
├── apps/
│   ├── api/                # Modular monolith Express backend
│   └── web/                # React + Vite SPA frontend
├── packages/
│   ├── config/             # Centralized typed configuration (client-safe & server-only split)
│   ├── shared/             # Pure TypeScript domain types, enums, API envelopes
│   └── validation/         # Shared Zod validation schemas
├── prisma/                 # Prisma schema & PostgreSQL migrations
├── docs/                   # Architecture, schema, config, API, infra, changelog docs
├── scripts/                # Verification scripts
├── .env.example
├── vercel.json
├── AGENTS.md
├── DEVELOPMENT_PLAN.md
└── SECURITY.md
```

## Local Development Setup

1. **Install dependencies** (requires `pnpm` 12.x and Node.js 24.x):
   ```bash
   pnpm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   Populate `DATABASE_URL` (Neon pooled runtime), `DIRECT_DATABASE_URL` (Neon direct migrations), and `AUTH_SECRET` (32+ random chars).
3. **Generate Prisma client & apply migrations**:
   ```bash
   pnpm db:generate
   pnpm db:migrate:deploy
   ```
4. **One-time Primary Super Admin bootstrap**:
   ```bash
   pnpm bootstrap:super-admin
   ```
   Prompts interactively (or reads `BOOTSTRAP_SUPER_ADMIN_USERNAME` / `BOOTSTRAP_SUPER_ADMIN_PASSWORD`) and creates the single primary `SUPER_ADMIN` account with audit logging. Never runs automatically on server startup.
5. **Build shared packages & apps**:
   ```bash
   pnpm build
   ```
6. **Run locally**:
   ```bash
   pnpm dev
   ```
   - Frontend: `http://localhost:5173` (proxies `/api/*` to `http://localhost:4000`)
   - Backend API: `http://localhost:4000/api/health`

## Build & Verification Commands

- `pnpm typecheck` — TypeScript check across all workspace packages
- `pnpm build` — Build shared packages, backend (`apps/api`), and frontend (`apps/web`)
- `pnpm db:validate` — Validate `prisma/schema.prisma`
- `pnpm verify:phase1` — Run Phase 1 health & bundle security verification
- `pnpm verify:phase2` — Run Phase 2 crypto, MFA, and fail-closed auth verification
- `pnpm verify:phase3` — Run Phase 3 settings registry, validation, and fail-closed Super Admin API verification
- `pnpm verify:phase4` — Run Phase 4 strict schema, effective status, and fail-closed Admin API verification
- `pnpm verify:phase5` — Run Phase 5 BigInt serialization, fingerprinting, hash-chain, and fail-closed coin API verification
- `pnpm verify:phase6` — Run Phase 6 return state-machine, attachment magic-byte/pixel-bomb, fail-closed storage, and fail-closed API verification
- `pnpm verify:phase7` — Run Phase 7 Player branding/config, strict profile/catalog schemas, `/api/public-config`, and fail-closed Player API verification
- `pnpm verify:phase8` — Run Phase 8 modular game engine rules, deterministic move replay, bounded arcade cheat detection, lifecycle invariants, and fail-closed gaming API verification
- `pnpm seed:games` — Idempotently initialize the 160 registered games in `game_catalog` & `game_configuration_versions` once PostgreSQL is configured

## Deferred Configuration & Verification

External cloud provisioning (`DATABASE_URL`, Neon Free, Vercel, Redis, Object Storage) is deferred until the final deployment phases. See [docs/PENDING_CONFIGURATION.md](file:///D:/Projects/CASENO/docs/PENDING_CONFIGURATION.md) and [docs/PENDING_VERIFICATION.md](file:///D:/Projects/CASENO/docs/PENDING_VERIFICATION.md).

## Vercel Deployment Architecture

Configured as a **single Vercel project** via [vercel.json](file:///D:/Projects/CASENO/vercel.json):
- Static SPA output served from `apps/web/dist`
- Same-origin `/api/*` routed to `api/index.ts` (Vercel Function wrapping Express `app`)
- Client-side SPA routes fallback to `/index.html`

See [docs/INFRASTRUCTURE.md](file:///D:/Projects/CASENO/docs/INFRASTRUCTURE.md) and [docs/CONFIGURATION.md](file:///D:/Projects/CASENO/docs/CONFIGURATION.md) for environment variables and zero-cost service details.
