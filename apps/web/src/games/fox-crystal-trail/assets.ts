import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Fox3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadFoxAssets(): Promise<Fox3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/fox-crystal-trail/world.webp'),
    loadImageWithRetry('/games/fox-crystal-trail/hero.webp'),
    loadImageWithRetry('/games/fox-crystal-trail/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
