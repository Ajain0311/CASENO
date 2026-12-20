import * as Phaser from 'phaser';
import {
  CORE_X,
  CORE_Y,
  OUTPOST_H,
  OUTPOST_W,
  type CyberDrone,
  type LastLightOutpostSim,
} from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { OutpostAssets } from './assets';
import { handleOutpostPhaserFx } from './fx';

export class OutpostPhaserBridge
  implements StarPhaserSceneBridge<LastLightOutpostSim, OutpostAssets>
{
  private hero!: Phaser.GameObjects.Image;
  private coreBeacon!: Phaser.GameObjects.Image;
  private coreRing!: Phaser.GameObjects.Arc;
  private aimLine!: Phaser.GameObjects.Graphics;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private droneGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
  };
  private pointerX = OUTPOST_W * 0.78;
  private pointerY = CORE_Y;
  private pointerFireQueue: Array<{ x: number; y: number }> = [];
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(
    scene: Phaser.Scene,
    sim: LastLightOutpostSim,
    assets: OutpostAssets,
    opts: { reducedMotion: boolean; width: number; height: number },
  ): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('outpost-world')) scene.textures.addImage('outpost-world', assets.world);
    if (!scene.textures.exists('outpost-hero')) scene.textures.addImage('outpost-hero', assets.hero);
    if (!scene.textures.exists('outpost-core')) scene.textures.addImage('outpost-core', assets.prop);

    const bg = scene.add.image(CORE_X, CORE_Y, 'outpost-world').setDepth(0);
    const sc = Math.max(OUTPOST_W / bg.width, OUTPOST_H / bg.height);
    bg.setScale(sc).setTint(0x083344);

    scene.add.rectangle(CORE_X, CORE_Y, OUTPOST_W, OUTPOST_H, 0x040b14, 0.65).setDepth(1);
    const grid = scene.add.graphics().setDepth(2);
    grid.lineStyle(1, 0x06b6d4, 0.16);
    for (let r = 80; r <= 480; r += 80) grid.strokeCircle(CORE_X, CORE_Y, r);
    grid.lineStyle(2, 0x22d3ee, 0.45);
    grid.strokeRect(10, 10, OUTPOST_W - 20, OUTPOST_H - 20);

    // Central Power Core
    this.coreRing = scene.add
      .circle(CORE_X, CORE_Y, 46, 0x06b6d4, 0.18)
      .setStrokeStyle(4, 0x67e8f9, 0.9)
      .setDepth(8);
    this.coreBeacon = scene.add.image(CORE_X, CORE_Y, 'outpost-core').setDisplaySize(54, 54).setDepth(9);

    this.aimLine = scene.add.graphics().setDepth(12);
    this.beamGfx = scene.add.graphics().setDepth(24).setBlendMode(Phaser.BlendModes.ADD);

    this.hero = scene.add.image(sim.px, sim.py, 'outpost-hero').setDisplaySize(48, 48).setDepth(22);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      this.pointerFireQueue.push({ x: p.x, y: p.y });
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      if (p.isDown) this.pointerFireQueue.push({ x: p.x, y: p.y });
    });

    if (scene.input.keyboard) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        w: scene.input.keyboard.addKey(K.W),
        a: scene.input.keyboard.addKey(K.A),
        s: scene.input.keyboard.addKey(K.S),
        d: scene.input.keyboard.addKey(K.D),
        up: scene.input.keyboard.addKey(K.UP),
        down: scene.input.keyboard.addKey(K.DOWN),
        left: scene.input.keyboard.addKey(K.LEFT),
        right: scene.input.keyboard.addKey(K.RIGHT),
        space: scene.input.keyboard.addKey(K.SPACE),
        shift: scene.input.keyboard.addKey(K.SHIFT),
      };
    }
  }

  private buildDrone(scene: Phaser.Scene, d: CyberDrone): Phaser.GameObjects.Container {
    const c = scene.add.container(d.x, d.y).setDepth(16);
    const col = d.kind === 'tank' ? 0xf97316 : 0xe11d48;
    const hex = scene.add.circle(0, 0, d.radius, col).setStrokeStyle(3, 0xfef08a).setName('body');
    const eye = scene.add.circle(0, 0, Math.max(4, d.radius * 0.35), 0x090d16);
    c.add([hex, eye]);
    if (d.maxHp > 1) {
      const bg = scene.add.rectangle(0, -d.radius - 10, d.radius * 2, 5, 0x090d16, 0.85);
      const hp = scene.add.rectangle(0, -d.radius - 10, d.radius * 2, 5, 0x22d3ee).setName('hp');
      c.add([bg, hp]);
    }
    return c;
  }

  update(
    scene: Phaser.Scene,
    sim: LastLightOutpostSim,
    _dtSec: number,
    nowMs: number,
    emitInput: (e: TickEmit) => void,
    _volume: number,
    isPausedOrIntro: boolean,
  ): void {
    if (!isPausedOrIntro && this.keys) {
      let mx = 0;
      let my = 0;
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        const qx = Math.round((mx / len) * 100 + 100);
        const qy = Math.round((my / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 8) {
          this.lastDirSent = { x: qx, y: qy };
          emitInput([3, qx, qy]);
        }
      } else if (this.lastDirSent.x !== 100 || this.lastDirSent.y !== 100) {
        this.lastDirSent = { x: 100, y: 100 };
        emitInput([3, 100, 100]);
      }

      if (this.pointerFireQueue.length > 0 && sim.fireCdMs <= 0) {
        const shot = this.pointerFireQueue.pop()!;
        this.pointerFireQueue.length = 0;
        emitInput([1, Math.max(0, Math.min(OUTPOST_W, Math.round(shot.x))), Math.max(0, Math.min(OUTPOST_H, Math.round(shot.y)))]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        if (sim.empCharge >= 100) {
          emitInput([2, CORE_X, CORE_Y]);
        } else if (sim.fireCdMs <= 0) {
          emitInput([1, Math.max(0, Math.min(OUTPOST_W, Math.round(this.pointerX))), Math.max(0, Math.min(OUTPOST_H, Math.round(this.pointerY)))]);
        }
      }
    }

    this.coreRing.setScale(1 + Math.sin(nowMs * 0.005) * 0.06);
    this.coreRing.setStrokeStyle(4, sim.coreShields === 1 ? 0xef4444 : 0x67e8f9, 0.9);
    this.coreBeacon.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.5 : 1);

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);

    // Subtle targeting laser sight from hero toward pointer
    this.aimLine.clear();
    this.aimLine.lineStyle(1.5, 0x67e8f9, 0.35);
    const ang = Math.atan2(this.pointerY - sim.py, this.pointerX - sim.px);
    this.aimLine.lineBetween(sim.px, sim.py, sim.px + Math.cos(ang) * 460, sim.py + Math.sin(ang) * 460);

    // Render active piercing railgun beams
    this.beamGfx.clear();
    for (const b of sim.beams) {
      const a = Math.max(0, b.ttlMs / 160);
      this.beamGfx.lineStyle(14 * a, 0x06b6d4, 0.45 * a);
      this.beamGfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
      this.beamGfx.lineStyle(4 * a, 0xffffff, 0.95 * a);
      this.beamGfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }

    const dIds = new Set<number>();
    for (const d of sim.drones) {
      dIds.add(d.id);
      let c = this.droneGfx.get(d.id);
      if (!c) {
        c = this.buildDrone(scene, d);
        this.droneGfx.set(d.id, c);
      }
      c.setPosition(d.x, d.y);
      const body = c.getByName('body') as Phaser.GameObjects.Arc | null;
      if (body) body.setFillStyle(d.flashMs > 0 ? 0xffffff : d.kind === 'tank' ? 0xf97316 : 0xe11d48);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (d.hp / d.maxHp) * d.radius * 2);
    }
    for (const [id, c] of this.droneGfx.entries()) {
      if (!dIds.has(id)) { c.destroy(); this.droneGfx.delete(id); }
    }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleOutpostPhaserFx>[1], volume: number): void {
    handleOutpostPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
