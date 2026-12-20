import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Shark3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadSharkAssets(): Promise<Shark3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/ancient-shark-chase/world.webp'),
    loadImageWithRetry('/games/ancient-shark-chase/hero.webp'),
    loadImageWithRetry('/games/ancient-shark-chase/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
