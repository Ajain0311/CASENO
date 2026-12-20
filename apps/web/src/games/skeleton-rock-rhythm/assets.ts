import { loadImageWithRetry } from '@/lib/retry';

export interface SkeletonRockAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSkeletonRockAssets(): Promise<SkeletonRockAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/skeleton-rock-rhythm/world.webp'),
    loadImageWithRetry('/games/skeleton-rock-rhythm/hero.webp'),
    loadImageWithRetry('/games/skeleton-rock-rhythm/prop.webp'),
  ]);
  return { world, hero, prop };
}
