import * as Phaser from 'phaser';
import { WYRM2D_H, WYRM2D_W, type WyrmCrystalCacheSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { WyrmCacheAssets } from './assets';
import { handleWyrmCachePhaserFx } from './fx';

export class WyrmCachePhaserBridge implements StarPhaserSceneBridge<WyrmCrystalCacheSim, WyrmCacheAssets> {
  private hero!: Phaser.GameObjects.Image;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private novaRing!: Phaser.GameObjects.Arc;
  private foeGfx = new Map<number, Phaser.GameObjects.Container>();
  private boltGfx = new Map<number, Phaser.GameObjects.Arc>();
  private eggGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = WYRM2D_W * 0.72;
  private pointerY = WYRM2D_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 680, y: 280 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: WyrmCrystalCacheSim, assets: WyrmCacheAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('wyrm-world')) scene.textures.addImage('wyrm-world', assets.world);
    if (!scene.textures.exists('wyrm-hero')) scene.textures.addImage('wyrm-hero', assets.hero);
    if (!scene.textures.exists('wyrm-prop')) scene.textures.addImage('wyrm-prop', assets.prop);

    const bg = scene.add.image(WYRM2D_W / 2, WYRM2D_H / 2, 'wyrm-world').setDepth(0);
    bg.setScale(Math.max(WYRM2D_W / bg.width, WYRM2D_H / bg.height)).setTint(0x065f46);
    scene.add.rectangle(WYRM2D_W / 2, WYRM2D_H / 2, WYRM2D_W, WYRM2D_H, 0x02150e, 0.52).setDepth(1);

    this.aimGfx = scene.add.graphics().setDepth(10);
    this.novaRing = scene.add.circle(sim.px, sim.py, 225, 0x34d399, 0.16).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'wyrm-hero').setDisplaySize(54, 54).setDepth(22);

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

  private buildFoe(scene: Phaser.Scene, f: WyrmCrystalCacheSim['foes'][number]): Phaser.GameObjects.Container {
    const c = scene.add.container(f.x, f.y).setDepth(16);
    const col = f.kind === 'golem' ? 0xe11d48 : 0x34d399;
    const aura = scene.add.circle(0, 0, f.radius + 4, col, 0.25).setStrokeStyle(2, col, 0.9);
    const spr = scene.add.image(0, 0, 'wyrm-prop').setDisplaySize(f.radius * 2.1, f.radius * 2.1);
    c.add([aura, spr]);
    const bg = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, 0x090d16, 0.85);
    const hp = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, f.kind === 'golem' ? 0xfb7185 : 0x67e8f9).setName('hp');
    c.add([bg, hp]);
    return c;
  }

  update(scene: Phaser.Scene, sim: WyrmCrystalCacheSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

      const ax = Math.max(0, Math.min(WYRM2D_W, Math.round(this.pointerX))), ay = Math.max(0, Math.min(WYRM2D_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 20) { this.lastAimSent = { x: ax, y: ay }; emitInput([1, ax, ay]); }
      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.novaRing.setPosition(sim.px, sim.py).setVisible(sim.novaFxMs > 0);

    const ang = Math.atan2(sim.aimY - sim.py, sim.aimX - sim.px);
    this.aimGfx.clear();
    this.aimGfx.lineStyle(2, 0x67e8f9, 0.36);
    this.aimGfx.beginPath(); this.aimGfx.moveTo(sim.px, sim.py); this.aimGfx.lineTo(sim.px + Math.cos(ang) * 140, sim.py + Math.sin(ang) * 140); this.aimGfx.strokePath();

    const fIds = new Set<number>();
    for (const f of sim.foes) {
      fIds.add(f.id);
      let c = this.foeGfx.get(f.id);
      if (!c) { c = this.buildFoe(scene, f); this.foeGfx.set(f.id, c); }
      c.setPosition(f.x, f.y);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (f.hp / f.maxHp) * f.radius * 2);
    }
    for (const [id, c] of this.foeGfx.entries()) if (!fIds.has(id)) { c.destroy(); this.foeGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.bolts) {
      bIds.add(b.id);
      let arc = this.boltGfx.get(b.id);
      if (!arc) { arc = scene.add.circle(b.x, b.y, 6, 0x67e8f9).setStrokeStyle(2, 0x059669).setDepth(18); this.boltGfx.set(b.id, arc); }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.boltGfx.entries()) if (!bIds.has(id)) { a.destroy(); this.boltGfx.delete(id); }

    const eIds = new Set<number>();
    for (const eg of sim.eggs) {
      eIds.add(eg.id);
      let c = this.eggGfx.get(eg.id);
      if (!c) {
        const bg = scene.add.rectangle(0, 0, 22, 22, eg.upgrade ? 0xfacc15 : 0x34d399).setStrokeStyle(2, 0xffffff);
        const t = scene.add.text(0, 0, eg.upgrade ? '⚡' : '💎', { fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
        c = scene.add.container(eg.x, eg.y, [bg, t]).setDepth(14);
        this.eggGfx.set(eg.id, c);
      }
      c.setPosition(eg.x, eg.y + Math.sin(nowMs * 0.007 + eg.id) * 3);
    }
    for (const [id, c] of this.eggGfx.entries()) if (!eIds.has(id)) { c.destroy(); this.eggGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleWyrmCachePhaserFx>[1], volume: number): void {
    handleWyrmCachePhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
