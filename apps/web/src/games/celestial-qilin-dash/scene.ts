import * as THREE from 'three';
import type { CelestialQilinDashSim, QilinSegment } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Qilin3DAssets } from './assets';

interface QilinLeg {
  pivot: THREE.Group;
  phase: number;
}

export interface Qilin3DState {
  qilinGroup: THREE.Group;
  tailGroup: THREE.Group;
  legs: QilinLeg[];
  auraMesh: THREE.Mesh;
  segMeshes: Map<number, THREE.Group>;
  clouds: THREE.Mesh[];
  sparks: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  gallopPhase: number;
}

function buildQilinRig(): {
  qilinGroup: THREE.Group;
  tailGroup: THREE.Group;
  legs: QilinLeg[];
  auraMesh: THREE.Mesh;
} {
  const qilinGroup = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.15 });
  const jadeMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.45, roughness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.22 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.68, 1.55), coatMat);
  body.position.set(0, 1.05, 0);
  body.castShadow = true;
  qilinGroup.add(body);

  // Jade crest down spine (facing -Z forward)
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 1.25), jadeMat);
  crest.position.set(0, 1.48, -0.05);
  qilinGroup.add(crest);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.5), coatMat);
  neck.position.set(0, 1.42, -0.78);
  neck.rotation.x = -0.3;
  qilinGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.58), coatMat);
  head.position.set(0, 1.66, -1.06);
  head.castShadow = true;
  qilinGroup.add(head);

  for (const s of [-1, 1] as const) {
    const antler = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.68, 7), goldMat);
    antler.position.set(s * 0.24, 2.1, -0.95);
    antler.rotation.x = -0.35;
    antler.rotation.z = s * -0.28;
    qilinGroup.add(antler);
  }

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.15, 0.84);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8), jadeMat);
  plume.rotation.x = Math.PI * 0.55;
  plume.position.set(0, 0.1, 0.35);
  tailGroup.add(plume);
  qilinGroup.add(tailGroup);

  const legDefs = [
    { x: -0.28, z: -0.52, phase: 0 },
    { x: 0.28, z: -0.52, phase: 0.7 },
    { x: -0.26, z: 0.52, phase: Math.PI },
    { x: 0.26, z: 0.52, phase: Math.PI + 0.7 },
  ];
  const legs: QilinLeg[] = [];
  for (const ld of legDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(ld.x, 0.82, ld.z);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.2), coatMat);
    shaft.position.set(0, -0.38, 0);
    shaft.castShadow = true;
    pivot.add(shaft);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.22), goldMat);
    hoof.position.set(0, -0.78, 0);
    pivot.add(hoof);
    qilinGroup.add(pivot);
    legs.push({ pivot, phase: ld.phase });
  }

  const auraMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.08, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0 }),
  );
  auraMesh.position.set(0, 1.1, -0.4);
  qilinGroup.add(auraMesh);

  return { qilinGroup, tailGroup, legs, auraMesh };
}

function buildSegmentMesh(seg: QilinSegment): THREE.Group {
  const grp = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.75 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.85, roughness: 0.2 });

  if (seg.kind !== 'chasm-rail') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.6, seg.length - 0.3), marbleMat);
    deck.position.set(0, -0.3, 0);
    deck.receiveShadow = true;
    grp.add(deck);
    for (const s of [-6.25, 6.25]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, seg.length - 0.3), trimMat);
      curb.position.set(s, 0.15, 0);
      grp.add(curb);
    }
  } else {
    // Glowing Jade Sky-Rail bridging across the chasm!
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, seg.length), railMat);
    rail.position.set(seg.railX, 0.9, 0);
    grp.add(rail);
  }

  if (seg.kind === 'storm-left' || seg.kind === 'storm-right') {
    const sx = seg.kind === 'storm-left' ? -3.2 : 3.2;
    const stormMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 1.3), stormMat);
    pylon.position.set(sx, 1.05, 0);
    grp.add(pylon);
  }

  const bell = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.14, 10, 20),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.8, metalness: 0.8 }),
  );
  bell.name = 'bell';
  bell.position.set(seg.bellX, 1.75, 0);
  grp.add(bell);

  if (seg.mantleX > -90) {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x2dd4bf, emissiveIntensity: 0.9 }),
    );
    orb.name = 'mantle';
    orb.position.set(seg.mantleX, 1.4, 0);
    grp.add(orb);
  }

  grp.position.set(0, 0, seg.z);
  return grp;
}

export function initQilin3D(ctx: Star3DSceneContext<CelestialQilinDashSim, Qilin3DAssets>): Qilin3DState {
  const { scene, camera, assets, low } = ctx;
  scene.background = assets.worldTexture;
  scene.fog = new THREE.FogExp2(0x1e1b4b, 0.011);

  scene.add(new THREE.HemisphereLight(0xe0e7ff, 0x312e81, 1.2));
  const sun = new THREE.DirectionalLight(0xfef9c3, 1.8);
  sun.position.set(-14, 28, 16);
  sun.castShadow = !low;
  scene.add(sun);

  // Drifting 3D cumulus cloud deck beneath the bridge
  const clouds: THREE.Mesh[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xc7d2fe, roughness: 0.95, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 18; i += 1) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(4 + (i % 4) * 1.8, 10, 8), cloudMat);
    c.scale.set(1.8, 0.45, 1.5);
    c.position.set(((i % 5) - 2) * 11, -5.5 - (i % 3) * 1.5, -(i * 7));
    scene.add(c);
    clouds.push(c);
  }

  const rig = buildQilinRig();
  scene.add(rig.qilinGroup);

  camera.position.set(0, 4.8, 8.6);
  camera.lookAt(0, 1.5, -14);

  return {
    ...rig,
    segMeshes: new Map(),
    clouds,
    sparks: [],
    gallopPhase: 0,
  };
}

