import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameEngineId } from '@caseno/shared/gaming/types';
import type { GameEngineProps } from '../core/types';

export type LazyGameComponent = LazyExoticComponent<ComponentType<GameEngineProps>>;

/**
 * Dynamic per-game registry using React.lazy code-splitting.
 * Ensures each playable engine ships in its own independent chunk and is never
 * bundled into the initial Player website entrypoint.
 */
const CLIENT_GAME_LOADERS: Record<GameEngineId, () => Promise<{ default: ComponentType<GameEngineProps> }>> = {
  solitaire: () => import('../solitaire/SolitaireGame'),
  'puzzle-2048': () => import('../puzzle-2048/Puzzle2048Game'),
  snake: () => import('../snake/SnakeGame'),
  'memory-match': () => import('../memory-match/MemoryMatchGame'),
  'tic-tac-toe': () => import('../tic-tac-toe/TicTacToeGame'),
  'brick-breaker': () => import('../brick-breaker/BrickBreakerGame'),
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
