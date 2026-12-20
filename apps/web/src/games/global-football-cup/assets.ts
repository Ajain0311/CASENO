import { loadImageWithRetry } from '@/lib/retry';

export interface GlobalFootballAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadGlobalFootballAssets(): Promise<GlobalFootballAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/global-football-cup/world.webp'),
    loadImageWithRetry('/games/global-football-cup/hero.webp'),
    loadImageWithRetry('/games/global-football-cup/prop.webp'),
  ]);
  return { world, hero, prop };
}
