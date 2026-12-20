import { loadImageWithRetry } from '@/lib/retry';

export interface WyrmCacheAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadWyrmCacheAssets(): Promise<WyrmCacheAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/wyrm-crystal-cache/world.webp'),
    loadImageWithRetry('/games/wyrm-crystal-cache/hero.webp'),
    loadImageWithRetry('/games/wyrm-crystal-cache/prop.webp'),
  ]);
  return { world, hero, prop };
}
