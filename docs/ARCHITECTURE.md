# Architecture Overview

## 1. Architectural Pattern: Modular Monolith

CASENO is implemented as a **TypeScript modular monolith** inside a `pnpm` workspace. We intentionally avoid microservices, Kubernetes, Docker orchestration, or message brokers in order to preserve fast development, zero initial cost, and native Vercel serverless execution.

## 2. System Topology

```text
Browser (React + Vite SPA)
   │
   │ Same-origin HTTPS (/api/*)
   ▼
Vercel Edge / Rewrites (vercel.json)
   ├── Static Assets & SPA Fallback -> apps/web/dist/index.html
   └── /api/* -> api/index.ts -> Express App (apps/api/src/app.ts)
                                     │
                                     ├── Middleware Pipeline
                                     │   ├── Correlation ID (X-Request-Id)
                                     │   ├── Pino Structured Logger (redacted)
                                     │   ├── Security Headers (Helmet)
                                     │   ├── Restricted CORS (ALLOWED_ORIGINS)
                                     │   ├── Body Size Limit (BODY_LIMIT_BYTES)
                                     │   ├── Auth & RBAC (DB Sessions, CSRF, MFA, Hierarchy)
                                     │   └── Centralized Error Handler
                                     │
                                     └── Prisma Client (Singleton)
                                           │
                                           ▼
                                    Neon PostgreSQL (Pooled Runtime)
```

## 3. Workspace Dependency Boundaries

- `packages/shared`: Pure TypeScript types, role/status constants, API response contracts, and subpath-exported free-play game engines (`@caseno/shared/gaming/*`) for client code-splitting and shared backend verification. Zero external runtime dependencies, zero secrets.
- `packages/config`:
  - `@caseno/config`: Client-safe application config, future DB business config defaults, and security policy constants.
  - `@caseno/config/client`: Zod parser for `VITE_*` public env vars.
  - `@caseno/config/server`: Server-only Zod parser for `DATABASE_URL`, `AUTH_SECRET`, CORS origins, and external credentials. **Never imported by `apps/web`.**
- `packages/validation`: Shared Zod schemas for request and form validation (including per-game configuration and completion payload schemas).
- `apps/api`: Express 5 backend. Exports `app` without listening (`src/app.ts`) for serverless execution, mounts `/api` (system + `/public-config`), `/api/auth` (authentication & MFA), `/api/super-admin` (management, `/coins`, `/coin-returns`, `/game-categories`, `/announcements`, `/games/:id/statistics`, `/games/:id/configuration`), `/api/admin` (scoped Player management, `/coins`, `/coin-returns`, `/game-activity`, `/players/:id/game-history`), `/api/player/wallet`, `/api/player/coin-returns`, `/api/player` (home, games, game sessions, history, stats, achievements, categories, favorites, profile, activity, announcements, support), `/api/attachments`, and `/api/notifications`, and provides `src/server.ts` for local development with graceful `SIGINT`/`SIGTERM` shutdown.
- `apps/web`: React 19 + Vite 6 SPA with centralized `ThemeProvider`, `QueryProvider`, `ErrorBoundary`, `useAppStore` (Zustand), `apiRequest` client, dynamic lazy-loaded Phase 8 game engines (`apps/web/src/games/*`), and fail-closed `ProtectedRouteGuard` wrapping `SuperAdminLayout`, `AdminLayout`, and `PlayerLayout`.

## 4. Serverless Compatibility Guarantees

- No local filesystem writes for sessions, logs, or uploads.
- No in-memory authoritative state (sessions stored in PostgreSQL `sessions`; future wallets stored in PostgreSQL).
- No persistent WebSocket server dependency.
- No permanent background daemon requirement.
