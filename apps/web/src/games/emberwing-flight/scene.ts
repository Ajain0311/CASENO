import * as THREE from 'three';
import type { EmberwingFlightSim, WingEntity } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Wing3DAssets } from './assets';

export interface Wing3DState {
  birdGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  entityMeshes: Map<number, THREE.Object3D>;
  missileMeshes: Map<number, THREE.Mesh>;
  lavaFloor: THREE.Mesh;
  wallColumns: THREE.Mesh[];
  sparks: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  rollAngle: number;
}

function buildRaptorRig(): {
  birdGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
} {
  const birdGroup = new THREE.Group();
  const plumageMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.12 });
  const crestMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.6 });
  const wingTipMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.55 });

  // Sleek raptor fuselage pointing -Z forward
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.85, 8), plumageMat);
  body.rotation.x = -Math.PI / 2;
  body.castShadow = true;
  birdGroup.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.46), crestMat);
  head.position.set(0, 0.12, -0.92);
  birdGroup.add(head);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.65), crestMat);
  tail.position.set(0, 0.04, 0.92);
  birdGroup.add(tail);

  // Articulated flapping Left & Right Wings
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.28, 0.08, -0.15);
  const lwInner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.62), plumageMat);
  lwInner.position.set(-0.56, 0, 0.08);
  const lwTip = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.42), wingTipMat);
  lwTip.position.set(-1.35, 0.03, 0.22);
  lwTip.rotation.y = 0.28;
  leftWing.add(lwInner, lwTip);
  birdGroup.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.28, 0.08, -0.15);
  const rwInner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.62), plumageMat);
  rwInner.position.set(0.56, 0, 0.08);
  const rwTip = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.42), wingTipMat);
  rwTip.position.set(1.35, 0.03, 0.22);
  rwTip.rotation.y = -0.28;
  rightWing.add(rwInner, rwTip);
  birdGroup.add(rightWing);

  return { birdGroup, leftWing, rightWing };
}

function buildWingEntityMesh(e: WingEntity): THREE.Object3D {
  const grp = new THREE.Group();
  if (e.kind === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(e.radius, 0.22, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.78, metalness: 0.75 }),
    );
    grp.add(ring);
  } else if (e.kind === 'turret') {
    const base = new THREE.Mesh(
      new THREE.OctahedronGeometry(e.radius * 0.85, 0),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.85, roughness: 0.28 }),
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(e.radius * 1.15, 0.12, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xf87171 }),
    );
    grp.add(base, halo);
  } else if (e.kind === 'spire') {
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(e.radius * 1.05, 11, 6),
      new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.9, flatShading: true }),
    );
    spire.position.set(0, -1.5, 0);
    grp.add(spire);
  } else if (e.kind === 'mist') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(e.radius, 0.2, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85 }),
    );
    grp.add(ring);
  } else if (e.kind === 'frost') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 0.95 }),
    );
    grp.add(gem);
  }
  grp.position.set(e.x, e.y, e.z);
  return grp;
}

export function initWing3D(ctx: Star3DSceneContext<EmberwingFlightSim, Wing3DAssets>): Wing3DState {
  const { scene, camera, assets } = ctx;
  scene.background = assets.worldTexture;
  scene.fog = new THREE.FogExp2(0x3a1106, 0.011);

  scene.add(new THREE.HemisphereLight(0xfed7aa, 0x450a0a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff7ed, 1.8);
  sun.position.set(14, 24, 16);
  scene.add(sun);

  const lavaFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 160),
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    }),
  );
  lavaFloor.rotation.x = -Math.PI / 2;
  lavaFloor.position.set(0, 0, -60);
  scene.add(lavaFloor);

  const wallColumns: THREE.Mesh[] = [];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 24; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(4.2, 22, 6), wallMat);
    mesh.position.set(side * (13.5 + (i % 3) * 1.2), 9, -(Math.floor(i / 2) * 10));
    scene.add(mesh);
    wallColumns.push(mesh);
  }

  const rig = buildRaptorRig();
  scene.add(rig.birdGroup);

  camera.position.set(0, 8, 9);
  camera.lookAt(0, 6, -20);

  return {
    ...rig,
    entityMeshes: new Map(),
    missileMeshes: new Map(),
    lavaFloor,
    wallColumns,
    sparks: [],
    rollAngle: 0,
  };
}

