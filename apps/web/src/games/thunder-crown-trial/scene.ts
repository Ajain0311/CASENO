import * as THREE from 'three';
import type { ThunderCrownTrialSim, ThunderObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Thunder3DAssets } from './assets';

export interface Thunder3DSceneState {
  rigGroup: THREE.Group;
  crown: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  arches: THREE.Mesh[];
  deckTex: THREE.CanvasTexture;
}

function makeStormDeckTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#050918'); grad.addColorStop(0.5, '#1e3a8a'); grad.addColorStop(1, '#050918');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(56, 189, 248, 0.28)';
  g.fillRect(250, 0, 12, 512); g.fillRect(102, 0, 8, 512); g.fillRect(402, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStormRig(): { rigGroup: THREE.Group; crown: THREE.Mesh; auraMesh: THREE.Mesh } {
  const rigGroup = new THREE.Group();
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.85 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.2), navyMat); body.position.y = 0.65; rigGroup.add(body);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.0, 6), skyMat);
  prow.rotation.x = -Math.PI / 2; prow.position.set(0, 0.65, -1.6); rigGroup.add(prow);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85 }));
  crown.rotation.x = Math.PI / 2; crown.position.set(0, 1.25, 0); rigGroup.add(crown);
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); rigGroup.add(auraMesh);
  return { rigGroup, crown, auraMesh };
}

function buildThunderObj(o: ThunderObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'pillar') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.55), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.65 }));
    w.position.y = 1.05; g.add(w);
  } else if (o.kind === 'trench') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.32, 0.88), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 }));
    m.position.y = 0.2; g.add(m);
  } else if (o.kind === 'arc') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.9 }));
    b.position.y = 0.35; g.add(b);
  } else if (o.kind === 'bolt') {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.78, metalness: 0.85 }));
    d.position.y = 1.05; g.add(d);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initThunder3D(ctx: Star3DSceneContext<ThunderCrownTrialSim, Thunder3DAssets>): Thunder3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x050918, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xbae6fd, 0x1e3a8a, 1.2));
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.65); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const deckTex = makeStormDeckTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const arches: THREE.Mesh[] = [];
  const aMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const ar = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.25, 8, 24), aMat);
    ar.position.set(0, 2, -i * 18); ctx.scene.add(ar); arches.push(ar);
  }

  const rig = buildStormRig();
  ctx.scene.add(rig.rigGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), arches, deckTex };
}

export function updateThunder3D(ctx: Star3DSceneContext<ThunderCrownTrialSim, Thunder3DAssets>, state: Thunder3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.deckTex.offset.y -= dz * 0.06;
  state.crown.rotation.z += dtSec * (sim.dashing ? 16 : 6);

  for (const ar of state.arches) { ar.position.z += dz; if (ar.position.z > 14) ar.position.z -= 108; }

  state.rigGroup.position.set(sim.runnerX, sim.runnerY, 0);
  state.rigGroup.rotation.z = THREE.MathUtils.lerp(state.rigGroup.rotation.z, -sim.runnerVx * 0.032, Math.min(1, dtSec * 12));
  state.rigGroup.rotation.x = sim.runnerVy * 0.025;
  state.rigGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.feverMs > 0 ? 0xfacc15 : 0x38bdf8);
  auraMat.opacity = sim.feverMs > 0 ? 0.44 : sim.dashing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.runnerX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.runnerY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.runnerX * 0.32, 1.2 + sim.runnerY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.dashing || sim.feverMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildThunderObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'bolt' || o.kind === 'crown') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawThunderOverlay(g: CanvasRenderingContext2D, sim: ThunderCrownTrialSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.dashEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(5,9,24,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.feverMs > 0 ? '#facc15' : sim.dashing ? '#38bdf8' : '#0ea5e9';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#bae6fd';
  g.fillText(sim.feverMs > 0 ? 'THUNDER FEVER!' : sim.dashing ? 'LIGHTNING DASH!' : 'LIGHTNING DASH CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(5,9,24,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#38bdf8'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#bae6fd'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
