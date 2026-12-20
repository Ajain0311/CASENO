import { loadImageWithRetry } from '@/lib/retry';

export interface WyrmAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadWyrmAssets(): Promise<WyrmAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/wyrm-sentinel-trial/world.webp'),
    loadImageWithRetry('/games/wyrm-sentinel-trial/hero.webp'),
    loadImageWithRetry('/games/wyrm-sentinel-trial/prop.webp'),
  ]);
  return { world, hero, prop };
}
