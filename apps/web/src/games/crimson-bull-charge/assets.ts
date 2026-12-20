import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Bull3DAssets {
  worldImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadBullAssets(): Promise<Bull3DAssets> {
  const worldImg = await loadImageWithRetry('/games/crimson-bull-charge/world.webp');
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, worldTexture };
}
