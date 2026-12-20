import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Crown3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadCrownAssets(): Promise<Crown3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/crown-jewel-cache/world.webp'),
    loadImageWithRetry('/games/crown-jewel-cache/hero.webp'),
    loadImageWithRetry('/games/crown-jewel-cache/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
