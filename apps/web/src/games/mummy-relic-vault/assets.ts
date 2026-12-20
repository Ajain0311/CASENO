import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Mummy3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadMummyAssets(): Promise<Mummy3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/mummy-relic-vault/world.webp'),
    loadImageWithRetry('/games/mummy-relic-vault/hero.webp'),
    loadImageWithRetry('/games/mummy-relic-vault/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
