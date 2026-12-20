import * as Phaser from 'phaser';
import { GALAXY_H, GALAXY_W, type NumberGalaxyMemorySim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { GalaxyAssets } from './assets';
import { handleGalaxyPhaserFx } from './fx';

export class GalaxyPhaserBridge implements StarPhaserSceneBridge<NumberGalaxyMemorySim, GalaxyAssets> {
  private hero!: Phaser.GameObjects.Image;
  private echoRing!: Phaser.GameObjects.Arc;
  private runeGfx = new Map<number, Phaser.GameObjects.Container>();
  private wraithGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = GALAXY_W / 2;
  private pointerY = GALAXY_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: NumberGalaxyMemorySim, assets: GalaxyAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('galaxy-world')) scene.textures.addImage('galaxy-world', assets.world);
    if (!scene.textures.exists('galaxy-hero')) scene.textures.addImage('galaxy-hero', assets.hero);
    if (!scene.textures.exists('galaxy-prop')) scene.textures.addImage('galaxy-prop', assets.prop);

    const bg = scene.add.image(GALAXY_W / 2, GALAXY_H / 2, 'galaxy-world').setDepth(0);
    bg.setScale(Math.max(GALAXY_W / bg.width, GALAXY_H / bg.height)).setTint(0x4c1d95);
    scene.add.rectangle(GALAXY_W / 2, GALAXY_H / 2, GALAXY_W, GALAXY_H, 0x070514, 0.65).setDepth(1);

    this.echoRing = scene.add.circle(sim.px, sim.py, 290, 0xa855f7, 0.14).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(18).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'galaxy-hero').setDisplaySize(54, 54).setDepth(22);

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

  update(scene: Phaser.Scene, sim: NumberGalaxyMemorySim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

    this.echoRing.setPosition(sim.px, sim.py).setVisible(sim.echoFxMs > 0);
    this.hero.setPosition(sim.px, sim.py).setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);

    const rIds = new Set<number>();
    for (const r of sim.runes) {
      rIds.add(r.id);
      let c = this.runeGfx.get(r.id);
      if (!c) {
        const ring = scene.add.circle(0, 0, 22, 0xc084fc, 0.2).setStrokeStyle(2, 0xfef08a);
        const spr = scene.add.image(0, 0, 'galaxy-prop').setDisplaySize(38, 38);
        c = scene.add.container(r.x, r.y, [ring, spr]).setDepth(14);
        this.runeGfx.set(r.id, c);
      }
      c.setPosition(r.x, r.y + Math.sin(nowMs * 0.005 + r.id) * 3);
      c.setAlpha(r.revealed ? 1 : 0.35);
    }
    for (const [id, c] of this.runeGfx.entries()) if (!rIds.has(id)) { c.destroy(); this.runeGfx.delete(id); }

    const wIds = new Set<number>();
    for (const w of sim.wraiths) {
      wIds.add(w.id);
      let c = this.wraithGfx.get(w.id);
      if (!c) {
        const body = scene.add.circle(0, 0, 18, 0xe11d48, 0.85).setStrokeStyle(3, 0xfca5a5);
        c = scene.add.container(w.x, w.y, [body]).setDepth(16);
        this.wraithGfx.set(w.id, c);
      }
      c.setPosition(w.x, w.y).setAlpha(w.stunMs > 0 ? 0.42 : 1);
    }
    for (const [id, c] of this.wraithGfx.entries()) if (!wIds.has(id)) { c.destroy(); this.wraithGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleGalaxyPhaserFx>[1], volume: number): void {
    handleGalaxyPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
