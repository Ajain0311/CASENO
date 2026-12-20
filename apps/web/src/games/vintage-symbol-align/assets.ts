import { loadImageWithRetry } from '@/lib/retry';

export interface VintageAlignAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadVintageAlignAssets(): Promise<VintageAlignAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/vintage-symbol-align/world.webp'),
    loadImageWithRetry('/games/vintage-symbol-align/hero.webp'),
    loadImageWithRetry('/games/vintage-symbol-align/prop.webp'),
  ]);
  return { world, hero, prop };
}
