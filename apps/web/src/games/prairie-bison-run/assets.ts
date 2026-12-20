import { loadImageWithRetry } from '@/lib/retry';

export interface BisonAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadBisonAssets(): Promise<BisonAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/prairie-bison-run/hero.webp'),
    loadImageWithRetry('/games/prairie-bison-run/prop.webp'),
    loadImageWithRetry('/games/prairie-bison-run/world.webp'),
  ]);
  return { hero, prop, world };
}