export function updateQilin3D(
  ctx: Star3DSceneContext<CelestialQilinDashSim, Qilin3DAssets>,
  ui: Qilin3DState,
  dtSec: number,
  nowSec: number,
): void {
  const { scene, camera, sim } = ctx;
  const dz = sim.speed * dtSec;

  for (const c of ui.clouds) {
    c.position.z += dz * 0.55;
    if (c.position.z > 18) c.position.z -= 126;
  }

  ui.gallopPhase += dtSec * sim.speed * 0.72;
  ui.qilinGroup.position.set(sim.qilinX, sim.qilinY, 0);
  ui.qilinGroup.rotation.z = THREE.MathUtils.clamp(-sim.qilinVx * 0.025, -0.34, 0.34);
  ui.qilinGroup.rotation.x = sim.qilinY > 0.1 ? THREE.MathUtils.clamp(sim.qilinVy * 0.025, -0.25, 0.35) : 0;
  ui.tailGroup.rotation.y = Math.sin(nowSec * 9) * 0.28;

  for (const l of ui.legs) {
    l.pivot.rotation.x = sim.grindingRail
      ? 0.25
      : sim.qilinY > 0.2
        ? 0.55
        : Math.sin(ui.gallopPhase + l.phase) * 0.75;
  }

  ui.qilinGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;
  (ui.auraMesh.material as THREE.MeshBasicMaterial).opacity = sim.mantleMs > 0 || sim.airDashMs > 0 ? 0.68 : 0;
  ui.auraMesh.rotation.z = nowSec * 6;

  // Rail grind cyan sparks!
  if (sim.grindingRail && ui.sparks.length < 30) {
    const sp = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x5eead4 }),
    );
    sp.position.set(sim.qilinX + (Math.random() - 0.5) * 0.5, sim.qilinY, 0.5);
    scene.add(sp);
    ui.sparks.push({ mesh: sp, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 4, vz: 10, ttl: 0.35 });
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

  // Sync bridge segments
  const ids = new Set<number>();
  for (const seg of sim.segments) {
    ids.add(seg.id);
    let m = ui.segMeshes.get(seg.id);
    if (!m) {
      m = buildSegmentMesh(seg);
      scene.add(m);
      ui.segMeshes.set(seg.id, m);
    }
    m.position.set(0, 0, seg.z);
    const bell = m.getObjectByName('bell');
    if (bell) {
      bell.visible = !seg.bellHit;
      bell.rotation.y = nowSec * 2.5;
    }
    const mantle = m.getObjectByName('mantle');
    if (mantle) {
      mantle.visible = !seg.mantleHit;
      mantle.rotation.y = nowSec * 3.5;
    }
  }
  for (const [id, mesh] of ui.segMeshes.entries()) {
    if (!ids.has(id)) {
      scene.remove(mesh);
      ui.segMeshes.delete(id);
    }
  }

  camera.position.x = THREE.MathUtils.lerp(camera.position.x, sim.qilinX * 0.55, Math.min(1, dtSec * 7));
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, 4.6 + sim.qilinY * 0.65, Math.min(1, dtSec * 7));
  camera.lookAt(sim.qilinX * 0.35, 1.5 + sim.qilinY * 0.4, -14);

  const wantFov = sim.airDashMs > 0 || sim.grindingRail ? 68 : 58;
  if (Math.abs(camera.fov - wantFov) > 0.2) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, wantFov, Math.min(1, dtSec * 6));
    camera.updateProjectionMatrix();
  }
}

export function drawQilinOverlay(
  g: CanvasRenderingContext2D,
  sim: CelestialQilinDashSim,
  _ui: Qilin3DState,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  g.save();
  if (sim.grindingRail) {
    g.font = '900 15px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#5eead4';
    g.fillText('JADE RAIL GRINDING!', w / 2, h * 0.22);
  }
  if (isTouch) {
    g.fillStyle = 'rgba(45, 212, 191, 0.24)';
    g.strokeStyle = '#5eead4';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(w - 116, h - 78, 98, 54, 14);
    g.fill();
    g.stroke();
    g.fillStyle = '#ecfeff';
    g.textAlign = 'center';
    g.font = '800 13px system-ui, sans-serif';
    g.fillText('JUMP', w - 67, h - 46);

    g.fillStyle = 'rgba(168, 85, 247, 0.24)';
    g.strokeStyle = '#c084fc';
    g.beginPath();
    g.roundRect(18, h - 78, 98, 54, 14);
    g.fill();
    g.stroke();
    g.fillStyle = '#f3e8ff';
    g.fillText('DASH', 67, h - 46);
  }
  g.restore();
}
