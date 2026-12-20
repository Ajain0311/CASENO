import * as Phaser from 'phaser';
import { IMP_H, IMP_W, type EmberImpRushSim, type ImpEnemy } from '@caseno/shared/gaming';
import type { TickEmit } from '../tick/client-types';
import type { StarPhaserSceneBridge } from '../star-kit/StarPhaserHost';
import type { EmberImpAssets } from './assets';
import { handleImpPhaserFx } from './fx';

export class EmberImpPhaserBridge implements StarPhaserSceneBridge<EmberImpRushSim, EmberImpAssets> {
  private hero!: Phaser.GameObjects.Image;
  private dashHalo!: Phaser.GameObjects.Arc;
  private enemyGfx = new Map<number, Phaser.GameObjects.Container>();
  private boltGfx = new Map<number, Phaser.GameObjects.Arc>();
  private gemGfx = new Map<number, Phaser.GameObjects.Arc>();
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
  private pointerFollow = false;
  private pointerX = IMP_W * 0.65;
  private pointerY = IMP_H * 0.5;
  private lastDirSent = { x: 100, y: 100 };
  private lastAimSent = { x: 650, y: 280 };
  private reducedMotion = false;
  private ambientSparks: Phaser.GameObjects.Arc[] = [];

  create(
    scene: Phaser.Scene,
    sim: EmberImpRushSim,
    assets: EmberImpAssets,
    opts: { reducedMotion: boolean; width: number; height: number },
  ): void {
    this.reducedMotion = opts.reducedMotion;
    if (!scene.textures.exists('imp-world')) scene.textures.addImage('imp-world', assets.world);
    if (!scene.textures.exists('imp-hero')) scene.textures.addImage('imp-hero', assets.hero);

    const bg = scene.add.image(IMP_W / 2, IMP_H / 2, 'imp-world').setDepth(0);
    const scale = Math.max(IMP_W / bg.width, IMP_H / bg.height);
    bg.setScale(scale).setTint(0x6b2816);

    scene.add.rectangle(IMP_W / 2, IMP_H / 2, IMP_W, IMP_H, 0x160503, 0.55).setDepth(1);
    // Volcanic brick border glow
    const grid = scene.add.graphics().setDepth(2);
    grid.lineStyle(1, 0xea580c, 0.14);
    for (let x = 0; x <= IMP_W; x += 64) grid.lineBetween(x, 0, x, IMP_H);
    for (let y = 0; y <= IMP_H; y += 64) grid.lineBetween(0, y, IMP_W, y);
    grid.lineStyle(4, 0xfb923c, 0.65);
    grid.strokeRect(8, 8, IMP_W - 16, IMP_H - 16);

    for (let i = 0; i < 24; i += 1) {
      const sp = scene.add
        .circle(Phaser.Math.Between(20, IMP_W - 20), Phaser.Math.Between(20, IMP_H - 20), 2 + (i % 3), 0xfde047, 0.45)
        .setDepth(3);
      this.ambientSparks.push(sp);
    }

    this.dashHalo = scene.add
      .circle(sim.impX, sim.impY, 34, 0xfb923c, 0.18)
      .setStrokeStyle(3, 0xfde047, 0.9)
      .setDepth(18)
      .setVisible(false);

    this.hero = scene.add.image(sim.impX, sim.impY, 'imp-hero').setDisplaySize(54, 54).setDepth(20);

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerFollow = true;
      this.pointerX = p.x;
      this.pointerY = p.y;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      if (p.isDown) this.pointerFollow = true;
    });
    scene.input.on('pointerup', () => {
      this.pointerFollow = false;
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

  private createEnemyContainer(scene: Phaser.Scene, e: ImpEnemy): Phaser.GameObjects.Container {
    const c = scene.add.container(e.x, e.y).setDepth(15);
    const fill = e.kind === 'boss' ? 0xfacc15 : e.kind === 'golem' ? 0x78716c : e.kind === 'slime' ? 0xea580c : 0xe11d48;
    const stroke = e.kind === 'boss' ? 0xfef08a : 0xfdba74;
    const body = scene.add.circle(0, 0, e.radius, fill).setStrokeStyle(3, stroke).setName('body');
    const eyes = scene.add.circle(-e.radius * 0.28, -e.radius * 0.12, Math.max(2, e.radius * 0.16), 0xffffff);
    const eyes2 = scene.add.circle(e.radius * 0.28, -e.radius * 0.12, Math.max(2, e.radius * 0.16), 0xffffff);
    c.add([body, eyes, eyes2]);
    if (e.maxHp > 1) {
      const barBg = scene.add.rectangle(0, -e.radius - 10, e.radius * 2, 5, 0x090d16, 0.85);
      const barFill = scene.add.rectangle(0, -e.radius - 10, e.radius * 2, 5, 0x22c55e).setName('hp');
      c.add([barBg, barFill]);
    }
    return c;
  }

  update(
    scene: Phaser.Scene,
    sim: EmberImpRushSim,
    dtSec: number,
    nowMs: number,
    emitInput: (e: TickEmit) => void,
    _volume: number,
    isPausedOrIntro: boolean,
  ): void {
    for (const sp of this.ambientSparks) {
      sp.y -= 28 * dtSec;
      if (sp.y < 10) sp.y = IMP_H - 12;
    }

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
      } else if (this.pointerFollow) {
        const dx = this.pointerX - sim.impX;
        const dy = this.pointerY - sim.impY;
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

      const ax = Math.max(0, Math.min(IMP_W, Math.round(this.pointerX)));
      const ay = Math.max(0, Math.min(IMP_H, Math.round(this.pointerY)));
      if (Math.hypot(ax - this.lastAimSent.x, ay - this.lastAimSent.y) >= 24) {
        this.lastAimSent = { x: ax, y: ay };
        emitInput([1, ax, ay]);
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.space) || Phaser.Input.Keyboard.JustDown(this.keys.shift)) {
        emitInput([2, Math.round(sim.impX), Math.round(sim.impY)]);
      }
    }

    // Sync Hero
    this.hero.setPosition(sim.impX, sim.impY);
    this.hero.setFlipX(sim.impVx < -15);
    this.hero.setAngle(Phaser.Math.Clamp(sim.impVx * 0.04, -14, 14));
    this.hero.setAlpha(sim.invulnMs > 0 && Math.floor(nowMs / 80) % 2 === 0 ? 0.45 : 1);
    this.dashHalo.setPosition(sim.impX, sim.impY).setVisible(sim.dashMs > 0);

    // Sync Enemies
    const eIds = new Set<number>();
    for (const e of sim.enemies) {
      eIds.add(e.id);
      let c = this.enemyGfx.get(e.id);
      if (!c) {
        c = this.createEnemyContainer(scene, e);
        this.enemyGfx.set(e.id, c);
      }
      c.setPosition(e.x, e.y);
      const body = c.getByName('body') as Phaser.GameObjects.Arc | null;
      if (body) body.setFillStyle(e.flashMs > 0 ? 0xffffff : e.kind === 'boss' ? 0xfacc15 : e.kind === 'golem' ? 0x78716c : e.kind === 'slime' ? 0xea580c : 0xe11d48);
      const hpBar = c.getByName('hp') as Phaser.GameObjects.Rectangle | null;
      if (hpBar) {
        hpBar.width = Math.max(2, (e.hp / e.maxHp) * e.radius * 2);
      }
    }
    for (const [id, c] of this.enemyGfx.entries()) {
      if (!eIds.has(id)) { c.destroy(); this.enemyGfx.delete(id); }
    }

    // Sync Bolts
    const bIds = new Set<number>();
    for (const b of sim.bolts) {
      bIds.add(b.id);
      let arc = this.boltGfx.get(b.id);
      if (!arc) {
        arc = scene.add.circle(b.x, b.y, 7, 0xfef08a).setStrokeStyle(2, 0xf97316).setDepth(16);
        this.boltGfx.set(b.id, arc);
      }
      arc.setPosition(b.x, b.y);
    }
    for (const [id, a] of this.boltGfx.entries()) {
      if (!bIds.has(id)) { a.destroy(); this.boltGfx.delete(id); }
    }

    // Sync Gems
    const gIds = new Set<number>();
    for (const g of sim.gems) {
      gIds.add(g.id);
      let arc = this.gemGfx.get(g.id);
      if (!arc) {
        const col = g.kind === 'upgrade' ? 0x38bdf8 : g.kind === 'heart' ? 0xf43f5e : 0xfacc15;
        arc = scene.add.circle(g.x, g.y, g.kind === 'xp' ? 7 : 10, col).setStrokeStyle(2, 0xffffff).setDepth(12);
        this.gemGfx.set(g.id, arc);
      }
      arc.setPosition(g.x, g.y + Math.sin(nowMs * 0.006 + g.id) * 2);
    }
    for (const [id, a] of this.gemGfx.entries()) {
      if (!gIds.has(id)) { a.destroy(); this.gemGfx.delete(id); }
    }
  }

  onFx(scene: Phaser.Scene, fx: Parameters<typeof handleImpPhaserFx>[1], volume: number): void {
    handleImpPhaserFx(scene, fx, volume, this.reducedMotion);
  }
}
