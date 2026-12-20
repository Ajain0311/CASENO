import * as THREE from 'three';
import type { AstroObj, TripleOrbitChallengeSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Astro3DAssets } from './assets';

export interface Astro3DSceneState {
  craftGroup: THREE.Group;
  turbine: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  rings: THREE.Mesh[];
  deckTex: THREE.CanvasTexture;
}

function makeAstroDeckTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#1e1b4b'); grad.addColorStop(0.5, '#312e81'); grad.addColorStop(1, '#1e1b4b');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(250, 204, 21, 0.25)';
  g.fillRect(250, 0, 12, 512); g.fillRect(104, 0, 8, 512); g.fillRect(400, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildClockworkCraft(): { craftGroup: THREE.Group; turbine: THREE.Mesh; auraMesh: THREE.Mesh } {
  const craftGroup = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.78 });
  const royalMat = new THREE.MeshStandardMaterial({ color: 0x4338ca, roughness: 0.35, metalness: 0.4 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.65 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 2.4), royalMat);
  chassis.position.y = 0.65; chassis.castShadow = true; craftGroup.add(chassis);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.0, 6), brassMat);
  prow.rotation.x = -Math.PI / 2; prow.position.set(0, 0.65, -1.6); craftGroup.add(prow);
  const turbine = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.12, 8, 12), coreMat);
  turbine.position.set(0, 1.25, 0); craftGroup.add(turbine);

  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0, wireframe: true }),
  );
  auraMesh.position.set(0, 0.9, -0.2); craftGroup.add(auraMesh);
  return { craftGroup, turbine, auraMesh };
}

function buildAstroObj(o: AstroObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'seal') {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.1, 0.45), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.45, metalness: 0.6 }));
    wall.position.y = 1.05; g.add(wall);
  } else if (o.kind === 'pendulum') {
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.4, metalness: 0.7 }));
    blade.rotation.x = Math.PI / 2; blade.position.y = 1.2; g.add(blade);
  } else if (o.kind === 'laser') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.28, 0.4), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.9 }));
    bar.position.y = 0.35; g.add(bar);
  } else if (o.kind === 'jewel') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.65, metalness: 0.75 }));
    gem.position.y = 1.05; g.add(gem);
  } else {
    const aegis = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75 }));
    aegis.position.y = 1.1; g.add(aegis);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initAstro3D(ctx: Star3DSceneContext<TripleOrbitChallengeSim, Astro3DAssets>): Astro3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x1e1b4b, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x1e1b4b, 1.1));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.55); sun.position.set(12, 24, 14); ctx.scene.add(sun);

  const deckTex = makeAstroDeckTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 160), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.78 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const rings: THREE.Mesh[] = [];
  const rMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.25, 8, 28), rMat);
    ring.position.set(0, 2, -i * 18); ctx.scene.add(ring); rings.push(ring);
  }

  const rig = buildClockworkCraft();
  ctx.scene.add(rig.craftGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), rings, deckTex };
}

export function updateAstro3D(ctx: Star3DSceneContext<TripleOrbitChallengeSim, Astro3DAssets>, state: Astro3DSceneState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.deckTex.offset.y -= dz * 0.06;
  state.turbine.rotation.z += dtSec * (sim.phasing ? 18 : 8);

  for (const r of state.rings) {
    r.position.z += dz;
    r.rotation.z += dtSec * 0.8;
    if (r.position.z > 14) r.position.z -= 108;
  }

  state.craftGroup.position.set(sim.craftX, sim.craftY, 0);
  state.craftGroup.rotation.z = THREE.MathUtils.lerp(state.craftGroup.rotation.z, -sim.craftVx * 0.032, Math.min(1, dtSec * 12));
  state.craftGroup.rotation.x = sim.craftVy * 0.025;
  state.craftGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.timelockMs > 0 ? 0x38bdf8 : 0xf59e0b);
  auraMat.opacity = sim.timelockMs > 0 ? 0.44 : sim.phasing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.craftX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.craftY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.craftX * 0.32, 1.2 + sim.craftY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.phasing || sim.timelockMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildAstroObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'jewel' || o.kind === 'aegis') m.rotation.y = nowSec * 3.0;
    else if (o.kind === 'pendulum') m.rotation.z = Math.sin(nowSec * 4 + o.id) * 0.45;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawAstroOverlay(g: CanvasRenderingContext2D, sim: TripleOrbitChallengeSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.phaseEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.timelockMs > 0 ? '#38bdf8' : sim.phasing ? '#f59e0b' : '#a855f7';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fde68a';
  g.fillText(sim.timelockMs > 0 ? 'TIME-LOCK AEGIS!' : sim.phasing ? 'PHASE ARMOR ACTIVE!' : 'PHASE ARMOR CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fef08a'; g.textAlign = 'center'; g.fillText('VAULT', w - 58, h - 54); g.textAlign = 'left';
  }
}
