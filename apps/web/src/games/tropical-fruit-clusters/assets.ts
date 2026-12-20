import { loadImageWithRetry } from '@/lib/retry';

export interface TropicalAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadTropicalAssets(): Promise<TropicalAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/tropical-fruit-clusters/world.webp'),
    loadImageWithRetry('/games/tropical-fruit-clusters/hero.webp'),
    loadImageWithRetry('/games/tropical-fruit-clusters/prop.webp'),
  ]);
  return { world, hero, prop };
}
