import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Diamond3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadDiamondAssets(): Promise<Diamond3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/diamond-vault-clusters/world.webp'),
    loadImageWithRetry('/games/diamond-vault-clusters/hero.webp'),
    loadImageWithRetry('/games/diamond-vault-clusters/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
