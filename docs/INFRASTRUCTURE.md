# Infrastructure & Zero-Cost Policy

## 1. Zero-Cost Policy

Phase 1 and initial platform development operate strictly at **$0/month**:
- Open-source packages only (MIT/Apache/ISC/BSD).
- No paid templates, paid APIs, or commercial SaaS subscriptions.
- No custom domain purchase (uses default `*.vercel.app` subdomain).
- No automatic plan upgrades on any external provider.

## 2. Service Stack & Free-Tier Eligibility

| Component | Provider / Tier | Purpose | Cost | Policy & Notes |
| --- | --- | --- | --- | --- |
| Frontend Hosting | Vercel Hobby | Static React + Vite hosting (`apps/web/dist`) | $0 | Eligible only for non-commercial personal/prototyping use per Vercel Hobby terms. |
| Backend Serverless | Vercel Functions | Express API wrapped via `api/index.ts` | $0 | Same-origin `/api/*` routing inside single Vercel project. |
| PostgreSQL Database | Neon Free | Primary relational DB (`DATABASE_URL` pooled + `DIRECT_DATABASE_URL`) | $0 | Serverless autosuspend & pooled connections compatible with Prisma. |
| Source Control | GitHub Free | Repository hosting & CI checks | $0 | Private or public repo. |
| Private Object Storage (Phase 6+) | Supabase Storage Free / Cloudflare R2 Free / Vercel Blob (subject to private-store verification) | Private image attachments for coin return requests via signed URLs | $0 | Unconfigured (`STORAGE_PROVIDER=none`) fails closed (`503 STORAGE_UNCONFIGURED`). |
| Rate-Limit / Cache Store (Optional) | PostgreSQL (`rate_limit_buckets`) / Upstash Redis Free | Serverless-compatible auth & MFA rate limiting | $0 | Phase 2 uses atomic PostgreSQL `rate_limit_buckets`; Upstash Redis Free remains optional if high-volume traffic later requires it. |

## 3. Runtime Alignment & Privilege Separation

- **Node.js Runtime**: `24.x` (local `v24.14.1`, supported by Vercel Functions alongside 22.x and 26.x).
- **Package Manager**: `pnpm@12.26.0` (aligned in `package.json` `packageManager` and `pnpm-workspace.yaml` `allowBuilds`).
- **Database Roles**: Use a DDL-capable migration role (`caseno_migrator`) for `DIRECT_DATABASE_URL` (`prisma migrate deploy`) and a least-privilege DML-only runtime role (`caseno_runtime`) for `DATABASE_URL` via [phase5_roles_and_privileges.sql](file:///D:/Projects/CASENO/prisma/privileges/phase5_roles_and_privileges.sql), [phase6_roles_and_privileges.sql](file:///D:/Projects/CASENO/prisma/privileges/phase6_roles_and_privileges.sql), [phase7_roles_and_privileges.sql](file:///D:/Projects/CASENO/prisma/privileges/phase7_roles_and_privileges.sql), and [phase8_roles_and_privileges.sql](file:///D:/Projects/CASENO/prisma/privileges/phase8_roles_and_privileges.sql).
- **Reconciliation & Return Cleanup (Zero-Cost)**: Phase 5 reconciliation and Phase 6 pending request expiration / unclaimed upload cleanup run lazily on demand and via bounded Super Admin triggers (`POST /api/super-admin/coin-returns/maintenance/cleanup`); optional scheduled cron via Vercel Hobby Cron or GitHub Actions is documented in [COIN_RECONCILIATION.md](file:///D:/Projects/CASENO/docs/COIN_RECONCILIATION.md) and [ATTACHMENT_SECURITY.md](file:///D:/Projects/CASENO/docs/ATTACHMENT_SECURITY.md).
- **Deferred Provisioning**: See [PENDING_CONFIGURATION.md](file:///D:/Projects/CASENO/docs/PENDING_CONFIGURATION.md) and [PENDING_VERIFICATION.md](file:///D:/Projects/CASENO/docs/PENDING_VERIFICATION.md) for all deferred external service setup and live DB checks.

## 4. Single-Project Vercel Routing

Using one Vercel project (`vercel.json`) avoids cross-domain cookie complexity:
- `buildCommand`: `pnpm db:generate && pnpm build`
- `outputDirectory`: `apps/web/dist`
- Rewrites:
  - `/api/(.*)` -> `/api/index` (`api/index.ts` -> compiled `apps/api/dist/app.js`)
  - `/((?!api/).*)` -> `/index.html` (supports SPA direct navigation and refresh)

## 5. Phase 9 Serverless Performance & Payload Discipline

- **Frontend Bundle Budgets (`apps/web`)**: Route-level lazy splitting across all 48 routes and isolated vendor chunks eliminate >500 kB Vite warnings and keep mobile first-load script payloads minimal.
- **Polling & Query Discipline**: `useNotifications` unread badge polling runs every `60s` with `refetchIntervalInBackground: false`; `QueryProvider` defaults (`staleTime: 30s`, `refetchOnWindowFocus: false`) prevent redundant serverless `/api/*` bursts on tab switching.
- **Prisma Query Projection & Concurrency**: Audit queries select only DTO columns (`AUDIT_LOG_ITEM_SELECT`, omitting `metadata`/`userAgent` in list queries), dashboard queries batch independent counts via `Promise.all`, wallet backfills batch inserts via `createMany({ skipDuplicates: true })`, and return-expiration batches hoist policy reads outside transaction loops. See [PERFORMANCE_REPORT.md](file:///D:/Projects/CASENO/docs/PERFORMANCE_REPORT.md).
