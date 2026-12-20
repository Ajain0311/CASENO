import { loadImageWithRetry } from '@/lib/retry';

export interface CatAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCatAssets(): Promise<CatAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/cat-relic-quest/world.webp'),
    loadImageWithRetry('/games/cat-relic-quest/hero.webp'),
    loadImageWithRetry('/games/cat-relic-quest/prop.webp'),
  ]);
  return { world, hero, prop };
}
