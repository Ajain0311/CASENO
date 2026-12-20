import { loadImageWithRetry } from '@/lib/retry';

export interface BisonStampAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadBisonStampAssets(): Promise<BisonStampAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/bison-triple-stamp/world.webp'),
    loadImageWithRetry('/games/bison-triple-stamp/hero.webp'),
    loadImageWithRetry('/games/bison-triple-stamp/prop.webp'),
  ]);
  return { world, hero, prop };
}
