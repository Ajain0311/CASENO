# CASENO Phase 11 Production Deployment Checklist

1. **Neon Production Branch (`br-steep-flower-bin02tv2`)**
   - [ ] Run `pnpm db:migrate:deploy` targeting `production` `DIRECT_DATABASE_URL`.
   - [ ] Execute `prisma/privileges/phase5_roles_and_privileges.sql`, `phase6_roles_and_privileges.sql`, `phase7_roles_and_privileges.sql`, and `phase8_roles_and_privileges.sql` as database owner.
   - [ ] Assign a strong password to `caseno_runtime` on `production` and construct its pooled connection string.
   - [ ] Run `pnpm seed:games` against `production`.
2. **Vercel Production Environment (`caseno`)**
   - [ ] Set `DATABASE_URL` (production pooled `caseno_runtime` — never `neondb_owner` or `DIRECT_DATABASE_URL`).
   - [ ] Set `APP_URL` and `ALLOWED_ORIGINS` to the final `https://*.vercel.app` production origin.
   - [ ] Align Vercel Project Node.js Version (`24.x`) and connect `Ajain0311/CASENO` GitHub repository if using Git-triggered deploys.
   - [ ] Configure `STORAGE_PROVIDER=supabase` + `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` + `STORAGE_BUCKET` if mandatory photo attachments will be enabled.
3. **Bootstrap & Security Verification**
   - [ ] Run `pnpm bootstrap:super-admin` once against `production` using a >= 12-character password meeting `passwordPolicySchema`.
   - [ ] Sign in to `/login` as the primary `SUPER_ADMIN` and personally complete `/mfa-enroll` (scan local QR code or enter Base32 key in Google/Microsoft Authenticator, save 8 recovery codes).
   - [ ] Verify `/api/health`, `/api/ready` (`200`), and smoke-test login/MFA/wallet/games in production.
