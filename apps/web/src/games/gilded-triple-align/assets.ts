import { loadImageWithRetry } from '@/lib/retry';

export interface GildedAlignAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadGildedAlignAssets(): Promise<GildedAlignAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/gilded-triple-align/world.webp'),
    loadImageWithRetry('/games/gilded-triple-align/hero.webp'),
    loadImageWithRetry('/games/gilded-triple-align/prop.webp'),
  ]);
  return { world, hero, prop };
}
