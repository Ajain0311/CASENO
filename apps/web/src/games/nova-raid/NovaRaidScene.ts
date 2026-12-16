import * as Phaser from 'phaser';
import {
  NOVA_HEIGHT,
  NOVA_SHIP_X,
  NOVA_STEP_MS,
  NOVA_WIDTH,
  NovaRaidSim,
  resolveDefaultTargetScore,
  type NovaEnemy,
  type NovaMoveInput,
  type NovaRaidConfig,
} from '@caseno/shared/gaming';
import { novaAudio } from './nova-audio';
import { registerNovaTextures } from './nova-textures';

export interface NovaHudSnapshot {
  score: number;
  lives: number;
  maxLives: number;
  bombs: number;
  wave: number;
  maxWaves: number;
  timeRemainingSeconds: number;
  combo: number;
  weaponLevel: number;
  shield: boolean;
  boss: { hp: number; maxHp: number } | null;
}

export interface NovaSceneCallbacks {
  config: NovaRaidConfig;
  seed: string;
  initialMuted: boolean;
  initialPaused: boolean;
  reducedMotion: boolean;
  onHudUpdate: (s: NovaHudSnapshot) => void;
  onScoreChange: (score: number) => void;
  onComplete: (payload: Record<string, unknown>) => void;
}

const ENEMY_TEXTURE: Record<NovaEnemy['kind'], string> = {
  scout: 'nova-scout',
  fighter: 'nova-fighter',
  bomber: 'nova-bomber',
  asteroid: 'nova-asteroid',
  boss: 'nova-boss',
};

export class NovaRaidScene extends Phaser.Scene {
  private readonly cb: NovaSceneCallbacks;
  private readonly cfg: NovaRaidConfig;
  private readonly sim: NovaRaidSim;
  private readonly moveLog: NovaMoveInput[] = [];
  private readonly bombLog: number[] = [];
  private muted: boolean;
  private pausedState: boolean;
  private completed = false;

  private ship!: Phaser.GameObjects.Image;
  private exhaust!: Phaser.GameObjects.Ellipse;
  private shieldRing!: Phaser.GameObjects.Arc;
  private prevShipY = NOVA_HEIGHT / 2;
  private envTimeSec = 0;
  private stars: Array<{ obj: Phaser.GameObjects.Rectangle; speed: number }> = [];
  private enemyVis = new Map<number, Phaser.GameObjects.Image>();
  private bulletVis = new Map<number, Phaser.GameObjects.Image>();
  private puVis = new Map<number, Phaser.GameObjects.Image>();
  private banner?: Phaser.GameObjects.Text;
  private flash?: Phaser.GameObjects.Rectangle;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyB?: Phaser.Input.Keyboard.Key;
  private bombLatch = false;
  private lastLoggedY = -1;
  private accumulatorMs = 0;
  private hudAccumulator = 0;
  private lastScore = 0;
  private readonly target: number;

  constructor(callbacks: NovaSceneCallbacks) {
    super({ key: 'NovaRaidScene' });
    this.cb = callbacks;
    this.cfg = callbacks.config;
    this.sim = new NovaRaidSim(callbacks.seed, callbacks.config);
    this.muted = callbacks.initialMuted;
    this.pausedState = callbacks.initialPaused;
    this.target = resolveDefaultTargetScore(callbacks.config);
  }

