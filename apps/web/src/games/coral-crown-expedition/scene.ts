import * as THREE from 'three';
import type { CoralCrownExpeditionSim, ReefObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Coral3DAssets } from './assets';

export interface Coral3DSceneState {
  subGroup: THREE.Group;
  propeller: THREE.Mesh;
  sonarRing: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  floorTex: THREE.CanvasTexture;
}

function makeReefFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0f766e'); grad.addColorStop(0.5, '#0e7490'); grad.addColorStop(1, '#115e59');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(103, 232, 249, 0.16)' : 'rgba(19, 78, 74, 0.32)';
    g.beginPath(); g.arc((i * 89) % 512, (i * 61) % 512, 10 + (i % 16), 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBathysphere(): { subGroup: THREE.Group; propeller: THREE.Mesh; sonarRing: THREE.Mesh } {
  const subGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.32, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.15 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.7, roughness: 0.3 });

  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), hullMat);
  hull.scale.set(0.95, 0.88, 1.55);
  hull.castShadow = true;
  subGroup.add(hull);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), glassMat);
  dome.position.set(0, 0.12, -0.82);
  subGroup.add(dome);

  const conning = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.45, 10), hullMat);
  conning.position.set(0, 0.72, -0.1);
  subGroup.add(conning);

  const propeller = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.12), brassMat);
  propeller.position.set(0, 0, 1.24);
  subGroup.add(propeller);

  const sonarRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.14, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.8 }),
  );
  sonarRing.visible = false;
  subGroup.add(sonarRing);

  return { subGroup, propeller, sonarRing };
}

function buildReefObj(o: ReefObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'crown') {
    const cr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.48, 0.54, 6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.6, metalness: 0.85 }),
    );
    g.add(cr);
  } else if (o.kind === 'pearl') {
    const sp = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x67e8f9, emissiveIntensity: 0.45, roughness: 0.15 }),
    );
    g.add(sp);
  } else if (o.kind === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.16, 10, 22),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.65 }),
    );
    g.add(ring);
  } else if (o.kind === 'mine') {
    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xef4444, emissiveIntensity: 0.35, metalness: 0.6 }),
    );
    g.add(ball);
  } else {
    const pillar = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 3.2, 7),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.75 }),
    );
    g.add(pillar);
  }
  g.position.set(o.x, o.y, o.z);
  return g;
}

export function initCoral3D(ctx: Star3DSceneContext<CoralCrownExpeditionSim, Coral3DAssets>): Coral3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x083344, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xa5f3fc, 0x083344, 1.15));
  const sun = new THREE.DirectionalLight(0xe0f2fe, 1.4);
  sun.position.set(8, 22, 12);
  ctx.scene.add(sun);

  const floorTex = makeReefFloorTex();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 160),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -56);
  ctx.scene.add(floor);

  const rig = buildBathysphere();
  ctx.scene.add(rig.subGroup);
  ctx.camera.position.set(0, 6.8, 8.6);
  ctx.camera.lookAt(0, 6.0, -16);

  return { ...rig, objMeshes: new Map(), floorTex };
}

export function updateCoral3D(
  ctx: Star3DSceneContext<CoralCrownExpeditionSim, Coral3DAssets>,
  state: Coral3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.floorTex.offset.y -= dz * 0.06;
  state.propeller.rotation.z += dtSec * (sim.turboMs > 0 ? 36 : 20);
  state.sonarRing.visible = sim.sonarFxMs > 0;
  if (sim.sonarFxMs > 0) {
    const s = 1 + (1 - sim.sonarFxMs / 360) * 3.5;
    state.sonarRing.scale.set(s, s, s);
  }

  state.subGroup.position.set(sim.subX, sim.subY, 0);
  state.subGroup.rotation.z = THREE.MathUtils.lerp(state.subGroup.rotation.z, -sim.vx * 0.036, Math.min(1, dtSec * 12));
  state.subGroup.rotation.x = THREE.MathUtils.lerp(state.subGroup.rotation.x, sim.vy * 0.035, Math.min(1, dtSec * 10));
  state.subGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.subX * 0.55, Math.min(1, dtSec * 7));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, sim.subY + 1.0, Math.min(1, dtSec * 7));
  ctx.camera.lookAt(sim.subX * 0.3, sim.subY, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.turboMs > 0 ? 66 : 56 + (sim.speed - 23) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.items) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) {
      m = buildReefObj(o);
      ctx.scene.add(m);
      state.objMeshes.set(o.id, m);
    }
    m.position.set(o.x, o.y, o.z);
    if (o.kind === 'crown' || o.kind === 'pearl' || o.kind === 'mine') {
      m.rotation.y = nowSec * 2.5;
    }
  }
  for (const [id, m] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      ctx.scene.remove(m);
      state.objMeshes.delete(id);
    }
  }
}

export function drawCoralOverlay(
  g: CanvasRenderingContext2D,
  sim: CoralCrownExpeditionSim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  const ready = sim.sonarCdMs <= 0;
  const frac = ready ? 1 : 1 - sim.sonarCdMs / 1500;
  const bx = 20, by = h - 34, barW = Math.min(200, w * 0.32);
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.turboMs > 0 ? '#fde047' : ready ? '#22d3ee' : '#64748b';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#a5f3fc';
  g.fillText(sim.turboMs > 0 ? 'HYDRO TURBO ACTIVE!' : ready ? 'SONAR PULSE READY (CLICK/SPACE)' : 'CHARGING SONAR...', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ready ? '#22d3ee' : '#64748b'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#e0f2fe'; g.textAlign = 'center';
    g.fillText('SONAR', w - 58, h - 54); g.textAlign = 'left';
  }
}
