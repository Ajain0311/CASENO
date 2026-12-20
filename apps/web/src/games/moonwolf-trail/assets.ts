import { loadImageWithRetry } from '@/lib/retry';

export interface MoonwolfAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadMoonwolfAssets(): Promise<MoonwolfAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/moonwolf-trail/hero.webp'),
    loadImageWithRetry('/games/moonwolf-trail/prop.webp'),
    loadImageWithRetry('/games/moonwolf-trail/world.webp'),
  ]);
  return { hero, prop, world };
}
