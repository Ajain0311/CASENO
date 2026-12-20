import * as THREE from 'three';
import type { SafariObj, SavannaTrailRideSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Savanna3DAssets } from './assets';

export interface Savanna3DSceneState {
  carGroup: THREE.Group;
  wheels: THREE.Mesh[];
  flameL: THREE.Mesh;
  flameR: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  trees: THREE.Group[];
  dust: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  wheelSpin: number;
  trailTex: THREE.CanvasTexture;
}

function makeSavannaTrailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#92400e');
  grad.addColorStop(0.18, '#b45309');
  grad.addColorStop(0.5, '#d97706');
  grad.addColorStop(0.82, '#b45309');
  grad.addColorStop(1, '#92400e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Tire tracks
  g.fillStyle = 'rgba(69, 26, 3, 0.25)';
  g.fillRect(140, 0, 24, 512);
  g.fillRect(348, 0, 24, 512);

  for (let i = 0; i < 360; i++) {
    const x = (i * 83) % 512;
    const y = (i * 61) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(254, 243, 199, 0.14)' : 'rgba(69, 26, 3, 0.28)';
    g.fillRect(x, y, 5 + (i % 6), 3 + (i % 4));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRallyBuggy(): {
  carGroup: THREE.Group;
  wheels: THREE.Mesh[];
  flameL: THREE.Mesh;
  flameR: THREE.Mesh;
} {
  const carGroup = new THREE.Group();
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.45, metalness: 0.18 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.72 });
  const cageMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.4 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85 });

  // Lower chassis + hood sloped toward -Z
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 2.75), oliveMat);
  chassis.position.set(0, 0.68, 0);
  chassis.castShadow = true;
  carGroup.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 1.05), oliveMat);
  hood.position.set(0, 0.86, -0.78);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  carGroup.add(hood);

  // Safari canvas roof
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 1.45), sandMat);
  canopy.position.set(0, 1.56, 0.36);
  canopy.castShadow = true;
  carGroup.add(canopy);

  // Windshield + roll bars
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.46, 0.08), glassMat);
  wind.position.set(0, 1.24, -0.25);
  wind.rotation.x = -0.3;
  carGroup.add(wind);

  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-0.22, 1.02]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 6), cageMat);
      bar.position.set(sx, 1.24, sz);
      carGroup.add(bar);
    }
  }

  // Headlights pointing down -Z
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const lx of [-0.46, 0.46]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 0.82, -1.36);
    carGroup.add(lamp);
  }

  // 4 chunky tires
  const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const wx of [-0.9, 0.9]) {
    for (const wz of [-0.92, 0.94]) {
      const t = new THREE.Mesh(tireGeo, tireMat);
      t.position.set(wx, 0.46, wz);
      t.castShadow = true;
      carGroup.add(t);
      wheels.push(t);
    }
  }

  // Twin nitro flames out the rear (+Z)
  const flameGeo = new THREE.ConeGeometry(0.16, 0.72, 8);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.36, 0.52, 1.65);
  const flameR = new THREE.Mesh(flameGeo, flameMat);
  flameR.position.set(0.36, 0.52, 1.65);
  carGroup.add(flameL, flameR);

  return { carGroup, wheels, flameL, flameR };
}

function buildSafariObj(o: SafariObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'checkpoint') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.65 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 10, 20), goldMat);
    ring.position.y = 1.65;
    const baseL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.5, 8), goldMat);
    baseL.position.set(-1.45, 0.75, 0);
    const baseR = baseL.clone();
    baseR.position.set(1.45, 0.75, 0);
    g.add(ring, baseL, baseR);
  } else if (o.kind === 'dune') {
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(o.width, 0.75, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.35, roughness: 0.6 }),
    );
    ramp.rotation.x = 0.24;
    ramp.position.y = 0.32;
    ramp.castShadow = true;
    g.add(ramp);
  } else if (o.kind === 'rock') {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(o.width * 0.48, 0),
      new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }),
    );
    rock.scale.set(1.1, 0.85, 1.0);
    rock.position.y = 0.85;
    rock.castShadow = true;
    g.add(rock);
  } else if (o.kind === 'barrier') {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(o.width, 1.15, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.3, roughness: 0.6 }),
    );
    bar.position.y = 0.58;
    bar.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(o.width * 0.92, 0.22, 0.6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    stripe.position.y = 0.75;
    g.add(bar, stripe);
  } else {
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.05, 12),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.5 }),
    );
    drum.position.y = 0.9;
    drum.castShadow = true;
    g.add(drum);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initSavanna3D(
  ctx: Star3DSceneContext<SavannaTrailRideSim, Savanna3DAssets>,
): Savanna3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x78350f, 0.0095);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x78350f, 1.05);
  ctx.scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedd5, 1.65);
  sun.position.set(14, 26, 12);
  sun.castShadow = true;
  ctx.scene.add(sun);

  const trailTex = makeSavannaTrailTexture();
  const groundMat = new THREE.MeshStandardMaterial({ map: trailTex, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 160), groundMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -56);
  floor.receiveShadow = true;
  ctx.scene.add(floor);

  // Acacia trees along roadside
  const trees: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 });
  for (let i = 0; i < 14; i++) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 7), trunkMat);
    trunk.position.y = 1.6;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.1, 0.65, 9), leafMat);
    crown.position.y = 3.25;
    t.add(trunk, crown);
    t.position.set(i % 2 === 0 ? -10.5 : 10.5, 0, 8 - i * 8.5);
    ctx.scene.add(t);
    trees.push(t);
  }

  const rig = buildRallyBuggy();
  ctx.scene.add(rig.carGroup);

  ctx.camera.position.set(0, 4.8, 8.2);
  ctx.camera.lookAt(0, 1.1, -16);

  return {
    ...rig,
    objMeshes: new Map(),
    trees,
    dust: [],
    wheelSpin: 0,
    trailTex,
  };
}

