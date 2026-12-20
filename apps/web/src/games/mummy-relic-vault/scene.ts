import * as THREE from 'three';
import type { MummyRelicVaultSim, TombObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Mummy3DAssets } from './assets';

export interface Mummy3DSceneState {
  chariotGroup: THREE.Group;
  wheels: THREE.Mesh[];
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  pillars: THREE.Mesh[];
  sandTex: THREE.CanvasTexture;
}

function makeTombFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#451a03'); grad.addColorStop(0.5, '#b45309'); grad.addColorStop(1, '#451a03');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(250, 204, 21, 0.25)';
  g.fillRect(250, 0, 12, 512); g.fillRect(102, 0, 8, 512); g.fillRect(402, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPharaohRig(): { chariotGroup: THREE.Group; wheels: THREE.Mesh[]; auraMesh: THREE.Mesh } {
  const chariotGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.85 });
  const lapisMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.4 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, 2.0), lapisMat); body.position.y = 0.7; chariotGroup.add(body);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.0, 4), goldMat);
  prow.rotation.x = -Math.PI / 2; prow.position.set(0, 0.72, -1.5); chariotGroup.add(prow);
  const wheels: THREE.Mesh[] = [];
  for (const sx of [-0.92, 0.92]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 12), wheelMat);
    w.rotation.z = Math.PI / 2; w.position.set(sx, 0.55, 0.2); chariotGroup.add(w); wheels.push(w);
  }
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); chariotGroup.add(auraMesh);
  return { chariotGroup, wheels, auraMesh };
}

function buildTombObj(o: TombObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'tomb') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.65), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
    w.position.y = 1.05; g.add(w);
  } else if (o.kind === 'brazier') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.5, 1.0, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.8 }));
    b.position.y = 0.5; g.add(b);
  } else if (o.kind === 'pit') {
    const p = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.3, 0.85), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.7 }));
    p.position.y = 0.2; g.add(p);
  } else if (o.kind === 'ankh') {
    const k = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.78, metalness: 0.85 }));
    k.position.y = 1.05; g.add(k);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initMummy3D(ctx: Star3DSceneContext<MummyRelicVaultSim, Mummy3DAssets>): Mummy3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x140802, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x451a03, 1.2));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.6); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const sandTex = makeTombFloorTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.72 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const pillars: THREE.Mesh[] = [];
  const pMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 7.5, 6), pMat);
    p.position.set(i % 2 === 0 ? -9.5 : 9.5, 3.75, -Math.floor(i / 2) * 18);
    ctx.scene.add(p); pillars.push(p);
  }

  const rig = buildPharaohRig();
  ctx.scene.add(rig.chariotGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), pillars, sandTex };
}

export function updateMummy3D(ctx: Star3DSceneContext<MummyRelicVaultSim, Mummy3DAssets>, state: Mummy3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.sandTex.offset.y -= dz * 0.06;
  for (const w of state.wheels) w.rotation.x -= dz * 0.65;

  for (const p of state.pillars) { p.position.z += dz; if (p.position.z > 14) p.position.z -= 108; }

  state.chariotGroup.position.set(sim.chariotX, sim.chariotY, 0);
  state.chariotGroup.rotation.z = THREE.MathUtils.lerp(state.chariotGroup.rotation.z, -sim.chariotVx * 0.032, Math.min(1, dtSec * 12));
  state.chariotGroup.rotation.x = sim.chariotVy * 0.025;
  state.chariotGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.solarMs > 0 ? 0x38bdf8 : 0xfacc15);
  auraMat.opacity = sim.solarMs > 0 ? 0.44 : sim.ramming ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.chariotX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.chariotY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.chariotX * 0.32, 1.2 + sim.chariotY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.ramming || sim.solarMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildTombObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'ankh' || o.kind === 'horus') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawMummyOverlay(g: CanvasRenderingContext2D, sim: MummyRelicVaultSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.ramEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.solarMs > 0 ? '#38bdf8' : sim.ramming ? '#facc15' : '#ea580c';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fde68a';
  g.fillText(sim.solarMs > 0 ? 'EYE OF HORUS!' : sim.ramming ? 'ANKH RAM ACTIVE!' : 'ANKH RAM CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fef08a'; g.textAlign = 'center'; g.fillText('VAULT', w - 58, h - 54); g.textAlign = 'left';
  }
}
