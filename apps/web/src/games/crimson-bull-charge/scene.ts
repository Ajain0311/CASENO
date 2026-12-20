import * as THREE from 'three';
import type { BullWorldObj, CrimsonBullChargeSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Bull3DAssets } from './assets';

interface BullLegRig {
  pivot: THREE.Group;
  phaseOffset: number;
}

interface DebrisShard {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  ttl: number;
}

export interface Bull3DSceneState {
  bullGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  auraMesh: THREE.Mesh;
  legs: BullLegRig[];
  objMeshes: Map<number, THREE.Object3D>;
  trackTiles: THREE.Mesh[];
  wallRocks: THREE.Mesh[];
  debris: DebrisShard[];
  dustParticles: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  gallopPhase: number;
  lastSmoothedHearts: number;
  groundTex: THREE.CanvasTexture;
}

function makeCanyonFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#7c2d12');
  grad.addColorStop(0.5, '#9a3412');
  grad.addColorStop(1, '#7c2d12');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Subtle weathered tracks & pebbles
  g.fillStyle = 'rgba(254, 215, 170, 0.10)';
  g.fillRect(108, 0, 12, 512);
  g.fillRect(250, 0, 12, 512);
  g.fillRect(392, 0, 12, 512);

  for (let i = 0; i < 400; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(67, 20, 7, 0.35)' : 'rgba(253, 186, 116, 0.16)';
    g.fillRect(x, y, 4 + (i % 6), 3 + (i % 5));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an articulated 3D Longhorn Bull facing forward down the canyon (-Z).
 */
function buildLonghornRig(): {
  bullGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  auraMesh: THREE.Mesh;
  legs: BullLegRig[];
} {
  const bullGroup = new THREE.Group();

  const hideMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.52, metalness: 0.08 });
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.55 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.28, metalness: 0.12 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });

  // Muscular barrel torso aligned along Z (rear +Z, front shoulder -Z)
  const rump = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.84, 0.95), hideMat);
  rump.position.set(0, 1.05, 0.42);
  rump.castShadow = true;
  bullGroup.add(rump);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.02, 1.05), shoulderMat);
  chest.position.set(0, 1.14, -0.38);
  chest.castShadow = true;
  bullGroup.add(chest);

  const hump = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.65), shoulderMat);
  hump.position.set(0, 1.66, -0.32);
  hump.castShadow = true;
  bullGroup.add(hump);

  // Articulated Head Group facing -Z (away from camera, toward canyon ahead!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.25, -0.95);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.66), shoulderMat);
  skull.position.set(0, 0, -0.25);
  skull.castShadow = true;
  headGroup.add(skull);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.32), new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.7 }));
  muzzle.position.set(0, -0.1, -0.62);
  headGroup.add(muzzle);

  // Twin sweeping Ivory Longhorns pointing outward & forward (-Z)
  for (const side of [-1, 1] as const) {
    const baseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 8), hornMat);
    baseHorn.rotation.z = side * -1.25;
    baseHorn.position.set(side * 0.56, 0.24, -0.22);
    baseHorn.castShadow = true;
    headGroup.add(baseHorn);

    const tipHorn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 8), hornMat);
    tipHorn.rotation.x = -Math.PI * 0.45;
    tipHorn.rotation.z = side * -0.45;
    tipHorn.position.set(side * 0.92, 0.34, -0.45);
    tipHorn.castShadow = true;
    headGroup.add(tipHorn);
  }
  bullGroup.add(headGroup);

  // Whipping tail at +Z rear
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.32, 0.92);
  const tailShaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.1), shoulderMat);
  tailShaft.position.set(0, -0.28, 0.08);
  tailShaft.rotation.x = 0.28;
  tailGroup.add(tailShaft);
  bullGroup.add(tailGroup);

  // 4 Articulated Legs (shoulder & hip pivots)
  const legDefs: Array<{ x: number; z: number; phase: number }> = [
    { x: -0.44, z: -0.58, phase: 0 },
    { x: 0.44, z: -0.58, phase: 0.6 },
    { x: -0.38, z: 0.58, phase: Math.PI },
    { x: 0.38, z: 0.58, phase: Math.PI + 0.6 },
  ];
  const legs: BullLegRig[] = [];
  for (const ld of legDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(ld.x, 0.84, ld.z);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.26), hideMat);
    upper.position.set(0, -0.26, 0);
    upper.castShadow = true;
    pivot.add(upper);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.36, 0.21), hoofMat);
    lower.position.set(0, -0.66, 0);
    lower.castShadow = true;
    pivot.add(lower);

    bullGroup.add(pivot);
    legs.push({ pivot, phaseOffset: ld.phase });
  }

  // Horn Fury aura shell
  const auraMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.09, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 }),
  );
  auraMesh.position.set(0, 1.0, -0.8);
  bullGroup.add(auraMesh);

  return { bullGroup, headGroup, tailGroup, auraMesh, legs };
}

