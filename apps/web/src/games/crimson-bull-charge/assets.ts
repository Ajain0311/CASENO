import { loadImageWithRetry } from '@/lib/retry';

export interface BullAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadBullAssets(): Promise<BullAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/crimson-bull-charge/hero.webp'),
    loadImageWithRetry('/games/crimson-bull-charge/prop.webp'),
    loadImageWithRetry('/games/crimson-bull-charge/world.webp'),
  ]);
  return { hero, prop, world };
}
