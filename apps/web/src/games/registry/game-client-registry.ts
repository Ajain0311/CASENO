import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { retryWithBackoff } from '@/lib/retry';
import type { GameEngineProps } from '../core/types';
import type { TickClientEntry } from '../tick/client-types';
import { ARCADE_CLIENT } from '../tick/categories/arcade';
import { PUZZLE_CLIENT } from '../tick/categories/puzzle';
import { RACING_CLIENT } from '../tick/categories/racing';
import { SHOOTING_CLIENT } from '../tick/categories/shooting';
import { SPORTS_CLIENT } from '../tick/categories/sports';
import { STRATEGY_CLIENT } from '../tick/categories/strategy';
import { STAR_CLIENT } from '../tick/categories/star';

export type LazyGameComponent = LazyExoticComponent<ComponentType<GameEngineProps>>;

export interface GameLoadingTheme {
  accent: string;
  accentSecondary: string;
  bg: string;
  tagline: string;
}

export interface ClientGameInfo {
  load: () => Promise<{ default: ComponentType<GameEngineProps> }>;
  orientation: 'portrait' | 'landscape' | 'any';
  /** Pre-play bullet lines; empty for legacy engines (the shell has bespoke copy for those). */
  howTo: string[];
  art: string;
  preview?: string;
  loadingTheme?: GameLoadingTheme;
  isTick: boolean;
}

const LEGACY: Record<string, ClientGameInfo> = {
  'ocean-hunter': { load: () => import('../ocean-hunter/OceanHunterGame'), orientation: 'landscape', howTo: [], art: '/artwork/ocean-hunter-banner.svg', isTick: false },
  'nova-raid': { load: () => import('../nova-raid/NovaRaidGame'), orientation: 'landscape', howTo: [], art: '/artwork/nova-raid-banner.svg', isTick: false },
  'disc-duel': { load: () => import('../disc-duel/DiscDuelGame'), orientation: 'any', howTo: [], art: '/artwork/disc-duel-banner.svg', isTick: false },
  'fruit-catch': { load: () => import('../fruit-catch/FruitCatchGame'), orientation: 'portrait', howTo: [], art: '/artwork/fruit-catch-banner.svg', isTick: false },
  'brick-blitz': { load: () => import('../brick-blitz/BrickBlitzGame'), orientation: 'portrait', howTo: [], art: '/artwork/brick-blitz-banner.svg', isTick: false },
};

