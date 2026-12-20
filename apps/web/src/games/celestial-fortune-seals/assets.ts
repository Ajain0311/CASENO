import { loadImageWithRetry } from '@/lib/retry';

export interface CelestialAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCelestialAssets(): Promise<CelestialAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/celestial-fortune-seals/world.webp'),
    loadImageWithRetry('/games/celestial-fortune-seals/hero.webp'),
    loadImageWithRetry('/games/celestial-fortune-seals/prop.webp'),
  ]);
  return { world, hero, prop };
}
