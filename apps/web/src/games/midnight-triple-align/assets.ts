import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Midnight3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadMidnightAssets(): Promise<Midnight3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/midnight-triple-align/world.webp'),
    loadImageWithRetry('/games/midnight-triple-align/hero.webp'),
    loadImageWithRetry('/games/midnight-triple-align/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
