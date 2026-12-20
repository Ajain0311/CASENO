import { loadImageWithRetry } from '@/lib/retry';

export interface PepperAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadPepperAssets(): Promise<PepperAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/pepper-triple-heat/world.webp'),
    loadImageWithRetry('/games/pepper-triple-heat/hero.webp'),
    loadImageWithRetry('/games/pepper-triple-heat/prop.webp'),
  ]);
  return { world, hero, prop };
}
