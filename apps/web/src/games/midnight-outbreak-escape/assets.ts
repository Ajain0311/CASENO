import { loadImageWithRetry } from '@/lib/retry';

export interface OutbreakAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadOutbreakAssets(): Promise<OutbreakAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/midnight-outbreak-escape/world.webp'),
    loadImageWithRetry('/games/midnight-outbreak-escape/hero.webp'),
    loadImageWithRetry('/games/midnight-outbreak-escape/prop.webp'),
  ]);
  return { world, hero, prop };
}
