import { loadImageWithRetry } from '@/lib/retry';

export interface FiestaAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadFiestaAssets(): Promise<FiestaAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/fiesta-tile-parade/world.webp'),
    loadImageWithRetry('/games/fiesta-tile-parade/hero.webp'),
    loadImageWithRetry('/games/fiesta-tile-parade/prop.webp'),
  ]);
  return { world, hero, prop };
}
