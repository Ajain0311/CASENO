import * as Phaser from 'phaser';
import { SFR_H, SFR_W, type SolarFirebirdRealmSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { SolarFirebirdAssets } from './assets';
import { handleSolarFirebirdPhaserFx } from './fx';

export class SolarFirebirdPhaserBridge implements StarPhaserSceneBridge<SolarFirebirdRealmSim, SolarFirebirdAssets> {
  private hero!: Phaser.GameObjects.Image;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private novaRing!: Phaser.GameObjects.Arc;
  private mobGfx = new Map<number, Phaser.GameObjects.Container>();
  private boltGfx = new Map<number, Phaser.GameObjects.Arc>();
  private featherGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = SFR_W * 0.72;
  private pointerY = SFR_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 680, y: 280 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: SolarFirebirdRealmSim, assets: SolarFirebirdAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('sfr-world')) scene.textures.addImage('sfr-world', assets.world);
    if (!scene.textures.exists('sfr-hero')) scene.textures.addImage('sfr-hero', assets.hero);
    if (!scene.textures.exists('sfr-prop')) scene.textures.addImage('sfr-prop', assets.prop);

    const bg = scene.add.image(SFR_W / 2, SFR_H / 2, 'sfr-world').setDepth(0);
    bg.setScale(Math.max(SFR_W / bg.width, SFR_H / bg.height)).setTint(0x7f1d1d);
    scene.add.rectangle(SFR_W / 2, SFR_H / 2, SFR_W, SFR_H, 0x140504, 0.52).setDepth(1);

    this.beamGfx = scene.add.graphics().setDepth(10).setBlendMode(Phaser.BlendModes.ADD);
    this.novaRing = scene.add.circle(sim.px, sim.py, 225, 0xf97316, 0.16).setStrokeStyle(3, 0xfde047, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'sfr-hero').setDisplaySize(54, 54).setDepth(22);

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

  private buildMob(scene: Phaser.Scene, f: SolarFirebirdRealmSim['foes'][number]): Phaser.GameObjects.Container {
    const c = scene.add.container(f.x, f.y).setDepth(16);
    const col = f.kind === 'brazier' ? 0xfacc15 : f.kind === 'golem' ? 0xf97316 : 0xfb7185;
    const aura = scene.add.circle(0, 0, f.radius + 4, col, 0.25).setStrokeStyle(2, col, 0.9);
    const spr = scene.add.image(0, 0, 'sfr-prop').setDisplaySize(f.radius * 2.1, f.radius * 2.1);
    c.add([aura, spr]);
    const bg = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, 0x090d16, 0.85);
    const hp = scene.add.rectangle(0, -f.radius - 10, f.radius * 2, 5, f.kind === 'brazier' ? 0xfde047 : 0xf97316).setName('hp');
    c.add([bg, hp]);
    return c;
  }

  update(scene: Phaser.Scene, sim: SolarFirebirdRealmSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

      const ax = Math.max(0, Math.min(SFR_W, Math.round(this.pointerX))), ay = Math.max(0, Math.min(SFR_H, Math.round(this.pointerY)));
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
    this.beamGfx.clear();
    this.beamGfx.fillStyle(0xf97316, 0.24);
    this.beamGfx.beginPath(); this.beamGfx.moveTo(sim.px, sim.py);
    this.beamGfx.arc(sim.px, sim.py, 380, ang - 0.56, ang + 0.56, false);
    this.beamGfx.closePath(); this.beamGfx.fillPath();

    const ids = new Set<number>();
    for (const f of sim.foes) {
      ids.add(f.id);
      let c = this.mobGfx.get(f.id);
      if (!c) { c = this.buildMob(scene, f); this.mobGfx.set(f.id, c); }
      c.setPosition(f.x, f.y).setAlpha(f.solidified ? 1 : 0.44);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (f.hp / f.maxHp) * f.radius * 2);
    }
    for (const [id, c] of this.mobGfx.entries()) if (!ids.has(id)) { c.destroy(); this.mobGfx.delete(id); }

    const bIds = new Set<number>();
    for (const b of sim.bolts) {
      bIds.add(b.id);
      let arc = this.boltGfx.get(b.id);
      if (!arc) { arc = scene.add.circle(b.x, b.y, 6, 0xfde047).setStrokeStyle(2, 0xf97316).setDepth(18); this.boltGfx.set(b.id, arc); }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.boltGfx.entries()) if (!bIds.has(id)) { a.destroy(); this.boltGfx.delete(id); }

    const fIds = new Set<number>();
    for (const ft of sim.feathers) {
      fIds.add(ft.id);
      let c = this.featherGfx.get(ft.id);
      if (!c) {
        const bg = scene.add.rectangle(0, 0, 20, 20, ft.upgrade ? 0xfacc15 : 0xf97316).setStrokeStyle(2, 0xffffff);
        const t = scene.add.text(0, 0, ft.upgrade ? '🔥' : '✦', { fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
        c = scene.add.container(ft.x, ft.y, [bg, t]).setDepth(14);
        this.featherGfx.set(ft.id, c);
      }
      c.setPosition(ft.x, ft.y + Math.sin(nowMs * 0.007 + ft.id) * 3);
    }
    for (const [id, c] of this.featherGfx.entries()) if (!fIds.has(id)) { c.destroy(); this.featherGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleSolarFirebirdPhaserFx>[1], volume: number): void {
    handleSolarFirebirdPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
