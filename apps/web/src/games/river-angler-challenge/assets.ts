import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface River3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadRiverAssets(): Promise<River3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/river-angler-challenge/world.webp'),
    loadImageWithRetry('/games/river-angler-challenge/hero.webp'),
    loadImageWithRetry('/games/river-angler-challenge/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
