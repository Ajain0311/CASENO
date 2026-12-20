import { loadImageWithRetry } from '@/lib/retry';

export interface DuckyAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadDuckyAssets(): Promise<DuckyAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/ducky-pond-rescue/world.webp'),
    loadImageWithRetry('/games/ducky-pond-rescue/hero.webp'),
    loadImageWithRetry('/games/ducky-pond-rescue/prop.webp'),
  ]);
  return { world, hero, prop };
}
