import * as Phaser from 'phaser';
import { POLAR_H, POLAR_W, type PolarCompassBoardSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { PolarAssets } from './assets';
import { handlePolarPhaserFx } from './fx';

export class PolarPhaserBridge implements StarPhaserSceneBridge<PolarCompassBoardSim, PolarAssets> {
  private hero!: Phaser.GameObjects.Image;
  private heatRing!: Phaser.GameObjects.Arc;
  private magAura!: Phaser.GameObjects.Arc;
  private beaconGfx = new Map<number, Phaser.GameObjects.Container>();
  private bergGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = POLAR_W / 2;
  private pointerY = POLAR_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: PolarCompassBoardSim, assets: PolarAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('polar-world')) scene.textures.addImage('polar-world', assets.world);
    if (!scene.textures.exists('polar-hero')) scene.textures.addImage('polar-hero', assets.hero);
    if (!scene.textures.exists('polar-prop')) scene.textures.addImage('polar-prop', assets.prop);

    const bg = scene.add.image(POLAR_W / 2, POLAR_H / 2, 'polar-world').setDepth(0);
    bg.setScale(Math.max(POLAR_W / bg.width, POLAR_H / bg.height)).setTint(0x0369a1);
    scene.add.rectangle(POLAR_W / 2, POLAR_H / 2, POLAR_W, POLAR_H, 0x041220, 0.45).setDepth(1);

    this.magAura = scene.add.circle(sim.px, sim.py, 48, 0xfacc15, 0.14).setStrokeStyle(2, 0xfacc15, 0.85).setDepth(19).setVisible(false);
    this.heatRing = scene.add.circle(sim.px, sim.py, 185, 0xf97316, 0.18).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(20).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'polar-hero').setDisplaySize(54, 54).setDepth(22);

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

  update(scene: Phaser.Scene, sim: PolarCompassBoardSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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
    this.heatRing.setPosition(sim.px, sim.py).setVisible(sim.heatFxMs > 0);
    this.magAura.setPosition(sim.px, sim.py).setVisible(sim.magnetMs > 0);

    const bIds = new Set<number>();
    for (const b of sim.beacons) {
      if (b.taken) continue;
      bIds.add(b.id);
      let c = this.beaconGfx.get(b.id);
      if (!c) {
        const aura = scene.add.circle(0, 0, b.aurora ? 20 : 15, b.aurora ? 0xfacc15 : 0x38bdf8, 0.25).setStrokeStyle(2, b.aurora ? 0xfef08a : 0x7dd3fc, 0.95);
        const spr = scene.add.image(0, 0, 'polar-prop').setDisplaySize(b.aurora ? 34 : 26, b.aurora ? 34 : 26);
        c = scene.add.container(b.x, b.y, [aura, spr]).setDepth(15);
        this.beaconGfx.set(b.id, c);
      }
      c.setPosition(b.x, b.y + Math.sin(nowMs * 0.006 + b.id) * 3);
    }
    for (const [id, c] of this.beaconGfx.entries()) if (!bIds.has(id)) { c.destroy(); this.beaconGfx.delete(id); }

    const gIds = new Set<number>();
    for (const g of sim.bergs) {
      if (!g.alive) continue;
      gIds.add(g.id);
      let c = this.bergGfx.get(g.id);
      if (!c) {
        const poly = scene.add.polygon(0, 0, [0, -24, 22, -8, 16, 20, -18, 18, -22, -6], g.shatterMs > 0 ? 0xfb923c : 0xe0f2fe, 0.92).setStrokeStyle(2.5, 0x38bdf8);
        c = scene.add.container(g.x, g.y, [poly]).setDepth(16);
        this.bergGfx.set(g.id, c);
      }
      c.setPosition(g.x, g.y);
      c.setRotation(nowMs * 0.0012 * (g.id % 2 === 0 ? 1 : -1));
      c.setAlpha(g.shatterMs > 0 ? 0.45 : 1);
    }
    for (const [id, c] of this.bergGfx.entries()) if (!gIds.has(id)) { c.destroy(); this.bergGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handlePolarPhaserFx>[1], volume: number): void {
    handlePolarPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
