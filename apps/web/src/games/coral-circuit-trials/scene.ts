import * as Phaser from 'phaser';
import { CCT_H, CCT_W, type CoralCircuitTrialsSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { CoralCircuitAssets } from './assets';
import { handleCoralCircuitPhaserFx } from './fx';

export class CoralCircuitPhaserBridge implements StarPhaserSceneBridge<CoralCircuitTrialsSim, CoralCircuitAssets> {
  private hero!: Phaser.GameObjects.Image;
  private magnetRing!: Phaser.GameObjects.Arc;
  private blastRing!: Phaser.GameObjects.Arc;
  private pearlGfx = new Map<number, Phaser.GameObjects.Container>();
  private spineGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = CCT_W * 0.5;
  private pointerY = CCT_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: CoralCircuitTrialsSim, assets: CoralCircuitAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('cct-world')) scene.textures.addImage('cct-world', assets.world);
    if (!scene.textures.exists('cct-hero')) scene.textures.addImage('cct-hero', assets.hero);
    if (!scene.textures.exists('cct-prop')) scene.textures.addImage('cct-prop', assets.prop);

    const bg = scene.add.image(CCT_W / 2, CCT_H / 2, 'cct-world').setDepth(0);
    bg.setScale(Math.max(CCT_W / bg.width, CCT_H / bg.height)).setTint(0x155e75);
    scene.add.rectangle(CCT_W / 2, CCT_H / 2, CCT_W, CCT_H, 0x04121a, 0.5).setDepth(1);

    this.magnetRing = scene.add.circle(sim.px, sim.py, 245, 0xfde047, 0.08).setStrokeStyle(2.5, 0xfde047, 0.72).setDepth(11).setVisible(false);
    this.blastRing = scene.add.circle(sim.px, sim.py, 190, 0x22d3ee, 0.2).setStrokeStyle(3, 0xfde047, 0.95).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'cct-hero').setDisplaySize(54, 54).setDepth(22);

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

  update(scene: Phaser.Scene, sim: CoralCircuitTrialsSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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
    for (const p of sim.pearls) {
      pIds.add(p.id);
      let c = this.pearlGfx.get(p.id);
      if (!c) {
        const col = p.conch ? 0xfde047 : 0x22d3ee;
        const glow = scene.add.circle(0, 0, p.conch ? 24 : 18, col, 0.25).setStrokeStyle(2, col, 0.9);
        const spr = scene.add.image(0, 0, 'cct-prop').setDisplaySize(p.conch ? 38 : 30, p.conch ? 38 : 30);
        c = scene.add.container(p.x, p.y, [glow, spr]).setDepth(14);
        this.pearlGfx.set(p.id, c);
      }
      c.setPosition(p.x, p.y + Math.sin(nowMs * 0.006 + p.id) * 4);
    }
    for (const [id, c] of this.pearlGfx.entries()) if (!pIds.has(id)) { c.destroy(); this.pearlGfx.delete(id); }

    const sIds = new Set<number>();
    for (const sp of sim.spines) {
      sIds.add(sp.id);
      let c = this.spineGfx.get(sp.id);
      if (!c) {
        const halo = scene.add.circle(0, 0, 22, 0x94a3b8, 0.28).setStrokeStyle(2.5, 0xf87171, 0.95);
        const urchin = scene.add.text(0, 0, '🐡', { fontSize: '24px' }).setOrigin(0.5);
        c = scene.add.container(sp.x, sp.y, [halo, urchin]).setDepth(18);
        this.spineGfx.set(sp.id, c);
      }
      c.setPosition(sp.x, sp.y).setRotation(nowMs * 0.009 + sp.id).setAlpha(sp.shatterMs > 0 ? 0.35 : 1);
    }
    for (const [id, c] of this.spineGfx.entries()) if (!sIds.has(id)) { c.destroy(); this.spineGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleCoralCircuitPhaserFx>[1], volume: number): void {
    handleCoralCircuitPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
