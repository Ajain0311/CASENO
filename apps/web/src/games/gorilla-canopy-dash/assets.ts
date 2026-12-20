import { loadImageWithRetry } from '@/lib/retry';

export interface GorillaAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadGorillaAssets(): Promise<GorillaAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/gorilla-canopy-dash/world.webp'),
    loadImageWithRetry('/games/gorilla-canopy-dash/hero.webp'),
    loadImageWithRetry('/games/gorilla-canopy-dash/prop.webp'),
  ]);
  return { world, hero, prop };
}
