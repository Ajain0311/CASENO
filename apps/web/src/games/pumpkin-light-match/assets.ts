import { loadImageWithRetry } from '@/lib/retry';

export interface PumpkinAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadPumpkinAssets(): Promise<PumpkinAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/pumpkin-light-match/world.webp'),
    loadImageWithRetry('/games/pumpkin-light-match/hero.webp'),
    loadImageWithRetry('/games/pumpkin-light-match/prop.webp'),
  ]);
  return { world, hero, prop };
}
