import * as Phaser from 'phaser';
import { CLOVER_DUCK_POND, CLOVER_H, CLOVER_W, type CloverDuckPondSim } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { CloverAssets } from './assets';
import { handleCloverPhaserFx } from './fx';

void CLOVER_DUCK_POND;

export class CloverPhaserBridge implements StarPhaserSceneBridge<CloverDuckPondSim, CloverAssets> {
  private hero!: Phaser.GameObjects.Image;
  private rainbowAura!: Phaser.GameObjects.Arc;
  private splashRing!: Phaser.GameObjects.Arc;
  private cloverGfx = new Map<number, Phaser.GameObjects.Container>();
  private pikeGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key; a: Phaser.Input.Keyboard.Key; s: Phaser.Input.Keyboard.Key; d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key; down: Phaser.Input.Keyboard.Key; left: Phaser.Input.Keyboard.Key; right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key; shift: Phaser.Input.Keyboard.Key;
  };
  private pointerFollow = false;
  private pointerX = CLOVER_W / 2;
  private pointerY = CLOVER_H / 2;
  private lastDirSent = { x: 100, y: 100 };
  private reducedMotion = false;

  create(scene: Phaser.Scene, sim: CloverDuckPondSim, assets: CloverAssets, opts: { reducedMotion: boolean; width: number; height: number }): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('clover-world')) scene.textures.addImage('clover-world', assets.world);
    if (!scene.textures.exists('clover-hero')) scene.textures.addImage('clover-hero', assets.hero);
    if (!scene.textures.exists('clover-prop')) scene.textures.addImage('clover-prop', assets.prop);

    const bg = scene.add.image(CLOVER_W / 2, CLOVER_H / 2, 'clover-world').setDepth(0);
    bg.setScale(Math.max(CLOVER_W / bg.width, CLOVER_H / bg.height)).setTint(0x065f46);
    scene.add.rectangle(CLOVER_W / 2, CLOVER_H / 2, CLOVER_W, CLOVER_H, 0x022c22, 0.55).setDepth(1);

    const ripples = scene.add.graphics().setDepth(2);
    ripples.lineStyle(1, 0x34d399, 0.16);
    for (let y = 70; y < CLOVER_H; y += 70) ripples.lineBetween(20, y, CLOVER_W - 20, y);

    this.rainbowAura = scene.add.circle(sim.px, sim.py, 42, 0xfacc15, 0.2).setStrokeStyle(3, 0x34d399, 0.9).setDepth(18).setVisible(false);
    this.splashRing = scene.add.circle(sim.px, sim.py, 190, 0x38bdf8, 0.16).setStrokeStyle(3, 0xa7f3d0, 0.9).setDepth(19).setVisible(false);
    this.hero = scene.add.image(sim.px, sim.py, 'clover-hero').setDisplaySize(58, 58).setDepth(22);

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

  update(scene: Phaser.Scene, sim: CloverDuckPondSim, _dtSec: number, nowMs: number, emitInput: (e: TickEmit) => void, _v: number, paused: boolean): void {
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
    this.hero.setFlipX(sim.dirX < -0.1);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.rainbowAura.setPosition(sim.px, sim.py).setVisible(sim.rainbowMs > 0);
    this.splashRing.setPosition(sim.px, sim.py).setVisible(sim.splashFxMs > 0);

    const cIds = new Set<number>();
    for (const c of sim.clovers) {
      cIds.add(c.id);
      let ctr = this.cloverGfx.get(c.id);
      if (!ctr) {
        const ring = c.fourLeaf ? scene.add.circle(0, 0, 22, 0xfacc15, 0.25).setStrokeStyle(2, 0xfef08a) : scene.add.circle(0, 0, 16, 0x34d399, 0.15);
        const spr = scene.add.image(0, 0, 'clover-prop').setDisplaySize(c.fourLeaf ? 38 : 30, c.fourLeaf ? 38 : 30);
        ctr = scene.add.container(c.x, c.y, [ring, spr]).setDepth(14);
        this.cloverGfx.set(c.id, ctr);
      }
      ctr.setPosition(c.x, c.y + Math.sin(nowMs * 0.005 + c.id) * 3);
    }
    for (const [id, ctr] of this.cloverGfx.entries()) if (!cIds.has(id)) { ctr.destroy(); this.cloverGfx.delete(id); }

    const pIds = new Set<number>();
    for (const pk of sim.pikes) {
      pIds.add(pk.id);
      let ctr = this.pikeGfx.get(pk.id);
      if (!ctr) {
        const body = scene.add.ellipse(0, 0, 42, 18, 0xe11d48).setStrokeStyle(2, 0xfef08a).setName('body');
        const fin = scene.add.triangle(-20, 0, 0, -9, 0, 9, -12, 0, 0xfb7185);
        ctr = scene.add.container(pk.x, pk.y, [body, fin]).setDepth(16);
        this.pikeGfx.set(pk.id, ctr);
      }
      ctr.setPosition(pk.x, pk.y);
      ctr.setScale(pk.vx < 0 ? -1 : 1, 1);
      ctr.setAlpha(pk.stunMs > 0 ? 0.42 : 1);
    }
    for (const [id, ctr] of this.pikeGfx.entries()) if (!pIds.has(id)) { ctr.destroy(); this.pikeGfx.delete(id); }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleCloverPhaserFx>[1], volume: number): void {
    handleCloverPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
