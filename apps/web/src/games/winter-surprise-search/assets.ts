import { loadImageWithRetry } from '@/lib/retry';

export interface WinterAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadWinterAssets(): Promise<WinterAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/winter-surprise-search/world.webp'),
    loadImageWithRetry('/games/winter-surprise-search/hero.webp'),
    loadImageWithRetry('/games/winter-surprise-search/prop.webp'),
  ]);
  return { world, hero, prop };
}
