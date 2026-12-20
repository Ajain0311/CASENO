import { loadImageWithRetry } from '@/lib/retry';

export interface TentacleAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadTentacleAssets(): Promise<TentacleAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/deep-tentacle-escape/hero.webp'),
    loadImageWithRetry('/games/deep-tentacle-escape/prop.webp'),
    loadImageWithRetry('/games/deep-tentacle-escape/world.webp'),
  ]);
  return { hero, prop, world };
}
