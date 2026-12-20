import { loadImageWithRetry } from '@/lib/retry';

export interface NightCitadelAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadNightCitadelAssets(): Promise<NightCitadelAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/night-citadel-maze/world.webp'),
    loadImageWithRetry('/games/night-citadel-maze/hero.webp'),
    loadImageWithRetry('/games/night-citadel-maze/prop.webp'),
  ]);
  return { world, hero, prop };
}
