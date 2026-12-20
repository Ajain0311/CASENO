import { loadImageWithRetry } from '@/lib/retry';

export interface LeopardAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadLeopardAssets(): Promise<LeopardAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/leopard-relic-hunt/hero.webp'),
    loadImageWithRetry('/games/leopard-relic-hunt/prop.webp'),
    loadImageWithRetry('/games/leopard-relic-hunt/world.webp'),
  ]);
  return { hero, prop, world };
}
