import { loadImageWithRetry } from '@/lib/retry';

export interface JadePalaceAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadJadePalaceAssets(): Promise<JadePalaceAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/jade-palace-relics/world.webp'),
    loadImageWithRetry('/games/jade-palace-relics/hero.webp'),
    loadImageWithRetry('/games/jade-palace-relics/prop.webp'),
  ]);
  return { world, hero, prop };
}