  create(): void {
    registerNovaTextures(this);
    this.add.rectangle(NOVA_WIDTH / 2, NOVA_HEIGHT / 2, NOVA_WIDTH, NOVA_HEIGHT, 0x050816).setDepth(0);
    // Procedural nebula clouds + distant ringed planet + orbital station silhouette
    const bg = this.add.graphics().setDepth(0.5);
    bg.fillStyle(0x4c1d95, 0.22);
    bg.fillEllipse(NOVA_WIDTH * 0.28, NOVA_HEIGHT * 0.35, 360, 210);
    bg.fillStyle(0x0369a1, 0.18);
    bg.fillEllipse(NOVA_WIDTH * 0.72, NOVA_HEIGHT * 0.65, 420, 240);
    bg.fillStyle(0x1e1b4b, 0.45);
    bg.fillCircle(NOVA_WIDTH * 0.8, NOVA_HEIGHT * 0.24, 58);
    bg.lineStyle(2, 0x38bdf8, 0.35);
    bg.strokeCircle(NOVA_WIDTH * 0.8, NOVA_HEIGHT * 0.24, 59);
    bg.lineStyle(4, 0xa855f7, 0.28);
    bg.strokeEllipse(NOVA_WIDTH * 0.8, NOVA_HEIGHT * 0.24, 155, 34);
    // Distant orbital structure silhouette
    bg.fillStyle(0x0f172a, 0.7);
    bg.fillRect(NOVA_WIDTH * 0.14, NOVA_HEIGHT * 0.72, 62, 10);
    bg.fillRect(NOVA_WIDTH * 0.14 + 26, NOVA_HEIGHT * 0.72 - 14, 10, 38);

    for (let i = 0; i < 70; i += 1) {
      const layer = i % 3;
      const size = layer === 0 ? 1 : layer === 1 ? 2 : 3;
      const rect = this.add
        .rectangle(
          Phaser.Math.Between(0, NOVA_WIDTH),
          Phaser.Math.Between(0, NOVA_HEIGHT),
          size,
          size,
          0xffffff,
          0.35 + layer * 0.2,
        )
        .setDepth(1);
      this.stars.push({ obj: rect, speed: 30 + layer * 55 });
    }
    this.exhaust = this.add
      .ellipse(NOVA_SHIP_X - 28, NOVA_HEIGHT / 2, 22, 9, 0x38bdf8, 0.85)
      .setDepth(19);
    this.ship = this.add.image(NOVA_SHIP_X, NOVA_HEIGHT / 2, 'nova-ship').setDepth(20);
    this.shieldRing = this.add
      .circle(NOVA_SHIP_X, NOVA_HEIGHT / 2, 30, 0x38bdf8, 0.12)
      .setStrokeStyle(2, 0x7dd3fc, 0.9)
      .setDepth(21)
      .setVisible(false);
    this.flash = this.add
      .rectangle(NOVA_WIDTH / 2, NOVA_HEIGHT / 2, NOVA_WIDTH, NOVA_HEIGHT, 0xffffff, 0)
      .setDepth(50);
    this.banner = this.add
      .text(NOVA_WIDTH / 2, 90, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#fde68a',
        stroke: '#1e1b4b',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(45)
      .setAlpha(0);

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.steerTo(p.y));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.steerTo(p.y));
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyB = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    }
    this.syncVisuals();
    this.emitHud();
  }

  private steerTo(y: number): void {
    if (this.pausedState || this.completed) return;
    this.sim.setTargetY(y);
    this.logTarget();
  }

  private logTarget(): void {
    const y = Math.round(this.sim.targetY * 10) / 10;
    if (y === this.lastLoggedY) return;
    this.lastLoggedY = y;
    const last = this.moveLog[this.moveLog.length - 1];
    if (last && last.tMs === this.sim.elapsedMs) last.y = y;
    else this.moveLog.push({ tMs: this.sim.elapsedMs, y });
  }

  setPaused(p: boolean): void {
    this.pausedState = p;
  }
  setMuted(m: boolean): void {
    this.muted = m;
  }

  triggerBomb(): void {
    if (this.pausedState || this.completed) return;
    if (this.sim.useBomb()) {
      this.bombLog.push(this.sim.elapsedMs);
      this.flashScreen(0xc4b5fd, 0.55);
      if (this.cfg.soundEffectsEnabled) novaAudio.bomb(this.muted, this.cfg.masterVolume);
      if (this.cfg.screenShakeEnabled && !this.cb.reducedMotion) this.cameras.main.shake(260, 0.01);
    }
  }

  finishEarly(): void {
    this.finish();
  }

  private flashScreen(color: number, alpha: number): void {
    if (!this.flash || this.cb.reducedMotion) return;
    this.flash.setFillStyle(color, alpha);
    this.tweens.killTweensOf(this.flash);
    this.tweens.add({ targets: this.flash, alpha: 0, duration: 260 });
    this.flash.setAlpha(alpha);
  }

  private showBanner(text: string): void {
    if (!this.banner) return;
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 1900, ease: 'Cubic.easeOut' });
  }

  private burst(x: number, y: number, count: number, color: number, dist: number): void {
    if (!this.cfg.particlesEnabled || this.cb.reducedMotion) return;
    for (let i = 0; i < count; i += 1) {
      const dot = this.add.circle(x, y, Phaser.Math.Between(2, 4), color, 0.95).setDepth(30);
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = Phaser.Math.FloatBetween(dist * 0.4, dist);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        duration: 380,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private popText(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1020',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(32);
    this.tweens.add({ targets: t, y: y - 36, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private syncVisuals(): void {
    const sim = this.sim;
    const dy = sim.shipY - this.prevShipY;
    this.prevShipY = sim.shipY;
    this.ship.setPosition(NOVA_SHIP_X, sim.shipY);
    this.ship.setRotation(Phaser.Math.Clamp(dy * 0.035, -0.22, 0.22));
    this.ship.setAlpha(sim.invulnerable && Math.floor(sim.elapsedMs / 90) % 2 === 0 ? 0.35 : 1);
    const flicker = 0.85 + Math.sin(this.envTimeSec * 28) * 0.22;
    this.exhaust.setPosition(NOVA_SHIP_X - 28, sim.shipY).setScale(flicker, 1);
    this.shieldRing
      .setPosition(NOVA_SHIP_X + 4, sim.shipY)
      .setScale(1 + Math.sin(this.envTimeSec * 6) * 0.05)
      .setVisible(sim.shieldActive);

    const seenE = new Set<number>();
    for (const e of sim.enemies) {
      seenE.add(e.uid);
      let img = this.enemyVis.get(e.uid);
      if (!img) {
        img = this.add.image(e.x, e.y, ENEMY_TEXTURE[e.kind]).setDepth(e.kind === 'boss' ? 14 : 10);
        this.enemyVis.set(e.uid, img);
      }
      img.setPosition(e.x, e.y);
      if (e.kind === 'asteroid') img.setRotation((sim.elapsedMs - e.bornMs) / 900);
    }
    for (const [uid, img] of this.enemyVis) {
      if (!seenE.has(uid)) {
        img.destroy();
        this.enemyVis.delete(uid);
      }
    }

    const seenB = new Set<number>();
    for (const b of sim.bullets) {
      seenB.add(b.uid);
      let img = this.bulletVis.get(b.uid);
      if (!img) {
        img = this.add
          .image(b.x, b.y, b.friendly ? 'nova-bullet' : 'nova-enemy-bullet')
          .setDepth(b.friendly ? 18 : 17);
        if (b.friendly) img.setRotation(Math.atan2(b.vy, b.vx));
        this.bulletVis.set(b.uid, img);
      }
      img.setPosition(b.x, b.y);
    }
    for (const [uid, img] of this.bulletVis) {
      if (!seenB.has(uid)) {
        img.destroy();
        this.bulletVis.delete(uid);
      }
    }

    const seenP = new Set<number>();
    for (const p of sim.powerUps) {
      seenP.add(p.uid);
      let img = this.puVis.get(p.uid);
      if (!img) {
        img = this.add.image(p.x, p.y, `nova-pu-${p.kind}`).setDepth(16);
        this.puVis.set(p.uid, img);
      }
      img.setPosition(p.x, p.y + Math.sin(sim.elapsedMs / 200 + p.uid) * 4);
    }
    for (const [uid, img] of this.puVis) {
      if (!seenP.has(uid)) {
        img.destroy();
        this.puVis.delete(uid);
      }
    }
  }

  override update(_t: number, deltaMs: number): void {
    if (this.pausedState || this.completed) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    this.envTimeSec += dt;
    for (const s of this.stars) {
      s.obj.x -= s.speed * dt;
      if (s.obj.x < -4) {
        s.obj.x = NOVA_WIDTH + 4;
        s.obj.y = Phaser.Math.Between(0, NOVA_HEIGHT);
      }
    }

    this.accumulatorMs += Math.min(100, deltaMs);
    while (this.accumulatorMs >= NOVA_STEP_MS && !this.completed) {
      this.accumulatorMs -= NOVA_STEP_MS;
      const up = Boolean(this.cursors?.up.isDown || this.keyW?.isDown);
      const down = Boolean(this.cursors?.down.isDown || this.keyS?.isDown);
      if (up !== down) {
        this.sim.setTargetY(this.sim.targetY + (up ? -1 : 1) * this.cfg.shipSpeed * (NOVA_STEP_MS / 1000));
        this.logTarget();
      }
      const bombKey = Boolean(this.keySpace?.isDown || this.keyB?.isDown);
      if (bombKey && !this.bombLatch) this.triggerBomb();
      this.bombLatch = bombKey;

      const ev = this.sim.step(NOVA_STEP_MS);
      this.handleEvents(ev);
      if (this.sim.score !== this.lastScore) {
        this.lastScore = this.sim.score;
        this.cb.onScoreChange(this.sim.score);
      }
      if (this.sim.over) {
        this.finish();
        return;
      }
    }
    this.syncVisuals();
    this.hudAccumulator += deltaMs;
    if (this.hudAccumulator >= 120) {
      this.hudAccumulator = 0;
      this.emitHud();
    }
  }

  private handleEvents(ev: ReturnType<NovaRaidSim['step']>): void {
    const sfx = this.cfg.soundEffectsEnabled;
    const vol = this.cfg.masterVolume;
    if (ev.fired && sfx && this.sim.shotsFired % 3 === 0) novaAudio.shoot(this.muted, vol);
    for (const k of ev.kills) {
      const big = k.kind === 'boss' || k.kind === 'bomber';
      this.burst(k.x, k.y, big ? 22 : 9, k.kind === 'asteroid' ? 0xa8a29e : 0xfbbf24, big ? 90 : 46);
      this.popText(k.x, k.y - 8, k.combo > 1 && k.kind !== 'boss' ? `+${k.earned} x${k.combo}` : `+${k.earned}`, k.kind === 'boss' ? '#fde047' : '#7dd3fc');
      if (sfx) novaAudio.explode(this.muted, vol, big);
      if (k.kind === 'boss') {
        this.flashScreen(0xfde68a, 0.5);
        this.showBanner('MOTHERSHIP DESTROYED!');
      }
    }
    for (const h of ev.hits) this.burst(h.x, h.y, 2, 0xe0f2fe, 14);
    if (ev.shipHit) {
      this.flashScreen(0xef4444, 0.4);
      if (this.cfg.screenShakeEnabled && !this.cb.reducedMotion) this.cameras.main.shake(220, 0.012);
      if (sfx) novaAudio.hurt(this.muted, vol);
    }
    if (ev.shieldBlocked) this.burst(NOVA_SHIP_X, this.sim.shipY, 10, 0x7dd3fc, 40);
    for (const p of ev.pickups) {
      this.popText(p.x, p.y, p.kind === 'power' ? 'POWER UP' : p.kind === 'shield' ? 'SHIELD' : '+BOMB', '#bbf7d0');
      if (sfx) novaAudio.pickup(this.muted, vol);
    }
    if (ev.newWave) this.showBanner(`WAVE ${ev.newWave}`);
    if (ev.bossSpawned) {
      this.showBanner('WARNING: MOTHERSHIP APPROACHING');
      if (sfx) novaAudio.alert(this.muted, vol);
    }
  }

  private emitHud(): void {
    const boss = this.sim.enemies.find((e) => e.kind === 'boss');
    this.cb.onHudUpdate({
      score: this.sim.score,
      lives: Math.max(0, this.sim.lives),
      maxLives: this.cfg.startLives,
      bombs: this.sim.bombs,
      wave: this.sim.getWave(),
      maxWaves: this.cfg.maxWaves,
      timeRemainingSeconds: Math.max(0, Math.ceil(this.cfg.sessionDurationSeconds - this.sim.elapsedMs / 1000)),
      combo: this.sim.combo,
      weaponLevel: this.sim.weaponLevel,
      shield: this.sim.shieldActive,
      boss: boss ? { hp: Math.max(0, boss.hp), maxHp: boss.maxHp } : null,
    });
  }

  private finish(): void {
    if (this.completed) return;
    this.completed = true;
    this.emitHud();
    this.cb.onComplete({
      reportedScore: this.sim.score,
      durationSeconds: Math.round(this.sim.elapsedMs / 1000),
      elapsedMs: this.sim.elapsedMs,
      moves: this.moveLog,
      bombs: this.bombLog,
      clientOutcome: this.sim.score >= this.target ? 'WIN' : 'LOSS',
    });
  }

  shutdown(): void {
    this.input?.removeAllListeners();
    this.input?.keyboard?.removeAllListeners();
  }
}