export function updateWing3D(
  ctx: Star3DSceneContext<EmberwingFlightSim, Wing3DAssets>,
  ui: Wing3DState,
  dtSec: number,
  nowSec: number,
): void {
  const { scene, camera, sim } = ctx;
  const dz = sim.airspeed * dtSec;

  for (const w of ui.wallColumns) {
    w.position.z += dz;
    if (w.position.z > 16) w.position.z -= 120;
  }

  // Barrel-roll spin or smooth bank roll + wingbeat flap
  if (sim.barrelRollMs > 0) {
    ui.rollAngle += dtSec * Math.PI * 6;
  } else {
    ui.rollAngle = THREE.MathUtils.lerp(ui.rollAngle, THREE.MathUtils.clamp(-sim.birdVx * 0.05, -0.75, 0.75), Math.min(1, dtSec * 10));
  }

  ui.birdGroup.position.set(sim.birdX, sim.birdY, 0);
  ui.birdGroup.rotation.z = ui.rollAngle;
  ui.birdGroup.rotation.x = THREE.MathUtils.clamp(sim.birdVy * 0.038, -0.45, 0.45);
  ui.birdGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const flap = Math.sin(nowSec * 12) * 0.28;
  ui.leftWing.rotation.z = flap;
  ui.rightWing.rotation.z = -flap;

  // Engine spark trail
  if (ui.sparks.length < 30 && Math.random() < 0.7) {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.45),
      new THREE.MeshBasicMaterial({ color: sim.frostMs > 0 ? 0x38bdf8 : sim.birdY < 3.6 ? 0xfef08a : 0xfb923c }),
    );
    sp.position.set(sim.birdX + (Math.random() - 0.5) * 0.9, sim.birdY, 0.8);
    scene.add(sp);
    ui.sparks.push({ mesh: sp, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, vz: 14, ttl: 0.35 });
  }
  for (let i = ui.sparks.length - 1; i >= 0; i -= 1) {
    const s = ui.sparks[i]!;
    s.ttl -= dtSec;
    s.mesh.position.x += s.vx * dtSec;
    s.mesh.position.y += s.vy * dtSec;
    s.mesh.position.z += s.vz * dtSec;
    if (s.ttl <= 0) {
      scene.remove(s.mesh);
      ui.sparks.splice(i, 1);
    }
  }

  // Sync entities
  const entIds = new Set<number>();
  for (const e of sim.entities) {
    if (e.hit) continue;
    entIds.add(e.id);
    let m = ui.entityMeshes.get(e.id);
    if (!m) {
      m = buildWingEntityMesh(e);
      scene.add(m);
      ui.entityMeshes.set(e.id, m);
    }
    m.position.set(e.x, e.y, e.z);
    if (e.kind === 'turret' || e.kind === 'frost') {
      m.rotation.y = nowSec * 3.2;
      m.rotation.x = nowSec * 1.4;
    }
  }
  for (const [id, mesh] of ui.entityMeshes.entries()) {
    if (!entIds.has(id)) {
      scene.remove(mesh);
      ui.entityMeshes.delete(id);
    }
  }

  // Sync missiles
  const mIds = new Set<number>();
  for (const m of sim.missiles) {
    mIds.add(m.id);
    let mesh = ui.missileMeshes.get(m.id);
    if (!mesh) {
      mesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 1.3, 6),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      ui.missileMeshes.set(m.id, mesh);
    }
    mesh.position.set(m.x, m.y, m.z);
  }
  for (const [id, mesh] of ui.missileMeshes.entries()) {
    if (!mIds.has(id)) {
      scene.remove(mesh);
      ui.missileMeshes.delete(id);
    }
  }

  camera.position.x = THREE.MathUtils.lerp(camera.position.x, sim.birdX * 0.65, Math.min(1, dtSec * 8));
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, sim.birdY + 2.2, Math.min(1, dtSec * 8));
  camera.lookAt(sim.birdX * 0.45, sim.birdY * 0.9, -18);

  const wantFov = sim.birdY < 3.6 || sim.frostMs > 0 ? 70 : 58;
  if (Math.abs(camera.fov - wantFov) > 0.2) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, wantFov, Math.min(1, dtSec * 6));
    camera.updateProjectionMatrix();
  }
}

export function drawWingOverlay(
  g: CanvasRenderingContext2D,
  sim: EmberwingFlightSim,
  _ui: Wing3DState,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  g.save();
  // Wing Heat / Afterburner meter
  const barW = Math.min(240, w * 0.4);
  const bx = 18;
  const by = h - 32;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(bx, by, barW, 12);
  g.fillStyle = sim.frostMs > 0 ? '#38bdf8' : sim.birdY < 3.6 ? '#fde047' : '#f97316';
  g.fillRect(bx + 2, by + 2, (barW - 4) * (sim.wingHeat / 100), 8);
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.strokeRect(bx, by, barW, 12);

  g.font = 'bold 11px system-ui, sans-serif';
  g.fillStyle = '#fed7aa';
  g.fillText(sim.birdY < 3.6 ? 'TURBO SKIM ACTIVE!' : 'LAVA AFTERBURNER', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(251, 146, 60, 0.26)';
    g.strokeStyle = '#fb923c';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(w - 116, h - 78, 98, 54, 14);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff7ed';
    g.textAlign = 'center';
    g.font = '800 13px system-ui, sans-serif';
    g.fillText('FIRE', w - 67, h - 46);

    g.fillStyle = 'rgba(56, 189, 248, 0.22)';
    g.strokeStyle = '#38bdf8';
    g.beginPath();
    g.roundRect(w - 224, h - 78, 98, 54, 14);
    g.fill();
    g.stroke();
    g.fillStyle = '#e0f2fe';
    g.fillText('ROLL', w - 175, h - 46);
  }
  g.restore();
}
