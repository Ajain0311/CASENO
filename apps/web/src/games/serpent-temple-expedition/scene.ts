import * as THREE from 'three';
import type { ScarabObj, SerpentTempleExpeditionSim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { SerpentExpAssets } from './assets';

export interface SerpentExp3DState {
  gliderGroup: THREE.Group;
  wings: THREE.Mesh[];
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  obelisks: THREE.Mesh[];
  trackTex: THREE.CanvasTexture;
}

function makeCanyonTrackTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#451a03'); grad.addColorStop(0.5, '#b45309'); grad.addColorStop(1, '#451a03');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
  g.fillStyle = 'rgba(250, 204, 21, 0.25)';
  g.fillRect(250, 0, 12, 512); g.fillRect(104, 0, 8, 512); g.fillRect(400, 0, 8, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildScarabRig(): { gliderGroup: THREE.Group; wings: THREE.Mesh[]; auraMesh: THREE.Mesh } {
  const gliderGroup = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.8 });
  const jadeMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 2.0), goldMat); body.position.y = 0.72; gliderGroup.add(body);
  const carapace = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.0, 6), jadeMat);
  carapace.rotation.x = -Math.PI / 2; carapace.position.set(0, 0.85, -1.45); gliderGroup.add(carapace);
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1.0, 1.0]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.9), jadeMat);
    w.position.set(sx, 0.85, -0.1); gliderGroup.add(w); wings.push(w);
  }
  const auraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.68, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, wireframe: true }));
  auraMesh.position.set(0, 0.9, -0.2); gliderGroup.add(auraMesh);
  return { gliderGroup, wings, auraMesh };
}

function buildScarabObj(o: ScarabObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'seal') {
    const w = new THREE.Mesh(new THREE.BoxGeometry(o.width, 2.0, 0.5), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 }));
    w.position.y = 1.0; g.add(w);
  } else if (o.kind === 'saw') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.18, 16), new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x991b1b, emissiveIntensity: 0.5, metalness: 0.7 }));
    b.rotation.x = Math.PI / 2; b.position.y = 0.8; g.add(b);
  } else if (o.kind === 'magma') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.3, 0.85), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.85 }));
    m.position.y = 0.2; g.add(m);
  } else if (o.kind === 'ankh') {
    const k = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75, metalness: 0.5 }));
    k.position.y = 1.05; g.add(k);
  } else {
    const orb = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 10, 18), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.82 }));
    orb.position.y = 1.1; g.add(orb);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initSerpentExp3D(ctx: Star3DSceneContext<SerpentTempleExpeditionSim, SerpentExpAssets>): SerpentExp3DState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x1e0e04, 0.011);
  ctx.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x451a03, 1.2));
  const sun = new THREE.DirectionalLight(0xffedd5, 1.6); sun.position.set(14, 24, 14); ctx.scene.add(sun);

  const trackTex = makeCanyonTrackTex();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15.4, 160), new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.68 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -56); ctx.scene.add(floor);

  const obelisks: THREE.Mesh[] = [];
  const oMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 });
  for (let i = 0; i < 12; i++) {
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 7.5, 4), oMat);
    ob.position.set(i % 2 === 0 ? -9.5 : 9.5, 3.75, -Math.floor(i / 2) * 18);
    ctx.scene.add(ob); obelisks.push(ob);
  }

  const rig = buildScarabRig();
  ctx.scene.add(rig.gliderGroup);
  ctx.camera.position.set(0, 5.0, 8.2);
  ctx.camera.lookAt(0, 1.2, -16);
  return { ...rig, objMeshes: new Map(), obelisks, trackTex };
}

export function updateSerpentExp3D(ctx: Star3DSceneContext<SerpentTempleExpeditionSim, SerpentExpAssets>, state: SerpentExp3DState, dtSec: number, nowSec: number): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.trackTex.offset.y -= dz * 0.06;
  state.wings[0]!.rotation.z = Math.sin(nowSec * 12) * 0.22;
  state.wings[1]!.rotation.z = -Math.sin(nowSec * 12) * 0.22;

  for (const ob of state.obelisks) {
    ob.position.z += dz;
    if (ob.position.z > 14) ob.position.z -= 108;
  }

  state.gliderGroup.position.set(sim.scarabX, sim.scarabY, 0);
  state.gliderGroup.rotation.z = THREE.MathUtils.lerp(state.gliderGroup.rotation.z, -sim.scarabVx * 0.032, Math.min(1, dtSec * 12));
  state.gliderGroup.rotation.x = sim.scarabVy * 0.025;
  state.gliderGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  auraMat.color.setHex(sim.solarMs > 0 ? 0x10b981 : 0xfacc15);
  auraMat.opacity = sim.solarMs > 0 ? 0.44 : sim.dashing ? 0.34 : 0;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.scarabX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.0 + sim.scarabY * 0.45, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.scarabX * 0.32, 1.2 + sim.scarabY * 0.25, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.dashing || sim.solarMs > 0 ? 66 : 56 + (sim.speed - 22) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) { m = buildScarabObj(o); ctx.scene.add(m); state.objMeshes.set(o.id, m); }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'ankh' || o.kind === 'orb') m.rotation.y = nowSec * 3.0;
    else if (o.kind === 'saw') m.rotation.z = nowSec * 8.0;
  }
  for (const [id, m] of state.objMeshes.entries()) if (!seen.has(id)) { ctx.scene.remove(m); state.objMeshes.delete(id); }
}

export function drawSerpentExpOverlay(g: CanvasRenderingContext2D, sim: SerpentTempleExpeditionSim, w: number, h: number, isTouch: boolean): void {
  const frac = Math.max(0, Math.min(1, sim.dashEnergy / 1000));
  const bx = 20, by = h - 34, barW = Math.min(210, w * 0.34);
  g.fillStyle = 'rgba(15,23,42,0.78)'; g.beginPath(); g.roundRect(bx, by, barW, 14, 7); g.fill();
  g.fillStyle = sim.solarMs > 0 ? '#10b981' : sim.dashing ? '#facc15' : '#ea580c';
  g.beginPath(); g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5); g.fill();
  g.font = '700 11px system-ui, sans-serif'; g.fillStyle = '#fef08a';
  g.fillText(sim.solarMs > 0 ? 'SOLAR SCARAB SURGE!' : sim.dashing ? 'SOLAR DASH ACTIVE!' : 'SOLAR DASH CHARGE', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)'; g.beginPath(); g.arc(w - 58, h - 58, 36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 2.5; g.stroke();
    g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#fef08a'; g.textAlign = 'center'; g.fillText('LEAP', w - 58, h - 54); g.textAlign = 'left';
  }
}
