import * as Phaser from 'phaser';
import { LANTERN_H, LANTERN_W, type LanternFestivalTilesSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { LanternAssets } from './assets';
import { handleLanternPhaserFx } from './fx';

const HUE_HEX = [0xf43f5e, 0xfacc15, 0x34d399] as const;

export class LanternPhaserBridge implements StarPhaserSceneBridge<LanternFestivalTilesSim, LanternAssets> {
  private hero!: Phaser.GameObjects.Image;
  private wakeRing!: Phaser.GameObjects.Arc;
  private traySlots: Phaser.GameObjects.Arc[] = [];
  private lanternGfx = new Map<number, Phaser.GameObjects.Container>();
  private bargeGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = LANTERN_W / 2;
  private pointerY = LANTERN_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: LanternFestivalTilesSim, assets: LanternAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('lantern-world')) scene.textures.addImage('lantern-world', assets.world);
    if (!scene.textures.exists('lantern-hero')) scene.textures.addImage('lantern-hero', assets.hero);
    if (!scene.textures.exists('lantern-prop')) scene.textures.addImage('lantern-prop', assets.prop);

    const bg = scene.add.image(LANTERN_W / 2, LANTERN_H / 2, 'lantern-world').setDepth(0);
    bg.setScale(Math.max(LANTERN_W / bg.width, LANTERN_H / bg.height)).setTint(0x064e3b);
    scene.add.rectangle(LANTERN_W / 2, LANTERN_H / 2, LANTERN_W, LANTERN_H, 0x04120c, 0.6).setDepth(1);

    // 3-Slot Lantern Trio Tray floating beside skiff
    for (let i = 0; i < 3; i++) {
      this.traySlots.push(scene.add.circle(0, 0, 7, 0x0f172a, 0.85).setStrokeStyle(2, 0xffffff, 0.7).setDepth(24));
    }

    this.wakeRing = scene.add.circle(sim.px, sim.py, 200, 0x38bdf8, 0.16).setStrokeStyle(3, 0x34d399, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'lantern-hero').setDisplaySize(54, 54).setDepth(22);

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

  update(scene: Phaser.Scene, sim: LanternFestivalTilesSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

    this.hero.setPosition(sim.px, sim.py + Math.sin(nowMs * 0.008) * 3);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.wakeRing.setPosition(sim.px, sim.py).setVisible(sim.wakeFxMs > 0);
    for (let i = 0; i < 3; i++) {
      const slot = this.traySlots[i]!;
      slot.setPosition(sim.px - 18 + i * 18, sim.py - 36);
      const h = sim.tray[i];
      slot.setFillStyle(h !== undefined ? HUE_HEX[h] : 0x0f172a, h !== undefined ? 1 : 0.65);
    }

    const lIds = new Set<number>();
    for (const l of sim.lanterns) {
      lIds.add(l.id);
      let c = this.lanternGfx.get(l.id);
      if (!c) {
        const col = HUE_HEX[l.hue];
        const bg = scene.add.circle(0, 0, 20, col, 0.35).setStrokeStyle(3, col, 1);
        const spr = scene.add.image(0, 0, 'lantern-prop').setDisplaySize(32, 32);
        c = scene.add.container(l.x, l.y, [bg, spr]).setDepth(14);
        this.lanternGfx.set(l.id, c);
      }
      c.setPosition(l.x, l.y + Math.sin(nowMs * 0.005 + l.id) * 3);
    }
    for (const [id, c] of this.lanternGfx.entries()) if (!lIds.has(id)) { c.destroy(); this.lanternGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.barges) {
      bIds.add(b.id);
      let c = this.bargeGfx.get(b.id);
      if (!c) {
        const hull = scene.add.rectangle(0, 0, 44, 20, 0xdc2626).setStrokeStyle(2, 0xfef08a);
        c = scene.add.container(b.x, b.y, [hull]).setDepth(16);
        this.bargeGfx.set(b.id, c);
      }
      c.setPosition(b.x, b.y).setAlpha(b.stunMs > 0 ? 0.42 : 1);
    }
    for (const [id, c] of this.bargeGfx.entries()) if (!bIds.has(id)) { c.destroy(); this.bargeGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleLanternPhaserFx>[1], volume: number): void {
    handleLanternPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
