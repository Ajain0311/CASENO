import * as Phaser from 'phaser';
import {
  ALTAR_X,
  ALTAR_Y,
  WYRM_H,
  WYRM_W,
  type WyrmSentinelTrialSim,
} from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { WyrmAssets } from './assets';
import { handleWyrmPhaserFx } from './fx';

export class WyrmPhaserBridge
  implements StarPhaserSceneBridge<WyrmSentinelTrialSim, WyrmAssets>
{
  private hero!: Phaser.GameObjects.Image;
  private roarRing!: Phaser.GameObjects.Arc;
  private altarGems: Phaser.GameObjects.Arc[] = [];
  private foeGfx = new Map<number, Phaser.GameObjects.Container>();
  private flameGfx = new Map<number, Phaser.GameObjects.Arc>();
  private scaleGfx = new Map<number, Phaser.GameObjects.Arc>();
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
  private pointerFollow = false;
  private pointerX = ALTAR_X + 120;
  private pointerY = ALTAR_Y;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 600, y: 280 };
  private reducedMotion = false;

  create(
    scene: Phaser.Scene,
    sim: WyrmSentinelTrialSim,
    assets: WyrmAssets,
    opts: { reducedMotion: boolean; width: number; height: number },
  ): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('wyrm-world')) scene.textures.addImage('wyrm-world', assets.world);
    if (!scene.textures.exists('wyrm-hero')) scene.textures.addImage('wyrm-hero', assets.hero);
    if (!scene.textures.exists('wyrm-prop')) scene.textures.addImage('wyrm-prop', assets.prop);

    const bg = scene.add.image(ALTAR_X, ALTAR_Y, 'wyrm-world').setDepth(0);
    const sc = Math.max(WYRM_W / bg.width, WYRM_H / bg.height);
    bg.setScale(sc).setTint(0x7c2d12);

    scene.add.rectangle(ALTAR_X, ALTAR_Y, WYRM_W, WYRM_H, 0x160703, 0.6).setDepth(1);
    const grid = scene.add.graphics().setDepth(2);
    grid.lineStyle(2, 0xea580c, 0.35);
    grid.strokeCircle(ALTAR_X, ALTAR_Y, 44);
    grid.lineStyle(1, 0xf97316, 0.2);
    grid.strokeCircle(ALTAR_X, ALTAR_Y, 130);
    grid.strokeRect(10, 10, WYRM_W - 20, WYRM_H - 20);

    // Nest Altar & 3 Golden Gems
    scene.add.circle(ALTAR_X, ALTAR_Y, 34, 0xf59e0b, 0.22).setStrokeStyle(3, 0xfde047, 0.9).setDepth(8);
    for (let i = 0; i < 3; i++) {
      const gem = scene.add.circle(ALTAR_X, ALTAR_Y, 9, 0x34d399).setStrokeStyle(2, 0xfef08a).setDepth(9);
      this.altarGems.push(gem);
    }

    this.roarRing = scene.add
      .circle(sim.dx, sim.dy, 230, 0xf97316, 0.16)
      .setStrokeStyle(3, 0xfef08a, 0.9)
      .setDepth(19)
      .setVisible(false);

    this.hero = scene.add.image(sim.dx, sim.dy, 'wyrm-hero').setDisplaySize(58, 58).setDepth(22);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerFollow = true;
      this.pointerX = p.x;
      this.pointerY = p.y;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      if (p.isDown) this.pointerFollow = true;
    });
    scene.input.on('pointerup', () => {
      this.pointerFollow = false;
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

  private buildFoe(scene: Phaser.Scene, f: WyrmSentinelTrialSim['foes'][number]): Phaser.GameObjects.Container {
    const c = scene.add.container(f.x, f.y).setDepth(16);
    const col = f.kind === 'wyvern' ? 0xe11d48 : 0xf97316;
    const aura = scene.add.circle(0, 0, f.radius + 4, col, 0.24).setStrokeStyle(2, col, 0.85);
    const spr = scene.add.image(0, 0, 'wyrm-prop').setDisplaySize(f.radius * 2.4, f.radius * 2.4).setName('spr');
    c.add([aura, spr]);
    if (f.maxHp > 1) {
      const bg = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, 0x090d16, 0.85);
      const hp = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, 0xfef08a).setName('hp');
      c.add([bg, hp]);
    }
    return c;
  }

  update(
    scene: Phaser.Scene,
    sim: WyrmSentinelTrialSim,
    _dtSec: number,
    nowMs: number,
    emitInput: (e: TickEmit) => void,
    _volume: number,
    isPausedOrIntro: boolean,
  ): void {
    // Orbiting altar gems match sim.gems
    for (let i = 0; i < 3; i++) {
      const g = this.altarGems[i]!;
      const visible = i < sim.gems;
      g.setVisible(visible);
      if (visible) {
        const a = nowMs * 0.0025 + (i * Math.PI * 2) / 3;
        g.setPosition(ALTAR_X + Math.cos(a) * 20, ALTAR_Y + Math.sin(a) * 20);
      }
    }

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
      } else if (this.pointerFollow) {
        const dx = this.pointerX - sim.dx;
        const dy = this.pointerY - sim.dy;
        const len = Math.max(1, Math.hypot(dx, dy));
        const qx = Math.round((dx / len) * 100 + 100);
        const qy = Math.round((dy / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 10) {
          this.lastDirSent = { x: qx, y: qy };
          emitInput([3, qx, qy]);
        }
      } else if (this.lastDirSent.x !== 100 || this.lastDirSent.y !== 100) {
        this.lastDirSent = { x: 100, y: 100 };
        emitInput([3, 100, 100]);
      }

      const ax = Math.max(0, Math.min(WYRM_W, Math.round(this.pointerX)));
      const ay = Math.max(0, Math.min(WYRM_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 22) {
        this.lastAimSent = { x: ax, y: ay };
        emitInput([1, ax, ay]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.dx), Math.round(sim.dy)]);
      }
    }

    this.hero.setPosition(sim.dx, sim.dy + Math.sin(nowMs * 0.008) * 3);
    this.hero.setFlipX(this.pointerX < sim.dx);
    this.roarRing.setPosition(sim.dx, sim.dy).setVisible(sim.roarFxMs > 0);

    // Sync Foes
    const fIds = new Set<number>();
    for (const f of sim.foes) {
      fIds.add(f.id);
      let c = this.foeGfx.get(f.id);
      if (!c) {
        c = this.buildFoe(scene, f);
        this.foeGfx.set(f.id, c);
      }
      c.setPosition(f.x, f.y);
      const spr = c.getByName('spr') as Phaser.GameObjects.Image | null;
      if (spr) spr.setFlipX(f.x > ALTAR_X);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (f.hp / f.maxHp) * f.radius * 2);
    }
    for (const [id, c] of this.foeGfx.entries()) {
      if (!fIds.has(id)) { c.destroy(); this.foeGfx.delete(id); }
    }

    // Sync Flame Orbs
    const bIds = new Set<number>();
    for (const b of sim.flames) {
      bIds.add(b.id);
      let arc = this.flameGfx.get(b.id);
      if (!arc) {
        arc = scene.add.circle(b.x, b.y, 7, 0xfef08a).setStrokeStyle(2, 0xf97316).setDepth(18);
        this.flameGfx.set(b.id, arc);
      }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.flameGfx.entries()) {
      if (!bIds.has(id)) { a.destroy(); this.flameGfx.delete(id); }
    }

    // Sync Wyrm Scales
    const sIds = new Set<number>();
    for (const s of sim.scales) {
      sIds.add(s.id);
      let arc = this.scaleGfx.get(s.id);
      if (!arc) {
        arc = scene.add.circle(s.x, s.y, 9, 0x34d399).setStrokeStyle(2, 0xffffff).setDepth(14);
        this.scaleGfx.set(s.id, arc);
      }
      arc.setPosition(s.x, s.y + Math.sin(nowMs * 0.007 + s.id) * 3);
    }
    for (const [id, a] of this.scaleGfx.entries()) {
      if (!sIds.has(id)) { a.destroy(); this.scaleGfx.delete(id); }
    }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleWyrmPhaserFx>[1], volume: number): void {
    handleWyrmPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
