import { loadImageWithRetry } from '@/lib/retry';

export interface EmberImpAssets {
  hero: HTMLImageElement;
  prop: HTMLImageElement;
  world: HTMLImageElement;
}

export async function loadEmberImpAssets(): Promise<EmberImpAssets> {
  const [hero, prop, world] = await Promise.all([
    loadImageWithRetry('/games/ember-imp-rush/hero.webp'),
    loadImageWithRetry('/games/ember-imp-rush/prop.webp'),
    loadImageWithRetry('/games/ember-imp-rush/world.webp'),
  ]);
  return { hero, prop, world };
}
