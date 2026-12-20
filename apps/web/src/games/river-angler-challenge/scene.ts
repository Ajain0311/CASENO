import * as THREE from 'three';
import type { RiverAnglerChallengeSim, RiverObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { River3DAssets } from './assets';

export interface River3DSceneState {
  boatGroup: THREE.Group;
  propeller: THREE.Mesh;
  lureBeam: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  trees: THREE.Group[];
  waterTex: THREE.CanvasTexture;
}

function makeRiverWaterTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#075985');
  grad.addColorStop(0.5, '#0284c7');
  grad.addColorStop(1, '#075985');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(224, 242, 254, 0.25)';
  for (let i = 0; i < 240; i++) {
    g.fillRect((i * 89) % 512, (i * 53) % 512, 3 + (i % 5), 14 + (i % 18));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSkiff(): { boatGroup: THREE.Group; propeller: THREE.Mesh; lureBeam: THREE.Mesh } {
  const boatGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.3 });

  // Streamlined wooden boat pointing downrange (-Z)
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.52, 2.7), hullMat);
  hull.position.set(0, 0.32, 0);
  hull.castShadow = true;
  boatGroup.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.0, 4), trimMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.z = Math.PI / 4;
  bow.scale.set(1, 0.5, 1);
  bow.position.set(0, 0.36, -1.75);
  boatGroup.add(bow);

  // Rod holder & glowing casting rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.2, 8), trimMat);
  rod.rotation.x = -0.7;
  rod.position.set(0.45, 1.1, -0.6);
  boatGroup.add(rod);

  const propeller = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.14), metalMat);
  propeller.position.set(0, 0.18, 1.48);
  boatGroup.add(propeller);

  const lureBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 18, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }),
  );
  lureBeam.rotation.x = Math.PI / 2;
  lureBeam.position.set(0, 0.8, -10);
  lureBeam.visible = false;
  boatGroup.add(lureBeam);

  return { boatGroup, propeller, lureBeam };
}

function buildRiverObj(o: RiverObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'trout' || o.kind === 'salmon') {
    const col = o.kind === 'salmon' ? 0xfacc15 : 0x38bdf8;
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(o.kind === 'salmon' ? 0.65 : 0.48, 12, 10),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, roughness: 0.25 }),
    );
    body.scale.set(0.7, 0.8, 1.65);
    body.position.y = 0.85;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 6), new THREE.MeshStandardMaterial({ color: col }));
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.85, 0.9);
    g.add(body, tail);
  } else if (o.kind === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.16, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.65 }),
    );
    ring.position.y = 1.4;
    g.add(ring);
  } else if (o.kind === 'log') {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, o.width, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }),
    );
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.36;
    log.castShadow = true;
    g.add(log);
  } else {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(o.width * 0.45, 0),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 }),
    );
    rock.scale.set(1.1, 0.78, 1.0);
    rock.position.y = 0.62;
    rock.castShadow = true;
    g.add(rock);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initRiver3D(
  ctx: Star3DSceneContext<RiverAnglerChallengeSim, River3DAssets>,
): River3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x0c4a6e, 0.01);

  ctx.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0c4a6e, 1.15));
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.55);
  sun.position.set(12, 24, 14);
  sun.castShadow = true;
  ctx.scene.add(sun);

  const waterTex = makeRiverWaterTex();
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 160),
    new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.25, metalness: 0.15 }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0, -56);
  river.receiveShadow = true;
  ctx.scene.add(river);

  const trees: THREE.Group[] = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  for (let i = 0; i < 16; i++) {
    const t = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.2, 7), trunkMat);
    tr.position.y = 1.1;
    const cn = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.8, 7), leafMat);
    cn.position.y = 3.2;
    t.add(tr, cn);
    t.position.set(i % 2 === 0 ? -9.5 : 9.5, 0, 8 - i * 7.5);
    ctx.scene.add(t);
    trees.push(t);
  }

  const rig = buildSkiff();
  ctx.scene.add(rig.boatGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.1, -16);

  return { ...rig, objMeshes: new Map(), trees, waterTex };
}

export function updateRiver3D(
  ctx: Star3DSceneContext<RiverAnglerChallengeSim, River3DAssets>,
  state: River3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.waterTex.offset.y -= dz * 0.08;
  state.propeller.rotation.z += dtSec * 28;
  state.lureBeam.visible = sim.castFxMs > 0;

  for (const t of state.trees) {
    t.position.z += dz;
    if (t.position.z > 14) t.position.z -= 120;
  }

  state.boatGroup.position.set(sim.boatX, sim.boatY, 0);
  state.boatGroup.rotation.z = THREE.MathUtils.lerp(state.boatGroup.rotation.z, -sim.boatVx * 0.036, Math.min(1, dtSec * 12));
  state.boatGroup.rotation.x = sim.boatVy * 0.03;
  state.boatGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.boatX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 4.9 + sim.boatY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.boatX * 0.32, 1.1 + sim.boatY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.frenzyMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) {
      m = buildRiverObj(o);
      ctx.scene.add(m);
      state.objMeshes.set(o.id, m);
    }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'trout' || o.kind === 'salmon') {
      m.position.y = Math.abs(Math.sin(nowSec * 4.5 + o.id)) * 0.9;
      m.rotation.z = Math.sin(nowSec * 6 + o.id) * 0.22;
    } else if (o.kind === 'ring') {
      m.rotation.y = nowSec * 3.0;
    }
  }
  for (const [id, m] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      ctx.scene.remove(m);
      state.objMeshes.delete(id);
    }
  }
}

export function drawRiverOverlay(
  g: CanvasRenderingContext2D,
  sim: RiverAnglerChallengeSim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  const ready = sim.castCdMs <= 0;
  const frac = ready ? 1 : 1 - sim.castCdMs / 1350;
  const bx = 20, by = h - 34, barW = Math.min(200, w * 0.32);
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.frenzyMs > 0 ? '#fde047' : ready ? '#38bdf8' : '#64748b';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#bae6fd';
  g.fillText(sim.frenzyMs > 0 ? 'GOLDEN LURE FRENZY!' : ready ? 'SPINNER CAST READY (SPACE)' : 'REELING LINE...', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#38bdf8'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#e0f2fe'; g.textAlign = 'center';
    g.fillText('JUMP', w - 58, h - 54); g.textAlign = 'left';
  }
}
