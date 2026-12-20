import * as THREE from 'three';
import type { FeatherFrenzySim } from '@caseno/shared/gaming';
import type { Star3DSceneContext } from '../star-kit/Star3DHost';
import type { Feather3DAssets } from './assets';

export interface Feather3DSceneState {
  birdGroup: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  tailGroup: THREE.Group;
  objMeshes: Map<number, THREE.Object3D>;
  feathers: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; ttl: number }>;
  canopyFloorTex: THREE.CanvasTexture;
  flapPhase: number;
}

function makeCanopyFloorTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#065f46');
  grad.addColorStop(0.5, '#047857');
  grad.addColorStop(1, '#064e3b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.2)' : 'rgba(6, 78, 59, 0.35)';
    g.beginPath();
    g.arc((i * 73) % 512, (i * 97) % 512, 16 + (i % 24), 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildScarletMacaw(): {
  birdGroup: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  tailGroup: THREE.Group;
} {
  const birdGroup = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });

  // Streamlined body pointing downrange (-Z)
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), redMat);
  body.scale.set(0.85, 0.8, 1.55);
  body.castShadow = true;
  birdGroup.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), redMat);
  head.position.set(0, 0.16, -0.66);
  head.castShadow = true;
  birdGroup.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 8), beakMat);
  beak.rotation.x = -Math.PI / 2 - 0.2;
  beak.position.set(0, 0.1, -0.96);
  birdGroup.add(beak);

  // Left & Right articulated wings
  const makeWing = (side: number) => {
    const wg = new THREE.Group();
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.56), goldMat);
    inner.position.set(side * 0.42, 0, 0);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.48), blueMat);
    outer.position.set(side * 1.15, -0.02, 0.08);
    wg.add(inner, outer);
    wg.position.set(side * 0.26, 0.08, -0.1);
    return wg;
  };
  const wingL = makeWing(-1);
  const wingR = makeWing(1);
  birdGroup.add(wingL, wingR);

  // Sweeping macaw tail feathers (+Z)
  const tailGroup = new THREE.Group();
  for (let i = -1; i <= 1; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 1.25), i === 0 ? redMat : blueMat);
    f.position.set(i * 0.14, 0, 0.95);
    f.rotation.y = -i * 0.14;
    tailGroup.add(f);
  }
  birdGroup.add(tailGroup);

  return { birdGroup, wingL, wingR, tailGroup };
}

function buildFeatherItem(it: FeatherFrenzySim['items'][number]): THREE.Object3D {
  const g = new THREE.Group();
  if (it.kind === 'balloon' || it.kind === 'spark') {
    const palette = [0xf43f5e, 0x38bdf8, 0xa855f7, 0x22c55e];
    const col = it.kind === 'spark' ? 0xfacc15 : palette[it.id % palette.length]!;
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: it.kind === 'spark' ? 0xeab308 : col,
      emissiveIntensity: it.kind === 'spark' ? 0.65 : 0.2,
      roughness: 0.22,
      metalness: 0.1,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(it.kind === 'spark' ? 0.85 : 0.68, 14, 12), mat);
    sphere.scale.set(0.95, 1.15, 0.95);
    sphere.castShadow = true;
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 8), mat);
    knot.position.y = -0.85;
    g.add(sphere, knot);
    if (it.kind === 'spark') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.08, 8, 18),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      g.add(halo);
    }
  } else if (it.kind === 'hoop') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.16, 10, 22),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xf43f5e, emissiveIntensity: 0.5, metalness: 0.4 }),
    );
    g.add(ring);
  } else {
    // Spinning wooden bamboo windmill hazard
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.45, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }),
    );
    hub.rotation.x = Math.PI / 2;
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x9a3412, emissiveIntensity: 0.25, roughness: 0.55 });
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.35, 0.14), bladeMat);
      b.rotation.z = (i * Math.PI) / 2;
      b.position.set(Math.sin((i * Math.PI) / 2) * 1.15, Math.cos((i * Math.PI) / 2) * 1.15, 0);
      blades.add(b);
    }
    g.add(hub, blades);
  }
  g.position.set(it.x, it.y, it.z);
  return g;
}

export function initFeather3D(
  ctx: Star3DSceneContext<FeatherFrenzySim, Feather3DAssets>,
): Feather3DSceneState {
  ctx.scene.background = ctx.assets.worldTexture;
  ctx.scene.fog = new THREE.FogExp2(0x064e3b, 0.0085);

  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x064e3b, 1.15);
  ctx.scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.5);
  sun.position.set(10, 22, 14);
  ctx.scene.add(sun);

  const canopyFloorTex = makeCanopyFloorTex();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 160),
    new THREE.MeshStandardMaterial({ map: canopyFloorTex, roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -56);
  ctx.scene.add(floor);

  const rig = buildScarletMacaw();
  ctx.scene.add(rig.birdGroup);

  ctx.camera.position.set(0, 7.2, 8.6);
  ctx.camera.lookAt(0, 6.2, -16);

  return {
    ...rig,
    objMeshes: new Map(),
    feathers: [],
    canopyFloorTex,
    flapPhase: 0,
  };
}

