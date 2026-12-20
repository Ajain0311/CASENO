import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Feather3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadFeatherAssets(): Promise<Feather3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/feather-frenzy/world.webp'),
    loadImageWithRetry('/games/feather-frenzy/hero.webp'),
    loadImageWithRetry('/games/feather-frenzy/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
