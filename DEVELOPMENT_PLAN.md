# DEVELOPMENT_PLAN.md — Phase Roadmap & Tracking

| Phase | Title | Status | Notes |
| --- | --- | --- | --- |
| 1 | Project Foundation and Architecture | **Completed** | Monorepo, shared packages, centralized config, Prisma schema + initial migration SQL, Express serverless API (`/api/health`, `/api/ready`), React + Vite shell, role layout foundations, docs. |
| 2 | Authentication and Authorization | **Implemented (DB Runtime Verification Pending)** | Argon2id auth, HTTP-only DB sessions, CSRF, RBAC/hierarchy/ownership middleware, PostgreSQL rate limiting, Super Admin TOTP MFA, one-time Super Admin bootstrap CLI, login/MFA/password/session UI. See `docs/PENDING_CONFIGURATION.md` and `docs/PENDING_VERIFICATION.md`. |
| 3 | Super Admin Panel | **Implemented (DB Runtime Verification Pending)** | Super Admin dashboard, Admin CRUD & suspension, Global Player overview & suspension, versioned Business Settings registry & history, Game Catalog foundation (`isPlayable: false`), Audit Log viewer, Security overview. See `docs/PENDING_CONFIGURATION.md` and `docs/PENDING_VERIFICATION.md`. |
| 4 | Admin Panel and Player Management | **Implemented (DB Runtime Verification Pending)** | Admin dashboard, scoped Player CRUD/profile/suspend/activate/reset-password/revoke-sessions, row-locked concurrency capacity limit, strict cross-Admin ownership isolation, Admin profile/activity/read-only settings UI. See `docs/PENDING_CONFIGURATION.md` and `docs/PENDING_VERIFICATION.md`. |
| 5 | Secure Virtual Coin Ledger | **Implemented (DB Runtime Verification Pending)** | Double-entry `BIGINT` ledger (`coin_wallets`, `coin_transactions`, `coin_ledger_entries`, `coin_issuance_records`, `coin_reconciliation_runs`, `coin_reconciliation_issues`), Serializable transactions, deterministic `FOR UPDATE` locking, `caseno_apply_wallet_delta` DB privilege separation, idempotency + request fingerprinting, SHA-256 entry hash chain, reconciliation, and Super Admin / Admin / read-only Player UI. See `docs/COIN_LEDGER_ARCHITECTURE.md` and `docs/PENDING_VERIFICATION.md`. |
| 6 | Coin Return Requests and Attachments | Planned | Player-to-Admin coin return request workflow, verified parent approval, free-tier private object storage integration for image attachments + remarks. |
| 7 | Player Website | Planned | Authenticated Player lobby, wallet summary, return request UI, activity history. |
| 8 | Free-play Gaming Engine | Planned | Server-authoritative free-play games, transparent difficulty levels, atomic virtual-coin round settlement. |
| 9 | UI/UX Completion | Planned | Full responsive polish, accessibility pass, dark/light consistency across all modules. |
| 10 | Comprehensive Testing and Security Audit | Planned | Full automated unit, integration, E2E, concurrency/idempotency stress testing, and security audit. |
| 11 | Vercel Deployment | Planned | Production Neon PostgreSQL setup, least-privilege DB roles, Vercel environment variables, smoke verification. |