function buildWorldObjectMesh(obj: BullWorldObj): THREE.Object3D {
  const grp = new THREE.Group();
  if (obj.kind === 'timber') {
    const plankMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    for (const px of [-obj.width * 0.36, obj.width * 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.75, 0.26), plankMat);
      post.position.set(px, 0.88, 0);
      post.castShadow = true;
      grp.add(post);
    }
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(obj.width, 0.34, 0.2), plankMat);
    bar1.position.set(0, 0.72, 0);
    bar1.castShadow = true;
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(obj.width, 0.34, 0.2), stripeMat);
    bar2.position.set(0, 1.32, 0);
    bar2.castShadow = true;
    grp.add(bar1, bar2);
  } else if (obj.kind === 'granite') {
    const mat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.82, flatShading: true });
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(obj.width * 0.58, 0), mat);
    rock.position.set(0, obj.width * 0.45, 0);
    rock.scale.set(1.05, 1.25, 1.0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    grp.add(rock);
  } else if (obj.kind === 'ramp') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, emissive: 0x78350f, emissiveIntensity: 0.35 });
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(obj.width, 0.24, 3.2), mat);
    ramp.rotation.x = 0.28;
    ramp.position.set(0, 0.42, 0);
    ramp.receiveShadow = true;
    grp.add(ramp);
  } else if (obj.kind === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.16, 10, 24),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.65 }),
    );
    ring.position.set(0, 3.1, 0);
    grp.add(ring);
  } else if (obj.kind === 'salt') {
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.85, roughness: 0.15 }),
    );
    crystal.position.set(0, 1.2, 0);
    grp.add(crystal);
  }
  grp.position.set(obj.x, 0, obj.z);
  return grp;
}

export function initBull3D(ctx: Star3DSceneContext<CrimsonBullChargeSim, Bull3DAssets>): Bull3DSceneState {
  const { scene, camera, assets, low } = ctx;
  scene.background = assets.worldTexture;
  scene.fog = new THREE.FogExp2(0x3b1208, 0.0115);

  const hemi = new THREE.HemisphereLight(0xffedd5, 0x451a03, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
  sun.position.set(16, 28, 18);
  sun.castShadow = !low;
  if (!low) {
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
  }
  scene.add(sun);

  const groundTex = makeCanyonFloorTexture();
  const trackTiles: THREE.Mesh[] = [];
  const floorGeo = new THREE.PlaneGeometry(16.5, 40);
  const floorMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.88 });
  for (let i = 0; i < 4; i += 1) {
    const tile = new THREE.Mesh(floorGeo, floorMat);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0, 0, -i * 40);
    tile.receiveShadow = true;
    scene.add(tile);
    trackTiles.push(tile);
  }

  // Canyon cliff walls flanking both sides
  const wallRocks: THREE.Mesh[] = [];
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 24; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const h = 7 + (i % 5) * 2.5;
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(4.5 + (i % 3), h, 6), cliffMat);
    mesh.position.set(side * (11.5 + (i % 3) * 1.4), h * 0.45, -(Math.floor(i / 2) * 10));
    scene.add(mesh);
    wallRocks.push(mesh);
  }

  const rig = buildLonghornRig();
  scene.add(rig.bullGroup);

  camera.position.set(0, 4.6, 8.2);
  camera.lookAt(0, 1.4, -14);

  return {
    ...rig,
    objMeshes: new Map(),
    trackTiles,
    wallRocks,
    debris: [],
    dustParticles: [],
    gallopPhase: 0,
    lastSmoothedHearts: ctx.sim.hearts,
    groundTex,
  };
}

