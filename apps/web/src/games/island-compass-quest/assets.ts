import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Island3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadIslandAssets(): Promise<Island3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/island-compass-quest/world.webp'),
    loadImageWithRetry('/games/island-compass-quest/hero.webp'),
    loadImageWithRetry('/games/island-compass-quest/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
