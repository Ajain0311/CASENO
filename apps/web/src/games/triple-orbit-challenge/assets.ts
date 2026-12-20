import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Astro3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadAstroAssets(): Promise<Astro3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/triple-orbit-challenge/world.webp'),
    loadImageWithRetry('/games/triple-orbit-challenge/hero.webp'),
    loadImageWithRetry('/games/triple-orbit-challenge/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
