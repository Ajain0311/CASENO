import * as Phaser from 'phaser';
import { NC_H, NC_W, type NightCitadelMazeSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { NightCitadelAssets } from './assets';
import { handleNightCitadelPhaserFx } from './fx';

export class NightCitadelPhaserBridge implements StarPhaserSceneBridge<NightCitadelMazeSim, NightCitadelAssets> {
  private hero!: Phaser.GameObjects.Image;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private wardRing!: Phaser.GameObjects.Arc;
  private mobGfx = new Map<number, Phaser.GameObjects.Container>();
  private boltGfx = new Map<number, Phaser.GameObjects.Arc>();
  private vialGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = NC_W * 0.72;
  private pointerY = NC_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 680, y: 280 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: NightCitadelMazeSim, assets: NightCitadelAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('nc-world')) scene.textures.addImage('nc-world', assets.world);
    if (!scene.textures.exists('nc-hero')) scene.textures.addImage('nc-hero', assets.hero);
    if (!scene.textures.exists('nc-prop')) scene.textures.addImage('nc-prop', assets.prop);

    const bg = scene.add.image(NC_W / 2, NC_H / 2, 'nc-world').setDepth(0);
    bg.setScale(Math.max(NC_W / bg.width, NC_H / bg.height)).setTint(0x4c1d95);
    scene.add.rectangle(NC_W / 2, NC_H / 2, NC_W, NC_H, 0x070512, 0.62).setDepth(1);

    this.beamGfx = scene.add.graphics().setDepth(10).setBlendMode(Phaser.BlendModes.ADD);
    this.wardRing = scene.add.circle(sim.px, sim.py, 225, 0xc084fc, 0.16).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'nc-hero').setDisplaySize(54, 54).setDepth(22);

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

  private buildMob(scene: Phaser.Scene, w: NightCitadelMazeSim['wraiths'][number]): Phaser.GameObjects.Container {
    const c = scene.add.container(w.x, w.y).setDepth(16);
    const col = w.kind === 'brazier' ? 0xfacc15 : w.kind === 'sentinel' ? 0xe11d48 : 0xa855f7;
    const aura = scene.add.circle(0, 0, w.radius + 4, col, 0.25).setStrokeStyle(2, col, 0.9);
    const spr = scene.add.image(0, 0, 'nc-prop').setDisplaySize(w.radius * 2.1, w.radius * 2.1);
    c.add([aura, spr]);
    const bg = scene.add.rectangle(0, -w.radius - 10, w.radius * 2, 5, 0x090d16, 0.85);
    const hp = scene.add.rectangle(0, -w.radius - 10, w.radius * 2, 5, w.kind === 'brazier' ? 0xfacc15 : 0xc084fc).setName('hp');
    c.add([bg, hp]);
    return c;
  }

  update(scene: Phaser.Scene, sim: NightCitadelMazeSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

      const ax = Math.max(0, Math.min(NC_W, Math.round(this.pointerX))), ay = Math.max(0, Math.min(NC_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 20) { this.lastAimSent = { x: ax, y: ay }; emitInput([1, ax, ay]); }
      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.wardRing.setPosition(sim.px, sim.py).setVisible(sim.wardFxMs > 0);

    const ang = Math.atan2(sim.aimY - sim.py, sim.aimX - sim.px);
    this.beamGfx.clear();
    this.beamGfx.fillStyle(0xc084fc, 0.25);
    this.beamGfx.beginPath(); this.beamGfx.moveTo(sim.px, sim.py);
    this.beamGfx.arc(sim.px, sim.py, 360, ang - 0.48, ang + 0.48, false);
    this.beamGfx.closePath(); this.beamGfx.fillPath();

    const ids = new Set<number>();
    for (const w of sim.wraiths) {
      ids.add(w.id);
      let c = this.mobGfx.get(w.id);
      if (!c) { c = this.buildMob(scene, w); this.mobGfx.set(w.id, c); }
      c.setPosition(w.x, w.y).setAlpha(w.solidified ? 1 : 0.42);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (w.hp / w.maxHp) * w.radius * 2);
    }
    for (const [id, c] of this.mobGfx.entries()) if (!ids.has(id)) { c.destroy(); this.mobGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.bolts) {
      bIds.add(b.id);
      let arc = this.boltGfx.get(b.id);
      if (!arc) { arc = scene.add.circle(b.x, b.y, 6, 0xfef08a).setStrokeStyle(2, 0xc084fc).setDepth(18); this.boltGfx.set(b.id, arc); }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.boltGfx.entries()) if (!bIds.has(id)) { a.destroy(); this.boltGfx.delete(id); }

    const vIds = new Set<number>();
    for (const v of sim.vials) {
      vIds.add(v.id);
      let c = this.vialGfx.get(v.id);
      if (!c) {
        const bg = scene.add.rectangle(0, 0, 20, 20, v.upgrade ? 0xc084fc : 0x38bdf8).setStrokeStyle(2, 0xffffff);
        const t = scene.add.text(0, 0, v.upgrade ? '⚡' : '✦', { fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
        c = scene.add.container(v.x, v.y, [bg, t]).setDepth(14);
        this.vialGfx.set(v.id, c);
      }
      c.setPosition(v.x, v.y + Math.sin(nowMs * 0.007 + v.id) * 3);
    }
    for (const [id, c] of this.vialGfx.entries()) if (!vIds.has(id)) { c.destroy(); this.vialGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleNightCitadelPhaserFx>[1], volume: number): void {
    handleNightCitadelPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
