import { loadImageWithRetry } from '@/lib/retry';

export interface GalaxyAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadGalaxyAssets(): Promise<GalaxyAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/number-galaxy-memory/world.webp'),
    loadImageWithRetry('/games/number-galaxy-memory/hero.webp'),
    loadImageWithRetry('/games/number-galaxy-memory/prop.webp'),
  ]);
  return { world, hero, prop };
}
