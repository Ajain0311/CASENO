import { loadImageWithRetry } from '@/lib/retry';

export interface TwinCrystalAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadTwinCrystalAssets(): Promise<TwinCrystalAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/twin-crystal-alignment/world.webp'),
    loadImageWithRetry('/games/twin-crystal-alignment/hero.webp'),
    loadImageWithRetry('/games/twin-crystal-alignment/prop.webp'),
  ]);
  return { world, hero, prop };
}
