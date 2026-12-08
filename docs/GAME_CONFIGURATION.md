# GAME_CONFIGURATION.md — Versioned Game Configuration & Difficulties

Every game session receives an immutable snapshot (`GameConfigurationVersion` + `GameSession.configSnapshot`) referencing the active `configVersion` and `engineVersion`.

## Platform-Wide Game Keys (`@caseno/config`)

- `game.lobby_enabled`, `game.engine_enabled`
- `game.default_difficulty`, `game.available_difficulties`
- `game.max_session_duration_minutes`, `game.max_active_sessions_per_player`
- `game.history_enabled`, `game.achievements_enabled`
- `game.require_verified_scores_for_achievements` (immutable security invariant: `true`)
- `game.default_sound_enabled`, `game.default_animations_enabled`

## Per-Game Strict Parameters (`perGameConfigSchemas`)

- **Solitaire (`solitaire`)**: `drawCount` (`1 | 3`), `showTimer`, `hintEnabled`, `undoEnabled`.
- **2048 (`puzzle-2048`)**: `gridSize` (`4 | 5 | 6`), `targetTile` (`512 | 1024 | 2048 | 4096`), `initialTileCount` (`2 | 3`), `allowContinueAfterTarget`.
- **Snake (`snake`)**: `gridWidth`, `gridHeight`, `initialSpeedMs`, `minSpeedMs`, `progressiveSpeed`, `obstaclesEnabled`, `obstacleCount`.
- **Memory Match (`memory-match`)**: `pairCount` (`4..12`), `cardTheme`, `previewDurationMs`, `timeLimitSeconds`.
- **Tic-Tac-Toe (`tic-tac-toe`)**: `aiLevel` (`easy | medium | hard`), `playerMark`, `firstTurn`.
- **Brick Breaker (`brick-breaker`)**: `ballSpeed`, `paddleWidth`, `lives`, `brickLayout`, `levelCount`.

No raw JavaScript execution is permitted anywhere in game configuration.
