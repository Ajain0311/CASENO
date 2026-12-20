import * as THREE from 'three';
import type { LegionObj, MarbleLegionRouteSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Marble3DAssets } from './assets';

export interface Marble3DSceneState {
  chariotGroup: THREE.Group;
  wheels: THREE.Mesh[];
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  pillars: THREE.Mesh[];
  roadTex: THREE.CanvasTexture;
}

function makeMarbleRoadTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#475569'); grad.addColorStop(0.5, '#cbd5e1'); grad.addColorStop(1, '#475569');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(202, 138, 4, 0.32)';
  g.fillRect(250, 0, 12, 512); g.fillRect(92, 0, 8, 512); g.fillRect(412, 0, 8, 512);
  g.fillStyle = 'rgba(15, 23, 42, 0.14)';
  for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 512, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildChariotRig(): { chariotGroup: THREE.Group; wheels: THREE.Mesh[]; auraMesh: THREE.Mesh } {
  const chariotGroup = new THREE.Group();
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.78 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65, metalness: 0.3 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.9), crimsonMat);
  deck.position.y = 0.72; chariotGroup.add(deck);
  const shieldFront = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.9, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9), bronzeMat);
  shieldFront.position.set(0, 1.0, -0.78); chariotGroup.add(shieldFront);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.85), crimsonMat);
  crest.position.set(0, 1.65, -0.2); chariotGroup.add(crest);

  const wheels: THREE.Mesh[] = [];
  for (const sx of [-0.95, 0.95]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 14), wheelMat);
    w.rotation.z = Math.PI / 2; w.position.set(sx, 0.55, 0.2); chariotGroup.add(w); wheels.push(w);
  }

  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, wireframe: true }),
  );
  auraMesh.position.set(0, 0.95, -0.2); chariotGroup.add(auraMesh);
  return { chariotGroup, wheels, auraMesh };
}

function buildLegionObj(o: LegionObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'barricade') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.0, 0.55), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 }));
    wall.position.y = 1.0; g.add(wall);
  } else if (o.kind === 'trench') {
    const pit = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.35, 0.85), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.7 }));
    pit.position.y = 0.22; g.add(pit);
  } else if (o.kind === 'pot') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.95, 10), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.65 }));
    pot.position.y = 0.48; g.add(pot);
  } else if (o.kind === 'eagle') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.75, metalness: 0.8 }));
    gem.position.y = 1.1; g.add(gem);
  } else {
    const aegis = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 }));
    aegis.position.y = 1.1; g.add(aegis);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initMarble3D(ctx: Star3DSceneContext<MarbleLegionRouteSim, Marble3DAssets>): Marble3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x1e1b4b, 0.01);
  ctx.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.2));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.65); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const roadTex = makeMarbleRoadTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 160), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const pillars: THREE.Mesh[] = [];
  const pMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -9.4 : 9.4;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 7.5, 10), pMat);
    pil.position.set(side, 3.75, -Math.floor(i / 2) * 18);
    ctx.scene.add(pil); pillars.push(pil);
  }

  const rig = buildChariotRig();
  ctx.scene.add(rig.chariotGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), pillars, roadTex };
}

export function updateMarble3D(ctx: Star3DSceneContext<MarbleLegionRouteSim, Marble3DAssets>, state: Marble3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.roadTex.offset.y -= dz * 0.06;
  for (const w of state.wheels) w.rotation.x -= dz * 0.65;

  for (const p of state.pillars) {
    p.position.z += dz;
    if (p.position.z > 14) p.position.z -= 108;
  }

  state.chariotGroup.position.set(sim.chariotX, sim.chariotY, 0);
  state.chariotGroup.rotation.z = THREE.MathUtils.lerp(state.chariotGroup.rotation.z, -sim.chariotVx * 0.032, Math.min(1, dtSec * 12));
  state.chariotGroup.rotation.x = sim.chariotVy * 0.025;
  state.chariotGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.aegisMs > 0 ? 0x38bdf8 : 0xfacc15);
  auraMat.opacity = sim.aegisMs > 0 ? 0.44 : sim.ramming ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.chariotX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.chariotY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.chariotX * 0.32, 1.2 + sim.chariotY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.ramming || sim.aegisMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildLegionObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'eagle' || o.kind === 'aegis') m.rotation.y = nowSec * 3.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawMarbleOverlay(g: CanvasRenderingContext2D, sim: MarbleLegionRouteSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.ramEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.aegisMs > 0 ? '#38bdf8' : sim.ramming ? '#facc15' : '#e11d48';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fef08a';
  g.fillText(sim.aegisMs > 0 ? 'TRIUMPH AEGIS!' : sim.ramming ? 'TESTUDO RAM ACTIVE!' : 'IRON RAM CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fef08a'; g.textAlign = 'center'; g.fillText('VAULT', w - 58, h - 54); g.textAlign = 'left';
  }
}
