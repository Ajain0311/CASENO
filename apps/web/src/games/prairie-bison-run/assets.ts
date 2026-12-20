import { loadImageWithRetry } from '@/lib/retry';

export interface PrairieAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadPrairieAssets(): Promise<PrairieAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/prairie-bison-run/hero.webp'),
    loadImageWithRetry('/games/prairie-bison-run/prop.webp'),
    loadImageWithRetry('/games/prairie-bison-run/world.webp'),
  ]);
  return { hero, prop, world };
}
