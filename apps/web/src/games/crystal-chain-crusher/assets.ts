import { loadImageWithRetry } from '@/lib/retry';

export interface CrystalCrusherAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadCrystalCrusherAssets(): Promise<CrystalCrusherAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/crystal-chain-crusher/world.webp'),
    loadImageWithRetry('/games/crystal-chain-crusher/hero.webp'),
    loadImageWithRetry('/games/crystal-chain-crusher/prop.webp'),
  ]);
  return { world, hero, prop };
}
