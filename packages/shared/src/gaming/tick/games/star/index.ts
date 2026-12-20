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
import { CITADEL_SIEGE_RUN } from './citadel-siege-run.js';
import { MIDNIGHT_OUTBREAK_ESCAPE } from './midnight-outbreak-escape.js';
import { SAVANNA_TRAIL_RIDE } from './savanna-trail-ride.js';
import { GORILLA_CANOPY_DASH } from './gorilla-canopy-dash.js';
import { SNOWFALL_PARCEL_HUNT } from './snowfall-parcel-hunt.js';
import { LAST_LIGHT_OUTPOST } from './last-light-outpost.js';
import { BENGAL_TIGER_TRAIL } from './bengal-tiger-trail.js';
import { WYRM_SENTINEL_TRIAL } from './wyrm-sentinel-trial.js';
import { WINTER_SURPRISE_SEARCH } from './winter-surprise-search.js';
import { FEATHER_FRENZY } from './feather-frenzy.js';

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
export * from './citadel-siege-run.js';
export * from './midnight-outbreak-escape.js';
export * from './savanna-trail-ride.js';
export * from './gorilla-canopy-dash.js';
export * from './snowfall-parcel-hunt.js';
export * from './last-light-outpost.js';
export * from './bengal-tiger-trail.js';
export * from './wyrm-sentinel-trial.js';
export * from './winter-surprise-search.js';
export * from './feather-frenzy.js';
export { STAR_GAME_IDS, isStarGameId, type StarGameId } from './ids.js';

const DEDICATED_EXPANSION_GAMES = [
  EMBER_IMP_RUSH,
  CRIMSON_BULL_CHARGE,
  JADE_TOAD_JUMP,
  CELESTIAL_QILIN_DASH,
  DEEP_TENTACLE_ESCAPE,
  EMBERWING_FLIGHT,
  PRAIRIE_BISON_RUN,
  CITADEL_SIEGE_RUN,
  MIDNIGHT_OUTBREAK_ESCAPE,
  SAVANNA_TRAIL_RIDE,
  GORILLA_CANOPY_DASH,
  SNOWFALL_PARCEL_HUNT,
  LAST_LIGHT_OUTPOST,
  BENGAL_TIGER_TRAIL,
  WYRM_SENTINEL_TRIAL,
  WINTER_SURPRISE_SEARCH,
  FEATHER_FRENZY,
];

const DEDICATED_STAR_IDS = new Set<string>(DEDICATED_EXPANSION_GAMES.map((g) => g.meta.id));

export const STAR_GAMES = [
  LEOPARD_RELIC_HUNT,
  MOONWOLF_TRAIL,
  PIGGY_VAULT_PUZZLE,
  ...DEDICATED_EXPANSION_GAMES,
  ...STAR_EXPANSION_GAMES.filter((g) => !DEDICATED_STAR_IDS.has(g.meta.id)),
];
