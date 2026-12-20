import { loadImageWithRetry } from '@/lib/retry';

export interface ColorOrbitAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadColorOrbitAssets(): Promise<ColorOrbitAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/color-orbit-precision/world.webp'),
    loadImageWithRetry('/games/color-orbit-precision/hero.webp'),
    loadImageWithRetry('/games/color-orbit-precision/prop.webp'),
  ]);
  return { world, hero, prop };
}
