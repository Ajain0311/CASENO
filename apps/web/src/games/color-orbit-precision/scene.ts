import * as Phaser from 'phaser';
import { CHROMA_H, CHROMA_W, type ColorOrbitPrecisionSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { ColorOrbitAssets } from './assets';
import { handleColorOrbitPhaserFx } from './fx';

const POLARITY_HEX = [0x22d3ee, 0xf59e0b, 0xf43f5e] as const;

export class ColorOrbitPhaserBridge implements StarPhaserSceneBridge<ColorOrbitPrecisionSim, ColorOrbitAssets> {
  private hero!: Phaser.GameObjects.Image;
  private shieldHalo!: Phaser.GameObjects.Arc;
  private novaRing!: Phaser.GameObjects.Arc;
  private orbGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = CHROMA_W / 2;
  private pointerY = CHROMA_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: ColorOrbitPrecisionSim, assets: ColorOrbitAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('chroma-world')) scene.textures.addImage('chroma-world', assets.world);
    if (!scene.textures.exists('chroma-hero')) scene.textures.addImage('chroma-hero', assets.hero);
    if (!scene.textures.exists('chroma-prop')) scene.textures.addImage('chroma-prop', assets.prop);

    const bg = scene.add.image(CHROMA_W / 2, CHROMA_H / 2, 'chroma-world').setDepth(0);
    bg.setScale(Math.max(CHROMA_W / bg.width, CHROMA_H / bg.height)).setTint(0x312e81);
    scene.add.rectangle(CHROMA_W / 2, CHROMA_H / 2, CHROMA_W, CHROMA_H, 0x090716, 0.65).setDepth(1);

    const rings = scene.add.graphics().setDepth(2);
    rings.lineStyle(1, 0xa855f7, 0.16);
    for (let r = 80; r <= 320; r += 80) rings.strokeCircle(CHROMA_W / 2, CHROMA_H / 2, r);

    this.shieldHalo = scene.add.circle(sim.px, sim.py, 36, POLARITY_HEX[sim.polarity], 0.25).setStrokeStyle(4, POLARITY_HEX[sim.polarity], 0.95).setDepth(20);
    this.novaRing = scene.add.circle(sim.px, sim.py, 160, 0xffffff, 0.12).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'chroma-hero').setDisplaySize(50, 50).setDepth(22);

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

  update(scene: Phaser.Scene, sim: ColorOrbitPrecisionSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

    const col = POLARITY_HEX[sim.polarity];
    this.shieldHalo.setPosition(sim.px, sim.py).setFillStyle(col, 0.25).setStrokeStyle(4, col, 0.95);
    this.novaRing.setPosition(sim.px, sim.py).setVisible(sim.novaFxMs > 0);
    this.hero.setPosition(sim.px, sim.py).setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);

    const seen = new Set<number>();
    for (const o of sim.orbs) {
      seen.add(o.id);
      let c = this.orbGfx.get(o.id);
      if (!c) {
        const oc = POLARITY_HEX[o.color];
        const bg = scene.add.circle(0, 0, 20, oc, 0.3).setStrokeStyle(3, oc, 1);
        const spr = scene.add.image(0, 0, 'chroma-prop').setDisplaySize(28, 28);
        c = scene.add.container(o.x, o.y, [bg, spr]).setDepth(16);
        this.orbGfx.set(o.id, c);
      }
      c.setPosition(o.x, o.y + Math.sin(nowMs * 0.005 + o.id) * 2);
      c.setScale(o.color === sim.polarity ? 1.12 : 0.92);
    }
    for (const [id, c] of this.orbGfx.entries()) if (!seen.has(id)) { c.destroy(); this.orbGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleColorOrbitPhaserFx>[1], volume: number): void {
    handleColorOrbitPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
