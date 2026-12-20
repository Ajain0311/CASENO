import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Emerald3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadEmeraldAssets(): Promise<Emerald3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/emerald-clover-cache/world.webp'),
    loadImageWithRetry('/games/emerald-clover-cache/hero.webp'),
    loadImageWithRetry('/games/emerald-clover-cache/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
