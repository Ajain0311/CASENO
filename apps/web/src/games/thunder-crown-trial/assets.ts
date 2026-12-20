import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Thunder3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadThunderAssets(): Promise<Thunder3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/thunder-crown-trial/world.webp'),
    loadImageWithRetry('/games/thunder-crown-trial/hero.webp'),
    loadImageWithRetry('/games/thunder-crown-trial/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
