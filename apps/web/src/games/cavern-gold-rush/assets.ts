import { loadImageWithRetry } from '@/lib/retry';

export interface CavernAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCavernAssets(): Promise<CavernAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/cavern-gold-rush/world.webp'),
    loadImageWithRetry('/games/cavern-gold-rush/hero.webp'),
    loadImageWithRetry('/games/cavern-gold-rush/prop.webp'),
  ]);
  return { world, hero, prop };
}
