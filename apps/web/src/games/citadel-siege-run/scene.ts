import * as THREE from 'three';
import type { CitadelSiegeRunSim, SiegeObj } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Citadel3DAssets } from './assets';

interface DebrisPiece {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  ttl: number;
}

export interface Citadel3DSceneState {
  ramGroup: THREE.Group;
  ramBeam: THREE.Group;
  wheels: THREE.Mesh[];
  bannerMesh: THREE.Mesh;
  auraMesh: THREE.Mesh;
  objMeshes: Map<number, THREE.Object3D>;
  bridgeTiles: THREE.Mesh[];
  parapetBlocks: THREE.Mesh[];
  debris: DebrisPiece[];
  sparks: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  wheelAngle: number;
  lastSmoothedHearts: number;
  bridgeTex: THREE.CanvasTexture;
}

function makeStoneBridgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#334155';
  g.fillRect(0, 0, 512, 512);

  // Flagstone masonry grid
  const rows = 8;
  const cols = 4;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 48 + ((r * 31 + col * 19) % 24);
      g.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
      g.fillRect(col * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }
  // Golden royal center trim & iron wheel ruts
  g.fillStyle = 'rgba(245, 158, 11, 0.22)';
  g.fillRect(248, 0, 16, 512);
  g.fillStyle = 'rgba(15, 23, 42, 0.35)';
  g.fillRect(108, 0, 14, 512);
  g.fillRect(390, 0, 14, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSiegeRamRig(): {
  ramGroup: THREE.Group;
  ramBeam: THREE.Group;
  wheels: THREE.Mesh[];
  bannerMesh: THREE.Mesh;
  auraMesh: THREE.Mesh;
} {
  const ramGroup = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85, emissive: 0x78350f, emissiveIntensity: 0.2 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7, side: THREE.DoubleSide });

  // Chassis bed + roof frame
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 2.5), oakMat);
  deck.position.set(0, 0.62, 0);
  deck.castShadow = true;
  ramGroup.add(deck);

  for (const sx of [-0.66, 0.66]) {
    for (const sz of [-0.85, 0.85]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), oakMat);
      post.position.set(sx, 1.18, sz);
      post.castShadow = true;
      ramGroup.add(post);
    }
  }

  // Pitched timber roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.78, 4), oakMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(0.95, 1, 1.55);
  roof.position.set(0, 1.98, 0);
  roof.castShadow = true;
  ramGroup.add(roof);

  // Iron battering log suspended inside (faces -Z)
  const ramBeam = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.4, 10), oakMat);
  log.rotation.x = Math.PI / 2;
  log.castShadow = true;
  ramBeam.add(log);

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.72, 8), goldMat);
  head.rotation.x = -Math.PI / 2;
  head.position.set(0, 0, -1.45);
  head.castShadow = true;
  ramBeam.add(head);
  ramBeam.position.set(0, 1.05, -0.15);
  ramGroup.add(ramBeam);

  // 4 spoked wheels
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.2, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const wx of [-0.84, 0.84]) {
    for (const wz of [-0.82, 0.82]) {
      const w = new THREE.Mesh(wheelGeo, ironMat);
      w.position.set(wx, 0.46, wz);
      w.castShadow = true;
      ramGroup.add(w);
      wheels.push(w);
    }
  }

  // Fluttering royal banner on rear
  const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.65), clothMat);
  bannerMesh.position.set(0, 2.55, 0.95);
  ramGroup.add(bannerMesh);

  // Charge/Aegis golden barrier aura
  const auraMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.0, wireframe: true }),
  );
  auraMesh.position.set(0, 1.15, -0.2);
  ramGroup.add(auraMesh);

  return { ramGroup, ramBeam, wheels, bannerMesh, auraMesh };
}

