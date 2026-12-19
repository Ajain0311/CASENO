/** Registry and rollout consistency checks. No database needed. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GAME_ENGINE_REGISTRY, REGISTERED_GAME_SEEDS, STAR_GAME_IDS, STAR_EXPANSION_GAMES } from '@caseno/shared/gaming';

assert.equal(STAR_GAME_IDS.length, 100);
assert.equal(new Set(STAR_GAME_IDS).size, 100);
assert.equal(STAR_EXPANSION_GAMES.length, 97);
assert.equal(new Set(REGISTERED_GAME_SEEDS.map(s=>s.slug)).size, REGISTERED_GAME_SEEDS.length);
const source = readFileSync(new URL('../../src/scripts/enable-competitive-settlement.sql', import.meta.url), 'utf8');
const rollout = JSON.parse(source.split('$roster$')[1]!) as {slug:string;defaults:{targetScoreByFee:number[]}}[];
assert.equal(rollout.length, REGISTERED_GAME_SEEDS.length);
assert.equal(new Set(rollout.map(r=>r.slug)).size, rollout.length);

for (const entry of REGISTERED_GAME_SEEDS) assert.ok(rollout.some(r=>r.slug===entry.slug), entry.slug);
for (const id of STAR_GAME_IDS) {
  const engine=GAME_ENGINE_REGISTRY[id];
  assert.ok(engine,id);
  const config=engine.sanitizeConfig({gameMode:'COMPETITIVE',walletSettlementEnabled:true},'medium');
  assert.deepEqual(config.entryFeeOptions,[10,20,50,100],id);
  assert.equal(config.walletSettlementEnabled,true,id);
  assert.equal(config.winMultiplier,2,id);
  assert.deepEqual(config.targetScoreByFee,rollout.find(r=>r.slug===id)!.defaults.targetScoreByFee,id);
  assert.ok(existsSync(new URL('../../../web/public/artwork/'+id+'-banner.png',import.meta.url)),id);
}
console.log('Verified 100 Star engines, artworks, fee/payout policies and the complete settlement rollout roster.');
