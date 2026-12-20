import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Savanna3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadSavannaAssets(): Promise<Savanna3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/savanna-trail-ride/world.webp'),
    loadImageWithRetry('/games/savanna-trail-ride/hero.webp'),
    loadImageWithRetry('/games/savanna-trail-ride/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
