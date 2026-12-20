import { loadImageWithRetry } from '@/lib/retry';

export interface PolarAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadPolarAssets(): Promise<PolarAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/polar-compass-board/world.webp'),
    loadImageWithRetry('/games/polar-compass-board/hero.webp'),
    loadImageWithRetry('/games/polar-compass-board/prop.webp'),
  ]);
  return { world, hero, prop };
}
