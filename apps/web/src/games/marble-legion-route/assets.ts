import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Marble3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadMarbleAssets(): Promise<Marble3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/marble-legion-route/world.webp'),
    loadImageWithRetry('/games/marble-legion-route/hero.webp'),
    loadImageWithRetry('/games/marble-legion-route/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
