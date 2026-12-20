import { loadImageWithRetry } from '@/lib/retry';

export interface SolarFirebirdAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSolarFirebirdAssets(): Promise<SolarFirebirdAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/solar-firebird-realm/world.webp'),
    loadImageWithRetry('/games/solar-firebird-realm/hero.webp'),
    loadImageWithRetry('/games/solar-firebird-realm/prop.webp'),
  ]);
  return { world, hero, prop };
}
