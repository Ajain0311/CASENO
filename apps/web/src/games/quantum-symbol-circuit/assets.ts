import * as THREE from 'three';
import { loadImageWithRetry } from '@/lib/retry';

export interface Quantum3DAssets {
  worldImg: HTMLImageElement;
  heroImg: HTMLImageElement;
  propImg: HTMLImageElement;
  worldTexture: THREE.Texture;
}

export async function loadQuantumAssets(): Promise<Quantum3DAssets> {
  const [worldImg, heroImg, propImg] = await Promise.all([
    loadImageWithRetry('/games/quantum-symbol-circuit/world.webp'),
    loadImageWithRetry('/games/quantum-symbol-circuit/hero.webp'),
    loadImageWithRetry('/games/quantum-symbol-circuit/prop.webp'),
  ]);
  const worldTexture = new THREE.Texture(worldImg);
  worldTexture.colorSpace = THREE.SRGBColorSpace;
  worldTexture.needsUpdate = true;
  return { worldImg, heroImg, propImg, worldTexture };
}
