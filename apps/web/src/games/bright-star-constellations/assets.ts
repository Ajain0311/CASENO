import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Bright3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadBrightAssets(): Promise<Bright3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/bright-star-constellations/world.webp'),
    loadImageWithRetry('/games/bright-star-constellations/hero.webp'),
    loadImageWithRetry('/games/bright-star-constellations/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
