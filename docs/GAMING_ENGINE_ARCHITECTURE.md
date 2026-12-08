# GAMING_ENGINE_ARCHITECTURE.md — Phase 8 Reusable Free-Play Architecture

CASENO Phase 8 implements a modular, non-monetary, serverless-compatible free-play gaming engine across `@caseno/shared/gaming`, `@caseno/api`, and `@caseno/web`.

## Core Principles

1. **Strict Monetary Separation**: Free-play game sessions, scores, personal bests, and achievement points never mutate `coin_wallets`, `coin_transactions`, or `coin_ledger_entries`.
2. **Modular Engine Registry (`packages/shared/src/gaming/registry.ts`)**: Deterministic game logic (initial state builders, legal move validators, score calculation, win/draw/completion rules) is exported cleanly via subpath exports (`@caseno/shared/gaming/<engine>`).
3. **Zero-Serverless-Violation Execution**:
   - No persistent game servers, WebSockets, or in-memory authoritative state.
   - Authoritative session metadata, cryptographic `initSeed`, `GameConfigurationVersion` snapshots, and completion records live in PostgreSQL (`game_sessions`, `game_results`).
   - Gameplay runs responsively inside lazy-loaded React/Canvas chunks and submits bounded move/telemetry payloads upon session finish.
4. **Code Splitting**: Each frontend game in `apps/web/src/games/<engine>/` is dynamically imported via `React.lazy` in `game-client-registry.ts`, ensuring unused engines never enter the initial Player website bundle.
