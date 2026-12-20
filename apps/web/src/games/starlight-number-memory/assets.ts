import { loadImageWithRetry } from '@/lib/retry';

export interface BladeAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadBladeAssets(): Promise<BladeAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/starlight-number-memory/world.webp'),
    loadImageWithRetry('/games/starlight-number-memory/hero.webp'),
    loadImageWithRetry('/games/starlight-number-memory/prop.webp'),
  ]);
  return { world, hero, prop };
}
