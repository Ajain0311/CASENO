import { loadImageWithRetry } from '@/lib/retry';

export interface ConstellAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadConstellAssets(): Promise<ConstellAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/number-constellation/world.webp'),
    loadImageWithRetry('/games/number-constellation/hero.webp'),
    loadImageWithRetry('/games/number-constellation/prop.webp'),
  ]);
  return { world, hero, prop };
}
