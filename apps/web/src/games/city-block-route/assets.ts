import { loadImageWithRetry } from '@/lib/retry';

export interface CityAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCityAssets(): Promise<CityAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/city-block-route/world.webp'),
    loadImageWithRetry('/games/city-block-route/hero.webp'),
    loadImageWithRetry('/games/city-block-route/prop.webp'),
  ]);
  return { world, hero, prop };
}
