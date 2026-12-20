import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface SerpentExpAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadSerpentExpAssets(): Promise<SerpentExpAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/serpent-temple-expedition/world.webp'),
    loadImageWithRetry('/games/serpent-temple-expedition/hero.webp'),
    loadImageWithRetry('/games/serpent-temple-expedition/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
