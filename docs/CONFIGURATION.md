# Configuration Architecture

Centralized configuration lives in `packages/config` (`@caseno/config`) with strict separation between server-only secrets and client-safe defaults.

## 1. Configuration Categories

### A. Environment Configuration
- **Server-Only (`@caseno/config/server` — `packages/config/src/env.server.ts`)**:
  Validated via Zod at API startup. Never imported by `apps/web`.
  - `NODE_ENV`: `development` | `test` | `production`
  - `PORT`: Local HTTP port (default `4000`)
  - `LOG_LEVEL`: Pino log level (`fatal`..`silent`, default `info`)
  - `APP_URL`: Primary application URL
  - `ALLOWED_ORIGINS`: Comma-separated strict CORS origin allowlist
  - `DATABASE_URL`: Pooled PostgreSQL runtime connection string (required in production)
  - `DIRECT_DATABASE_URL`: Direct PostgreSQL migration connection string
  - `AUTH_SECRET`: Minimum 32-char random secret (required in production; used for session/CSRF/recovery HMAC hashing and HKDF MFA fallback)
  - `MFA_ENCRYPTION_KEY`: Optional dedicated 32+ char key for AES-256-GCM encryption of TOTP MFA secrets at rest
  - `BODY_LIMIT_BYTES`: Max request body size in bytes (default `102400`)
  - `STORAGE_PROVIDER` (`none` | `supabase` | `vercel_blob` | `r2` | `cloudinary`), `STORAGE_BUCKET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BLOB_READ_WRITE_TOKEN`: Private object storage credentials for Phase 6+ attachments (default `none`, failing closed with `503 STORAGE_UNCONFIGURED`).
  - `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`: Future optional rate-limit/cache store
- **Client-Safe (`@caseno/config/client` — `packages/config/src/env.client.ts`)**:
  Validates public Vite `VITE_*` variables only:
  - `VITE_API_BASE_URL` (default `/api`)
  - `VITE_APP_NAME` (default `CASENO`)
  - `VITE_APP_ENV` (`development` | `staging` | `production`)

### B. Application Configuration (`packages/config/src/app.ts`)
- Platform name, tagline, non-monetary support notice
- Default theme (`dark`)
- Pagination defaults (`defaultPage: 1`, `defaultPageSize: 20`, `maxPageSize: 100`)
- Supported languages (`['en']`) and default timezone (`UTC`)
- Phase feature flags (`authEnabled`, `virtualCoinLedgerEnabled`, `returnRequestsEnabled`, `freePlayGamesEnabled`)

### C. Database-Backed Business Configuration Registry (`packages/config/src/settings-registry.ts` & `business-defaults.ts`)
Typed registry (`BUSINESS_SETTINGS_DEFINITIONS` / `BUSINESS_SETTINGS_MAP`) backing `system_settings` and `system_setting_history` with Zod validation, min/max bounds, allowed values, public/private visibility, versioned concurrency control (`expectedVersion`), and audit logging:
- **General (`general.*`)**: `platform_name`, `platform_description`, `branding_notice`, `platform_logo_ref`, `default_theme`, `player_default_theme`, `default_language`, `timezone`, `maintenance_mode`, `support_contact`
- **Account (`account.*`)**: `max_players_per_admin`, `creation_enabled`, `min_username_length`, `max_username_length`, `default_player_status`
- **Virtual Coin (`virtual_coin.*`, active in Phase 5)**: `display_name`, `symbol`, `module_enabled`, `min_allocation_amount`, `max_allocation_amount`, `min_return_amount`, `max_return_amount`, `daily_admin_allocation_limit`, `daily_super_admin_allocation_limit`, `max_demonstration_supply`, `max_issuance_per_operation`, `daily_super_admin_issuance_limit`
- **Return Request (`return_request.*`, active in Phase 6)**: `module_enabled`, `approval_required`, `daily_player_return_limit`, `max_pending_per_player`, `player_cancellation_enabled`, `attachment_required`, `remarks_required`, `max_attachment_size_bytes` (default 5 MB, hard cap 10 MB), `allowed_image_formats`, `expiration_hours`, `attachment_retention_days`
- **Game (`game.*`, lobby active in Phase 7; playable engines active in Phase 8)**: `lobby_enabled`, `engine_enabled`, `default_difficulty`, `available_difficulties`, `max_session_duration_minutes`, `max_active_sessions_per_player`, `history_enabled`, `achievements_enabled`, `require_verified_scores_for_achievements` (locked `false` editability / enforced `true`), `default_sound_enabled`, `default_animations_enabled`, `feature_flags`, `instructions_notice`, `transparent_mechanics_notice`, `home_sections`, `wallet_display_prefs`
- **Notification (`notification.*`)**: `in_app_enabled`, `account_activity_enabled`, `return_request_enabled`, `admin_announcement`

Unregistered setting keys are rejected, and private settings are never exposed on public endpoints.

### D. Security Configuration (`packages/config/src/security.ts`)
Non-overridable security defaults bounded by `SECURITY_BOUNDS`:
- Session cookie policy (`httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, 8h expiration, 30m idle timeout, 10m pending-MFA window)
- Login attempt lockout (`5` failures -> `15` min lockout)
- Password complexity (`minLength: 12`, uppercase, lowercase, digit, symbol, `temporaryPasswordExpiryHours: 24`, Argon2id `m=19456, t=2, p=1`)
- TOTP MFA policy (`mandatoryForSuperAdminInProduction: true`, 6 digits, 30s period, `windowSteps: 1`, 8 recovery codes, 5-attempt MFA lockout)
- Serverless rate-limit defaults (`login: 10/60s`, `mfa: 10/60s`, `passwordChange: 10/300s`)
- Request body & CORS methods/headers policy (`X-CSRF-Token` allowed)

### E. Client Pre-Hydration & Query Defaults (Phase 9)
- Pre-hydration dark/light theme storage key (`caseno-theme`, defaulting to `dark`) applied before first paint in [`apps/web/index.html`](file:///D:/Projects/CASENO/apps/web/index.html).
- Centralized frontend React Query cache defaults (`staleTime: 30_000`, `gcTime: 300_000`, `refetchOnWindowFocus: false`) in [`QueryProvider.tsx`](file:///D:/Projects/CASENO/apps/web/src/components/providers/QueryProvider.tsx) with zero server secret exposure.
