import * as Phaser from 'phaser';
import {
  OUTBREAK_H,
  OUTBREAK_W,
  type MidnightOutbreakEscapeSim,
  type ZombieMob,
} from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { OutbreakAssets } from './assets';
import { handleOutbreakPhaserFx } from './fx';

export class OutbreakPhaserBridge
  implements StarPhaserSceneBridge<MidnightOutbreakEscapeSim, OutbreakAssets>
{
  private hero!: Phaser.GameObjects.Image;
  private beamGfx!: Phaser.GameObjects.Graphics;
  private uvRing!: Phaser.GameObjects.Arc;
  private mobGfx = new Map<number, Phaser.GameObjects.Container>();
  private shotGfx = new Map<number, Phaser.GameObjects.Arc>();
  private kitGfx = new Map<number, Phaser.GameObjects.Container>();
  private keys?: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    shift: Phaser.Input.Keyboard.Key;
  };
  private pointerDownPos = false;
  private pointerX = OUTBREAK_W * 0.72;
  private pointerY = OUTBREAK_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 700, y: 280 };
  private reducedMotion = false;

  create(
    scene: Phaser.Scene,
    sim: MidnightOutbreakEscapeSim,
    assets: OutbreakAssets,
    opts: { reducedMotion: boolean; width: number; height: number },
  ): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('outbreak-world')) scene.textures.addImage('outbreak-world', assets.world);
    if (!scene.textures.exists('outbreak-hero')) scene.textures.addImage('outbreak-hero', assets.hero);
    if (!scene.textures.exists('outbreak-mob')) scene.textures.addImage('outbreak-mob', assets.prop);

    const bg = scene.add.image(OUTBREAK_W / 2, OUTBREAK_H / 2, 'outbreak-world').setDepth(0);
    const sc = Math.max(OUTBREAK_W / bg.width, OUTBREAK_H / bg.height);
    bg.setScale(sc).setTint(0x4c1d95);

    // Midnight subway grime overlay
    scene.add.rectangle(OUTBREAK_W / 2, OUTBREAK_H / 2, OUTBREAK_W, OUTBREAK_H, 0x090514, 0.68).setDepth(1);
    const grid = scene.add.graphics().setDepth(2);
    grid.lineStyle(1, 0x7c3aed, 0.14);
    for (let x = 0; x <= OUTBREAK_W; x += 64) grid.lineBetween(x, 0, x, OUTBREAK_H);
    for (let y = 0; y <= OUTBREAK_H; y += 64) grid.lineBetween(0, y, OUTBREAK_W, y);
    grid.lineStyle(3, 0xa855f7, 0.55);
    grid.strokeRect(10, 10, OUTBREAK_W - 20, OUTBREAK_H - 20);

    // Dynamic 360° Flashlight Cone
    this.beamGfx = scene.add.graphics().setDepth(10).setBlendMode(Phaser.BlendModes.ADD);

    this.uvRing = scene.add
      .circle(sim.px, sim.py, 210, 0xe879f9, 0.16)
      .setStrokeStyle(3, 0xfef08a, 0.9)
      .setDepth(19)
      .setVisible(false);

    this.hero = scene.add.image(sim.px, sim.py, 'outbreak-hero').setDisplaySize(54, 54).setDepth(22);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerDownPos = true;
      this.pointerX = p.x;
      this.pointerY = p.y;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      if (p.isDown) this.pointerDownPos = true;
    });
    scene.input.on('pointerup', () => {
      this.pointerDownPos = false;
    });

    if (scene.input.keyboard) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = {
        w: scene.input.keyboard.addKey(K.W),
        a: scene.input.keyboard.addKey(K.A),
        s: scene.input.keyboard.addKey(K.S),
        d: scene.input.keyboard.addKey(K.D),
        up: scene.input.keyboard.addKey(K.UP),
        down: scene.input.keyboard.addKey(K.DOWN),
        left: scene.input.keyboard.addKey(K.LEFT),
        right: scene.input.keyboard.addKey(K.RIGHT),
        space: scene.input.keyboard.addKey(K.SPACE),
        shift: scene.input.keyboard.addKey(K.SHIFT),
      };
    }
  }

  private buildMob(scene: Phaser.Scene, m: ZombieMob): Phaser.GameObjects.Container {
    const c = scene.add.container(m.x, m.y).setDepth(16);
    const ringCol = m.kind === 'brute' ? 0xef4444 : m.kind === 'runner' ? 0xf59e0b : 0x84cc16;
    const aura = scene.add.circle(0, 0, m.radius + 4, ringCol, 0.25).setStrokeStyle(2, ringCol, 0.9).setName('aura');
    const sprite = scene.add.image(0, 0, 'outbreak-mob').setDisplaySize(m.radius * 2.3, m.radius * 2.3).setName('spr');
    c.add([aura, sprite]);
    if (m.maxHp > 1) {
      const bg = scene.add.rectangle(0, -m.radius - 10, m.radius * 2, 5, 0x090d16, 0.85);
      const hp = scene.add.rectangle(0, -m.radius - 10, m.radius * 2, 5, 0xa855f7).setName('hp');
      c.add([bg, hp]);
    }
    return c;
  }

  update(
    scene: Phaser.Scene,
    sim: MidnightOutbreakEscapeSim,
    _dtSec: number,
    nowMs: number,
    emitInput: (e: TickEmit) => void,
    _volume: number,
    isPausedOrIntro: boolean,
  ): void {
    if (!isPausedOrIntro && this.keys) {
      let mx = 0;
      let my = 0;
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        const qx = Math.round((mx / len) * 100 + 100);
        const qy = Math.round((my / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 8) {
          this.lastDirSent = { x: qx, y: qy };
          emitInput([3, qx, qy]);
        }
      } else if (this.pointerDownPos) {
        const dx = this.pointerX - sim.px;
        const dy = this.pointerY - sim.py;
        const len = Math.max(1, Math.hypot(dx, dy));
        const qx = Math.round((dx / len) * 100 + 100);
        const qy = Math.round((dy / len) * 100 + 100);
        if (Math.hypot(qx - this.lastDirSent.x, qy - this.lastDirSent.y) >= 10) {
          this.lastDirSent = { x: qx, y: qy };
          emitInput([3, qx, qy]);
        }
      } else if (this.lastDirSent.x !== 100 || this.lastDirSent.y !== 100) {
        this.lastDirSent = { x: 100, y: 100 };
        emitInput([3, 100, 100]);
      }

      const ax = Math.max(0, Math.min(OUTBREAK_W, Math.round(this.pointerX)));
      const ay = Math.max(0, Math.min(OUTBREAK_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 20) {
        this.lastAimSent = { x: ax, y: ay };
        emitInput([1, ax, ay]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.px), Math.round(sim.py)]);
      }
    }

    // Update Hero & 360° Flashlight Beam
    this.hero.setPosition(sim.px, sim.py);
    this.hero.setFlipX(this.pointerX < sim.px);
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.uvRing.setPosition(sim.px, sim.py).setVisible(sim.flashFxMs > 0);

    const ang = Math.atan2(sim.aimY - sim.py, sim.aimX - sim.px);
    this.beamGfx.clear();
    this.beamGfx.fillStyle(0xfef08a, 0.22);
    this.beamGfx.beginPath();
    this.beamGfx.moveTo(sim.px, sim.py);
    this.beamGfx.arc(sim.px, sim.py, 320, ang - 0.36, ang + 0.36, false);
    this.beamGfx.closePath();
    this.beamGfx.fillPath();

    // Sync Zombies
    const mIds = new Set<number>();
    for (const m of sim.mobs) {
      mIds.add(m.id);
      let c = this.mobGfx.get(m.id);
      if (!c) {
        c = this.buildMob(scene, m);
        this.mobGfx.set(m.id, c);
      }
      c.setPosition(m.x, m.y);
      const spr = c.getByName('spr') as Phaser.GameObjects.Image | null;
      if (spr) {
        spr.setFlipX(m.x > sim.px);
        spr.setTint(m.flashMs > 0 ? 0xffffff : 0xffffff);
      }
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) hpBar.width = Math.max(2, (m.hp / m.maxHp) * m.radius * 2);
    }
    for (const [id, c] of this.mobGfx.entries()) {
      if (!mIds.has(id)) { c.destroy(); this.mobGfx.delete(id); }
    }

    // Sync Silver Bolts
    const sIds = new Set<number>();
    for (const s of sim.shots) {
      sIds.add(s.id);
      let arc = this.shotGfx.get(s.id);
      if (!arc) {
        arc = scene.add.circle(s.x, s.y, 6, 0xe0f2fe).setStrokeStyle(2, 0xc084fc).setDepth(18);
        this.shotGfx.set(s.id, arc);
      }
      arc.setPosition(s.x, s.y);
    }
    for (const [id, a] of this.shotGfx.entries()) {
      if (!sIds.has(id)) { a.destroy(); this.shotGfx.delete(id); }
    }

    // Sync MedKits & Upgrades
    const kIds = new Set<number>();
    for (const k of sim.kits) {
      kIds.add(k.id);
      let c = this.kitGfx.get(k.id);
      if (!c) {
        const bg = scene.add.rectangle(0, 0, 22, 22, k.upgrade ? 0xa855f7 : 0x22c55e).setStrokeStyle(2, 0xffffff);
        const txt = scene.add.text(0, 0, k.upgrade ? '⚡' : '+', { fontSize: '15px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
        c = scene.add.container(k.x, k.y, [bg, txt]).setDepth(14);
        this.kitGfx.set(k.id, c);
      }
      c.setPosition(k.x, k.y + Math.sin(nowMs * 0.007 + k.id) * 3);
    }
    for (const [id, c] of this.kitGfx.entries()) {
      if (!kIds.has(id)) { c.destroy(); this.kitGfx.delete(id); }
    }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleOutbreakPhaserFx>[1], volume: number): void {
    handleOutbreakPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