const STAR_TIER1: Record<string, ClientGameInfo> = {
  'leopard-relic-hunt': {
    load: () => import('../leopard-relic-hunt/index'),
    orientation: 'portrait',
    howTo: [
      'Tap mossy stone slabs to brush away overgrowth and reveal carved glyphs.',
      'Strike the matching glyph inside the sweeping sunbeam for +50% points & +2 streak.',
      'Stack 3 Sun-Lit matches to unleash the Golden Paw Charm!',
    ],
    art: '/artwork/leopard-relic-hunt-banner.png',
    preview: '/games/leopard-relic-hunt/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#34d399',
      bg: 'radial-gradient(circle at 50% 30%, #2a1e08, #070b14 78%)',
      tagline: 'Excavating wet courtyard basalt…',
    },
    isTick: true,
  },
  'moonwolf-trail': {
    load: () => import('../moonwolf-trail/index'),
    orientation: 'portrait',
    howTo: [
      'Step onto adjacent snow tiles in ascending lunar phase order (1 → 2 → 3 → 4).',
      'Read the path before whiteout gusts obscure unvisited glyphs, and avoid thin cracked ice.',
      'Grab Aurora Beacons to clear gusts and light the full ridge!',
    ],
    art: '/artwork/moonwolf-trail-banner.png',
    preview: '/games/moonwolf-trail/preview.webp',
    loadingTheme: {
      accent: '#38bdf8',
      accentSecondary: '#5eead4',
      bg: 'radial-gradient(circle at 50% 30%, #0e2e57, #050a16 78%)',
      tagline: 'Tracking alpine scent trails…',
    },
    isTick: true,
  },
  'piggy-vault-puzzle': {
    load: () => import('../piggy-vault-puzzle/index'),
    orientation: 'portrait',
    howTo: [
      'Drop brass coins onto the scale pan to hit the vault’s exact target weight.',
      'Combine x2 Doubler Gears and -2 Lead Slugs for 3-piece Master Cracks.',
      'Crack 4 vaults to blow open the Inner Safe Bullion Rush!',
    ],
    art: '/artwork/piggy-vault-puzzle-banner.png',
    preview: '/games/piggy-vault-puzzle/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#f97316',
      bg: 'radial-gradient(circle at 50% 30%, #3d180c, #0a0708 78%)',
      tagline: 'Calibrating brass tumblers…',
    },
    isTick: true,
  },
  'ember-imp-rush': {
    load: () => import('../ember-imp-rush/index'),
    orientation: 'portrait',
    howTo: [
      'Hold anywhere to fire Cinder’s heat-jets upward; release to drop or hold Fast Dive.',
      'Shatter fragile clay pots mid-air and skim iron shelves for sparks.',
      'Collect Blue Charcoal Cores for a 4-second Inferno Shield!',
    ],
    art: '/artwork/ember-imp-rush-banner.png',
    preview: '/games/ember-imp-rush/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #5c1906, #0b0607 78%)',
      tagline: 'Stoking the porcelain furnace…',
    },
    isTick: true,
  },
  'crimson-bull-charge': {
    load: () => import('../crimson-bull-charge/index'),
    orientation: 'portrait',
    howTo: [
      'Tap or drag across 5 sandstone canyon tracks to steer Rojo.',
      'Hold Charge to smash timber barricades; release to corner sharply past granite.',
      'Collect Golden Salt Licks for unstoppable horn rage!',
    ],
    art: '/artwork/crimson-bull-charge-banner.png',
    preview: '/games/crimson-bull-charge/preview.webp',
    loadingTheme: {
      accent: '#f97316',
      accentSecondary: '#facc15',
      bg: 'radial-gradient(circle at 50% 30%, #6b240c, #0d0707 78%)',
      tagline: 'Clearing the sandstone cattle run…',
    },
    isTick: true,
  },
  'jade-toad-jump': {
    load: () => import('../jade-toad-jump/index'),
    orientation: 'portrait',
    howTo: [
      'Hop onto floating lotus pads before your current pad sinks or koi lunge.',
      'Tap Tongue Snap (or Space) mid-air to catch passing golden dragonflies.',
      'Collect Lotus Dewdrops to slow sinking and extend tongue reach!',
    ],
    art: '/artwork/jade-toad-jump-banner.png',
    preview: '/games/jade-toad-jump/preview.webp',
    loadingTheme: {
      accent: '#34d399',
      accentSecondary: '#fde047',
      bg: 'radial-gradient(circle at 50% 30%, #0c4a32, #050f0d 78%)',
      tagline: 'Rippling across the koi pond…',
    },
    isTick: true,
  },
  'celestial-qilin-dash': {
    load: () => import('../celestial-qilin-dash/index'),
    orientation: 'portrait',
    howTo: [
      'Steer across 3 gilded sky arches to avoid broken bridge gaps.',
      'Tap Sky-Vault (or Space/Up) to leap full-width red chasm spans.',
      'Ring 3 bronze temple bells in mid-air to trigger Harmony & Cloud Shoes!',
    ],
    art: '/artwork/celestial-qilin-dash-banner.png',
    preview: '/games/celestial-qilin-dash/preview.webp',
    loadingTheme: {
      accent: '#fde047',
      accentSecondary: '#818cf8',
      bg: 'radial-gradient(circle at 50% 30%, #271f6e, #08091a 78%)',
      tagline: 'Ascending the celestial causeway…',
    },
    isTick: true,
  },
  'deep-tentacle-escape': {
    load: () => import('../deep-tentacle-escape/index'),
    orientation: 'portrait',
    howTo: [
      'Swim across 4 volcanic trench channels to evade snapping kraken tentacles.',
      'Ride cyan bubble streams to fill Ink Charge and fire Ink Pulse.',
      'Grab Bioluminescent Pearls to auto-repel tentacles!',
    ],
    art: '/artwork/deep-tentacle-escape-banner.png',
    preview: '/games/deep-tentacle-escape/preview.webp',
    loadingTheme: {
      accent: '#22d3ee',
      accentSecondary: '#c084fc',
      bg: 'radial-gradient(circle at 50% 30%, #063d5c, #040814 78%)',
      tagline: 'Diving into the volcanic abyss…',
    },
    isTick: true,
  },
  'emberwing-flight': {
    load: () => import('../emberwing-flight/index'),
    orientation: 'portrait',
    howTo: [
      'Hold Dive to trade altitude for airspeed; hold Swoop Up to climb through Sky Rings.',
      'Skim closely over copper forge stacks for Talon Skim boosts.',
      'Fly through cyan Cooling Mist and Frost Feathers to cool Wing Heat!',
    ],
    art: '/artwork/emberwing-flight-banner.png',
    preview: '/games/emberwing-flight/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#67e8f9',
      bg: 'radial-gradient(circle at 50% 30%, #6e2212, #0d0608 78%)',
      tagline: 'Riding forge updrafts…',
    },
    isTick: true,
  },
  'prairie-bison-run': {
    load: () => import('../prairie-bison-run/index'),
    orientation: 'portrait',
    howTo: [
      'Steer Dune across 3 sunset prairie trails.',
      'Toggle Tight Column (Space/Up) to slip between twin canyon boulders.',
      'Flare into Wide Stampede to rescue stray calves and grab Horn Rally!',
    ],
    art: '/artwork/prairie-bison-run-banner.png',
    preview: '/games/prairie-bison-run/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #78350f, #0d0805 78%)',
      tagline: 'Gathering the prairie herd…',
    },
    isTick: true,
  },
};