export function updateSavanna3D(
  ctx: Star3DSceneContext<SavannaTrailRideSim, Savanna3DAssets>,
  state: Savanna3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.wheelSpin += dz * 1.9;

  state.carGroup.position.set(sim.carX, sim.carY, 0);
  state.carGroup.rotation.z = THREE.MathUtils.lerp(state.carGroup.rotation.z, -sim.carVx * 0.036, Math.min(1, dtSec * 12));
  state.carGroup.rotation.x = sim.carVy * 0.035;
  state.carGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  for (const w of state.wheels) w.rotation.x = -state.wheelSpin;
  const flameScale = sim.boosting ? 1 + Math.sin(nowSec * 40) * 0.25 : 0.01;
  state.flameL.visible = sim.boosting;
  state.flameR.visible = sim.boosting;
  state.flameL.scale.set(1, 1, flameScale);
  state.flameR.scale.set(1, 1, flameScale);

  state.trailTex.offset.y -= dz * 0.065;
  for (const t of state.trees) {
    t.position.z += dz;
    if (t.position.z > 14) t.position.z -= 119;
  }

  // Dust plume particles when grounded
  if (sim.grounded && Math.random() < (sim.boosting ? 0.85 : 0.45)) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.22 + Math.random() * 0.14, 6, 6),
      new THREE.MeshBasicMaterial({ color: sim.boosting ? 0x7dd3fc : 0xfde68a, transparent: true, opacity: 0.48 }),
    );
    p.position.set(sim.carX + (Math.random() > 0.5 ? 0.8 : -0.8), 0.25, 1.3);
    ctx.scene.add(p);
    state.dust.push({ mesh: p, vx: (Math.random() - 0.5) * 1.6, vy: 1.1 + Math.random(), vz: 6 + Math.random() * 4, ttl: 0.45 });
  }
  for (let i = state.dust.length - 1; i >= 0; i--) {
    const d = state.dust[i]!;
    d.ttl -= dtSec;
    d.mesh.position.x += d.vx * dtSec;
    d.mesh.position.y += d.vy * dtSec;
    d.mesh.position.z += d.vz * dtSec;
    d.mesh.scale.multiplyScalar(1 + dtSec * 1.4);
    if (d.ttl <= 0) {
      ctx.scene.remove(d.mesh);
      state.dust.splice(i, 1);
    }
  }

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.carX * 0.58, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 4.8 + sim.carY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.carX * 0.35, 1.15 + sim.carY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.boosting ? 66 : 56 + (sim.speed - 24) * 0.32, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) {
      m = buildSafariObj(o);
      ctx.scene.add(m);
      state.objMeshes.set(o.id, m);
    }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'nitro') {
      m.rotation.y = nowSec * 3.5;
      m.position.y = Math.sin(nowSec * 4 + o.id) * 0.22;
    }
  }
  for (const [id, mesh] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      ctx.scene.remove(mesh);
      state.objMeshes.delete(id);
    }
  }
}

export function drawSavannaOverlay(
  g: CanvasRenderingContext2D,
  sim: SavannaTrailRideSim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  const barW = Math.min(220, w * 0.34);
  const bx = 20;
  const by = h - 34;
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath();
  g.roundRect(bx, by, barW, 14, 7);
  g.fill();
  const frac = Math.max(0, Math.min(1, sim.nitroFuel / 1000));
  const grad = g.createLinearGradient(bx, by, bx + barW, by);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(1, '#38bdf8');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5);
  g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#bae6fd';
  g.fillText(sim.boosting ? 'NITRO SURGE!' : 'NITRO BOOST FUEL', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath();
    g.arc(w - 58, h - 58, 36, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fb923c';
    g.lineWidth = 2.5;
    g.stroke();
    g.font = '800 13px system-ui, sans-serif';
    g.fillStyle = '#ffedd5';
    g.textAlign = 'center';
    g.fillText('JUMP', w - 58, h - 54);
    g.textAlign = 'left';
  }
}
