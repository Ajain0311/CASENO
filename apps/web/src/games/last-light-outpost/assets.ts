import { loadImageWithRetry } from '@/lib/retry';

export interface OutpostAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadOutpostAssets(): Promise<OutpostAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/last-light-outpost/world.webp'),
    loadImageWithRetry('/games/last-light-outpost/hero.webp'),
    loadImageWithRetry('/games/last-light-outpost/prop.webp'),
  ]);
  return { world, hero, prop };
}
