import { loadImageWithRetry } from '@/lib/retry';

export interface MoonlightAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadMoonlightAssets(): Promise<MoonlightAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/moonlight-bingo-grid/world.webp'),
    loadImageWithRetry('/games/moonlight-bingo-grid/hero.webp'),
    loadImageWithRetry('/games/moonlight-bingo-grid/prop.webp'),
  ]);
  return { world, hero, prop };
}
