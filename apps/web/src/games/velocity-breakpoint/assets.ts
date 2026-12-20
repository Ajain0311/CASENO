import { loadImageWithRetry } from '@/lib/retry';

export interface VelocityAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadVelocityAssets(): Promise<VelocityAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/velocity-breakpoint/world.webp'),
    loadImageWithRetry('/games/velocity-breakpoint/hero.webp'),
    loadImageWithRetry('/games/velocity-breakpoint/prop.webp'),
  ]);
  return { world, hero, prop };
}
