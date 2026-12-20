import { loadImageWithRetry } from '@/lib/retry';

export interface HauntedAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadHauntedAssets(): Promise<HauntedAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/haunted-relic-search/world.webp'),
    loadImageWithRetry('/games/haunted-relic-search/hero.webp'),
    loadImageWithRetry('/games/haunted-relic-search/prop.webp'),
  ]);
  return { world, hero, prop };
}
