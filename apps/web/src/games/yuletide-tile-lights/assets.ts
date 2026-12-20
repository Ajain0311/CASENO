import { loadImageWithRetry } from '@/lib/retry';

export interface YuleAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadYuleAssets(): Promise<YuleAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/yuletide-tile-lights/world.webp'),
    loadImageWithRetry('/games/yuletide-tile-lights/hero.webp'),
    loadImageWithRetry('/games/yuletide-tile-lights/prop.webp'),
  ]);
  return { world, hero, prop };
}
