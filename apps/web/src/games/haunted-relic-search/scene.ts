import * as Phaser from 'phaser';
import { HAUNTED_H, HAUNTED_W, type HauntedRelicSearchSim, type SpiritMob } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { HauntedAssets } from './assets';
import { handleHauntedPhaserFx } from './fx';

export class HauntedPhaserBridge implements StarPhaserSceneBridge<HauntedRelicSearchSim, HauntedAssets> {
  private hero!: Phaser.GameObjects.Image;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private chimeRing!: Phaser.GameObjects.Arc;
  private spiritGfx = new Map<number, Phaser.GameObjects.Container>();
  private boltGfx = new Map<number, Phaser.GameObjects.Arc>();
  private vialGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = HAUNTED_W * 0.72;
  private pointerY = HAUNTED_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 680, y: 280 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: HauntedRelicSearchSim, assets: HauntedAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('haunted-world')) scene.textures.addImage('haunted-world', assets.world);
    if (!scene.textures.exists('haunted-hero')) scene.textures.addImage('haunted-hero', assets.hero);
    if (!scene.textures.exists('haunted-prop')) scene.textures.addImage('haunted-prop', assets.prop);

    const bg = scene.add.image(HAUNTED_W / 2, HAUNTED_H / 2, 'haunted-world').setDepth(0);
    bg.setScale(Math.max(HAUNTED_W / bg.width, HAUNTED_H / bg.height)).setTint(0x4c1d95);
    scene.add.rectangle(HAUNTED_W / 2, HAUNTED_H / 2, HAUNTED_W, HAUNTED_H, 0x090514, 0.68).setDepth(1);

    this.beamGfx = scene.add.graphics().setDepth(10).setBlendMode(Phaser.BlendModes.ADD);
    this.chimeRing = scene.add.circle(sim.px, sim.py, 220, 0xc084fc, 0.16).setStrokeStyle(3, 0xfef08a, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'haunted-hero').setDisplaySize(54, 54).setDepth(22);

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

  private buildSpirit(scene: Phaser.Scene, s: SpiritMob): Phaser.GameObjects.Container {
    const c = scene.add.container(s.x, s.y).setDepth(16);
    const col = s.kind === 'casket' ? 0xfacc15 : s.kind === 'poltergeist' ? 0xe11d48 : 0xa855f7;
    const aura = scene.add.circle(0, 0, s.radius + 4, col, 0.25).setStrokeStyle(2, col, 0.9).setName('aura');
    const spr = scene.add.image(0, 0, 'haunted-prop').setDisplaySize(s.radius * 2.2, s.radius * 2.2).setName('spr');
    c.add([aura, spr]);
    const bg = scene.add.rectangle(0, -s.radius - 10, s.radius * 2, 5, 0x090d16, 0.85);
    const hp = scene.add.rectangle(0, -s.radius - 10, s.radius * 2, 5, s.kind === 'casket' ? 0xfacc15 : 0xc084fc).setName('hp');
    c.add([bg, hp]);
    return c;
  }

  update(scene: Phaser.Scene, sim: HauntedRelicSearchSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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

      const ax = Math.max(0, Math.min(HAUNTED_W, Math.round(this.pointerX))), ay = Math.max(0, Math.min(HAUNTED_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 20) { this.lastAimSent = { x: ax, y: ay }; emitInput([1, ax, ay]); }
      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.chimeRing.setPosition(sim.px, sim.py).setVisible(sim.chimeFxMs > 0);

    const ang = Math.atan2(sim.aimY - sim.py, sim.aimX - sim.px);
    this.beamGfx.clear();
    this.beamGfx.fillStyle(0xe879f9, 0.24);
    this.beamGfx.beginPath();
    this.beamGfx.moveTo(sim.px, sim.py);
    this.beamGfx.arc(sim.px, sim.py, 360, ang - 0.48, ang + 0.48, false);
    this.beamGfx.closePath();
    this.beamGfx.fillPath();

    const sIds = new Set<number>();
    for (const s of sim.spirits) {
      sIds.add(s.id);
      let c = this.spiritGfx.get(s.id);
      if (!c) { c = this.buildSpirit(scene, s); this.spiritGfx.set(s.id, c); }
      c.setPosition(s.x, s.y);
      c.setAlpha(s.solidified ? 1 : 0.36);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (s.hp / s.maxHp) * s.radius * 2);
    }
    for (const [id, c] of this.spiritGfx.entries()) if (!sIds.has(id)) { c.destroy(); this.spiritGfx.delete(id); }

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

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleHauntedPhaserFx>[1], volume: number): void {
    handleHauntedPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
