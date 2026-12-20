import { loadImageWithRetry } from '@/lib/retry';

export interface QilinAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadQilinAssets(): Promise<QilinAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/celestial-qilin-dash/hero.webp'),
    loadImageWithRetry('/games/celestial-qilin-dash/prop.webp'),
    loadImageWithRetry('/games/celestial-qilin-dash/world.webp'),
  ]);
  return { hero, prop, world };
}