function buildSiegeObj(o: SiegeObj): THREE.Object3D {
  const g = new THREE.Group();
  if (o.kind === 'gate') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.8 });
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.8, 0.7), postMat);
    pillarL.position.set(-o.width * 0.44, 1.4, 0);
    pillarL.castShadow = true;
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.8, 0.7), postMat);
    pillarR.position.set(o.width * 0.44, 1.4, 0);
    pillarR.castShadow = true;
    const door = new THREE.Mesh(new THREE.BoxGeometry(o.width * 0.78, 2.1, 0.35), woodMat);
    door.position.set(0, 1.05, 0);
    door.castShadow = true;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(o.width * 0.82, 0.25, 0.42), ironMat);
    bar.position.set(0, 1.25, 0);
    g.add(pillarL, pillarR, door, bar);
  } else if (o.kind === 'crater') {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(o.width * 0.42, 0.2, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x991b1b, emissiveIntensity: 0.55 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.9 }),
    );
    ball.position.y = 0.72;
    ball.castShadow = true;
    g.add(rim, ball);
  } else if (o.kind === 'trench') {
    const pit = new THREE.Mesh(
      new THREE.BoxGeometry(o.width, 0.16, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.95 }),
    );
    pit.position.y = 0.04;
    g.add(pit);
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.25 });
    for (let sx = -o.width * 0.38; sx <= o.width * 0.38; sx += 0.65) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), spikeMat);
      sp.position.set(sx, 0.35, 0);
      g.add(sp);
    }
  } else if (o.kind === 'crown') {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.42, 0.48, 6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.6, metalness: 0.85, roughness: 0.2 }),
    );
    crown.position.y = 1.0;
    crown.castShadow = true;
    g.add(crown);
  } else {
    const shield = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.65, roughness: 0.2 }),
    );
    shield.position.y = 1.15;
    shield.castShadow = true;
    g.add(shield);
  }
  g.position.set(o.x, 0, o.z);
  return g;
}

export function initCitadel3D(
  ctx: Star3DSceneContext<CitadelSiegeRunSim, Citadel3DAssets>,
): Citadel3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x1e293b, 0.011);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 1.0);
  ctx.scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffedd5, 1.55);
  sun.position.set(12, 24, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  ctx.scene.add(sun);

  const bridgeTex = makeStoneBridgeTexture();
  const bridgeTiles: THREE.Mesh[] = [];
  const tileMat = new THREE.MeshStandardMaterial({ map: bridgeTex, roughness: 0.82 });
  for (let i = 0; i < 4; i++) {
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 42), tileMat);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(0, 0, 12 - i * 42);
    tile.receiveShadow = true;
    ctx.scene.add(tile);
    bridgeTiles.push(tile);
  }

  // Stone Parapets along drawbridge sides
  const parapetBlocks: THREE.Mesh[] = [];
  const pMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
  for (let i = 0; i < 16; i++) {
    const z = 8 - i * 7.5;
    for (const side of [-8.1, 8.1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 4.2), pMat);
      b.position.set(side, 0.8, z);
      b.castShadow = true;
      b.receiveShadow = true;
      ctx.scene.add(b);
      parapetBlocks.push(b);
    }
  }

  const rig = buildSiegeRamRig();
  ctx.scene.add(rig.ramGroup);

  ctx.camera.position.set(0, 5.2, 8.4);
  ctx.camera.lookAt(0, 1.2, -16);

  return {
    ...rig,
    objMeshes: new Map(),
    bridgeTiles,
    parapetBlocks,
    debris: [],
    sparks: [],
    wheelAngle: 0,
    lastSmoothedHearts: 3,
    bridgeTex,
  };
}

