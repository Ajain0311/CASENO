import { loadImageWithRetry } from '@/lib/retry';

export interface BoneBeatAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadBoneBeatAssets(): Promise<BoneBeatAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/bone-beat-festival/world.webp'),
    loadImageWithRetry('/games/bone-beat-festival/hero.webp'),
    loadImageWithRetry('/games/bone-beat-festival/prop.webp'),
  ]);
  return { world, hero, prop };
}
