import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Qilin3DAssets {
  worldImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadQilinAssets(): Promise<Qilin3DAssets> {
  const worldImg = await loadImageWithRetry('/games/celestial-qilin-dash/world.webp');
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, worldTexture };
}
