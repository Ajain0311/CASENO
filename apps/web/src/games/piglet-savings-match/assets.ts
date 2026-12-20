import { loadImageWithRetry } from '@/lib/retry';

export interface PigletSavingsAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadPigletSavingsAssets(): Promise<PigletSavingsAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/piglet-savings-match/world.webp'),
    loadImageWithRetry('/games/piglet-savings-match/hero.webp'),
    loadImageWithRetry('/games/piglet-savings-match/prop.webp'),
  ]);
  return { world, hero, prop };
}
