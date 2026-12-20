import * as Phaser from 'phaser';
import { PEPPER_H, PEPPER_W, type PepperTripleHeatSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { PepperAssets } from './assets';
import { handlePepperPhaserFx } from './fx';

export class PepperPhaserBridge implements StarPhaserSceneBridge<PepperTripleHeatSim, PepperAssets> {
  private hero!: Phaser.GameObjects.Image;
  private magnetRing!: Phaser.GameObjects.Arc;
  private blastRing!: Phaser.GameObjects.Arc;
  private pepperGfx = new Map<number, Phaser.GameObjects.Container>();
  private cleaverGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = PEPPER_W * 0.5;
  private pointerY = PEPPER_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: PepperTripleHeatSim, assets: PepperAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('pepper-world')) scene.textures.addImage('pepper-world', assets.world);
    if (!scene.textures.exists('pepper-hero')) scene.textures.addImage('pepper-hero', assets.hero);
    if (!scene.textures.exists('pepper-prop')) scene.textures.addImage('pepper-prop', assets.prop);

    const bg = scene.add.image(PEPPER_W / 2, PEPPER_H / 2, 'pepper-world').setDepth(0);
    bg.setScale(Math.max(PEPPER_W / bg.width, PEPPER_H / bg.height)).setTint(0x991b1b);
    scene.add.rectangle(PEPPER_W / 2, PEPPER_H / 2, PEPPER_W, PEPPER_H, 0x180404, 0.5).setDepth(1);

    this.magnetRing = scene.add.circle(sim.px, sim.py, 245, 0xfacc15, 0.08).setStrokeStyle(2.5, 0xfacc15, 0.72).setDepth(11).setVisible(false);
    this.blastRing = scene.add.circle(sim.px, sim.py, 190, 0xef4444, 0.2).setStrokeStyle(3, 0xfacc15, 0.95).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'pepper-hero').setDisplaySize(54, 54).setDepth(22);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.pointerFollow = true; this.pointerX = p.x; this.pointerY = p.y; });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => { this.pointerX = p.x; this.pointerY = p.y; if (p.isDown) this.pointerFollow = true; });
    scene.input.on('pointerup', () => { this.pointerFollow = false; });

    if (scene.input.keyboard) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        w: scene.input.keyboard.addKey(K.W), a: scene.input.keyboard.addKey(K.A), s: scene.input.keyboard.addKey(K.S), d: scene.input.keyboard.addKey(K.D),
        up: scene.input.keyboard.addKey(K.UP), down: scene.input.keyboard.addKey(K.DOWN), left: scene.input.keyboard.addKey(K.LEFT), right: scene.input.keyboard.addKey(K.RIGHT),
        space: scene.input.keyboard.addKey(K.SPACE), shift: scene.input.keyboard.addKey(K.SHIFT),
      };
    }
  }

  update(scene: Phaser.Scene, sim: PepperTripleHeatSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
    if (!paused && this.keys) {
      let mx = 0, my = 0;
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my), qx = Math.round((mx / len) * 100 + 100), qy = Math.round((my / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 8) { this.lastDirSent = { x: qx, y: qy }; emitInput([2, qx, qy]); }
      } else if (this.pointerFollow) {
        const dx = this.pointerX - sim.px, dy = this.pointerY - sim.py, len = Math.max(1, Math.hypot(dx, dy));
        const qx = Math.round((dx / len) * 100 + 100), qy = Math.round((dy / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 10) { this.lastDirSent = { x: qx, y: qy }; emitInput([2, qx, qy]); }
      } else if (this.lastDirSent.x !== 100 || this.lastDirSent.y !== 100) {
        this.lastDirSent = { x: 100, y: 100 }; emitInput([2, 100, 100]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([1, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(sim.dirX < -0.1);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.magnetRing.setPosition(sim.px, sim.py).setVisible(sim.magnetMs > 0);
    this.blastRing.setPosition(sim.px, sim.py).setVisible(sim.blastFxMs > 0);

    const pIds = new Set<number>();
    for (const p of sim.peppers) {
      pIds.add(p.id);
      let c = this.pepperGfx.get(p.id);
      if (!c) {
        const col = p.salsa ? 0xfacc15 : 0xef4444;
        const glow = scene.add.circle(0, 0, p.salsa ? 24 : 18, col, 0.25).setStrokeStyle(2, col, 0.9);
        const spr = scene.add.image(0, 0, 'pepper-prop').setDisplaySize(p.salsa ? 38 : 30, p.salsa ? 38 : 30);
        c = scene.add.container(p.x, p.y, [glow, spr]).setDepth(14);
        this.pepperGfx.set(p.id, c);
      }
      c.setPosition(p.x, p.y + Math.sin(nowMs * 0.006 + p.id) * 4);
    }
    for (const [id, c] of this.pepperGfx.entries()) if (!pIds.has(id)) { c.destroy(); this.pepperGfx.delete(id); }

    const cIds = new Set<number>();
    for (const cl of sim.cleavers) {
      cIds.add(cl.id);
      let c = this.cleaverGfx.get(cl.id);
      if (!c) {
        const halo = scene.add.circle(0, 0, 22, 0x94a3b8, 0.28).setStrokeStyle(2.5, 0xf87171, 0.95);
        const blade = scene.add.text(0, 0, '🔪', { fontSize: '24px' }).setOrigin(0.5);
        c = scene.add.container(cl.x, cl.y, [halo, blade]).setDepth(18);
        this.cleaverGfx.set(cl.id, c);
      }
      c.setPosition(cl.x, cl.y).setRotation(nowMs * 0.009 + cl.id).setAlpha(cl.shatterMs > 0 ? 0.35 : 1);
    }
    for (const [id, c] of this.cleaverGfx.entries()) if (!cIds.has(id)) { c.destroy(); this.cleaverGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handlePepperPhaserFx>[1], volume: number): void {
    handlePepperPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
