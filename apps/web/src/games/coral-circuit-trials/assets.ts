import { loadImageWithRetry } from '@/lib/retry';

export interface CoralCircuitAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCoralCircuitAssets(): Promise<CoralCircuitAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/coral-circuit-trials/world.webp'),
    loadImageWithRetry('/games/coral-circuit-trials/hero.webp'),
    loadImageWithRetry('/games/coral-circuit-trials/prop.webp'),
  ]);
  return { world, hero, prop };
}
