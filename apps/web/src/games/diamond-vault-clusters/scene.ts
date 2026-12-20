import * as THREE from 'three';
import type { DiamondVaultClustersSim, VaultObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Diamond3DAssets } from './assets';

export interface Diamond3DSceneState {
  carGroup: THREE.Group;
  drill: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  ribs: THREE.Mesh[];
  railTex: THREE.CanvasTexture;
}

function makeSapphireRailTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.5, '#1e3a8a'); grad.addColorStop(1, '#0f172a');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(96, 165, 250, 0.28)';
  g.fillRect(250, 0, 12, 512); g.fillRect(102, 0, 8, 512); g.fillRect(402, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRailCarRig(): { carGroup: THREE.Group; drill: THREE.Mesh; auraMesh: THREE.Mesh } {
  const carGroup = new THREE.Group();
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.6 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.56, 2.2), blueMat); body.position.y = 0.62; carGroup.add(body);
  const drill = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 6), silverMat);
  drill.rotation.x = -Math.PI / 2; drill.position.set(0, 0.65, -1.65); carGroup.add(drill);
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.72, 16, 12), new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); carGroup.add(auraMesh);
  return { carGroup, drill, auraMesh };
}

function buildVaultObj(o: VaultObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'quartz') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.55), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.5 }));
    w.position.y = 1.05; g.add(w);
  } else if (o.kind === 'acid') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.32, 0.88), new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85 }));
    m.position.y = 0.2; g.add(m);
  } else if (o.kind === 'laser') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 }));
    b.position.y = 0.35; g.add(b);
  } else if (o.kind === 'diamond') {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.78, metalness: 0.85 }));
    d.position.y = 1.05; g.add(d);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initDiamond3D(ctx: Star3DSceneContext<DiamondVaultClustersSim, Diamond3DAssets>): Diamond3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x050a1a, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xbfdbfe, 0x0f172a, 1.2));
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.65); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const railTex = makeSapphireRailTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 160), new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const ribs: THREE.Mesh[] = [];
  const rMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3, metalness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const rb = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.24, 8, 24), rMat);
    rb.position.set(0, 2, -i * 18); ctx.scene.add(rb); ribs.push(rb);
  }

  const rig = buildRailCarRig();
  ctx.scene.add(rig.carGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), ribs, railTex };
}

export function updateDiamond3D(ctx: Star3DSceneContext<DiamondVaultClustersSim, Diamond3DAssets>, state: Diamond3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.railTex.offset.y -= dz * 0.06;
  state.drill.rotation.z += dtSec * (sim.drilling ? 22 : 7);

  for (const rb of state.ribs) {
    rb.position.z += dz;
    if (rb.position.z > 14) rb.position.z -= 108;
  }

  state.carGroup.position.set(sim.carX, sim.carY, 0);
  state.carGroup.rotation.z = THREE.MathUtils.lerp(state.carGroup.rotation.z, -sim.carVx * 0.032, Math.min(1, dtSec * 12));
  state.carGroup.rotation.x = sim.carVy * 0.025;
  state.carGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.overdriveMs > 0 ? 0xfacc15 : 0x60a5fa);
  auraMat.opacity = sim.overdriveMs > 0 ? 0.44 : sim.drilling ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.carX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.carY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.carX * 0.32, 1.2 + sim.carY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.drilling || sim.overdriveMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildVaultObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'diamond' || o.kind === 'core') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawDiamondOverlay(g: CanvasRenderingContext2D, sim: DiamondVaultClustersSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.drillEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.overdriveMs > 0 ? '#facc15' : sim.drilling ? '#60a5fa' : '#38bdf8';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#bfdbfe';
  g.fillText(sim.overdriveMs > 0 ? 'SONIC OVERDRIVE!' : sim.drilling ? 'SONIC DRILL ACTIVE!' : 'SONIC DRILL CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#60a5fa'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#bfdbfe'; g.textAlign = 'center'; g.fillText('HOP', w - 58, h - 54); g.textAlign = 'left';
  }
}
