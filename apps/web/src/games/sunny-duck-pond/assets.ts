import { loadImageWithRetry } from '@/lib/retry';

export interface SunnyAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSunnyAssets(): Promise<SunnyAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/sunny-duck-pond/world.webp'),
    loadImageWithRetry('/games/sunny-duck-pond/hero.webp'),
    loadImageWithRetry('/games/sunny-duck-pond/prop.webp'),
  ]);
  return { world, hero, prop };
}
