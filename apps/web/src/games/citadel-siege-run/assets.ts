import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Citadel3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadCitadelAssets(): Promise<Citadel3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/citadel-siege-run/world.webp'),
    loadImageWithRetry('/games/citadel-siege-run/hero.webp'),
    loadImageWithRetry('/games/citadel-siege-run/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
