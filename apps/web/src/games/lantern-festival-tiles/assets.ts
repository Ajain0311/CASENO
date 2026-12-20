import { loadImageWithRetry } from '@/lib/retry';

export interface LanternAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadLanternAssets(): Promise<LanternAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/lantern-festival-tiles/world.webp'),
    loadImageWithRetry('/games/lantern-festival-tiles/hero.webp'),
    loadImageWithRetry('/games/lantern-festival-tiles/prop.webp'),
  ]);
  return { world, hero, prop };
}
