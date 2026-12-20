import { loadImageWithRetry } from '@/lib/retry';

export interface SandstoneAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSandstoneAssets(): Promise<SandstoneAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/sandstone-prince-quest/world.webp'),
    loadImageWithRetry('/games/sandstone-prince-quest/hero.webp'),
    loadImageWithRetry('/games/sandstone-prince-quest/prop.webp'),
  ]);
  return { world, hero, prop };
}
