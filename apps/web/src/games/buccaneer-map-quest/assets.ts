import { loadImageWithRetry } from '@/lib/retry';

export interface BuccaneerAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadBuccaneerAssets(): Promise<BuccaneerAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/buccaneer-map-quest/world.webp'),
    loadImageWithRetry('/games/buccaneer-map-quest/hero.webp'),
    loadImageWithRetry('/games/buccaneer-map-quest/prop.webp'),
  ]);
  return { world, hero, prop };
}
