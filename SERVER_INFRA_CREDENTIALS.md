# CASENO Infrastructure & Credential Inventory

> **SECURITY NOTICE**: This file is a **credential inventory only**, NOT a secret vault. Never record actual API keys, access tokens, database passwords, full connection strings, `AUTH_SECRET`, `MFA_ENCRYPTION_KEY`, TOTP secrets, recovery codes, or Super Admin passwords here.

## 1. Neon Serverless PostgreSQL
- **Service Name**: Neon Free PostgreSQL
- **Organization ID**: `org-fancy-boat-70798700`
- **Project ID**: `round-base-87547825` (`my-first-project`, `aws-ap-southeast-1`)
- **Authentication Method**: Neon CLI OAuth (`neon` v9.15.3) + Antigravity MCP OAuth/API key in user-level `~/.gemini/config/mcp_config.json` (excluded from repo).
- **Branches**:
  - `production` (`br-steep-flower-bin02tv2`, default, protected/unmigrated until Phase 11 production authorization).
  - `caseno-test` (`br-winter-pond-bij38kjr`, isolated testing branch, non-expiring, PostgreSQL 18, migrated & privileged).
- **Environment Variable Names**:
  - `DATABASE_URL`: Pooled runtime connection using least-privilege `caseno_runtime` role.
  - `DIRECT_DATABASE_URL`: Direct unpooled migration-owner connection (`neondb_owner`, kept out of Vercel runtime functions).
- **Configuration Locations**: Local `.env`, `.env.test`, `.env.local` (all Git-ignored); Vercel `development` & `preview` (`DATABASE_URL` only).
- **Last Verified**: `2026-12-08` (7 migrations applied, `phase5`–`phase8` privilege scripts & `caseno_lock_coin_wallets` verified, `caseno_runtime` tested against live queries and blocked from direct `coin_wallets`/`coin_ledger_entries`/`audit_logs`/`game_results` mutations and DDL).
- **Known Limitations**: Direct `SELECT ... FOR UPDATE` on `coin_wallets` requires `UPDATE` privilege in PostgreSQL; resolved via `SECURITY DEFINER` `public.caseno_lock_coin_wallets(UUID[])` (`SET search_path = pg_catalog, public`) without granting table `UPDATE` to `caseno_runtime`.

## 2. Application Cryptographic Secrets
- **Variables**: `AUTH_SECRET` (96 hex chars / 384-bit CSPRNG), `MFA_ENCRYPTION_KEY` (64 hex chars / 256-bit CSPRNG, distinct from `AUTH_SECRET`, used with HKDF-SHA256 for AES-256-GCM TOTP secret encryption).
- **Locations**: Separate unique values generated for local `.env`, `.env.test`, Vercel `development`, Vercel `preview` (Sensitive), and Vercel `production` (Sensitive).
- **Rotation Notes**: Rotating `MFA_ENCRYPTION_KEY` requires re-encrypting enrolled `SUPER_ADMIN` TOTP secrets; rotating `AUTH_SECRET` invalidates active sessions and CSRF tokens.

## 3. Vercel Hosting & Serverless Functions
- **Service Name**: Vercel Hobby (`ajain0311s-projects`)
- **Project ID**: `prj_LvoulMF8GoQpH3RArK7OvkxEsUsp` (`caseno`)
- **Authentication Method**: Vercel CLI (`68.7.0`, user `ajain0311`).
- **Configuration Locations**: `vercel.json`, `.vercel/project.json` (Git-ignored).
- **Environment Status**:
  - `development`: `DATABASE_URL` (`caseno-test` `caseno_runtime`), `AUTH_SECRET`, `MFA_ENCRYPTION_KEY`, `APP_URL`, `ALLOWED_ORIGINS`, `STORAGE_PROVIDER=none`, `LOG_LEVEL`, `BODY_LIMIT_BYTES`, `VITE_*`.
  - `preview`: `DATABASE_URL` (`caseno-test` `caseno_runtime`), distinct `AUTH_SECRET`, distinct `MFA_ENCRYPTION_KEY`, `STORAGE_PROVIDER=none`, `LOG_LEVEL`, `BODY_LIMIT_BYTES`, `VITE_*`.
  - `production`: Distinct `AUTH_SECRET`, distinct `MFA_ENCRYPTION_KEY`, `STORAGE_PROVIDER=none`, `LOG_LEVEL`, `BODY_LIMIT_BYTES`, `VITE_*` (`DATABASE_URL`, `APP_URL`, `ALLOWED_ORIGINS` pending Phase 11 production DB migration & domain confirmation).
- **Known Limitations**: Vercel Project Node.js setting defaulted to `26.x` (while `package.json` targets `24.x`); GitHub auto-link failed via CLI (`Ajain0311/CASENO` requires Vercel GitHub App repo access). Hobby plan is strictly for non-commercial personal/prototyping use.

## 4. Private Object Storage & Redis
- **Private Object Storage**: Deferred (`STORAGE_PROVIDER=none`, fails closed `503 STORAGE_UNCONFIGURED`). Evaluated Supabase Storage Free (1 GB, private buckets + signed URLs supported by `SupabasePrivateStorageProvider`) and Vercel Blob Hobby (`--access private` 1 GB, would require `@vercel/blob` proxy streaming).
- **Redis**: Not provisioned ($0 cost); atomic PostgreSQL `rate_limit_buckets` verified under live tests.
