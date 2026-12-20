import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Tiger3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadTigerAssets(): Promise<Tiger3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/tiger-guardian-trial/world.webp'),
    loadImageWithRetry('/games/tiger-guardian-trial/hero.webp'),
    loadImageWithRetry('/games/tiger-guardian-trial/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