export function updateFeather3D(
  ctx: Star3DSceneContext<FeatherFrenzySim, Feather3DAssets>,
  state: Feather3DSceneState,
  dtSec: number,
  nowSec: number,
): void {
  const { sim } = ctx;
  const dz = sim.speed * dtSec;
  state.canopyFloorTex.offset.y -= dz * 0.06;
  state.flapPhase += dtSec * (sim.swoopMs > 0 ? 22 : 12);

  state.birdGroup.position.set(sim.birdX, sim.birdY, 0);
  state.birdGroup.rotation.z = THREE.MathUtils.lerp(
    state.birdGroup.rotation.z,
    sim.swoopMs > 0 ? state.birdGroup.rotation.z + 12 * dtSec : -sim.vx * 0.045,
    Math.min(1, dtSec * 12),
  );
  state.birdGroup.rotation.x = THREE.MathUtils.lerp(state.birdGroup.rotation.x, sim.vy * 0.04, Math.min(1, dtSec * 10));
  state.birdGroup.visible = sim.invulnMs <= 0 || Math.floor(nowSec * 16) % 2 === 0;

  const flap = Math.sin(state.flapPhase) * 0.55;
  state.wingL.rotation.z = flap;
  state.wingR.rotation.z = -flap;
  state.tailGroup.rotation.x = Math.sin(nowSec * 6) * 0.12;

  ctx.camera.position.x = THREE.MathUtils.lerp(ctx.camera.position.x, sim.birdX * 0.52, Math.min(1, dtSec * 7));
  ctx.camera.position.y = THREE.MathUtils.lerp(ctx.camera.position.y, sim.birdY + 1.1, Math.min(1, dtSec * 7));
  ctx.camera.lookAt(sim.birdX * 0.3, sim.birdY, -16);
  ctx.camera.fov = THREE.MathUtils.lerp(ctx.camera.fov, sim.swoopMs > 0 ? 67 : 56 + (sim.speed - 24) * 0.3, Math.min(1, dtSec * 6));
  ctx.camera.updateProjectionMatrix();

  const seen = new Set<number>();
  for (const it of sim.items) {
    if (it.hit) continue;
    seen.add(it.id);
    let m = state.objMeshes.get(it.id);
    if (!m) {
      m = buildFeatherItem(it);
      ctx.scene.add(m);
      state.objMeshes.set(it.id, m);
    }
    m.position.set(it.x, it.y, it.z);
    if (it.kind === 'windmill') {
      m.children[1]!.rotation.z = nowSec * 3.8;
    } else if (it.kind === 'spark') {
      m.rotation.y = nowSec * 3;
    } else if (it.kind === 'balloon') {
      m.position.y = it.y + Math.sin(nowSec * 3 + it.id) * 0.25;
    }
  }
  for (const [id, mesh] of state.objMeshes.entries()) {
    if (!seen.has(id)) {
      ctx.scene.remove(mesh);
      state.objMeshes.delete(id);
    }
  }
}

export function drawFeatherOverlay(
  g: CanvasRenderingContext2D,
  sim: FeatherFrenzySim,
  w: number,
  h: number,
  isTouch: boolean,
): void {
  const ready = sim.swoopCdMs <= 0;
  const frac = ready ? 1 : 1 - sim.swoopCdMs / 1400;
  const bx = 20;
  const by = h - 34;
  const barW = Math.min(200, w * 0.32);
  g.fillStyle = 'rgba(15,23,42,0.78)';
  g.beginPath();
  g.roundRect(bx, by, barW, 14, 7);
  g.fill();
  g.fillStyle = sim.swoopMs > 0 ? '#fde047' : ready ? '#fb7185' : '#64748b';
  g.beginPath();
  g.roundRect(bx + 2, by + 2, (barW - 4) * frac, 10, 5);
  g.fill();
  g.font = '700 11px system-ui, sans-serif';
  g.fillStyle = '#fecdd3';
  g.fillText(sim.swoopMs > 0 ? 'FIESTA SWOOP INVULN!' : ready ? 'SWOOP READY (CLICK / SPACE)' : 'RECHARGING SWOOP...', bx, by - 6);

  if (isTouch) {
    g.fillStyle = 'rgba(15,23,42,0.68)';
    g.beginPath();
    g.arc(w - 58, h - 58, 36, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = ready ? '#fde047' : '#64748b';
    g.lineWidth = 2.5;
    g.stroke();
    g.font = '800 13px system-ui, sans-serif';
    g.fillStyle = '#fef3c7';
    g.textAlign = 'center';
    g.fillText('SWOOP', w - 58, h - 54);
    g.textAlign = 'left';
  }
}
