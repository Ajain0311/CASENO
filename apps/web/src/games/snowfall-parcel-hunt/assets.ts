import { loadImageWithRetry } from '@/lib/retry';

export interface SnowfallAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSnowfallAssets(): Promise<SnowfallAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/snowfall-parcel-hunt/world.webp'),
    loadImageWithRetry('/games/snowfall-parcel-hunt/hero.webp'),
    loadImageWithRetry('/games/snowfall-parcel-hunt/prop.webp'),
  ]);
  return { world, hero, prop };
}
