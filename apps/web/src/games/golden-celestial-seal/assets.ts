import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface GoldenSeal3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadGoldenSealAssets(): Promise<GoldenSeal3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/golden-celestial-seal/world.webp'),
    loadImageWithRetry('/games/golden-celestial-seal/hero.webp'),
    loadImageWithRetry('/games/golden-celestial-seal/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
