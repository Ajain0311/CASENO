import { loadImageWithRetry } from '@/lib/retry';

export interface OctoAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadOctoAssets(): Promise<OctoAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/eight-armed-reef-rescue/world.webp'),
    loadImageWithRetry('/games/eight-armed-reef-rescue/hero.webp'),
    loadImageWithRetry('/games/eight-armed-reef-rescue/prop.webp'),
  ]);
  return { world, hero, prop };
}
