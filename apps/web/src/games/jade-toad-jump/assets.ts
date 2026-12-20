import { loadImageWithRetry } from '@/lib/retry';

export interface ToadAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadToadAssets(): Promise<ToadAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/jade-toad-jump/hero.webp'),
    loadImageWithRetry('/games/jade-toad-jump/prop.webp'),
    loadImageWithRetry('/games/jade-toad-jump/world.webp'),
  ]);
  return { hero, prop, world };
}
