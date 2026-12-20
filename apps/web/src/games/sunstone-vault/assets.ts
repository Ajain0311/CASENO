import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Sunstone3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadSunstoneAssets(): Promise<Sunstone3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/sunstone-vault/world.webp'),
    loadImageWithRetry('/games/sunstone-vault/hero.webp'),
    loadImageWithRetry('/games/sunstone-vault/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
