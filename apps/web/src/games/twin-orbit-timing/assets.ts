import { loadImageWithRetry } from '@/lib/retry';

export interface TwinAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadTwinAssets(): Promise<TwinAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/twin-orbit-timing/world.webp'),
    loadImageWithRetry('/games/twin-orbit-timing/hero.webp'),
    loadImageWithRetry('/games/twin-orbit-timing/prop.webp'),
  ]);
  return { world, hero, prop };
}
