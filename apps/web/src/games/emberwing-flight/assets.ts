import { loadImageWithRetry } from '@/lib/retry';

export interface EmberwingAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadEmberwingAssets(): Promise<EmberwingAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/emberwing-flight/hero.webp'),
    loadImageWithRetry('/games/emberwing-flight/prop.webp'),
    loadImageWithRetry('/games/emberwing-flight/world.webp'),
  ]);
  return { hero, prop, world };
}
