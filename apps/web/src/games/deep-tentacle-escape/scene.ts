import * as Phaser from 'phaser';
import { TENTACLE_H, TENTACLE_W, type DeepTentacleEscapeSim, type OceanPrey } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { TentacleAssets } from './assets';
import { handleTentaclePhaserFx } from './fx';

export class TentaclePhaserBridge implements StarPhaserSceneBridge<DeepTentacleEscapeSim, TentacleAssets> {
  private squid!: Phaser.GameObjects.Image;
  private dashGlow!: Phaser.GameObjects.Arc;
  private armGfx!: Phaser.GameObjects.Graphics;
  private preyGfx = new Map<number, Phaser.GameObjects.Container>();
  private shotGfx = new Map<number, Phaser.GameObjects.Arc>();
  private pearlGfx = new Map<number, Phaser.GameObjects.Arc>();
  private bubbles: Phaser.GameObjects.Arc[] = [];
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
  private pointerX = TENTACLE_W * 0.65;
  private pointerY = TENTACLE_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 650, y: 280 };
  private reducedMotion = false;

  create(
    scene: Phaser.Scene,
    sim: DeepTentacleEscapeSim,
    assets: TentacleAssets,
    opts: { reducedMotion: boolean; width: number; height: number },
  ): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('deep-world')) scene.textures.addImage('deep-world', assets.world);
    if (!scene.textures.exists('deep-hero')) scene.textures.addImage('deep-hero', assets.hero);

    const bg = scene.add.image(TENTACLE_W / 2, TENTACLE_H / 2, 'deep-world').setDepth(0);
    bg.setScale(Math.max(TENTACLE_W / bg.width, TENTACLE_H / bg.height)).setTint(0x0c4a6e);
    scene.add.rectangle(TENTACLE_W / 2, TENTACLE_H / 2, TENTACLE_W, TENTACLE_H, 0x021226, 0.58).setDepth(1);

    for (let i = 0; i < 28; i += 1) {
      const b = scene.add
        .circle(Phaser.Math.Between(20, TENTACLE_W - 20), Phaser.Math.Between(20, TENTACLE_H - 20), 2 + (i % 4), 0x67e8f9, 0.35)
        .setDepth(2);
      this.bubbles.push(b);
    }

    this.armGfx = scene.add.graphics().setDepth(14);
    this.dashGlow = scene.add
      .circle(sim.squidX, sim.squidY, 34, 0x22d3ee, 0.2)
      .setStrokeStyle(3, 0x67e8f9, 0.9)
      .setDepth(18)
      .setVisible(false);

    this.squid = scene.add.image(sim.squidX, sim.squidY, 'deep-hero').setDisplaySize(54, 54).setDepth(20);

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

  private createPrey(scene: Phaser.Scene, p: OceanPrey): Phaser.GameObjects.Container {
    const c = scene.add.container(p.x, p.y).setDepth(15);
    const fill = p.kind === 'mine' ? 0xf43f5e : p.kind === 'jelly' ? 0xc084fc : 0xfbbf24;
    const stroke = p.kind === 'mine' ? 0xfda4af : 0xfef08a;
    const body = scene.add.circle(0, 0, p.radius, fill).setStrokeStyle(3, stroke);
    const core = scene.add.circle(0, 0, p.radius * 0.38, 0xffffff, 0.75);
    c.add([body, core]);
    return c;
  }

  update(
    scene: Phaser.Scene,
    sim: DeepTentacleEscapeSim,
    dtSec: number,
    nowMs: number,
    emitInput: (e: TickEmit) => void,
    _volume: number,
    isPausedOrIntro: boolean,
  ): void {
    for (const b of this.bubbles) {
      b.y -= 30 * dtSec;
      if (b.y < 10) b.y = TENTACLE_H - 10;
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
        const dx = this.pointerX - sim.squidX;
        const dy = this.pointerY - sim.squidY;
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

      const ax = Math.max(0, Math.min(TENTACLE_W, Math.round(this.pointerX)));
      const ay = Math.max(0, Math.min(TENTACLE_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 24) {
        this.lastAimSent = { x: ax, y: ay };
        emitInput([1, ax, ay]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.squidX), Math.round(sim.squidY)]);
      }
    }

    this.squid.setPosition(sim.squidX, sim.squidY);
    this.squid.setAngle(Phaser.Math.Clamp(sim.squidVx * 0.05, -20, 20));
    this.squid.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.dashGlow.setPosition(sim.squidX, sim.squidY).setVisible(sim.dashMs > 0);

    // Draw Articulated Kraken Tentacle Arms + Glowing Weak-Point Tips
    this.armGfx.clear();
    for (const arm of sim.arms) {
      const tip = sim.getArmTip(arm);
      const baseX = arm.side === 'left' ? 0 : arm.side === 'right' ? TENTACLE_W : arm.anchorPos;
      const baseY = arm.side === 'top' ? 0 : arm.side === 'bottom' ? TENTACLE_H : arm.anchorPos;

      const midX = (baseX + tip.x) / 2 + Math.sin(nowMs * 0.008 + arm.id) * 18;
      const midY = (baseY + tip.y) / 2 + Math.cos(nowMs * 0.008 + arm.id) * 18;

      if (arm.telegraphMs > 0) {
        this.armGfx.lineStyle(3, 0xf43f5e, 0.38);
        this.armGfx.strokeCircle(tip.x, tip.y, 26 + Math.sin(nowMs * 0.02) * 5);
      }

      this.armGfx.lineStyle(22, 0x9f1239, 0.92);
      this.armGfx.beginPath();
      this.armGfx.moveTo(baseX, baseY);
      this.armGfx.lineTo(midX, midY);
      this.armGfx.lineTo(tip.x, tip.y);
      this.armGfx.strokePath();

      this.armGfx.lineStyle(12, 0xfb7185, 0.8);
      this.armGfx.beginPath();
      this.armGfx.moveTo(baseX, baseY);
      this.armGfx.lineTo(midX, midY);
      this.armGfx.lineTo(tip.x, tip.y);
      this.armGfx.strokePath();

      // Glowing weak-point sucker bulb at tip!
      this.armGfx.fillStyle(0xfde047, 0.95);
      this.armGfx.fillCircle(tip.x, tip.y, 13);
      this.armGfx.lineStyle(3, 0xffffff, 0.85);
      this.armGfx.strokeCircle(tip.x, tip.y, 13);
    }

    // Prey
    const pIds = new Set<number>();
    for (const p of sim.prey) {
      pIds.add(p.id);
      let c = this.preyGfx.get(p.id);
      if (!c) {
        c = this.createPrey(scene, p);
        this.preyGfx.set(p.id, c);
      }
      c.setPosition(p.x, p.y);
    }
    for (const [id, c] of this.preyGfx.entries()) {
      if (!pIds.has(id)) { c.destroy(); this.preyGfx.delete(id); }
    }

    // Ink Torpedoes
    const sIds = new Set<number>();
    for (const s of sim.shots) {
      sIds.add(s.id);
      let arc = this.shotGfx.get(s.id);
      if (!arc) {
        arc = scene.add.circle(s.x, s.y, 7, 0x67e8f9).setStrokeStyle(2, 0xffffff).setDepth(16);
        this.shotGfx.set(s.id, arc);
      }
      arc.setPosition(s.x, s.y);
    }
    for (const [id, a] of this.shotGfx.entries()) {
      if (!sIds.has(id)) { a.destroy(); this.shotGfx.delete(id); }
    }

    // Pearls
    const plIds = new Set<number>();
    for (const pl of sim.pearls) {
      plIds.add(pl.id);
      let arc = this.pearlGfx.get(pl.id);
      if (!arc) {
        arc = scene.add.circle(pl.x, pl.y, pl.upgrade ? 11 : 8, pl.upgrade ? 0xfbbf24 : 0x5eead4).setStrokeStyle(2, 0xffffff).setDepth(12);
        this.pearlGfx.set(pl.id, arc);
      }
      arc.setPosition(pl.x, pl.y + Math.sin(nowMs * 0.006 + pl.id) * 2.5);
    }
    for (const [id, a] of this.pearlGfx.entries()) {
      if (!plIds.has(id)) { a.destroy(); this.pearlGfx.delete(id); }
    }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleTentaclePhaserFx>[1], volume: number): void {
    handleTentaclePhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
