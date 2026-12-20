import * as THREE from 'three';
import type { IslandCompassQuestSim, IslandObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Island3DAssets } from './assets';

export interface Island3DSceneState {
  shipGroup: THREE.Group;
  sail: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  buoys: THREE.Mesh[];
  seaTex: THREE.CanvasTexture;
}

function makeSeaChannelTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#0c4a6e'); grad.addColorStop(0.5, '#0891b2'); grad.addColorStop(1, '#0c4a6e');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(165, 243, 252, 0.22)';
  for (let y = 0; y < 512; y += 64) {
    g.fillRect(108, y, 8, 28);
    g.fillRect(252, y + 18, 8, 28);
    g.fillRect(396, y, 8, 28);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSloopRig(): { shipGroup: THREE.Group; sail: THREE.Mesh; auraMesh: THREE.Mesh } {
  const shipGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.52 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.7 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.65, side: THREE.DoubleSide });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, 2.5), hullMat);
  hull.position.y = 0.42; shipGroup.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 4), trimMat);
  bow.rotation.x = -Math.PI / 2; bow.position.set(0, 0.45, -1.7); shipGroup.add(bow);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 8), hullMat);
  mast.position.set(0, 1.75, 0); shipGroup.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.8), sailMat);
  sail.position.set(0, 1.9, -0.08); shipGroup.add(sail);

  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0, wireframe: true }),
  );
  auraMesh.position.set(0, 0.9, -0.2); shipGroup.add(auraMesh);
  return { shipGroup, sail, auraMesh };
}

function buildIslandObj(o: IslandObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'crate') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(o.width, 1.8, 0.65), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 }));
    wall.position.y = 0.9; g.add(wall);
  } else if (o.kind === 'sandbar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.42, 0.95), new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.88 }));
    bar.position.y = 0.22; g.add(bar);
  } else if (o.kind === 'keg') {
    const keg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 12), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.65 }));
    keg.position.y = 0.52; g.add(keg);
  } else if (o.kind === 'doubloon') {
    const coin = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.72, metalness: 0.8 }));
    coin.position.y = 1.05; g.add(coin);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initIsland3D(ctx: Star3DSceneContext<IslandCompassQuestSim, Island3DAssets>): Island3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x04141d, 0.01);
  ctx.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x082f49, 1.2));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.6); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const seaTex = makeSeaChannelTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 160), new THREE.MeshStandardMaterial({ map: seaTex, roughness: 0.35, metalness: 0.15 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const buoys: THREE.Mesh[] = [];
  const bMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.4 });
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -9.2 : 9.2;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 8), bMat);
    b.position.set(side, 1.1, -Math.floor(i / 2) * 18);
    ctx.scene.add(b); buoys.push(b);
  }

  const rig = buildSloopRig();
  ctx.scene.add(rig.shipGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), buoys, seaTex };
}

export function updateIsland3D(ctx: Star3DSceneContext<IslandCompassQuestSim, Island3DAssets>, state: Island3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.seaTex.offset.y -= dz * 0.06;
  state.sail.rotation.y = Math.sin(nowSec * 3.5) * 0.16;

  for (const b of state.buoys) {
    b.position.z += dz;
    b.position.y = 1.0 + Math.sin(nowSec * 4 + b.position.z) * 0.2;
    if (b.position.z > 14) b.position.z -= 108;
  }

  state.shipGroup.position.set(sim.shipX, sim.shipY + Math.sin(nowSec * 5) * 0.08, 0);
  state.shipGroup.rotation.z = THREE.MathUtils.lerp(state.shipGroup.rotation.z, -sim.shipVx * 0.032, Math.min(1, dtSec * 12));
  state.shipGroup.rotation.x = sim.shipVy * 0.025;
  state.shipGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.tailwindMs > 0 ? 0xfacc15 : 0x22d3ee);
  auraMat.opacity = sim.tailwindMs > 0 ? 0.44 : sim.surging ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.shipX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.shipY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.shipX * 0.32, 1.2 + sim.shipY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.surging || sim.tailwindMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildIslandObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'doubloon' || o.kind === 'aegis') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawIslandOverlay(g: CanvasRenderingContext2D, sim: IslandCompassQuestSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.surgeEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.tailwindMs > 0 ? '#facc15' : sim.surging ? '#22d3ee' : '#0284c7';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#a5f3fc';
  g.fillText(sim.tailwindMs > 0 ? 'TAILWIND COMPASS!' : sim.surging ? 'PROW SURGE ACTIVE!' : 'TAILWIND CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#22d3ee'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#a5f3fc'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
