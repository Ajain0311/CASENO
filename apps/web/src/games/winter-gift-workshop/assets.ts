import { loadImageWithRetry } from '@/lib/retry';

export interface WinterWorkshopAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadWinterWorkshopAssets(): Promise<WinterWorkshopAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/winter-gift-workshop/world.webp'),
    loadImageWithRetry('/games/winter-gift-workshop/hero.webp'),
    loadImageWithRetry('/games/winter-gift-workshop/prop.webp'),
  ]);
  return { world, hero, prop };
}
