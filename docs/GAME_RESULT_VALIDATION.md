# GAME_RESULT_VALIDATION.md — Result Verification & Anti-Cheat Boundaries

CASENO explicitly distinguishes **Server-Verified Deterministic Replays** from **Bounded Real-Time Client Arcade Submissions**:

## Validation Tiers

1. **Deterministic Replay (`VERIFIED`)**:
   - **Solitaire**, **2048**, **Memory Match**, and **Tic-Tac-Toe** replay submitted player action logs from the server-issued `initSeed` and snapshotted `configSnapshot`.
   - Illegal moves, out-of-order states, duplicate matches, or impossible outcomes transition the session to `INVALIDATED` and record `validationStatus = 'REJECTED'`.
   - Final scores are recalculated authoritatively on the backend.

2. **Bounded Arcade Sanity Validation (`CLIENT_REPORTED` vs `REJECTED`)**:
   - **Snake** and **Brick Breaker** run continuous real-time HTML5 Canvas loops on the client.
   - Server validation enforces elapsed duration (`startedAt` to `completedAt` against `expiresAt`), grid/level capacity limits, life/brick invariants, and theoretical maximum score ceilings.
   - Because browser JavaScript execution in the player's local Canvas loop can be inspected or tampered with in developer tools, valid runs are honestly recorded as `CLIENT_REPORTED` rather than `VERIFIED` and **never** unlock competitive `requiresVerifiedScore` achievements.

## Shared Anti-Cheat Protections

- Strict `GameSession` ownership checks (`404` + `AUTHZ_VIOLATION` audit log).
- `SELECT ... FOR UPDATE` row locking and `game_results_session_id_key` uniqueness preventing duplicate completion.
- Config/engine version mismatch rejection (`CONFIG_VERSION_MISMATCH`).
- Expiration enforcement on stale or overtime sessions (`EXPIRED`).
