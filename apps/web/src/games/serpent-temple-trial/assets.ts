import { loadImageWithRetry } from '@/lib/retry';

export interface SerpentAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSerpentAssets(): Promise<SerpentAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/serpent-temple-trial/world.webp'),
    loadImageWithRetry('/games/serpent-temple-trial/hero.webp'),
    loadImageWithRetry('/games/serpent-temple-trial/prop.webp'),
  ]);
  return { world, hero, prop };
}
