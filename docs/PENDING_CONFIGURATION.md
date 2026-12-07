# Pending Configuration (Deferred to Final Deployment Phases)

Per project policy, external cloud service provisioning and production secret configuration are deferred until the final configuration and deployment phases (Phases 10–11).

## 1. Neon Free PostgreSQL Database
- **Status**: Deferred (not provisioned yet).
- **Required Variables**:
  - `DATABASE_URL` — Neon pooled runtime connection string using a least-privilege DML-only runtime role (no DDL, no `UPDATE`/`DELETE` on `audit_logs` or future `coin_ledger_entries`).
  - `DIRECT_DATABASE_URL` — Neon direct (non-pooled) connection string using migration role for `pnpm db:migrate:deploy`.
- **Pending Actions**:
  1. Provision Neon Free PostgreSQL project.
  2. Create least-privilege runtime DB role and migration DB role.
  3. Apply migrations in order (`20261207000000_phase1_foundation`, `20261207120000_phase2_auth_mfa_hierarchy`, `20261207180000_phase3_super_admin`, `20261207200000_phase5_virtual_coin_ledger`).
  4. Execute `prisma/privileges/phase5_roles_and_privileges.sql` as database owner to create `caseno_runtime` and `caseno_readonly`, revoke direct `UPDATE` on `coin_wallets`, and grant `EXECUTE` on `caseno_apply_wallet_delta`.
  5. Run `pnpm bootstrap:super-admin` once to create the primary `SUPER_ADMIN` and run `POST /api/super-admin/coins/wallets/backfill` if any pre-existing accounts lack wallets.

## 2. Production Authentication & Encryption Secrets
- **Status**: Deferred (local `.env` does not exist yet).
- **Required Variables**:
  - `AUTH_SECRET` — Cryptographically random 32+ character production secret (used for session/CSRF/recovery HMAC hashing and HKDF fallback).
  - `MFA_ENCRYPTION_KEY` — Optional dedicated 32+ character key for AES-256-GCM encryption of `SUPER_ADMIN` TOTP MFA secrets at rest.
  - `ALLOWED_ORIGINS` — Production Vercel deployment origin(s).
  - `APP_URL` — Production Vercel URL.

## 3. Vercel Hosting & Functions
- **Status**: Deferred (`vercel.json` and `api/index.ts` prepared; public deployment disabled until Phase 11).
- **Pending Actions**:
  1. Connect GitHub repository to Vercel Hobby project (non-commercial prototyping eligibility).
  2. Configure environment variables in Vercel project settings.
  3. Verify Node.js `24.x` runtime and `pnpm@12.26.0` build execution.

## 4. Free-Tier Private Object Storage (Phase 6+)
- **Status**: Deferred (`STORAGE_PROVIDER=none`).
- **Pending Actions**: Select and configure free-tier private bucket (Cloudflare R2 Free or Supabase Storage Free) before Phase 6 coin return attachments.

## 5. Upstash Redis Free (Optional)
- **Status**: Deferred (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` unset).
- **Current Behavior**: Phase 2–3 rate limiting uses atomic PostgreSQL `rate_limit_buckets`. Evaluate Upstash Redis Free only if high-concurrency serverless traffic later requires offloaded rate-limit/cache counters.
