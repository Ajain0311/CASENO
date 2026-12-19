import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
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

export interface ClientGameInfo {
  load: () => Promise<{ default: ComponentType<GameEngineProps> }>;
  orientation: 'portrait' | 'landscape' | 'any';
  /** Pre-play bullet lines; empty for legacy engines (the shell has bespoke copy for those). */
  howTo: string[];
  art: string;
  isTick: boolean;
}

const LEGACY: Record<string, ClientGameInfo> = {
  'ocean-hunter': { load: () => import('../ocean-hunter/OceanHunterGame'), orientation: 'landscape', howTo: [], art: '/artwork/ocean-hunter-banner.svg', isTick: false },
  'nova-raid': { load: () => import('../nova-raid/NovaRaidGame'), orientation: 'landscape', howTo: [], art: '/artwork/nova-raid-banner.svg', isTick: false },
  'disc-duel': { load: () => import('../disc-duel/DiscDuelGame'), orientation: 'any', howTo: [], art: '/artwork/disc-duel-banner.svg', isTick: false },
  'fruit-catch': { load: () => import('../fruit-catch/FruitCatchGame'), orientation: 'portrait', howTo: [], art: '/artwork/fruit-catch-banner.svg', isTick: false },
  'brick-blitz': { load: () => import('../brick-blitz/BrickBlitzGame'), orientation: 'portrait', howTo: [], art: '/artwork/brick-blitz-banner.svg', isTick: false },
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
};

export function getClientGameInfo(engineKey: string | null | undefined): ClientGameInfo | null {
  return (engineKey && Object.prototype.hasOwnProperty.call(CLIENT_GAMES, engineKey) && CLIENT_GAMES[engineKey]) || null;
}

/** Banner artwork by slug/engine key. */
export function getGameArt(key: string | null | undefined): string | undefined {
  return getClientGameInfo(key)?.art;
}

const cachedComponents = new Map<string, LazyGameComponent>();
const preloadedModules = new Map<string, Promise<unknown>>();

export function preloadGameModule(engineKey: string | null | undefined): Promise<unknown> | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let promise = preloadedModules.get(engineKey);
  if (!promise) {
    promise = info.load();
    preloadedModules.set(engineKey, promise);
  }
  return promise;
}

export function getLazyGameComponent(engineKey: string | null | undefined): LazyGameComponent | null {
  const info = getClientGameInfo(engineKey);
  if (!info || !engineKey) return null;
  let comp = cachedComponents.get(engineKey);
  if (!comp) {
    comp = lazy(info.load);
    cachedComponents.set(engineKey, comp);
  }
  return comp;
}
