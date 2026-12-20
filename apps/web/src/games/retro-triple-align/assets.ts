import { loadImageWithRetry } from '@/lib/retry';

export interface RetroAlignAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadRetroAlignAssets(): Promise<RetroAlignAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/retro-triple-align/world.webp'),
    loadImageWithRetry('/games/retro-triple-align/hero.webp'),
    loadImageWithRetry('/games/retro-triple-align/prop.webp'),
  ]);
  return { world, hero, prop };
}
