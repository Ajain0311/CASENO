import * as THREE from 'three';
import type { GoldenWyrmQuestSim, WyrmObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Wyrm3DAssets } from './assets';

export interface Wyrm3DSceneState {
  wyrmGroup: THREE.Group;
  wings: THREE.Mesh[];
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  arches: THREE.Mesh[];
  caveTex: THREE.CanvasTexture;
}

function makeVolcanoCaveTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#431407'); grad.addColorStop(0.5, '#7c2d12'); grad.addColorStop(1, '#431407');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(251, 146, 60, 0.25)';
  g.fillRect(250, 0, 12, 512); g.fillRect(104, 0, 8, 512); g.fillRect(400, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWyrmRig(): { wyrmGroup: THREE.Group; wings: THREE.Mesh[]; auraMesh: THREE.Mesh } {
  const wyrmGroup = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 });
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.2), scaleMat); body.position.y = 0.72; wyrmGroup.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.1, 5), flameMat);
  head.rotation.x = -Math.PI / 2; head.position.set(0, 0.95, -1.6); wyrmGroup.add(head);
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1.25, 1.25]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 1.0), flameMat);
    w.position.set(sx, 0.95, -0.1); wyrmGroup.add(w); wings.push(w);
  }
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); wyrmGroup.add(auraMesh);
  return { wyrmGroup, wings, auraMesh };
}

function buildWyrmObj(o: WyrmObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'obsidian') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.55), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }));
    w.position.y = 1.05; g.add(w);
  } else if (o.kind === 'stalag') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.55 });
    for (let sx = -o.width * 0.3; sx <= o.width * 0.31; sx += 0.65) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.1, 5), mat); sp.position.set(sx, 0.55, 0); g.add(sp);
    }
  } else if (o.kind === 'lava') {
    const l = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.3, 0.85), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.9 }));
    l.position.y = 0.2; g.add(l);
  } else if (o.kind === 'hoard') {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.78, metalness: 0.8 }));
    c.position.y = 1.05; g.add(c);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initWyrm3D(ctx: Star3DSceneContext<GoldenWyrmQuestSim, Wyrm3DAssets>): Wyrm3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x1f0a04, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xfed7aa, 0x431407, 1.2));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.65); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const caveTex = makeVolcanoCaveTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: caveTex, roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const arches: THREE.Mesh[] = [];
  const aMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.65 });
  for (let i = 0; i < 6; i++) {
    const ar = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.28, 8, 24), aMat);
    ar.position.set(0, 2, -i * 18); ctx.scene.add(ar); arches.push(ar);
  }

  const rig = buildWyrmRig();
  ctx.scene.add(rig.wyrmGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), arches, caveTex };
}

export function updateWyrm3D(ctx: Star3DSceneContext<GoldenWyrmQuestSim, Wyrm3DAssets>, state: Wyrm3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.caveTex.offset.y -= dz * 0.06;
  state.wings[0]!.rotation.z = Math.sin(nowSec * 12) * 0.26;
  state.wings[1]!.rotation.z = -Math.sin(nowSec * 12) * 0.26;

  for (const ar of state.arches) {
    ar.position.z += dz;
    if (ar.position.z > 14) ar.position.z -= 108;
  }

  state.wyrmGroup.position.set(sim.wyrmX, sim.wyrmY, 0);
  state.wyrmGroup.rotation.z = THREE.MathUtils.lerp(state.wyrmGroup.rotation.z, -sim.wyrmVx * 0.032, Math.min(1, dtSec * 12));
  state.wyrmGroup.rotation.x = sim.wyrmVy * 0.025;
  state.wyrmGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.feverMs > 0 ? 0x38bdf8 : 0xfb923c);
  auraMat.opacity = sim.feverMs > 0 ? 0.44 : sim.breathing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.wyrmX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.wyrmY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.wyrmX * 0.32, 1.2 + sim.wyrmY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.breathing || sim.feverMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildWyrmObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'hoard' || o.kind === 'crown') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawWyrmOverlay(g: CanvasRenderingContext2D, sim: GoldenWyrmQuestSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.breathEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.feverMs > 0 ? '#38bdf8' : sim.breathing ? '#fb923c' : '#facc15';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fed7aa';
  g.fillText(sim.feverMs > 0 ? 'WYRMFEVER SURGE!' : sim.breathing ? 'WYRMFIRE ACTIVE!' : 'WYRMFIRE CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fb923c'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fed7aa'; g.textAlign = 'center'; g.fillText('SOAR', w - 58, h - 54); g.textAlign = 'left';
  }
}
