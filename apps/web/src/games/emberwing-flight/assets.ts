import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Wing3DAssets {
  worldImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadWingAssets(): Promise<Wing3DAssets> {
  const worldImg = await loadImageWithRetry('/games/emberwing-flight/world.webp');
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, worldTexture };
}
