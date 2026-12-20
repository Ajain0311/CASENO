import { loadImageWithRetry } from '@/lib/retry';

export interface FestivalBeatAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadFestivalBeatAssets(): Promise<FestivalBeatAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/festival-beat-party/world.webp'),
    loadImageWithRetry('/games/festival-beat-party/hero.webp'),
    loadImageWithRetry('/games/festival-beat-party/prop.webp'),
  ]);
  return { world, hero, prop };
}