export function updateCitadel3D(
  ctx: Star3DSceneContext<CitadelSiegeRunSim, Citadel3DAssets>,
  state: Citadel3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.wheelAngle += dz * 1.4;

  // Move ram & animate recoil on charge
  state.ramGroup.position.set(sim.ramX, sim.ramY, 0);
  state.ramGroup.rotation.z = THREE.MathUtils.lerp(state.ramGroup.rotation.z, -sim.ramVx * 0.032, Math.min(1, dtSec * 12));
  state.ramGroup.rotation.x = sim.ramming ? -0.08 : sim.ramVy * 0.025;
  state.ramBeam.position.z = sim.ramming ? -0.42 + Math.sin(nowSec * 36) * 0.06 : -0.15;
  for (const w of state.wheels) w.rotation.x = -state.wheelAngle;
  state.bannerMesh.rotation.y = Math.sin(nowSec * 10) * 0.35;

  // Flash if invulnerable
  state.ramGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  // Aura visibility
  const auraMat = state.auraMesh.material as THREE.MeshBasicMaterial;
  if (sim.aegisMs > 0) {
    auraMat.color.setHex(0x38bdf8);
    auraMat.opacity = 0.42 + Math.sin(nowSec * 12) * 0.14;
  } else if (sim.ramming) {
    auraMat.color.setHex(0xf97316);
    auraMat.opacity = 0.34;
  } else {
    auraMat.opacity = 0;
  }

  // Scroll bridge & parapets
  state.bridgeTex.offset.y -= dz * 0.07;
  for (const p of state.parapetBlocks) {
    p.position.z += dz;
    if (p.position.z > 14) p.position.z -= 120;
  }

  // Camera follow with speed FOV warp
  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.ramX * 0.56, Math.min(1, dtSec * 8));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, 5.1 + sim.ramY * 0.42, Math.min(1, dtSec * 8));
  ctx.camera.lookAt(sim.ramX * 0.35, 1.3 + sim.ramY * 0.25, -18);
  const wantFov = sim.ramming || sim.aegisMs > 0 ? 64 : 56 + (sim.speed - 22) * 0.35;
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, wantFov, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  // Sync objects
  const seen = new Set<number>();
  for (const o of sim.objects) {
    if (o.hit) continue;
    seen.add(o.id);
    let m = state.objMeshes.get(o.id);
    if (!m) {
      m = buildSiegeObj(o);
      ctx.scene.add(m);
      state.objMeshes.set(o.id, m);
    }
    m.position.set(o.x, 0, o.z);
    if (o.kind === 'crown' || o.kind === 'aegis') {
      m.rotation.y = nowSec * 3.2;
      m.position.y = Math.sin(nowSec * 4.5 + o.id) * 0.18;
    } else if (o.kind === 'crater') {
      m.children[1]!.position.y = 0.72 + Math.abs(Math.sin(nowSec * 6 + o.id)) * 0.35;
    }
  }
  for (const [id, mesh] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      // Spawn gate debris if near ram!
      if (mesh.position.z > -4 && mesh.position.z < 3) {
        const shardMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 });
        for (let i = 0; i < 8; i++) {
          const piece = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.45), shardMat);
          piece.position.set(mesh.position.x, 1.0, mesh.position.z);
          ctx.scene.add(piece);
          state.debris.push({
            mesh: piece,
            vx: (Math.random() - 0.5) * 14,
            vy: 3 + Math.random() * 7,
            vz: -4 + Math.random() * 8,
            rx: Math.random() * 8,
            ry: Math.random() * 8,
            ttl: 0.75,
          });
        }
      }
      ctx.scene.remove(mesh);
      state.objMeshes.delete(id);
    }
  }

  for (let i = state.debris.length - 1; i >= 0; i--) {
    const d = state.debris[i]!;
    d.ttl -= dtSec;
    d.vy -= 22 * dtSec;
    d.mesh.position.x += d.vx * dtSec;
    d.mesh.position.y += d.vy * dtSec;
    d.mesh.position.z += d.vz * dtSec;
    d.mesh.rotation.x += d.rx * dtSec;
    d.mesh.rotation.y += d.ry * dtSec;
    if (d.ttl <= 0) {
      ctx.scene.remove(d.mesh);
      state.debris.splice(i, 1);
    }
  }
}

export function drawCitadelOverlay(
  g: CanvasRenderingContext2D,
  sim: CitadelSiegeRunSim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  // Siege Charge stamina bar at bottom center-left
  const barW = Math.min(220, w * 0.34);
  const bx = 20;
  const by = h - 34;
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath();
  g.roundRect(bx, by, barW, 14, 7);
  g.fill();
  const frac = Math.max(0, Math.min(1, sim.ramEnergy / 1000));
  const grad = g.createLinearGradient(bx, by, bx + barW, by);
  grad.addColorStop(0, '#f59e0b');
  grad.addColorStop(1, sim.aegisMs > 0 ? '#38bdf8' : '#ef4444');
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5);
  g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#fde68a';
  g.fillText(sim.aegisMs > 0 ? 'ROYAL AEGIS ACTIVE' : sim.ramming ? 'RAM CHARGING!' : 'SIEGE RAM STAMINA', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath();
    g.arc(w - 58, h - 58, 36, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 2.5;
    g.stroke();
    g.font = '800 13px system-ui, sans-serif';
    g.fillStyle = '#fef3c7';
    g.textAlign = 'center';
    g.fillText('VAULT', w - 58, h - 54);
    g.textAlign = 'left';
  }
}
