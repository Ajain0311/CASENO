import { loadImageWithRetry } from '@/lib/retry';

export interface PiggyAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadPiggyAssets(): Promise<PiggyAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/piggy-vault-puzzle/hero.webp'),
    loadImageWithRetry('/games/piggy-vault-puzzle/prop.webp'),
    loadImageWithRetry('/games/piggy-vault-puzzle/world.webp'),
  ]);
  return { hero, prop, world };
}
