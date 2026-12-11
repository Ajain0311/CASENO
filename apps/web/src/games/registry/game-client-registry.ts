import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameEngineId } from '@caseno/shared/gaming/types';
import type { GameEngineProps } from '../core/types';

export type LazyGameComponent = LazyExoticComponent<ComponentType<GameEngineProps>>;

/**
 * Dynamic per-game registry using React.lazy code-splitting.
 * Ensures each playable engine ships in its own independent chunk and is never
 * bundled into the initial Player website entrypoint.
 */
const CLIENT_GAME_LOADERS: Record<
  GameEngineId,
  () => Promise<{ default: ComponentType<GameEngineProps> }>
> = {
  'ocean-hunter': () => import('../ocean-hunter/OceanHunterGame'),
  'nova-raid': () => import('../nova-raid/NovaRaidGame'),
  'disc-duel': () => import('../disc-duel/DiscDuelGame'),
  'fruit-catch': () => import('../fruit-catch/FruitCatchGame'),
  'brick-blitz': () => import('../brick-blitz/BrickBlitzGame'),
};

const cachedComponents = new Map<GameEngineId, LazyGameComponent>();

export function getLazyGameComponent(
  engineKey: string | null | undefined,
): LazyGameComponent | null {
  if (!engineKey || !(engineKey in CLIENT_GAME_LOADERS)) {
    return null;
  }
  const typedKey = engineKey as GameEngineId;
  let comp = cachedComponents.get(typedKey);
  if (!comp) {
    comp = lazy(CLIENT_GAME_LOADERS[typedKey]);
    cachedComponents.set(typedKey, comp);
  }
  return comp;
}
