# Business Requirements

## 1. Platform Scope

CASENO is a multi-tier web-based virtual gaming management platform using **non-purchasable, non-redeemable virtual coins exclusively**.

### Explicit Exclusions

- No real-money deposits or purchases.
- No cash withdrawals or external monetary redemption.
- No real-money wagering or payment gateway integration.
- No hidden player-specific game outcome manipulation (difficulty levels govern transparent free-play mechanics only).

## 2. Organizational Hierarchy

```text
SUPER_ADMIN
  ├── ADMIN A
  │   ├── PLAYER 1
  │   ├── PLAYER 2
  │   └── PLAYER 3
  ├── ADMIN B
  │   ├── PLAYER 4
  │   └── PLAYER 5
  └── ADMIN C
      ├── PLAYER 6
      └── PLAYER 7
```

### Role Responsibilities

- **Super Admin (`SUPER_ADMIN`)**:
  - Manages the complete platform, global settings (`system_settings`), Admin accounts, and platform-wide audit logs.
  - Does **not** have an unrestricted wallet balance overwrite feature.
- **Admin (`ADMIN`)**:
  - Manages only their own assigned Players (strictly isolated via `user_hierarchy`).
  - Cannot view or mutate Players belonging to another Admin.
  - Allocates virtual coins down to assigned Players and reviews Player return requests (Phase 5–6).
- **Player (`PLAYER`)**:
  - Has an independent account and virtual coin wallet (Phase 5).
  - Participates in server-authoritative free-play games (Phase 8).
  - Can submit virtual coin return requests with optional/configured image attachments and remarks to their verified parent Admin (Phase 6).

## 3. Phase 1 vs Future Business Scope

- **Phase 1 (Implemented)**: Workspace structure, hierarchy & RBAC database schema, centralized configuration schemas, fail-closed frontend route guards and role layouts, API health/readiness endpoints.
- **Phase 2 (Implemented; DB Verification Pending)**: Argon2id authentication, database-backed sessions, CSRF, RBAC & hierarchy enforcement, Super Admin TOTP MFA, one-time Super Admin bootstrap.
- **Phase 3 (Implemented; DB Verification Pending)**: Complete Super Admin management panel (dashboard, Admin provisioning & suspension, global Player visibility & suspension, versioned Business Settings registry & history, Game Catalog foundation, read-only Audit Log viewer, Security overview).
- **Phase 4 (Implemented; DB Verification Pending)**: Admin panel & strict Admin-scoped Player management (dashboard, capacity-enforced Player creation, profile/suspend/activate/password-reset/session-revocation, scoped activity history, read-only effective settings, Admin profile & security).
- **Phase 5–8 (Planned)**: Immutable virtual coin ledger, return requests with attachments, Player lobby, and free-play gaming engine.

## 4. Business Rules Pending Final BA Confirmation

- **Effective Hierarchy Suspension**: Suspending an `ADMIN` immediately revokes the Admin's sessions and restricts their assigned `PLAYER` accounts from logging in or calling protected APIs (`403 PARENT_ADMIN_SUSPENDED`), without mutating individual Player `users.status` records. Reactivating the `ADMIN` restores access for active Players while keeping individually suspended Players suspended.
- **Player Capacity Counting Rule**: Total non-archived assigned Players (including suspended Players) count toward `account.max_players_per_admin` pending final BA confirmation.
- **No Arbitrary Player Reassignment**: Moving a `PLAYER` between `ADMIN`s is disallowed in Phases 3–4; if needed later, it must be designed as an audited workflow respecting Phase 5 ledger ownership.
