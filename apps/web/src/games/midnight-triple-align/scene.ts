import * as THREE from 'three';
import type { MidnightObj, MidnightTripleAlignSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Midnight3DAssets } from './assets';

export interface Midnight3DSceneState {
  rigGroup: THREE.Group;
  moon: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  arches: THREE.Mesh[];
  deckTex: THREE.CanvasTexture;
}

function makeMidnightDeckTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#070412'); grad.addColorStop(0.5, '#2e1065'); grad.addColorStop(1, '#070412');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(192, 132, 252, 0.28)';
  g.fillRect(250, 0, 12, 512); g.fillRect(102, 0, 8, 512); g.fillRect(402, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSledRig(): { rigGroup: THREE.Group; moon: THREE.Mesh; auraMesh: THREE.Mesh } {
  const rigGroup = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
  const violetMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.35, metalness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 2.2), violetMat); body.position.y = 0.65; rigGroup.add(body);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.0, 6), silverMat);
  prow.rotation.x = -Math.PI / 2; prow.position.set(0, 0.65, -1.6); rigGroup.add(prow);
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 12), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85 }));
  moon.rotation.x = Math.PI / 2; moon.position.set(0, 1.25, 0); rigGroup.add(moon);
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); rigGroup.add(auraMesh);
  return { rigGroup, moon, auraMesh };
}

function buildMidnightObj(o: MidnightObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'belfry') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.55), new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.45, metalness: 0.65 }));
    w.position.y = 1.05; g.add(w);
  } else if (o.kind === 'chasm') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.32, 0.88), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.85 }));
    m.position.y = 0.2; g.add(m);
  } else if (o.kind === 'scythe') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 }));
    b.position.y = 0.35; g.add(b);
  } else if (o.kind === 'crest') {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.78, metalness: 0.85 }));
    d.position.y = 1.05; g.add(d);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initMidnight3D(ctx: Star3DSceneContext<MidnightTripleAlignSim, Midnight3DAssets>): Midnight3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x070412, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xe9d5ff, 0x2e1065, 1.2));
  const sun = new THREE.DirectionalLight(0xf3e8ff, 1.65); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const deckTex = makeMidnightDeckTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const arches: THREE.Mesh[] = [];
  const aMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const ar = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.25, 8, 24), aMat);
    ar.position.set(0, 2, -i * 18); ctx.scene.add(ar); arches.push(ar);
  }

  const rig = buildSledRig();
  ctx.scene.add(rig.rigGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), arches, deckTex };
}

export function updateMidnight3D(ctx: Star3DSceneContext<MidnightTripleAlignSim, Midnight3DAssets>, state: Midnight3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.deckTex.offset.y -= dz * 0.06;
  state.moon.rotation.z += dtSec * (sim.dashing ? 16 : 6);

  for (const ar of state.arches) { ar.position.z += dz; if (ar.position.z > 14) ar.position.z -= 108; }

  state.rigGroup.position.set(sim.runnerX, sim.runnerY, 0);
  state.rigGroup.rotation.z = THREE.MathUtils.lerp(state.rigGroup.rotation.z, -sim.runnerVx * 0.032, Math.min(1, dtSec * 12));
  state.rigGroup.rotation.x = sim.runnerVy * 0.025;
  state.rigGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.eclipseMs > 0 ? 0xfacc15 : 0xc084fc);
  auraMat.opacity = sim.eclipseMs > 0 ? 0.44 : sim.dashing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.runnerX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.runnerY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.runnerX * 0.32, 1.2 + sim.runnerY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.dashing || sim.eclipseMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildMidnightObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'crest' || o.kind === 'bloodmoon') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawMidnightOverlay(g: CanvasRenderingContext2D, sim: MidnightTripleAlignSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.dashEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(7,4,18,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.eclipseMs > 0 ? '#facc15' : sim.dashing ? '#c084fc' : '#a855f7';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#e9d5ff';
  g.fillText(sim.eclipseMs > 0 ? 'ECLIPSE SURGE!' : sim.dashing ? 'ECLIPSE DASH ACTIVE!' : 'ECLIPSE DASH CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(7,4,18,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c084fc'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#e9d5ff'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
