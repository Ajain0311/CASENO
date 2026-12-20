import * as Phaser from 'phaser';
import { BUC_H, BUC_W, type BuccaneerMapQuestSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { BuccaneerAssets } from './assets';
import { handleBuccaneerPhaserFx } from './fx';

export class BuccaneerPhaserBridge implements StarPhaserSceneBridge<BuccaneerMapQuestSim, BuccaneerAssets> {
  private hero!: Phaser.GameObjects.Image;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private ringWave!: Phaser.GameObjects.Arc;
  private ghostGfx = new Map<number, Phaser.GameObjects.Container>();
  private ballGfx = new Map<number, Phaser.GameObjects.Arc>();
  private chestGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = BUC_W * 0.72;
  private pointerY = BUC_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 680, y: 280 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: BuccaneerMapQuestSim, assets: BuccaneerAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('buc-world')) scene.textures.addImage('buc-world', assets.world);
    if (!scene.textures.exists('buc-hero')) scene.textures.addImage('buc-hero', assets.hero);
    if (!scene.textures.exists('buc-prop')) scene.textures.addImage('buc-prop', assets.prop);

    const bg = scene.add.image(BUC_W / 2, BUC_H / 2, 'buc-world').setDepth(0);
    bg.setScale(Math.max(BUC_W / bg.width, BUC_H / bg.height)).setTint(0x155e75);
    scene.add.rectangle(BUC_W / 2, BUC_H / 2, BUC_W, BUC_H, 0x03131b, 0.48).setDepth(1);

    this.aimGfx = scene.add.graphics().setDepth(10);
    this.ringWave = scene.add.circle(sim.px, sim.py, 225, 0xfbbf24, 0.16).setStrokeStyle(3, 0xef4444, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'buc-hero').setDisplaySize(54, 54).setDepth(22);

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

  private buildGhost(scene: Phaser.Scene, g: BuccaneerMapQuestSim['ghosts'][number]): Phaser.GameObjects.Container {
    const c = scene.add.container(g.x, g.y).setDepth(16);
    const col = g.kind === 'galleon' ? 0xe11d48 : 0x22d3ee;
    const aura = scene.add.circle(0, 0, g.radius + 4, col, 0.25).setStrokeStyle(2, col, 0.9);
    const spr = scene.add.image(0, 0, 'buc-prop').setDisplaySize(g.radius * 2.2, g.radius * 2.2);
    c.add([aura, spr]);
    const bg = scene.add.rectangle(0, -g.radius - 10, g.radius * 2, 5, 0x090d16, 0.85);
    const hp = scene.add.rectangle(0, -g.radius - 10, g.radius * 2, 5, g.kind === 'galleon' ? 0xef4444 : 0x38bdf8).setName('hp');
    c.add([bg, hp]);
    return c;
  }

  update(scene: Phaser.Scene, sim: BuccaneerMapQuestSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
    if (!paused && this.keys) {
      let mx = 0, my = 0;
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my), qx = Math.round((mx / len) * 100 + 100), qy = Math.round((my / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 8) { this.lastDirSent = { x: qx, y: qy }; emitInput([3, qx, qy]); }
      } else if (this.pointerFollow) {
        const dx = this.pointerX - sim.px, dy = this.pointerY - sim.py, len = Math.max(1, Math.hypot(dx, dy));
        const qx = Math.round((dx / len) * 100 + 100), qy = Math.round((dy / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 10) { this.lastDirSent = { x: qx, y: qy }; emitInput([3, qx, qy]); }
      } else if (this.lastDirSent.x !== 100 || this.lastDirSent.y !== 100) {
        this.lastDirSent = { x: 100, y: 100 }; emitInput([3, 100, 100]);
      }

      const ax = Math.max(0, Math.min(BUC_W, Math.round(this.pointerX))), ay = Math.max(0, Math.min(BUC_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 20) { this.lastAimSent = { x: ax, y: ay }; emitInput([1, ax, ay]); }
      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.ringWave.setPosition(sim.px, sim.py).setVisible(sim.ringFxMs > 0);

    const ang = Math.atan2(sim.aimY - sim.py, sim.aimX - sim.px);
    this.aimGfx.clear();
    this.aimGfx.lineStyle(2, 0xfbbf24, 0.38);
    this.aimGfx.beginPath();
    this.aimGfx.moveTo(sim.px, sim.py);
    this.aimGfx.lineTo(sim.px + Math.cos(ang) * 140, sim.py + Math.sin(ang) * 140);
    this.aimGfx.strokePath();

    const gIds = new Set<number>();
    for (const g of sim.ghosts) {
      gIds.add(g.id);
      let c = this.ghostGfx.get(g.id);
      if (!c) { c = this.buildGhost(scene, g); this.ghostGfx.set(g.id, c); }
      c.setPosition(g.x, g.y);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (g.hp / g.maxHp) * g.radius * 2);
    }
    for (const [id, c] of this.ghostGfx.entries()) if (!gIds.has(id)) { c.destroy(); this.ghostGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.balls) {
      bIds.add(b.id);
      let arc = this.ballGfx.get(b.id);
      if (!arc) { arc = scene.add.circle(b.x, b.y, 6, 0xfbbf24).setStrokeStyle(2, 0x0f172a).setDepth(18); this.ballGfx.set(b.id, arc); }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.ballGfx.entries()) if (!bIds.has(id)) { a.destroy(); this.ballGfx.delete(id); }

    const cIds = new Set<number>();
    for (const ch of sim.chests) {
      cIds.add(ch.id);
      let c = this.chestGfx.get(ch.id);
      if (!c) {
        const bg = scene.add.rectangle(0, 0, 22, 22, ch.upgrade ? 0xf59e0b : 0x38bdf8).setStrokeStyle(2, 0xffffff);
        const t = scene.add.text(0, 0, ch.upgrade ? '💣' : '🪙', { fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
        c = scene.add.container(ch.x, ch.y, [bg, t]).setDepth(14);
        this.chestGfx.set(ch.id, c);
      }
      c.setPosition(ch.x, ch.y + Math.sin(nowMs * 0.007 + ch.id) * 3);
    }
    for (const [id, c] of this.chestGfx.entries()) if (!cIds.has(id)) { c.destroy(); this.chestGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleBuccaneerPhaserFx>[1], volume: number): void {
    handleBuccaneerPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
