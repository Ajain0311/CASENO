import { loadImageWithRetry } from '@/lib/retry';

export interface JewelGalleryAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadJewelGalleryAssets(): Promise<JewelGalleryAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/jewel-cluster-gallery/world.webp'),
    loadImageWithRetry('/games/jewel-cluster-gallery/hero.webp'),
    loadImageWithRetry('/games/jewel-cluster-gallery/prop.webp'),
  ]);
  return { world, hero, prop };
}
