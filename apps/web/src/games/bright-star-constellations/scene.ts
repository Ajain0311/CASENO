import * as THREE from 'three';
import type { BrightStarConstellationsSim, WarpObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Bright3DAssets } from './assets';

export interface Bright3DSceneState {
  shipGroup: THREE.Group;
  ionBeamL: THREE.Mesh;
  ionBeamR: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  floorTex: THREE.CanvasTexture;
}

function makeWarpFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#090d16'); grad.addColorStop(0.5, '#0c4a6e'); grad.addColorStop(1, '#090d16');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(34, 211, 238, 0.25)';
  for (let i = 0; i < 120; i++) g.fillRect((i * 89) % 512, (i * 53) % 512, 3, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStarfighter(): { shipGroup: THREE.Group; ionBeamL: THREE.Mesh; ionBeamR: THREE.Mesh } {
  const shipGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.65 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.52, 2.4, 6), hullMat);
  body.rotation.x = -Math.PI / 2; shipGroup.add(body);
  const wings = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.9), trimMat);
  wings.position.set(0, 0, 0.25); shipGroup.add(wings);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), glowMat);
  cockpit.position.set(0, 0.22, -0.2); shipGroup.add(cockpit);

  const beamGeo = new THREE.CylinderGeometry(0.08, 0.08, 28, 6); beamGeo.rotateX(Math.PI / 2);
  const ionBeamL = new THREE.Mesh(beamGeo, glowMat); ionBeamL.position.set(-0.9, 0, -14); ionBeamL.visible = false;
  const ionBeamR = new THREE.Mesh(beamGeo, glowMat); ionBeamR.position.set(0.9, 0, -14); ionBeamR.visible = false;
  shipGroup.add(ionBeamL, ionBeamR);
  return { shipGroup, ionBeamL, ionBeamR };
}

function buildWarpObj(o: WarpObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'gate' || o.kind === 'quasar') {
    const col = o.kind === 'quasar' ? 0xfacc15 : 0x38bdf8;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 10, 22), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.65 }));
    g.add(ring);
  } else if (o.kind === 'overdrive') {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xc084fc, emissiveIntensity: 0.8 }));
    g.add(star);
  } else {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0xef4444, emissiveIntensity: 0.25, roughness: 0.85 }));
    g.add(rock);
  }
  g.position.set(o.x, o.y, o.z);
  return g;
}

export function initBright3D(ctx: Star3DSceneContext<BrightStarConstellationsSim, Bright3DAssets>): Bright3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x040914, 0.01);
  ctx.scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x040914, 1.15));
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.4); sun.position.set(10, 20, 12); ctx.scene.add(sun);

  const floorTex = makeWarpFloorTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 160), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const rig = buildStarfighter(); ctx.scene.add(rig.shipGroup);
  ctx.camera.position.set(0, 7.0, 8.6); ctx.camera.lookAt(0, 6.2, -16);
  return { ...rig, objMeshes: new Map(), floorTex };
}

export function updateBright3D(ctx: Star3DSceneContext<BrightStarConstellationsSim, Bright3DAssets>, state: Bright3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.floorTex.offset.y -= dz * 0.08;
  state.ionBeamL.visible = sim.ionFxMs > 0;
  state.ionBeamR.visible = sim.ionFxMs > 0;

  state.shipGroup.position.set(sim.shipX, sim.shipY, 0);
  state.shipGroup.rotation.z = THREE.MathUtils.lerp(state.shipGroup.rotation.z, -sim.vx * 0.042, Math.min(1, dtSec * 12));
  state.shipGroup.rotation.x = THREE.MathUtils.lerp(state.shipGroup.rotation.x, sim.vy * 0.036, Math.min(1, dtSec * 10));
  state.shipGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.shipX * 0.55, Math.min(1, dtSec * 7));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, sim.shipY + 1.0, Math.min(1, dtSec * 7));
  ctx.camera.lookAt(sim.shipX * 0.3, sim.shipY, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.overdriveMs > 0 ? 68 : 56 + (sim.speed - 24) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.items) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildWarpObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, o.y, o.z);
    if (o.kind === 'overdrive' || o.kind === 'asteroid') m.rotation.y = nowSec * 2.5;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawBrightOverlay(g: CanvasRenderingContext2D, sim: BrightStarConstellationsSim, w: number, h: number, isTouch: boolean): void {
  const ready = sim.ionCdMs <= 0, frac = ready ? 1 : 1 - sim.ionCdMs / 1300;
  const bx = 20, by = h - 34, barW = Math.min(200, w * 0.32);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.overdriveMs > 0 ? '#c084fc' : ready ? '#22d3ee' : '#64748b';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#a5f3fc';
  g.fillText(sim.overdriveMs > 0 ? 'STARLIGHT OVERDRIVE!' : ready ? 'ION CANNON READY (CLICK/SPACE)' : 'CHARGING ION CANNON...', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ready ? '#22d3ee' : '#64748b'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#e0f2fe'; g.textAlign = 'center'; g.fillText('ION', w - 58, h - 54); g.textAlign = 'left';
  }
}
