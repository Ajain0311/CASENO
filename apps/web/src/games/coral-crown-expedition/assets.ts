import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Coral3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadCoralAssets(): Promise<Coral3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/coral-crown-expedition/world.webp'),
    loadImageWithRetry('/games/coral-crown-expedition/hero.webp'),
    loadImageWithRetry('/games/coral-crown-expedition/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
