import * as THREE from 'three';
import type { FoxCrystalTrailSim, FoxObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Fox3DAssets } from './assets';

export interface Fox3DSceneState {
  foxGroup: THREE.Group;
  tail: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  pines: THREE.Group[];
  trailTex: THREE.CanvasTexture;
}

function makeForestTrailTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#431407'); grad.addColorStop(0.5, '#7c2d12'); grad.addColorStop(1, '#431407');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(251, 146, 60, 0.22)';
  g.fillRect(252, 0, 8, 512);
  g.fillStyle = 'rgba(56, 189, 248, 0.16)';
  g.fillRect(96, 0, 6, 512); g.fillRect(410, 0, 6, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFoxRig(): { foxGroup: THREE.Group; tail: THREE.Mesh; auraMesh: THREE.Mesh } {
  const foxGroup = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.12 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.85), furMat);
  body.position.y = 0.65; foxGroup.add(body);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.65), creamMat);
  chest.position.set(0, 0.56, -0.78); foxGroup.add(chest);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 5), furMat);
  head.rotation.x = -Math.PI / 2; head.position.set(0, 0.98, -1.25); foxGroup.add(head);
  for (const sx of [-0.26, 0.26]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 4), furMat);
    ear.position.set(sx, 1.42, -0.92); foxGroup.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), eyeMat);
    eye.position.set(sx * 0.75, 1.06, -1.35); foxGroup.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.35, 7), creamMat);
  tail.rotation.x = Math.PI * 0.36; tail.position.set(0, 0.92, 1.28); foxGroup.add(tail);

  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0, wireframe: true }),
  );
  auraMesh.position.set(0, 0.85, -0.2); foxGroup.add(auraMesh);
  return { foxGroup, tail, auraMesh };
}

function buildFoxObj(o: FoxObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'briar') {
    const wall = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.7 }));
    wall.scale.set(o.width * 0.5, 1.15, 0.65); wall.position.y = 1.0; g.add(wall);
  } else if (o.kind === 'log') {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, o.width, 12), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
    log.rotation.z = Math.PI / 2; log.position.y = 0.42; g.add(log);
  } else if (o.kind === 'thorn') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x881337, emissiveIntensity: 0.55 });
    for (let sx = -o.width * 0.35; sx <= o.width * 0.36; sx += 0.65) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 5), mat);
      sp.position.set(sx, 0.48, 0); g.add(sp);
    }
  } else if (o.kind === 'crystal') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.7, metalness: 0.45 }));
    gem.position.y = 1.05; g.add(gem);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initFox3D(ctx: Star3DSceneContext<FoxCrystalTrailSim, Fox3DAssets>): Fox3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x2a1205, 0.012);
  ctx.scene.add(new THREE.HemisphereLight(0xfed7aa, 0x2a1205, 1.15));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.6); sun.position.set(14, 26, 12); ctx.scene.add(sun);

  const trailTex = makeForestTrailTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 160), new THREE.MeshStandardMaterial({ map: trailTex, roughness: 0.86 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const pines: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.75 });
  for (let i = 0; i < 12; i++) {
    const pg = new THREE.Group();
    const side = i % 2 === 0 ? -9.5 : 9.5;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 4.5, 6), trunkMat); t.position.y = 2.25; pg.add(t);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.4, 7), leafMat); crown.position.y = 5.6; pg.add(crown);
    pg.position.set(side, 0, -Math.floor(i / 2) * 18);
    ctx.scene.add(pg); pines.push(pg);
  }

  const rig = buildFoxRig();
  ctx.scene.add(rig.foxGroup);
  ctx.camera.position.set(0, 4.8, 8.2);
  ctx.camera.lookAt(0, 1.1, -16);
  return { ...rig, objMeshes: new Map(), pines, trailTex };
}

export function updateFox3D(ctx: Star3DSceneContext<FoxCrystalTrailSim, Fox3DAssets>, state: Fox3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.trailTex.offset.y -= dz * 0.06;
  state.tail.rotation.y = Math.sin(nowSec * 14) * 0.35;

  for (const p of state.pines) {
    p.position.z += dz;
    if (p.position.z > 14) p.position.z -= 108;
  }

  state.foxGroup.position.set(sim.foxX, sim.foxY + Math.abs(Math.sin(nowSec * 14)) * 0.14, 0);
  state.foxGroup.rotation.z = THREE.MathUtils.lerp(state.foxGroup.rotation.z, -sim.foxVx * 0.032, Math.min(1, dtSec * 12));
  state.foxGroup.rotation.x = sim.foxVy * 0.025;
  state.foxGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.foxfireMs > 0 ? 0x38bdf8 : 0xfb923c);
  auraMat.opacity = sim.foxfireMs > 0 ? 0.44 : sim.dashing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.foxX * 0.54, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 4.8 + sim.foxY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.foxX * 0.32, 1.1 + sim.foxY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.dashing || sim.foxfireMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildFoxObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'crystal' || o.kind === 'orb') m.rotation.y = nowSec * 3.2;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawFoxOverlay(g: CanvasRenderingContext2D, sim: FoxCrystalTrailSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.dashEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.foxfireMs > 0 ? '#38bdf8' : sim.dashing ? '#fb923c' : '#a855f7';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fed7aa';
  g.fillText(sim.foxfireMs > 0 ? 'FOXFIRE SURGE!' : sim.dashing ? 'BRIAR SMASH!' : 'FOXFIRE CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fb923c'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fed7aa'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
