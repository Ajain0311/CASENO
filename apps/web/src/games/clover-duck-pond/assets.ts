import { loadImageWithRetry } from '@/lib/retry';

export interface CloverAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCloverAssets(): Promise<CloverAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/clover-duck-pond/world.webp'),
    loadImageWithRetry('/games/clover-duck-pond/hero.webp'),
    loadImageWithRetry('/games/clover-duck-pond/prop.webp'),
  ]);
  return { world, hero, prop };
}
