import { CapitalDebateDuelGame } from './capital-debate-duel.js';
import { CapitolStrategyCardsGame } from './capitol-strategy-cards.js';
import { CarnivalWildCardsGame } from './carnival-wild-cards.js';
import { CrownCombinationCardsGame } from './crown-combination-cards.js';
import { JazzCrownCardsGame } from './jazz-crown-cards.js';
import { LuckyHogSavingsGame } from './lucky-hog-savings.js';
import { NeonNightBeatGame } from './neon-night-beat.js';
import { ProsperityPuzzleVaultGame } from './prosperity-puzzle-vault.js';
import { TropicalParadeRhythmGame } from './tropical-parade-rhythm.js';
import { TwentyOneStudioGame } from './twenty-one-studio.js';
export type { Encounter } from './encounter.js';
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
import { HAUNTED_RELIC_SEARCH } from './haunted-relic-search.js';
import { WILDLIFE_TRACKER_CHALLENGE } from './wildlife-tracker-challenge.js';
import { RIVER_ANGLER_CHALLENGE } from './river-angler-challenge.js';
import { DUCKY_POND_RESCUE } from './ducky-pond-rescue.js';
import { CORAL_CROWN_EXPEDITION } from './coral-crown-expedition.js';
import { EIGHT_ARMED_REEF_RESCUE } from './eight-armed-reef-rescue.js';
import { ANCIENT_SHARK_CHASE } from './ancient-shark-chase.js';
import { SUNNY_DUCK_POND } from './sunny-duck-pond.js';
import { CLOVER_DUCK_POND } from './clover-duck-pond.js';
import { VELOCITY_BREAKPOINT } from './velocity-breakpoint.js';
import { TWIN_ORBIT_TIMING } from './twin-orbit-timing.js';
import { TRIPLE_ORBIT_CHALLENGE } from './triple-orbit-challenge.js';
import { COLOR_ORBIT_PRECISION } from './color-orbit-precision.js';
import { NUMBER_CONSTELLATION } from './number-constellation.js';
import { NUMBER_GALAXY_MEMORY } from './number-galaxy-memory.js';
import { BRIGHT_STAR_CONSTELLATIONS } from './bright-star-constellations.js';
import { STARLIGHT_NUMBER_MEMORY } from './starlight-number-memory.js';
import { FIESTA_TILE_PARADE } from './fiesta-tile-parade.js';
import { YULETIDE_TILE_LIGHTS } from './yuletide-tile-lights.js';
import { LANTERN_FESTIVAL_TILES } from './lantern-festival-tiles.js';
import { MOONLIGHT_BINGO_GRID } from './moonlight-bingo-grid.js';
import { FOX_CRYSTAL_TRAIL } from './fox-crystal-trail.js';
import { DESERT_LANTERN_QUEST } from './desert-lantern-quest.js';
import { SERPENT_TEMPLE_TRIAL } from './serpent-temple-trial.js';
import { MARBLE_LEGION_ROUTE } from './marble-legion-route.js';
import { SANDSTONE_PRINCE_QUEST } from './sandstone-prince-quest.js';
import { ISLAND_COMPASS_QUEST } from './island-compass-quest.js';
import { POLAR_COMPASS_BOARD } from './polar-compass-board.js';
import { CITY_BLOCK_ROUTE } from './city-block-route.js';
import { BUCCANEER_MAP_QUEST } from './buccaneer-map-quest.js';
import { SERPENT_TEMPLE_EXPEDITION } from './serpent-temple-expedition.js';
import { NIGHT_CITADEL_MAZE } from './night-citadel-maze.js';
import { CAVERN_GOLD_RUSH } from './cavern-gold-rush.js';
import { GOLDEN_WYRM_QUEST } from './golden-wyrm-quest.js';
import { ORCHARD_CLUSTER_PARTY } from './orchard-cluster-party.js';
import { WYRM_CRYSTAL_CACHE } from './wyrm-crystal-cache.js';
import { JEWEL_CLUSTER_GALLERY } from './jewel-cluster-gallery.js';
import { DIAMOND_VAULT_CLUSTERS } from './diamond-vault-clusters.js';
import { CRYSTAL_CHAIN_CRUSHER } from './crystal-chain-crusher.js';
import { TROPICAL_FRUIT_CLUSTERS } from './tropical-fruit-clusters.js';
import { CROWN_JEWEL_CACHE } from './crown-jewel-cache.js';
import { CAT_RELIC_QUEST } from './cat-relic-quest.js';
import { WINTER_GIFT_WORKSHOP } from './winter-gift-workshop.js';
import { SPRING_RABBIT_MATCH } from './spring-rabbit-match.js';
import { EMERALD_CLOVER_CACHE } from './emerald-clover-cache.js';
import { PUMPKIN_LIGHT_MATCH } from './pumpkin-light-match.js';
import { PIGLET_SAVINGS_MATCH } from './piglet-savings-match.js';
import { MUMMY_RELIC_VAULT } from './mummy-relic-vault.js';
import { PEPPER_TRIPLE_HEAT } from './pepper-triple-heat.js';
import { JADE_PALACE_RELICS } from './jade-palace-relics.js';
import { SUNSTONE_VAULT } from './sunstone-vault.js';
import { CELESTIAL_FORTUNE_SEALS } from './celestial-fortune-seals.js';
import { BISON_TRIPLE_STAMP } from './bison-triple-stamp.js';
import { RETRO_TRIPLE_ALIGN } from './retro-triple-align.js';
import { VINTAGE_SYMBOL_ALIGN } from './vintage-symbol-align.js';
import { GILDED_TRIPLE_ALIGN } from './gilded-triple-align.js';
import { MOLTEN_TRIPLE_ALIGN } from './molten-triple-align.js';
import { QUANTUM_SYMBOL_CIRCUIT } from './quantum-symbol-circuit.js';
import { TWIN_CRYSTAL_ALIGNMENT } from './twin-crystal-alignment.js';
import { MIDNIGHT_TRIPLE_ALIGN } from './midnight-triple-align.js';
import { GOLDEN_CELESTIAL_SEAL } from './golden-celestial-seal.js';
import { GLOBAL_FOOTBALL_CUP } from './global-football-cup.js';
import { SOLAR_FIREBIRD_REALM } from './solar-firebird-realm.js';
import { TIGER_GUARDIAN_TRIAL } from './tiger-guardian-trial.js';
import { BONE_BEAT_FESTIVAL } from './bone-beat-festival.js';
import { FESTIVAL_BEAT_PARTY } from './festival-beat-party.js';
import { CORAL_CIRCUIT_TRIALS } from './coral-circuit-trials.js';
import { BALANCE_DRAGON_RHYTHM } from './balance-dragon-rhythm.js';
import { THUNDER_CROWN_TRIAL } from './thunder-crown-trial.js';
import { SKELETON_ROCK_RHYTHM } from './skeleton-rock-rhythm.js';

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
export * from './haunted-relic-search.js';
export * from './wildlife-tracker-challenge.js';
export * from './river-angler-challenge.js';
export * from './ducky-pond-rescue.js';
export * from './coral-crown-expedition.js';
export * from './eight-armed-reef-rescue.js';
export * from './ancient-shark-chase.js';
export * from './sunny-duck-pond.js';
export * from './clover-duck-pond.js';
export * from './velocity-breakpoint.js';
export * from './twin-orbit-timing.js';
export * from './triple-orbit-challenge.js';
export * from './color-orbit-precision.js';
export * from './number-constellation.js';
export * from './number-galaxy-memory.js';
export * from './bright-star-constellations.js';
export * from './starlight-number-memory.js';
export * from './fiesta-tile-parade.js';
export * from './yuletide-tile-lights.js';
export * from './lantern-festival-tiles.js';
export * from './moonlight-bingo-grid.js';
export * from './fox-crystal-trail.js';
export * from './desert-lantern-quest.js';
export * from './serpent-temple-trial.js';
export * from './marble-legion-route.js';
export * from './sandstone-prince-quest.js';
export * from './island-compass-quest.js';
export * from './polar-compass-board.js';
export * from './city-block-route.js';
export * from './buccaneer-map-quest.js';
export * from './serpent-temple-expedition.js';
export * from './night-citadel-maze.js';
export * from './cavern-gold-rush.js';
export * from './golden-wyrm-quest.js';
export * from './orchard-cluster-party.js';
export * from './wyrm-crystal-cache.js';
export * from './jewel-cluster-gallery.js';
export * from './diamond-vault-clusters.js';
export * from './crystal-chain-crusher.js';
export * from './tropical-fruit-clusters.js';
export * from './crown-jewel-cache.js';
export * from './cat-relic-quest.js';
export * from './winter-gift-workshop.js';
export * from './spring-rabbit-match.js';
export * from './emerald-clover-cache.js';
export * from './pumpkin-light-match.js';
export * from './piglet-savings-match.js';
export * from './mummy-relic-vault.js';
export * from './pepper-triple-heat.js';
export * from './jade-palace-relics.js';
export * from './sunstone-vault.js';
export * from './celestial-fortune-seals.js';
export * from './bison-triple-stamp.js';
export * from './retro-triple-align.js';
export * from './vintage-symbol-align.js';
export * from './gilded-triple-align.js';
export * from './molten-triple-align.js';
export * from './quantum-symbol-circuit.js';
export * from './twin-crystal-alignment.js';
export * from './midnight-triple-align.js';
export * from './golden-celestial-seal.js';
export * from './global-football-cup.js';
export * from './solar-firebird-realm.js';
export * from './tiger-guardian-trial.js';
export * from './bone-beat-festival.js';
export * from './festival-beat-party.js';
export * from './coral-circuit-trials.js';
export * from './balance-dragon-rhythm.js';
export * from './thunder-crown-trial.js';
export * from './skeleton-rock-rhythm.js';
export { STAR_GAME_IDS, isStarGameId, type StarGameId } from './ids.js';

