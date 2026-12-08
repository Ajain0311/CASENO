# GAME_DEVELOPMENT_GUIDE.md — Adding New Playable Free-Play Games

Future developers can add a 7th+ playable game without modifying unrelated platform, wallet, or authentication modules:

1. **Define Pure Shared Engine (`packages/shared/src/gaming/engines/<slug>.ts`)**:
   - Export `GameEngineCatalogSeed`, `<GAME>_ENGINE_VERSION`, `<GAME>_DIFFICULTY_PRESETS`, `sanitize<Game>Config()`, and `validateAndScore<Game>()`.
   - Use `createSeededRng` from `../rng.js` for reproducible randomness (never player-selectable).
2. **Expose Code-Split Export (`packages/shared/package.json`)**:
   - Add `"./gaming/<slug>"` subpath export targeting `./dist/gaming/engines/<slug>.js`.
   - Register the engine spec in `packages/shared/src/gaming/registry.ts` (`GAME_ENGINE_REGISTRY`) and `validateAndScoreSession()`.
3. **Define Strict Validation Schemas (`packages/validation/src/index.ts`)**:
   - Add `<game>ConfigSchema` to `perGameConfigSchemas` and `<game>CompletionSchema` to `perGameCompletionSchemas`.
4. **Build Lazy Frontend Component (`apps/web/src/games/<slug>/<Game>.tsx`)**:
   - Accept uniform `GameEngineProps` (`seed`, `difficulty`, `configSnapshot`, `paused`, `muted`, `onScoreChange`, `onComplete`).
   - Register dynamic `import(...)` in `apps/web/src/games/registry/game-client-registry.ts`.
   - Clean up all timers, event listeners, and `requestAnimationFrame` handles on unmount.
5. **Catalog Registration**:
   - Super Admin adds or initializes the `GameCatalogItem` with matching `engineKey`, keeping unregistered titles safely locked `isPlayable = false`.
