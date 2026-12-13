# Agent Task Tracker

Lead architect / integration owner: main Claude session (owns registry, SDK, API, shell, shared files, docs).
Rules: agents work in isolated git worktrees, edit only their owned files, never touch wallet/ledger,
migrations, auth, security-critical shared code or the central registry. Lead reviews every change before merging.

| Agent | Scope | Owned files | Depends on | Status | Tests executed | Blockers | Integration |
|---|---|---|---|---|---|---|---|
| lead (SDK) | Tick framework, registry refactor, API wiring, seed batching, client host, verify:games, reference game | `packages/shared/src/gaming/{tick/tick-core.ts,tick/ids.ts,tick/catalog.ts,registry.ts,types.ts,index.ts}`, `apps/api/src/modules/gaming/*`, `apps/web/src/games/{tick/TickCanvasGame.tsx,tick/fx.ts,tick/client-types.ts,registry/*}`, shell | — | Done | typecheck, verify:phase8, verify:games | — | on branch |
