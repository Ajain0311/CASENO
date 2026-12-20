/**
 * Release dates keyed by engine key (`YYYY-MM-DD`).
 * Games appear with a NEW badge for 30 days after their release date, then expire automatically.
 */
export const GAME_RELEASE_DATES: Readonly<Record<string, string>> = {
  'leopard-relic-hunt': '2026-12-20',
  'moonwolf-trail': '2026-12-20',
  'piggy-vault-puzzle': '2026-12-20',
  'ember-imp-rush': '2026-12-20',
  'crimson-bull-charge': '2026-12-20',
  'jade-toad-jump': '2026-12-20',
  'celestial-qilin-dash': '2026-12-20',
  'deep-tentacle-escape': '2026-12-20',
  'emberwing-flight': '2026-12-20',
  'prairie-bison-run': '2026-12-20',
  'citadel-siege-run': '2026-12-20',
  'midnight-outbreak-escape': '2026-12-20',
  'savanna-trail-ride': '2026-12-20',
  'gorilla-canopy-dash': '2026-12-20',
  'snowfall-parcel-hunt': '2026-12-20',
  'last-light-outpost': '2026-12-20',
  'bengal-tiger-trail': '2026-12-20',
  'wyrm-sentinel-trial': '2026-12-20',
  'winter-surprise-search': '2026-12-20',
  'feather-frenzy': '2026-12-20',
  'haunted-relic-search': '2026-12-20',
  'wildlife-tracker-challenge': '2026-12-20',
  'river-angler-challenge': '2026-12-20',
  'ducky-pond-rescue': '2026-12-20',
  'coral-crown-expedition': '2026-12-20',
  'eight-armed-reef-rescue': '2026-12-20',
  'ancient-shark-chase': '2026-12-20',
  'sunny-duck-pond': '2026-12-20',
  'clover-duck-pond': '2026-12-20',
  'velocity-breakpoint': '2026-12-20',
  'twin-orbit-timing': '2026-12-20',
  'triple-orbit-challenge': '2026-12-20',
  'color-orbit-precision': '2026-12-20',
  'number-constellation': '2026-12-20',
  'number-galaxy-memory': '2026-12-20',
  'bright-star-constellations': '2026-12-20',
  'starlight-number-memory': '2026-12-20',
  'fiesta-tile-parade': '2026-12-20',
  'yuletide-tile-lights': '2026-12-20',
  'lantern-festival-tiles': '2026-12-20',
  'moonlight-bingo-grid': '2026-12-20',
  'fox-crystal-trail': '2026-12-20',
  'desert-lantern-quest': '2026-12-20',
  'serpent-temple-trial': '2026-12-20',
  'marble-legion-route': '2026-12-20',
  'sandstone-prince-quest': '2026-12-20',
  'island-compass-quest': '2026-12-20',
  'polar-compass-board': '2026-12-20',
  'city-block-route': '2026-12-20',
  'buccaneer-map-quest': '2026-12-20',
  'serpent-temple-expedition': '2026-12-20',
  'night-citadel-maze': '2026-12-20',
  'cavern-gold-rush': '2026-12-20',
  'golden-wyrm-quest': '2026-12-20',
  'orchard-cluster-party': '2026-12-20',
  'wyrm-crystal-cache': '2026-12-20',
  'jewel-cluster-gallery': '2026-12-20',
  'diamond-vault-clusters': '2026-12-20',
  'crystal-chain-crusher': '2026-12-20',
  'tropical-fruit-clusters': '2026-12-20',
  // Tier 7 (1 gem + 6 match + 3 reels)
  'crown-jewel-cache': '2026-12-20',
  'cat-relic-quest': '2026-12-20',
  'winter-gift-workshop': '2026-12-20',
  'spring-rabbit-match': '2026-12-20',
  'emerald-clover-cache': '2026-12-20',
  'pumpkin-light-match': '2026-12-20',
  'piglet-savings-match': '2026-12-20',
  'mummy-relic-vault': '2026-12-20',
  'pepper-triple-heat': '2026-12-20',
  'jade-palace-relics': '2026-12-20',
  // Tier 8 (10 reels)
  'sunstone-vault': '2026-12-20',
  'celestial-fortune-seals': '2026-12-20',
  'bison-triple-stamp': '2026-12-20',
  'retro-triple-align': '2026-12-20',
  'vintage-symbol-align': '2026-12-20',
  'gilded-triple-align': '2026-12-20',
  'molten-triple-align': '2026-12-20',
  'quantum-symbol-circuit': '2026-12-20',
  'twin-crystal-alignment': '2026-12-20',
  'midnight-triple-align': '2026-12-20',
  // Tier 9 (1 reels + 9 rhythm)
  'golden-celestial-seal': '2026-12-20',
  'global-football-cup': '2026-12-20',
  'solar-firebird-realm': '2026-12-20',
  'tiger-guardian-trial': '2026-12-20',
  'bone-beat-festival': '2026-12-20',
  'festival-beat-party': '2026-12-20',
  'coral-circuit-trials': '2026-12-20',
  'balance-dragon-rhythm': '2026-12-20',
  'thunder-crown-trial': '2026-12-20',
  'skeleton-rock-rhythm': '2026-12-20',
};

export const NEW_BADGE_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function getGameReleaseTimestamp(engineKey: string | null | undefined): number | null {
  if (!engineKey || !Object.prototype.hasOwnProperty.call(GAME_RELEASE_DATES, engineKey)) {
    return null;
  }
  const iso = GAME_RELEASE_DATES[engineKey];
  if (!iso) return null;
  const ts = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(ts) ? ts : null;
}

export function isNewGame(engineKey: string | null | undefined, nowMs = Date.now()): boolean {
  const ts = getGameReleaseTimestamp(engineKey);
  if (ts === null) return false;
  const ageMs = nowMs - ts;
  return ageMs >= 0 && ageMs < NEW_BADGE_WINDOW_DAYS * DAY_MS;
}
