import { loadImageWithRetry } from '@/lib/retry';

export interface OrchardAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadOrchardAssets(): Promise<OrchardAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/orchard-cluster-party/world.webp'),
    loadImageWithRetry('/games/orchard-cluster-party/hero.webp'),
    loadImageWithRetry('/games/orchard-cluster-party/prop.webp'),
  ]);
  return { world, hero, prop };
}