export function updateBull3D(
  ctx: Star3DSceneContext<CrimsonBullChargeSim, Bull3DAssets>,
  ui: Bull3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { scene, camera, sim } = ctx;

  // Scroll ground texture & track tiles cleanly
  const dz = sim.speed * dtSec;
  ui.groundTex.offset.y -= dz * 0.04;
  for (const w of ui.wallRocks) {
    w.position.z += dz;
    if (w.position.z > 16) w.position.z -= 120;
  }

  // Articulated 4-beat gallop & lean!
  ui.gallopPhase += dtSec * sim.speed * 0.72;
  ui.bullGroup.position.set(sim.bullX, sim.bullY, 0);
  ui.bullGroup.rotation.z = THREE.MathUtils.clamp(-sim.bullVx * 0.025, -0.34, 0.34);
  ui.bullGroup.rotation.x = !sim.grounded ? THREE.MathUtils.clamp(sim.bullVy * 0.03, -0.25, 0.32) : Math.sin(ui.gallopPhase * 2) * 0.05;

  // Lower horns dramatically when charging!
  const targetHeadPitch = sim.charging || sim.saltLickMs > 0 ? 0.38 : Math.sin(ui.gallopPhase) * 0.08;
  ui.headGroup.rotation.x = THREE.MathUtils.lerp(ui.headGroup.rotation.x, targetHeadPitch, Math.min(1, dtSec * 12));
  ui.tailGroup.rotation.z = Math.sin(nowSec * 10) * 0.25;

  for (const leg of ui.legs) {
    leg.pivot.rotation.x = !sim.grounded
      ? 0.45
      : Math.sin(ui.gallopPhase + leg.phaseOffset) * 0.78;
  }

  // Blink invulnerability + Horn Fury aura
  ui.bullGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;
  const auraMat = ui.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.opacity = sim.saltLickMs > 0 ? 0.75 : sim.charging ? 0.42 : 0;
  ui.auraMesh.rotation.z = nowSec * 5;

  // Hoof dust particles
  if (sim.grounded && ui.dustParticles.length < 36 && Math.random() < 0.75) {
    const dust = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.14, 0),
      new THREE.MeshBasicMaterial({
        color: sim.charging || sim.saltLickMs > 0 ? 0xfb923c : 0xd6d3d1,
        transparent: true,
        opacity: 0.7,
      }),
    );
    dust.position.set(sim.bullX + (Math.random() - 0.5) * 0.9, 0.2, 0.7);
    scene.add(dust);
    ui.dustParticles.push({ mesh: dust, vx: (Math.random() - 0.5) * 2, vy: 1.5 + Math.random() * 2, vz: 8 + sim.speed * 0.3, ttl: 0.45 });
  }

  for (let i = ui.dustParticles.length - 1; i >= 0; i -= 1) {
    const d = ui.dustParticles[i]!;
    d.ttl -= dtSec;
    d.mesh.position.x += d.vx * dtSec;
    d.mesh.position.y += d.vy * dtSec;
    d.mesh.position.z += d.vz * dtSec;
    d.mesh.scale.addScalar(dtSec * 1.4);
    (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.ttl * 1.4);
    if (d.ttl <= 0) {
      scene.remove(d.mesh);
      ui.dustParticles.splice(i, 1);
    }
  }

  // Flying timber plank debris when barricades explode!
  for (let i = ui.debris.length - 1; i >= 0; i -= 1) {
    const s = ui.debris[i]!;
    s.ttl -= dtSec;
    s.vy -= 22 * dtSec;
    s.mesh.position.x += s.vx * dtSec;
    s.mesh.position.y += s.vy * dtSec;
    s.mesh.position.z += s.vz * dtSec;
    s.mesh.rotation.x += s.rx * dtSec;
    s.mesh.rotation.y += s.ry * dtSec;
    if (s.ttl <= 0 || s.mesh.position.y < -1) {
      scene.remove(s.mesh);
      ui.debris.splice(i, 1);
    }
  }

  // Sync sim world objects with 3D meshes
  const activeIds = new Set<number>();
  for (const obj of sim.objects) {
    if (obj.hit) continue;
    activeIds.add(obj.id);
    let m = ui.objMeshes.get(obj.id);
    if (!m) {
      m = buildWorldObjectMesh(obj);
      scene.add(m);
      ui.objMeshes.set(obj.id, m);
    }
    m.position.set(obj.x, 0, obj.z);
    if (obj.kind === 'ring' || obj.kind === 'salt') {
      m.rotation.y = nowSec * 2.5;
    } else if (obj.kind === 'granite') {
      m.rotation.y = nowSec * 0.4;
    }
  }

  for (const [id, mesh] of ui.objMeshes.entries()) {
    if (!activeIds.has(id)) {
      // Spawn flying wood/stone shards where timber/granite smashed!
      if (mesh.position.z > -2.5 && mesh.position.z < 2.5) {
        const shardMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 });
        for (let k = 0; k < 6; k += 1) {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.14), shardMat);
          plank.position.set(mesh.position.x, 1.0, mesh.position.z);
          scene.add(plank);
          ui.debris.push({
            mesh: plank,
            vx: (Math.random() - 0.5) * 14,
            vy: 5 + Math.random() * 8,
            vz: -6 - Math.random() * 10,
            rx: (Math.random() - 0.5) * 12,
            ry: (Math.random() - 0.5) * 12,
            ttl: 0.85,
          });
        }
      }
      scene.remove(mesh);
      ui.objMeshes.delete(id);
    }
  }

  // Smooth third-person chase camera with dynamic FOV boost on Charge
  const camTargetX = sim.bullX * 0.62;
  const camTargetY = 4.35 + sim.bullY * 0.55;
  camera.position.x = THREE.MathUtils.lerp(camera.position.x, camTargetX, Math.min(1, dtSec * 7));
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, camTargetY, Math.min(1, dtSec * 7));
  camera.lookAt(sim.bullX * 0.35, 1.35 + sim.bullY * 0.4, -14);

  const desiredFov = sim.charging || sim.saltLickMs > 0 ? 68 : 58;
  if (Math.abs(camera.fov - desiredFov) > 0.2) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, dtSec * 6));
    camera.updateProjectionMatrix();
  }
}

