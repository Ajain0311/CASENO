import { loadImageWithRetry } from '@/lib/retry';

export interface BalanceDragonAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadBalanceDragonAssets(): Promise<BalanceDragonAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/balance-dragon-rhythm/world.webp'),
    loadImageWithRetry('/games/balance-dragon-rhythm/hero.webp'),
    loadImageWithRetry('/games/balance-dragon-rhythm/prop.webp'),
  ]);
  return { world, hero, prop };
}
