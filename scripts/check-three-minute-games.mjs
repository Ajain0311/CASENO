// Run after building @caseno/shared. No database connection needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TICK_ENGINES, TICK_STEP_MS } from '../packages/shared/dist/gaming/index.js';

const rows = JSON.parse(readFileSync(new URL('./three-minute-games.sql', import.meta.url), 'utf8').split('$data$')[1]);
const catalog = new Map(rows.map(({slug, targets}) => [slug, targets]));
assert.equal(rows.length, 155);
assert.equal(catalog.size, Object.keys(TICK_ENGINES).length);
let stages = 0;
for (const [id, engine] of Object.entries(TICK_ENGINES)) {
  const cfg = engine.sanitize({});
  assert.deepEqual(cfg.targetScoreByFee, catalog.get(id), id);
  assert.equal(cfg.sessionDurationSeconds, 180, id);
  assert.deepEqual(cfg.entryFeeOptions, [10, 20, 50, 100], id);
  assert.equal(cfg.winMultiplier, 2, id);
  const sim = engine.create('three-minute-smoke', cfg);
  for (let t = 0; t < 180000; t += TICK_STEP_MS) {
    assert.equal(sim.over, false, id + ' ended early at ' + t);
    assert.equal(sim.elapsedMs, t, id);
    sim.step(TICK_STEP_MS);
    if (sim.fx.some(f => f.kind === 'stage')) stages++;
    sim.fx.length = 0;
  }
  assert.equal(sim.over, true, id);
  assert.equal(sim.elapsedMs, 180000, id);
  assert.equal(sim.score, 0, id + " earned points without input");
  assert.ok(Number.isSafeInteger(sim.score) && sim.score >= 0, id);
}
assert.ok(stages > 0);
console.log('155 idle rounds reached exactly 180 seconds with', stages, 'stage transitions. SQL targets match.');
