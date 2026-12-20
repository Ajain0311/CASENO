import { loadImageWithRetry } from '@/lib/retry';

export interface MoltenAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadMoltenAssets(): Promise<MoltenAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/molten-triple-align/world.webp'),
    loadImageWithRetry('/games/molten-triple-align/hero.webp'),
    loadImageWithRetry('/games/molten-triple-align/prop.webp'),
  ]);
  return { world, hero, prop };
}