const tick = (m: Record<string, TickClientEntry>): Record<string, ClientGameInfo> =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, isTick: true }]));

/**
 * Dynamic per-game registry using React.lazy code-splitting: each engine ships in its own chunk
 * and is never bundled into the initial Player entrypoint.
 */
const CLIENT_GAMES: Record<string, ClientGameInfo> = {
  ...LEGACY,
  ...tick(SHOOTING_CLIENT),
  ...tick(ARCADE_CLIENT),
  ...tick(PUZZLE_CLIENT),
  ...tick(RACING_CLIENT),
  ...tick(STRATEGY_CLIENT),
  ...tick(SPORTS_CLIENT),
  ...tick(STAR_CLIENT),
  ...STAR_TIER1,
};

export function getClientGameInfo(engineKey: string | null | undefined): ClientGameInfo | null {
  return (engineKey && Object.prototype.hasOwnProperty.call(CLIENT_GAMES, engineKey) && CLIENT_GAMES[engineKey]) || null;
}

/** Banner artwork by slug/engine key. */
export function getGameArt(key: string | null | undefined): string | undefined {
  return getClientGameInfo(key)?.art;
}

/** Short looping animated preview by slug/engine key. */
export function getGamePreview(key: string | null | undefined): string | undefined {
  return getClientGameInfo(key)?.preview;
}

const cachedComponents = new Map<string, LazyGameComponent>();
const preloadedModules = new Map<string, Promise<unknown>>();

function loadModuleWithRetry(
  engineKey: string,
  loader: () => Promise<{ default: ComponentType<GameEngineProps> }>,
): Promise<{ default: ComponentType<GameEngineProps> }> {
  return retryWithBackoff(loader, 2, 350).catch((err) => {
    preloadedModules.delete(engineKey);
    cachedComponents.delete(engineKey);
    throw err;
  });
}

export function resetGameModuleCache(engineKey: string | null | undefined): void {
  if (!engineKey) return;
  preloadedModules.delete(engineKey);
  cachedComponents.delete(engineKey);
}

export function preloadGameModule(engineKey: string | null | undefined): Promise<unknown> | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let promise = preloadedModules.get(engineKey);
  if (!promise) {
    promise = loadModuleWithRetry(engineKey, info.load);
    preloadedModules.set(engineKey, promise);
  }
  return promise;
}

export function getLazyGameComponent(engineKey: string | null | undefined): LazyGameComponent | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let comp = cachedComponents.get(engineKey);
  if (!comp) {
    comp = lazy(() => loadModuleWithRetry(engineKey, info.load));
    cachedComponents.set(engineKey, comp);
  }
  return comp;
}
