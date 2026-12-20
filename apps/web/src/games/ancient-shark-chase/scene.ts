import * as THREE from 'three';
import type { AncientSharkChaseSim, SharkObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Shark3DAssets } from './assets';

export interface Shark3DSceneState {
  sharkGroup: THREE.Group;
  tailGroup: THREE.Group;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  floorTex: THREE.CanvasTexture;
}

function makeTrenchFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#0f172a'); grad.addColorStop(0.5, '#1e3a5f'); grad.addColorStop(1, '#0f172a');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(2, 6, 23, 0.38)';
    g.fillRect((i * 83) % 512, (i * 47) % 512, 6 + (i % 6), 4 + (i % 4));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMegalodonRig(): { sharkGroup: THREE.Group; tailGroup: THREE.Group; auraMesh: THREE.Mesh } {
  const sharkGroup = new THREE.Group();
  const hideMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.18 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });

  // Streamlined Megalodon torso pointing downrange (-Z)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), hideMat);
  torso.scale.set(0.92, 0.86, 2.2);
  torso.position.set(0, 1.0, -0.2);
  torso.castShadow = true;
  sharkGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), bellyMat);
  belly.scale.set(0.84, 0.5, 2.0);
  belly.position.set(0, 0.68, -0.2);
  sharkGroup.add(belly);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.25, 10), hideMat);
  snout.rotation.x = -Math.PI / 2;
  snout.position.set(0, 1.0, -1.9);
  sharkGroup.add(snout);

  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.15, 6), finMat);
  dorsal.rotation.x = 0.35;
  dorsal.position.set(0, 1.85, 0.05);
  sharkGroup.add(dorsal);

  for (const sx of [-1, 1]) {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.55), finMat);
    pec.position.set(sx * 0.9, 0.72, -0.45);
    pec.rotation.y = sx * 0.35;
    sharkGroup.add(pec);
  }

  const tailGroup = new THREE.Group();
  const tailStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 1.1, 8), hideMat);
  tailStalk.rotation.x = Math.PI / 2;
  tailStalk.position.set(0, 0, 0.55);
  const fluke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.65), finMat);
  fluke.position.set(0, 0.1, 1.15);
  tailGroup.add(tailStalk, fluke);
  tailGroup.position.set(0, 1.0, 1.25);
  sharkGroup.add(tailGroup);

  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.8, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0, wireframe: true }),
  );
  auraMesh.position.set(0, 1.0, -0.3);
  sharkGroup.add(auraMesh);

  return { sharkGroup, tailGroup, auraMesh };
}

function buildSharkObj(o: SharkObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'pod') {
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, o.width * 0.7, 12),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.55 }),
    );
    pod.rotation.z = Math.PI / 2;
    pod.position.y = 1.15;
    g.add(pod);
  } else if (o.kind === 'mine') {
    const mine = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.9, 0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0.5, metalness: 0.65 }),
    );
    mine.position.y = 1.05;
    g.add(mine);
  } else if (o.kind === 'trench') {
    const pit = new THREE.Mesh(
      new THREE.BoxGeometry(o.width, 0.25, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.5 }),
    );
    pit.position.y = 0.2;
    g.add(pit);
  } else if (o.kind === 'tuna') {
    const tuna = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45 }),
    );
    tuna.scale.set(0.65, 0.8, 1.65);
    tuna.position.y = 1.0;
    g.add(tuna);
  } else {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 }),
    );
    orb.position.y = 1.1;
    g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initShark3D(ctx: Star3DSceneContext<AncientSharkChaseSim, Shark3DAssets>): Shark3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x020617, 0.012);
  ctx.scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x020617, 1.1));
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.5);
  sun.position.set(10, 22, 14);
  ctx.scene.add(sun);

  const floorTex = makeTrenchFloorTex();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 160),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -56);
  ctx.scene.add(floor);

  const rig = buildMegalodonRig();
  ctx.scene.add(rig.sharkGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.1, -16);

  return { ...rig, objMeshes: new Map(), floorTex };
}

export function updateShark3D(
  ctx: Star3DSceneContext<AncientSharkChaseSim, Shark3DAssets>,
  state: Shark3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.floorTex.offset.y -= dz * 0.06;

  state.sharkGroup.position.set(sim.sharkX, sim.sharkY, 0);
  state.sharkGroup.rotation.z = THREE.MathUtils.lerp(state.sharkGroup.rotation.z, -sim.sharkVx * 0.036, Math.min(1, dtSec * 12));
  state.sharkGroup.rotation.x = sim.sharkVy * 0.03;
  state.sharkGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;
  state.tailGroup.rotation.y = Math.sin(nowSec * (sim.crushing ? 16 : 9)) * 0.38;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.opacity = sim.frenzyMs > 0 ? 0.44 : sim.crushing ? 0.32 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.sharkX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.sharkY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.sharkX * 0.32, 1.1 + sim.sharkY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.crushing || sim.frenzyMs > 0 ? 66 : 56 + (sim.speed - 24) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) {
      m = buildSharkObj(o);
      ctx.scene.add(m);
      state.objMeshes.set(o.id, m);
    }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'orb' || o.kind === 'mine') m.rotation.y = nowSec * 2.8;
  }
  for (const [id, m] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      ctx.scene.remove(m);
      state.objMeshes.delete(id);
    }
  }
}

export function drawSharkOverlay(
  g: CanvasRenderingContext2D,
  sim: AncientSharkChaseSim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  const frac = Math.max(0, Math.min(1, sim.jawEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(220, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.frenzyMs > 0 ? '#ef4444' : sim.crushing ? '#f97316' : '#38bdf8';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#bae6fd';
  g.fillText(sim.frenzyMs > 0 ? 'BLOOD FRENZY ACTIVE!' : sim.crushing ? 'JAW-CRUSH ENGAGED!' : 'JAW-CRUSH STAMINA', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#60a5fa'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 12px system-ui, sans-serif'; g.fillStyle = '#e0f2fe'; g.textAlign = 'center';
    g.fillText('BREACH', w - 58, h - 54); g.textAlign = 'left';
  }
}
