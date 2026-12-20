import * as THREE from 'three';
import type { CloverObj, EmeraldCloverCacheSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Emerald3DAssets } from './assets';

export interface Emerald3DSceneState {
  stagGroup: THREE.Group;
  antlers: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  oaks: THREE.Group[];
  gladeTex: THREE.CanvasTexture;
}

function makeGladeTrackTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#022c22'); grad.addColorStop(0.5, '#065f46'); grad.addColorStop(1, '#022c22');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(52, 211, 153, 0.28)';
  g.fillRect(250, 0, 12, 512); g.fillRect(102, 0, 8, 512); g.fillRect(402, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStagRig(): { stagGroup: THREE.Group; antlers: THREE.Mesh; auraMesh: THREE.Mesh } {
  const stagGroup = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.72, 1.9), bodyMat); body.position.y = 0.68; stagGroup.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 5), goldMat);
  head.rotation.x = -Math.PI / 2; head.position.set(0, 1.05, -1.25); stagGroup.add(head);
  const antlers = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 8, 12), goldMat);
  antlers.position.set(0, 1.45, -1.0); stagGroup.add(antlers);
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.7, 16, 12), new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); stagGroup.add(auraMesh);
  return { stagGroup, antlers, auraMesh };
}

function buildCloverObj(o: CloverObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'rune') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.0, 0.52), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 }));
    w.position.y = 1.0; g.add(w);
  } else if (o.kind === 'thorn') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x881337, emissiveIntensity: 0.55 });
    for (let sx = -o.width * 0.35; sx <= o.width * 0.36; sx += 0.65) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 5), mat); sp.position.set(sx, 0.48, 0); g.add(sp);
    }
  } else if (o.kind === 'ring') {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.2, 8, 18), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x991b1b, emissiveIntensity: 0.65 }));
    r.rotation.x = Math.PI / 2; r.position.y = 0.25; g.add(r);
  } else if (o.kind === 'clover') {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.78, metalness: 0.4 }));
    d.position.y = 1.05; g.add(d);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initEmerald3D(ctx: Star3DSceneContext<EmeraldCloverCacheSim, Emerald3DAssets>): Emerald3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x02150e, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xa7f3d0, 0x022c22, 1.2));
  const sun = new THREE.DirectionalLight(0xecfdf5, 1.6); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const gladeTex = makeGladeTrackTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: gladeTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const oaks: THREE.Group[] = [];
  const tMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const lMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 });
  for (let i = 0; i < 12; i++) {
    const og = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 4.2, 6), tMat); tr.position.y = 2.1; og.add(tr);
    const cr = new THREE.Mesh(new THREE.ConeGeometry(2.5, 5.2, 7), lMat); cr.position.y = 5.4; og.add(cr);
    og.position.set(i % 2 === 0 ? -9.5 : 9.5, 0, -Math.floor(i / 2) * 18);
    ctx.scene.add(og); oaks.push(og);
  }

  const rig = buildStagRig();
  ctx.scene.add(rig.stagGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), oaks, gladeTex };
}

export function updateEmerald3D(ctx: Star3DSceneContext<EmeraldCloverCacheSim, Emerald3DAssets>, state: Emerald3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.gladeTex.offset.y -= dz * 0.06;
  state.antlers.rotation.y = Math.sin(nowSec * 6) * 0.12;

  for (const og of state.oaks) { og.position.z += dz; if (og.position.z > 14) og.position.z -= 108; }

  state.stagGroup.position.set(sim.stagX, sim.stagY + Math.abs(Math.sin(nowSec * 12)) * 0.12, 0);
  state.stagGroup.rotation.z = THREE.MathUtils.lerp(state.stagGroup.rotation.z, -sim.stagVx * 0.032, Math.min(1, dtSec * 12));
  state.stagGroup.rotation.x = sim.stagVy * 0.025;
  state.stagGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.luckyMs > 0 ? 0xfacc15 : 0x34d399);
  auraMat.opacity = sim.luckyMs > 0 ? 0.44 : sim.surging ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.stagX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.stagY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.stagX * 0.32, 1.2 + sim.stagY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.surging || sim.luckyMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildCloverObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'clover' || o.kind === 'prism') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawEmeraldOverlay(g: CanvasRenderingContext2D, sim: EmeraldCloverCacheSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.surgeEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.luckyMs > 0 ? '#facc15' : sim.surging ? '#34d399' : '#059669';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#a7f3d0';
  g.fillText(sim.luckyMs > 0 ? 'LUCKY CLOVER SURGE!' : sim.surging ? 'RUNE SMASH ACTIVE!' : 'CLOVER SURGE CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#34d399'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#a7f3d0'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
