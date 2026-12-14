# CASENO Tick Game SDK (contract for every new game)

All games added after v0.14 use the shared deterministic **tick framework**. A game is two
files plus art; the platform supplies the session lifecycle, wallet integration (unchanged,
Section 4A of AGENTS.md), launch shell, result screen, HUD, pause and replay verification.

Reference implementation: `merge-tiles` —
`packages/shared/src/gaming/tick/games/puzzle/merge-tiles.ts` (rules) and
`apps/web/src/games/tick/puzzle/MergeTilesGame.tsx` (client).

## 1. How results are verified
- The simulation advances in fixed `TICK_STEP_MS = 20` steps.
- The client logs every player action as an integer input `{tMs, a, x?, y?}` at the sim time it
  was applied (before the next step). `a` = action id, `x`/`y` = integer coordinates.
- The server rebuilds the sim from the session seed + immutable config snapshot, replays the log
  (`validateTickReplay` in `tick-core.ts`) and accepts the round only if its score and clock equal
  the client's. Win = server-verified score ≥ the session's target. Clients never decide scores.

## 2. Shared rules file (`packages/shared/src/gaming/tick/games/<category>/<id>.ts`)
```ts
export class XSim extends TickSimBase {           // elapsedMs, score, over, fx, end(), emit()
  constructor(seed: string, private readonly cfg: XConfig) { super(cfg.sessionDurationSeconds); ... }
  input(a: number, x: number, y: number): void   // apply one action; ignore illegal ones, never throw
  protected update(ms: number): void              // per-step physics/AI/timers (optional)
  protected onTimeUp(): void                      // final bonuses when the clock ends (optional)
  summary(): Record<string, unknown>              // small stats object stored with the result
}
export const X_GAME = defineTickGame<XConfig, XSim>({ meta: {...}, create, bot });
```
`meta`: `id` (must be listed in the category `ids.ts`), `name`, `category`, `description`,
`instructions`, `controls`, `displayOrder`, `engineVersion`, logical `width`/`height`,
`inputBounds {aMax,xMax,yMax}`, `session {def,min,max}` seconds, `targetScoreByFee` (4 values for
the 10/20/50/100 tiers), `params` (every tunable: `{kind:'int'|'num', min, max, def, label}` or
`{kind:'bool', def, label}`). Config is sanitized/clamped from `params` automatically and the
Super Admin strict Zod schema is generated from it. Entry fees (10/20/50/100), the fixed 2x payout
(20/40/100/200), caps, limits and `walletSettlementEnabled: false` are central defaults — never
hard-code them in a game.

### Determinism rules (replay must match bit-for-bit)
- Randomness ONLY via `createSeededRng(`${seed}:<id>`)` (from `../../../rng.js`). Never
  `Math.random`, `Date`, `performance`.
- Math: `+ - * /`, `Math.sqrt`, `floor/round/ceil/abs/min/max/sign`, and `detSin/detCos`
  (`../../../det-math.js`). Never `Math.sin/cos/tan/atan2/exp/log/pow(non-integer)/hypot`.
- All state changes happen in `input()` / `step()`. Inputs arrive as integers; if you derive
  fractional values, derive them deterministically inside the sim.
- Time limit is enforced by `TickSimBase`; end early with `this.end()` (e.g. out of lives, board solved).
- Keep replay cheap: whole round < 300 ms on the server (AI search must be bounded).
- `emit(kind, x, y, v, text)` queues cosmetic events (sounds/particles) — they never affect state.
- No hidden/player-specific odds; difficulty is the same for every player and only comes from `params`.

### `bot`
Every game ships a reference bot `(sim, rng) => [a, x?, y?] | null`, called before every step,
used ONLY by `pnpm verify:games` (replay determinism + target calibration). Make it a decent
"skilled casual" player so `targetScoreByFee` can be calibrated: aim for the bot to reach the
50-coin target in roughly 25–45% of rounds.

## 3. Client file (`apps/web/src/games/tick/<category>/<Name>Game.tsx`)
```tsx
const client: TickClientGame<XConfig, XSim, Ui> = {
  def: X_GAME, backdrop, initUi, draw(g, sim, ui, nowMs, cfg),
  pointerDown/pointerMove/pointerUp(sim, {x,y,id}, ui) => [a,x,y] | [[...],...] | null,
  keyDown/keyUp(sim, key, ui), tick(sim, ui, keysHeld) /* before each step */,
  hud(sim, cfg) => chips, onFx(fx, api, sim, ui) /* api.sfx/burst/pop/shake */,
};
export default function XGame(props: GameEngineProps) { return <TickCanvasGame {...props} game={client} />; }
```
- Draw in logical units (`meta.width × meta.height`); the host scales for DPR and letterboxes.
- Support touch AND mouse AND keyboard. Touch targets ≥ 40 logical px.
- Visuals: original art drawn with canvas (gradients, glows, shapes, emoji sparingly) via helpers in
  `apps/web/src/games/tick/fx.ts` (`rrect`, `label`, `vgrad`, `circle`, `gloss`). No copied
  trademarks, characters or look of existing commercial games.
- Sound: `api.sfx(name)` presets (tap, select, good, great, bad, drop, merge, pop, level, win, lose,
  shoot, hit, boom, bounce, coin, tick, whoosh, engine).
- The host already renders score/goal bar, timer, opaque pause screen and handles finish/exit.

## 4. Registration (category-owned files only)
- `packages/shared/src/gaming/tick/games/<category>/ids.ts` — add the id.
- `packages/shared/src/gaming/tick/games/<category>/index.ts` — add the definition to the array and `export * from './<id>.js'`.
  Exported names must be unique across ALL categories (prefix with the game name).
- `apps/web/src/games/tick/categories/<category>.ts` — add `{ load, orientation, howTo, art }`.
- `apps/web/public/artwork/<id>-banner.svg` — original 640×400 banner.

## 5. Verify
```
npx -y pnpm@12.26.0 --filter @caseno/shared build
npx -y pnpm@12.26.0 verify:games <id> [<id>...]
npx -y pnpm@12.26.0 --filter @caseno/web typecheck
```
