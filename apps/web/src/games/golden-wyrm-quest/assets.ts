import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Wyrm3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadWyrm3DAssets(): Promise<Wyrm3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/golden-wyrm-quest/world.webp'),
    loadImageWithRetry('/games/golden-wyrm-quest/hero.webp'),
    loadImageWithRetry('/games/golden-wyrm-quest/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
