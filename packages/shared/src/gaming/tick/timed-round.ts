import type { TickConfigBase, TickSim } from './tick-core.js';

// A game can exhaust lives, clear a board or finish a race during the round.
// Keep its concrete instance for the renderer and reset its state after the tick.
export function timedRound<C extends TickConfigBase, S extends TickSim>(
  create: (seed: string, config: C) => S,
  seed: string,
  config: C,
  percent: number,
  activityWindowMs: number,
): S {
  const game = create(seed, config);
  const step = game.step.bind(game);
  const input = game.input.bind(game);
  let bank = 0;
  let raw = game.score;
  let nextBoard = false;
  let activeUntil = -1;

  function publish() {
    raw = game.score;
    game.score = Math.floor(((bank + raw) * percent) / 100);
  }

  game.input = (action, x, y) => {
    if (game.over || nextBoard) return;
    game.score = raw;
    input(action, x, y);
    activeUntil = game.elapsedMs + activityWindowMs;
    nextBoard = game.over;
    game.over = false;
    publish();
  };
  game.step = (ms) => {
    if (game.over) return;
    game.score = raw;
    if (nextBoard) game.elapsedMs += ms;
    else step(ms);
    // Automatic movement and auto-fire must not farm points on an unattended screen.
    if (game.elapsedMs > activeUntil && game.score > raw) game.score = raw;
    const elapsedMs = game.elapsedMs;
    if (elapsedMs >= config.sessionDurationSeconds * 1000) {
      game.over = true;
    } else if (game.over || nextBoard) {
      bank += game.score;
      const fresh = create(seed + ':stage:' + elapsedMs, config);
      // A stage transition must not reset the rolling input budget.
      if ('meter' in game && 'meter' in fresh) fresh.meter = game.meter;
      Object.assign(game, fresh, { elapsedMs, input: game.input, step: game.step });
      game.fx.push({ kind: 'stage', text: 'Next stage · score saved' });
      nextBoard = false;
    }
    publish();
  };
  return game;
}