const DEDICATED_EXPANSION_GAMES = [
  CapitalDebateDuelGame,
  CapitolStrategyCardsGame,
  CarnivalWildCardsGame,
  CrownCombinationCardsGame,
  JazzCrownCardsGame,
  LuckyHogSavingsGame,
  NeonNightBeatGame,
  ProsperityPuzzleVaultGame,
  TropicalParadeRhythmGame,
  TwentyOneStudioGame,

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
  HAUNTED_RELIC_SEARCH,
  WILDLIFE_TRACKER_CHALLENGE,
  RIVER_ANGLER_CHALLENGE,
  DUCKY_POND_RESCUE,
  CORAL_CROWN_EXPEDITION,
  EIGHT_ARMED_REEF_RESCUE,
  ANCIENT_SHARK_CHASE,
  SUNNY_DUCK_POND,
  CLOVER_DUCK_POND,
  VELOCITY_BREAKPOINT,
  TWIN_ORBIT_TIMING,
  TRIPLE_ORBIT_CHALLENGE,
  COLOR_ORBIT_PRECISION,
  NUMBER_CONSTELLATION,
  NUMBER_GALAXY_MEMORY,
  BRIGHT_STAR_CONSTELLATIONS,
  STARLIGHT_NUMBER_MEMORY,
  FIESTA_TILE_PARADE,
  YULETIDE_TILE_LIGHTS,
  LANTERN_FESTIVAL_TILES,
  MOONLIGHT_BINGO_GRID,
  FOX_CRYSTAL_TRAIL,
  DESERT_LANTERN_QUEST,
  SERPENT_TEMPLE_TRIAL,
  MARBLE_LEGION_ROUTE,
  SANDSTONE_PRINCE_QUEST,
  ISLAND_COMPASS_QUEST,
  POLAR_COMPASS_BOARD,
  CITY_BLOCK_ROUTE,
  BUCCANEER_MAP_QUEST,
  SERPENT_TEMPLE_EXPEDITION,
  NIGHT_CITADEL_MAZE,
  CAVERN_GOLD_RUSH,
  GOLDEN_WYRM_QUEST,
  ORCHARD_CLUSTER_PARTY,
  WYRM_CRYSTAL_CACHE,
  JEWEL_CLUSTER_GALLERY,
  DIAMOND_VAULT_CLUSTERS,
  CRYSTAL_CHAIN_CRUSHER,
  TROPICAL_FRUIT_CLUSTERS,
  CROWN_JEWEL_CACHE,
  CAT_RELIC_QUEST,
  WINTER_GIFT_WORKSHOP,
  SPRING_RABBIT_MATCH,
  EMERALD_CLOVER_CACHE,
  PUMPKIN_LIGHT_MATCH,
  PIGLET_SAVINGS_MATCH,
  MUMMY_RELIC_VAULT,
  PEPPER_TRIPLE_HEAT,
  JADE_PALACE_RELICS,
  SUNSTONE_VAULT,
  CELESTIAL_FORTUNE_SEALS,
  BISON_TRIPLE_STAMP,
  RETRO_TRIPLE_ALIGN,
  VINTAGE_SYMBOL_ALIGN,
  GILDED_TRIPLE_ALIGN,
  MOLTEN_TRIPLE_ALIGN,
  QUANTUM_SYMBOL_CIRCUIT,
  TWIN_CRYSTAL_ALIGNMENT,
  MIDNIGHT_TRIPLE_ALIGN,
  GOLDEN_CELESTIAL_SEAL,
  GLOBAL_FOOTBALL_CUP,
  SOLAR_FIREBIRD_REALM,
  TIGER_GUARDIAN_TRIAL,
  BONE_BEAT_FESTIVAL,
  FESTIVAL_BEAT_PARTY,
  CORAL_CIRCUIT_TRIALS,
  BALANCE_DRAGON_RHYTHM,
  THUNDER_CROWN_TRIAL,
  SKELETON_ROCK_RHYTHM,
];

const DEDICATED_STAR_IDS = new Set<string>(DEDICATED_EXPANSION_GAMES.map((g) => g.meta.id));

export const STAR_GAMES = [
  LEOPARD_RELIC_HUNT,
  MOONWOLF_TRAIL,
  PIGGY_VAULT_PUZZLE,
  ...DEDICATED_EXPANSION_GAMES,
  ...STAR_EXPANSION_GAMES.filter((g) => !DEDICATED_STAR_IDS.has(g.meta.id)),
];
