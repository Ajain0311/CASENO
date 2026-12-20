import * as Phaser from 'phaser';
import { TROP_H, TROP_W, type TropicalFruitClustersSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { TropicalAssets } from './assets';
import { handleTropicalPhaserFx } from './fx';

export class TropicalPhaserBridge implements StarPhaserSceneBridge<TropicalFruitClustersSim, TropicalAssets> {
  private hero!: Phaser.GameObjects.Image;
  private pulseRing!: Phaser.GameObjects.Arc;
  private magAura!: Phaser.GameObjects.Arc;
  private clusterGfx = new Map<number, Phaser.GameObjects.Container>();
  private bladeGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = TROP_W / 2;
  private pointerY = TROP_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: TropicalFruitClustersSim, assets: TropicalAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('trop-world')) scene.textures.addImage('trop-world', assets.world);
    if (!scene.textures.exists('trop-hero')) scene.textures.addImage('trop-hero', assets.hero);
    if (!scene.textures.exists('trop-prop')) scene.textures.addImage('trop-prop', assets.prop);

    const bg = scene.add.image(TROP_W / 2, TROP_H / 2, 'trop-world').setDepth(0);
    bg.setScale(Math.max(TROP_W / bg.width, TROP_H / bg.height)).setTint(0x047857);
    scene.add.rectangle(TROP_W / 2, TROP_H / 2, TROP_W, TROP_H, 0x031510, 0.45).setDepth(1);

    this.magAura = scene.add.circle(sim.px, sim.py, 50, 0xfacc15, 0.16).setStrokeStyle(2, 0xfacc15, 0.85).setDepth(19).setVisible(false);
    this.pulseRing = scene.add.circle(sim.px, sim.py, 190, 0xfb7185, 0.18).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(20).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'trop-hero').setDisplaySize(54, 54).setDepth(22);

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

  update(scene: Phaser.Scene, sim: TropicalFruitClustersSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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
    this.pulseRing.setPosition(sim.px, sim.py).setVisible(sim.pulseFxMs > 0);
    this.magAura.setPosition(sim.px, sim.py).setVisible(sim.magnetMs > 0);

    const cIds = new Set<number>();
    for (const c of sim.clusters) {
      if (c.taken) continue;
      cIds.add(c.id);
      let box = this.clusterGfx.get(c.id);
      if (!box) {
        const aura = scene.add.circle(0, 0, c.smoothie ? 20 : 15, c.smoothie ? 0xfacc15 : 0x34d399, 0.25).setStrokeStyle(2, c.smoothie ? 0xfef08a : 0x6ee7b7, 0.95);
        const spr = scene.add.image(0, 0, 'trop-prop').setDisplaySize(c.smoothie ? 34 : 26, c.smoothie ? 34 : 26);
        box = scene.add.container(c.x, c.y, [aura, spr]).setDepth(15);
        this.clusterGfx.set(c.id, box);
      }
      box.setPosition(c.x, c.y + Math.sin(nowMs * 0.006 + c.id) * 3);
    }
    for (const [id, c] of this.clusterGfx.entries()) if (!cIds.has(id)) { c.destroy(); this.clusterGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.blades) {
      if (!b.alive) continue;
      bIds.add(b.id);
      let c = this.bladeGfx.get(b.id);
      if (!c) {
        const poly = scene.add.polygon(0, 0, [0, -22, 18, -6, 12, 20, -14, 18, -18, -6], b.shatterMs > 0 ? 0xfacc15 : 0xf43f5e, 0.92).setStrokeStyle(2.5, 0xfef08a);
        c = scene.add.container(b.x, b.y, [poly]).setDepth(16);
        this.bladeGfx.set(b.id, c);
      }
      c.setPosition(b.x, b.y).setRotation(nowMs * 0.008 * (b.id % 2 === 0 ? 1 : -1)).setAlpha(b.shatterMs > 0 ? 0.45 : 1);
    }
    for (const [id, c] of this.bladeGfx.entries()) if (!bIds.has(id)) { c.destroy(); this.bladeGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleTropicalPhaserFx>[1], volume: number): void {
    handleTropicalPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
