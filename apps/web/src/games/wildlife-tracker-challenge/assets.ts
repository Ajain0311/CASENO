import { loadImageWithRetry } from '@/lib/retry';

export interface TrackerAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadTrackerAssets(): Promise<TrackerAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/wildlife-tracker-challenge/world.webp'),
    loadImageWithRetry('/games/wildlife-tracker-challenge/hero.webp'),
    loadImageWithRetry('/games/wildlife-tracker-challenge/prop.webp'),
  ]);
  return { world, hero, prop };
}
