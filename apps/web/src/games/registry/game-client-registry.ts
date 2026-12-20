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
    orientation: 'any',
    howTo: [
      'Swap adjacent carved relics on the 7×7 basalt grid to trigger waterfall cascades.',
      'Match 4 for Sun-Burst Cross Bombs; match 5 for Color-Wipe Claw Idols!',
      'Keep cascades rolling so the courtyard flood basin never reaches 100%.',
    ],
    art: '/artwork/leopard-relic-hunt-banner.png',
    preview: '/games/leopard-relic-hunt/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#34d399',
      bg: 'radial-gradient(circle at 50% 30%, #2a1e08, #070b14 78%)',
      tagline: 'Setting the 7×7 relic altar…',
    },
    isTick: true,
  },
  'moonwolf-trail': {
    load: () => import('../moonwolf-trail/index'),
    orientation: 'any',
    howTo: [
      'Skate smoothly across the frozen alpine lake leaving glowing aurora ribbons.',
      'Close loops back to Sanctuary around Crystals & Yetis to shatter the enclosed area.',
      'Use Howl Rush (Space/Shift) to outrun hunters and protect your 3 Spirit Hearts!',
    ],
    art: '/artwork/moonwolf-trail-banner.png',
    preview: '/games/moonwolf-trail/preview.webp',
    loadingTheme: {
      accent: '#38bdf8',
      accentSecondary: '#5eead4',
      bg: 'radial-gradient(circle at 50% 30%, #0e2e57, #050a16 78%)',
      tagline: 'Freezing the alpine lake…',
    },
    isTick: true,
  },
  'piggy-vault-puzzle': {
    load: () => import('../piggy-vault-puzzle/index'),
    orientation: 'any',
    howTo: [
      'Aim the overhead Brass Bullion Cannon and fire heavy bouncing coins.',
      'Smash Ruby Vault Locks, TNT Kegs, and green x2 Split Gears!',
      'Catch drops in Pip’s rolling bottom cart for +1 Free Ball!',
    ],
    art: '/artwork/piggy-vault-puzzle-banner.png',
    preview: '/games/piggy-vault-puzzle/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#f97316',
      bg: 'radial-gradient(circle at 50% 30%, #3d180c, #0a0708 78%)',
      tagline: 'Loading the brass cannon…',
    },
    isTick: true,
  },
  'ember-imp-rush': {
    load: () => import('../ember-imp-rush/index'),
    orientation: 'any',
    howTo: [
      'Fly freely in 360° across the blazing kiln arena with WASD or drag.',
      'Aim blazing heat bolts to clear swarms & Kiln Core Bosses; grab Cyan Shards for Triple Shot!',
      'Press Space/Shift for Flame-Ring Dash through tight packs!',
    ],
    art: '/artwork/ember-imp-rush-banner.png',
    preview: '/games/ember-imp-rush/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #5c1906, #0b0607 78%)',
      tagline: 'Booting volcanic arena…',
    },
    isTick: true,
  },
  'crimson-bull-charge': {
    load: () => import('../crimson-bull-charge/index'),
    orientation: 'any',
    howTo: [
      'Steer continuously behind Rojo in full 3D down the crimson sandstone canyon.',
      'Hold Charge (Space/Hold) to shatter timber barricades into flying planks; hit Ramps to vault rocks!',
      'Grab Golden Salt Licks for Horn Fury and protect your 3 Armor Hearts!',
    ],
    art: '/artwork/crimson-bull-charge-banner.png',
    preview: '/games/crimson-bull-charge/preview.webp',
    loadingTheme: {
      accent: '#f97316',
      accentSecondary: '#facc15',
      bg: 'radial-gradient(circle at 50% 30%, #6b240c, #0d0707 78%)',
      tagline: 'Entering 3D sandstone canyon…',
    },
    isTick: true,
  },
  'jade-toad-jump': {
    load: () => import('../jade-toad-jump/index'),
    orientation: 'any',
    howTo: [
      'Pull back (slingshot) to launch Toad in parabolic arcs across floating Lily Rafts.',
      'Tap mid-air to whip Toad’s Grapple Tongue at Dragonflies and swing Lanterns!',
      'Bounce off pink Mushroom Springs and stay out of snapping Koi water!',
    ],
    art: '/artwork/jade-toad-jump-banner.png',
    preview: '/games/jade-toad-jump/preview.webp',
    loadingTheme: {
      accent: '#34d399',
      accentSecondary: '#fde047',
      bg: 'radial-gradient(circle at 50% 30%, #0c4a32, #050f0d 78%)',
      tagline: 'Floating lily rafts across the pond…',
    },
    isTick: true,
  },
  'celestial-qilin-dash': {
    load: () => import('../celestial-qilin-dash/index'),
    orientation: 'any',
    howTo: [
      'Race across the 3D marble sky-causeway weaving smoothly around storm pylons.',
      'Double-Jump onto suspended glowing Jade Rails to grind cleanly over broken chasms!',
      'Use Cloud Dash (Space/Shift) and chime floating Bronze Bells!',
    ],
    art: '/artwork/celestial-qilin-dash-banner.png',
    preview: '/games/celestial-qilin-dash/preview.webp',
    loadingTheme: {
      accent: '#fde047',
      accentSecondary: '#818cf8',
      bg: 'radial-gradient(circle at 50% 30%, #271f6e, #08091a 78%)',
      tagline: 'Ascending 3D sky bridge…',
    },
    isTick: true,
  },
  'deep-tentacle-escape': {
    load: () => import('../deep-tentacle-escape/index'),
    orientation: 'any',
    howTo: [
      'Swim freely in 360° across the luminous abyss trench using WASD or drag.',
      'Blast glowing yellow sucker tips on giant Kraken Tentacles to sever them for Treasure Pearls!',
      'Trigger Ink Cloud Dash (Space/Shift) to slip past eels and mines!',
    ],
    art: '/artwork/deep-tentacle-escape-banner.png',
    preview: '/games/deep-tentacle-escape/preview.webp',
    loadingTheme: {
      accent: '#22d3ee',
      accentSecondary: '#c084fc',
      bg: 'radial-gradient(circle at 50% 30%, #063d5c, #040814 78%)',
      tagline: 'Deploying abyssal WebGL trench…',
    },
    isTick: true,
  },
  'emberwing-flight': {
    load: () => import('../emberwing-flight/index'),
    orientation: 'any',
    howTo: [
      'Bank & dive freely in full 3D through molten canyon arches—skim lava for Turbo Airspeed!',
      'Fire Solar Missiles (Click/F) to detonate Obsidian Turrets off ledges.',
      'Barrel Roll (Space/Shift) to smash through hazards and clear every Fire Ring!',
    ],
    art: '/artwork/emberwing-flight-banner.png',
    preview: '/games/emberwing-flight/preview.webp',
    loadingTheme: {
      accent: '#fb923c',
      accentSecondary: '#67e8f9',
      bg: 'radial-gradient(circle at 50% 30%, #6e2212, #0d0608 78%)',
      tagline: 'Launching 3D molten canyon flight…',
    },
    isTick: true,
  },
  'prairie-bison-run': {
    load: () => import('../prairie-bison-run/index'),
    orientation: 'any',
    howTo: [
      'Steer smoothly up/down to rescue calves into a 6-Bison Stampede Herd!',
      'Click or press Space to Lasso Vault cleanly over boulders and dynamite.',
      'Charge through wooden crates & armored Bandit Wagons for massive multipliers!',
    ],
    art: '/artwork/prairie-bison-run-banner.png',
    preview: '/games/prairie-bison-run/preview.webp',
    loadingTheme: {
      accent: '#fbbf24',
      accentSecondary: '#38bdf8',
      bg: 'radial-gradient(circle at 50% 30%, #78350f, #0d0805 78%)',
      tagline: 'Mobilizing the sunset stampede…',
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
