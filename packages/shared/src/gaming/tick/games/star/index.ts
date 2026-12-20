import { STAR_EXPANSION_GAMES } from './expansion.js';
import { LEOPARD_RELIC_HUNT } from './leopard-relic-hunt.js';
import { MOONWOLF_TRAIL } from './moonwolf-trail.js';
import { PIGGY_VAULT_PUZZLE } from './piggy-vault-puzzle.js';
import { EMBER_IMP_RUSH } from './ember-imp-rush.js';
import { CRIMSON_BULL_CHARGE } from './crimson-bull-charge.js';
import { JADE_TOAD_JUMP } from './jade-toad-jump.js';
import { CELESTIAL_QILIN_DASH } from './celestial-qilin-dash.js';
import { DEEP_TENTACLE_ESCAPE } from './deep-tentacle-escape.js';
import { EMBERWING_FLIGHT } from './emberwing-flight.js';
import { PRAIRIE_BISON_RUN } from './prairie-bison-run.js';

export * from './expansion.js';
export * from './leopard-relic-hunt.js';
export * from './moonwolf-trail.js';
export * from './piggy-vault-puzzle.js';
export * from './ember-imp-rush.js';
export * from './crimson-bull-charge.js';
export * from './jade-toad-jump.js';
export * from './celestial-qilin-dash.js';
export * from './deep-tentacle-escape.js';
export * from './emberwing-flight.js';
export * from './prairie-bison-run.js';
export { STAR_GAME_IDS, isStarGameId, type StarGameId } from './ids.js';

const TIER1_DASH_GAMES = [
  EMBER_IMP_RUSH,
  CRIMSON_BULL_CHARGE,
  JADE_TOAD_JUMP,
  CELESTIAL_QILIN_DASH,
  DEEP_TENTACLE_ESCAPE,
  EMBERWING_FLIGHT,
  PRAIRIE_BISON_RUN,
];

const DEDICATED_STAR_IDS = new Set<string>(TIER1_DASH_GAMES.map((g) => g.meta.id));

export const STAR_GAMES = [
  LEOPARD_RELIC_HUNT,
  MOONWOLF_TRAIL,
  PIGGY_VAULT_PUZZLE,
  ...TIER1_DASH_GAMES,
  ...STAR_EXPANSION_GAMES.filter((g) => !DEDICATED_STAR_IDS.has(g.meta.id)),
];
