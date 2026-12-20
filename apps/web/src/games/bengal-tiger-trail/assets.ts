import { loadImageWithRetry } from '@/lib/retry';

export interface TigerAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadTigerAssets(): Promise<TigerAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/bengal-tiger-trail/world.webp'),
    loadImageWithRetry('/games/bengal-tiger-trail/hero.webp'),
    loadImageWithRetry('/games/bengal-tiger-trail/prop.webp'),
  ]);
  return { world, hero, prop };
}
