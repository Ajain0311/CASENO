import { loadImageWithRetry } from '@/lib/retry';

export interface DesertAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadDesertAssets(): Promise<DesertAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/desert-lantern-quest/world.webp'),
    loadImageWithRetry('/games/desert-lantern-quest/hero.webp'),
    loadImageWithRetry('/games/desert-lantern-quest/prop.webp'),
  ]);
  return { world, hero, prop };
}