export function drawBullOverlay(
  g: CanvasRenderingContext2D,
  sim: CrimsonBullChargeSim,
  _ui: Bull3DSceneState,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  // Bottom Horn Stamina bar + touch controls hint
  const barW = Math.min(260, w * 0.46);
  const bx = 18;
  const by = h - 32;
  g.save();
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.fillRect(bx, by, barW, 12);
  const pct = Math.max(0, Math.min(1, sim.chargeEnergy / 1000));
  g.fillStyle = sim.saltLickMs > 0 ? '#fde047' : sim.charging ? '#fb923c' : '#f59e0b';
  g.fillRect(bx + 2, by + 2, (barW - 4) * pct, 8);
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.strokeRect(bx, by, barW, 12);

  g.font = 'bold 11px system-ui, sans-serif';
  g.fillStyle = '#fef3c7';
  g.fillText(sim.saltLickMs > 0 ? 'HORN FURY ACTIVE!' : 'HORN CHARGE (SPACE / HOLD)', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(245, 158, 11, 0.25)';
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(w - 116, h - 78, 98, 54, 14);
    g.fill();
    g.stroke();
    g.fillStyle = '#fef3c7';
    g.textAlign = 'center';
    g.font = '800 13px system-ui, sans-serif';
    g.fillText('JUMP', w - 67, h - 46);
  }
  g.restore();
}
