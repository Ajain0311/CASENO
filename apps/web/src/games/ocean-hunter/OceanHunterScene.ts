import * as Phaser from 'phaser';
import {
  OCEAN_HUNTER_HEIGHT,
  OCEAN_HUNTER_STEP_MS,
  OCEAN_HUNTER_WIDTH,
  OceanHunterSim,
  type OceanHunterConfig,
  type OceanHunterShotInput,
} from '@caseno/shared/gaming';
import { oceanAudio } from './ocean-audio';
import { getGraphicsPreferences } from '../graphics/GraphicsPreferences';
import { hapticEngine } from '../haptics/HapticEngine';
import { registerOceanHunterTextures } from './ocean-textures';

export interface OceanHunterHudSnapshot {
  score: number;
  practiceCredits: number;
  level: number;
  maxLevels: number;
  timeRemainingSeconds: number;
  combo: number;
  shotsFired: number;
  shotsHit: number;
  totalCaptured: number;
  bossesDefeated: number;
  bossActive: { name: string; hp: number; maxHp: number } | null;
  jammed: boolean;
  frenzy: boolean;
  jellyZaps: number;
}

export interface OceanHunterSceneCallbacks {
  config: OceanHunterConfig;
  seed: string;
  initialMuted: boolean;
  initialPaused: boolean;
  reducedMotion: boolean;
  onHudUpdate: (snapshot: OceanHunterHudSnapshot) => void;
  onScoreChange: (score: number) => void;
  onComplete: (payload: Record<string, unknown>) => void;
}

interface FishVisual {
  sprite: Phaser.GameObjects.Image;
  hpBarBg: Phaser.GameObjects.Rectangle | null;
  hpBarFill: Phaser.GameObjects.Rectangle | null;
}

export class OceanHunterScene extends Phaser.Scene {
  private readonly cb: OceanHunterSceneCallbacks;
  private readonly cfg: OceanHunterConfig;
  private readonly sim: OceanHunterSim;
  private readonly shotLog: OceanHunterShotInput[] = [];

  private muted: boolean;
  private pausedState: boolean;
  private powerMultiplier = 1;
  private multiShotActive = false;

  private cannonBarrel!: Phaser.GameObjects.Image;
  private cannonBase!: Phaser.GameObjects.Image;
  private aimAngle = -Math.PI / 2;
  private isPointerDown = false;
  private isButtonFireDown = false;

  private fishVisuals = new Map<number, FishVisual>();
  private boltVisuals = new Map<number, Phaser.GameObjects.Image>();
  private ambientBubbles: Array<{ sprite: Phaser.GameObjects.Image; speed: number }> = [];
  private plankton: Array<{ dot: Phaser.GameObjects.Arc; vx: number; vy: number; phase: number }> = [];
  private sunRaysGraphics?: Phaser.GameObjects.Graphics;
  private kelpGraphics?: Phaser.GameObjects.Graphics;
  private envTimeSec = 0;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;

  private stepAccumulatorMs = 0;
  private hudEmitAccumulator = 0;
  private lastReportedScore = 0;
  private completed = false;
  private bannerText?: Phaser.GameObjects.Text;
  private inkGraphics?: Phaser.GameObjects.Graphics;
  private jamText?: Phaser.GameObjects.Text;
  private frenzyTint?: Phaser.GameObjects.Rectangle;

  constructor(callbacks: OceanHunterSceneCallbacks) {
    super({ key: 'OceanHunterScene' });
    this.cb = callbacks;
    this.cfg = callbacks.config;
    this.sim = new OceanHunterSim(callbacks.seed, callbacks.config);
    this.muted = callbacks.initialMuted;
    this.pausedState = callbacks.initialPaused;
    this.powerMultiplier = Math.min(3, Math.max(1, callbacks.config.cannonPower));
  }

  create(): void {
    registerOceanHunterTextures(this);
    this.drawUnderwaterBackdrop();

    const cannonX = OCEAN_HUNTER_WIDTH / 2;
    const cannonY = OCEAN_HUNTER_HEIGHT - 18;
    this.cannonBarrel = this.add
      .image(cannonX, cannonY - 12, 'cannon-barrel')
      .setOrigin(0.5, 0.85)
      .setDepth(20);
    this.cannonBase = this.add
      .image(cannonX, cannonY, 'cannon-base')
      .setOrigin(0.5, 0.85)
      .setDepth(21);

    this.bannerText = this.add
      .text(OCEAN_HUNTER_WIDTH / 2, 108, '', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#082f49',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(40)
      .setAlpha(0);

    this.inkGraphics = this.add.graphics().setDepth(16);
    this.frenzyTint = this.add
      .rectangle(OCEAN_HUNTER_WIDTH / 2, OCEAN_HUNTER_HEIGHT / 2, OCEAN_HUNTER_WIDTH, OCEAN_HUNTER_HEIGHT, 0xef4444, 0)
      .setDepth(35);
    this.jamText = this.add
      .text(cannonX, cannonY - 96, 'JAMMED!', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fecaca',
        stroke: '#7f1d1d',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(41)
      .setVisible(false);

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.pausedState || this.completed) return;
      this.aimToward(pointer.x, pointer.y);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.pausedState || this.completed) return;
      this.isPointerDown = true;
      this.aimToward(pointer.x, pointer.y);
      this.tryFire();
    });
    this.input.on('pointerup', () => {
      this.isPointerDown = false;
    });

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    }

    this.syncVisuals();
    if (!this.pausedState) {
      oceanAudio.startAmbientMusic(
        this.muted,
        this.cfg.backgroundMusicEnabled,
        this.cfg.masterVolume,
      );
    }
    this.emitHud();
  }

  private drawUnderwaterBackdrop(): void {
    const bg = this.add.graphics().setDepth(0);
    bg.fillGradientStyle(0x021526, 0x021526, 0x064e6e, 0x042a42, 1);
    bg.fillRect(0, 0, OCEAN_HUNTER_WIDTH, OCEAN_HUNTER_HEIGHT);

    // Distant underwater reef silhouettes
    const distant = this.add.graphics().setDepth(0.5);
    distant.fillStyle(0x04243b, 0.72);
    distant.beginPath();
    distant.moveTo(0, OCEAN_HUNTER_HEIGHT);
    for (let x = 0; x <= OCEAN_HUNTER_WIDTH; x += 40) {
      const ridge =
        OCEAN_HUNTER_HEIGHT -
        68 -
        Math.sin(x * 0.014) * 26 -
        Math.cos(x * 0.032) * 14;
      distant.lineTo(x, ridge);
    }
    distant.lineTo(OCEAN_HUNTER_WIDTH, OCEAN_HUNTER_HEIGHT);
    distant.closePath();
    distant.fillPath();

    // Animated sunlight rays + caustics
    if (this.cfg.graphicsQuality !== 'low') {
      const gfx = getGraphicsPreferences();
    if (!gfx.powerSaving && gfx.quality !== 'low') {
      this.sunRaysGraphics = this.add.graphics().setDepth(1);
    }
      this.drawAnimatedSunRays(0);
    }

    // Seabed + coral reef formations
    const floor = this.add.graphics().setDepth(2);
    floor.fillStyle(0x02111d, 0.96);
    floor.fillRect(0, OCEAN_HUNTER_HEIGHT - 30, OCEAN_HUNTER_WIDTH, 30);
    floor.fillStyle(0x0b3954, 0.78);
    for (let x = 25; x < OCEAN_HUNTER_WIDTH; x += 95) {
      floor.fillEllipse(x, OCEAN_HUNTER_HEIGHT - 24, 84, 28);
    }
    // Coral formations (staghorn & brain corals)
    const coralClusters = [
      { x: 64, color: 0xf472b6, h: 38 },
      { x: 188, color: 0x2dd4bf, h: 32 },
      { x: 312, color: 0xfb923c, h: 42 },
      { x: 650, color: 0x38bdf8, h: 36 },
      { x: 785, color: 0xf472b6, h: 40 },
      { x: 900, color: 0xfbbf24, h: 30 },
    ];
    for (const c of coralClusters) {
      floor.fillStyle(c.color, 0.52);
      floor.fillEllipse(c.x, OCEAN_HUNTER_HEIGHT - 26, 36, 18);
      floor.lineStyle(5, c.color, 0.6);
      floor.beginPath();
      floor.moveTo(c.x, OCEAN_HUNTER_HEIGHT - 26);
      floor.lineTo(c.x - 10, OCEAN_HUNTER_HEIGHT - 26 - c.h);
      floor.moveTo(c.x, OCEAN_HUNTER_HEIGHT - 26);
      floor.lineTo(c.x + 11, OCEAN_HUNTER_HEIGHT - 26 - c.h * 0.85);
      floor.strokePath();
    }

    if (this.cfg.graphicsQuality !== 'low') {
      const gfxKelp = getGraphicsPreferences();
    if (!gfxKelp.powerSaving && gfxKelp.quality !== 'low') {
      this.kelpGraphics = this.add.graphics().setDepth(2.5);
    }
      this.drawAnimatedKelp(0);
    }

    const bubbleCount =
      this.cfg.graphicsQuality === 'low' ? 6 : this.cfg.graphicsQuality === 'medium' ? 16 : 26;
    for (let i = 0; i < bubbleCount; i += 1) {
      const sprite = this.add
        .image(
          Phaser.Math.Between(20, OCEAN_HUNTER_WIDTH - 20),
          Phaser.Math.Between(20, OCEAN_HUNTER_HEIGHT - 40),
          'bubble-particle',
        )
        .setDepth(3)
        .setAlpha(Phaser.Math.FloatBetween(0.2, 0.55))
        .setScale(Phaser.Math.FloatBetween(0.35, 1.05));
      this.ambientBubbles.push({
        sprite,
        speed: Phaser.Math.FloatBetween(18, 52),
      });
    }

    const planktonCount = this.cfg.graphicsQuality === 'low' ? 8 : 22;
    for (let i = 0; i < planktonCount; i += 1) {
      const dot = this.add
        .circle(
          Phaser.Math.Between(20, OCEAN_HUNTER_WIDTH - 20),
          Phaser.Math.Between(20, OCEAN_HUNTER_HEIGHT - 50),
          Phaser.Math.FloatBetween(1.2, 2.4),
          0xbae6fd,
          Phaser.Math.FloatBetween(0.14, 0.36),
        )
        .setDepth(2.8);
      this.plankton.push({
        dot,
        vx: Phaser.Math.FloatBetween(-8, 8),
        vy: Phaser.Math.FloatBetween(-4, 4),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
  }

  private drawAnimatedSunRays(t: number): void {
    const g = this.sunRaysGraphics;
    if (!g) return;
    g.clear();
    g.fillStyle(0x7dd3fc, 0.055);
    for (let i = 0; i < 5; i += 1) {
      const sway = Math.sin(t * 0.65 + i * 1.3) * 24;
      const topX = 110 + i * 190 + sway;
      g.fillTriangle(topX, 0, topX + 68, 0, topX + 165, OCEAN_HUNTER_HEIGHT);
    }
  }

  private drawAnimatedKelp(t: number): void {
    const g = this.kelpGraphics;
    if (!g) return;
    g.clear();
    const bases = [42, 128, 250, 720, 845, 928];
    for (let i = 0; i < bases.length; i += 1) {
      const bx = bases[i]!;
      const sway = Math.sin(t * 1.4 + i) * 10;
      g.lineStyle(5, i % 2 === 0 ? 0x0d9488 : 0x10b981, 0.55);
      g.beginPath();
      g.moveTo(bx, OCEAN_HUNTER_HEIGHT - 22);
      g.lineTo(bx + sway * 0.5, OCEAN_HUNTER_HEIGHT - 64);
      g.lineTo(bx + sway, OCEAN_HUNTER_HEIGHT - 104);
      g.strokePath();
    }
  }

  public setHoldFire(active: boolean): void {
    this.isButtonFireDown = active;
    if (active && !this.pausedState && !this.completed) {
      this.tryFire();
    }
  }

  private aimToward(px: number, py: number): void {
    const cx = OCEAN_HUNTER_WIDTH / 2;
    const cy = OCEAN_HUNTER_HEIGHT - 30;
    const raw = Math.atan2(py - cy, px - cx);
    this.aimAngle = Phaser.Math.Clamp(raw, -Math.PI + 0.2, -0.2);
    this.cannonBarrel.setRotation(this.aimAngle + Math.PI / 2);
  }

  setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (this.muted || this.pausedState || this.completed) {
      oceanAudio.stopAmbientMusic();
    } else {
      oceanAudio.startAmbientMusic(false, this.cfg.backgroundMusicEnabled, this.cfg.masterVolume);
    }
  }

  setPaused(nextPaused: boolean): void {
    this.pausedState = nextPaused;
    if (this.pausedState || this.muted || this.completed) {
      oceanAudio.stopAmbientMusic();
    } else {
      oceanAudio.startAmbientMusic(false, this.cfg.backgroundMusicEnabled, this.cfg.masterVolume);
    }
  }

  setPowerMultiplier(power: number): void {
    this.powerMultiplier = Math.min(5, Math.max(1, Math.round(power)));
  }

  setMultiShot(enabled: boolean): void {
    this.multiShotActive = this.cfg.multiShotEnabled && enabled;
  }

  finishEarly(): void {
    this.finishSession();
  }

  private tryFire(): void {
    if (this.pausedState || this.completed) return;
    const roundedAngle = Number(this.aimAngle.toFixed(4));
    const spawned = this.sim.fire(roundedAngle, this.powerMultiplier, this.multiShotActive);
    if (spawned.length === 0) return;

    this.shotLog.push({
      tMs: this.sim.elapsedMs,
      angle: roundedAngle,
      power: this.powerMultiplier,
      multiShot: this.multiShotActive,
    });

    if (!this.cb.reducedMotion) {
      this.tweens.add({
        targets: this.cannonBarrel,
        scaleY: 0.88,
        duration: 55,
        yoyo: true,
      });
    }
    if (this.cfg.soundEffectsEnabled) {
      oceanAudio.fireCannon(this.muted, this.cfg.masterVolume, this.powerMultiplier);
    }
  }

  private showBanner(message: string): void {
    if (!this.bannerText) return;
    this.bannerText.setText(message).setAlpha(1).setScale(0.9);
    this.tweens.killTweensOf(this.bannerText);
    this.tweens.add({
      targets: this.bannerText,
      scale: 1,
      alpha: 0,
      duration: 2100,
      ease: 'Cubic.easeOut',
    });
  }

  private spawnCaptureEffects(x: number, y: number, pointsText: string, isBoss: boolean): void {
    if (this.cfg.particlesEnabled && !this.cb.reducedMotion) {
      const count = isBoss ? 18 : 7;
      for (let i = 0; i < count; i += 1) {
        const bubble = this.add.image(x, y, 'bubble-particle').setDepth(25);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const dist = Phaser.Math.FloatBetween(24, isBoss ? 110 : 54);
        this.tweens.add({
          targets: bubble,
          x: x + Math.cos(angle) * dist,
          y: y + Math.sin(angle) * dist - 16,
          alpha: 0,
          scale: 0.2,
          duration: isBoss ? 650 : 420,
          onComplete: () => bubble.destroy(),
        });
      }
    }

    const popup = this.add
      .text(x, y - 10, pointsText, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: isBoss ? '24px' : '16px',
        fontStyle: 'bold',
        color: isBoss ? '#fde047' : '#7dd3fc',
        stroke: '#082f49',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.tweens.add({
      targets: popup,
      y: y - 48,
      alpha: 0,
      duration: 720,
      onComplete: () => popup.destroy(),
    });
  }

  private spawnInkSplash(x: number, y: number): void {
    if (!this.cfg.particlesEnabled || this.cb.reducedMotion) return;
    for (let i = 0; i < 9; i += 1) {
      const dot = this.add.circle(x, y, Phaser.Math.Between(4, 9), 0x1e1b4b, 0.85).setDepth(26);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(30, 70);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        duration: 500,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private spawnSmallPuff(x: number, y: number, color: number): void {
    if (!this.cfg.particlesEnabled || this.cb.reducedMotion) return;
    for (let i = 0; i < 5; i += 1) {
      const dot = this.add.circle(x, y, 3, color, 0.9).setDepth(27);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * 26,
        y: y + Math.sin(angle) * 26,
        alpha: 0,
        duration: 260,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private spawnZapText(x: number, y: number, label: string): void {
    const t = this.add
      .text(x, y - 10, label, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#7f1d1d',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(32);
    this.tweens.add({
      targets: t,
      y: y - 52,
      alpha: 0,
      duration: 800,
      onComplete: () => t.destroy(),
    });
  }

  private syncVisuals(): void {
    const activeFishIds = new Set<number>();
    for (const f of this.sim.fishes) {
      activeFishIds.add(f.uid);
      let vis = this.fishVisuals.get(f.uid);
      if (!vis) {
        const texKey = f.isBoss
          ? 'boss-kraken'
          : this.textures.exists(`fish-${f.species.id}`)
            ? `fish-${f.species.id}`
            : 'fish-clownfish';
        const sprite = this.add.image(f.x, f.y, texKey).setDepth(f.isBoss ? 14 : f.kind === 'jelly' ? 9 : 10);
        if (!f.fromLeft && f.kind !== 'jelly') sprite.setFlipX(true);
        if (f.kind === 'octopus') sprite.setScale(1.1);

        let hpBarBg: Phaser.GameObjects.Rectangle | null = null;
        let hpBarFill: Phaser.GameObjects.Rectangle | null = null;
        if (!f.isBoss && f.maxHp > 1) {
          hpBarBg = this.add.rectangle(f.x, f.y - f.species.radius - 10, 38, 5, 0x0f172a, 0.85).setDepth(12);
          hpBarFill = this.add.rectangle(f.x, f.y - f.species.radius - 10, 36, 3, 0x38bdf8, 1).setDepth(13);
        }
        vis = { sprite, hpBarBg, hpBarFill };
        this.fishVisuals.set(f.uid, vis);
      } else {
        vis.sprite.setPosition(f.x, f.y);
        if (f.kind === 'jelly') {
          const pulse = 1 + Math.sin(this.sim.elapsedMs / 180) * 0.08;
          vis.sprite.setScale(1 / pulse, pulse);
        }
        if (vis.hpBarBg && vis.hpBarFill) {
          const barY = f.y - f.species.radius - 10;
          vis.hpBarBg.setPosition(f.x, barY);
          const ratio = Math.max(0, f.hp / f.maxHp);
          vis.hpBarFill.setPosition(f.x - (36 * (1 - ratio)) / 2, barY);
          vis.hpBarFill.width = Math.max(1, 36 * ratio);
        }
      }
    }

    for (const [uid, vis] of this.fishVisuals.entries()) {
      if (!activeFishIds.has(uid)) {
        vis.sprite.destroy();
        vis.hpBarBg?.destroy();
        vis.hpBarFill?.destroy();
        this.fishVisuals.delete(uid);
      }
    }

    const activeBoltIds = new Set<number>();
    for (const b of this.sim.bolts) {
      activeBoltIds.add(b.uid);
      let sprite = this.boltVisuals.get(b.uid);
      if (!sprite) {
        sprite = this.add
          .image(b.x, b.y, 'plasma-bolt')
          .setDepth(18)
          .setScale(0.75 + b.damage * 0.18);
        if (b.damage >= 3) sprite.setTint(0xfbbf24);
        else if (b.damage === 2) sprite.setTint(0x34d399);
        this.boltVisuals.set(b.uid, sprite);
      } else {
        sprite.setPosition(b.x, b.y);
      }
    }

    for (const [uid, sprite] of this.boltVisuals.entries()) {
      if (!activeBoltIds.has(uid)) {
        sprite.destroy();
        this.boltVisuals.delete(uid);
      }
    }
  }

  override update(_time: number, deltaMs: number): void {
    if (this.pausedState || this.completed) return;

    const dt = Math.min(0.05, deltaMs / 1000);
    this.envTimeSec += dt;

    if (!this.cb.reducedMotion) {
      this.drawAnimatedSunRays(this.envTimeSec);
      this.drawAnimatedKelp(this.envTimeSec);
      for (const p of this.plankton) {
        p.dot.x += (p.vx + Math.sin(this.envTimeSec + p.phase) * 5) * dt;
        p.dot.y += p.vy * dt;
        if (p.dot.x < 10) p.dot.x = OCEAN_HUNTER_WIDTH - 10;
        if (p.dot.x > OCEAN_HUNTER_WIDTH - 10) p.dot.x = 10;
        if (p.dot.y < 10) p.dot.y = OCEAN_HUNTER_HEIGHT - 40;
        if (p.dot.y > OCEAN_HUNTER_HEIGHT - 40) p.dot.y = 10;
      }
      for (const [id, fv] of this.fishVisuals) {
        fv.sprite.rotation = Math.sin(this.envTimeSec * 4.5 + id) * 0.055;
      }
    }

    for (const b of this.ambientBubbles) {
      b.sprite.y -= b.speed * dt;
      if (b.sprite.y < -15) {
        b.sprite.y = OCEAN_HUNTER_HEIGHT + 12;
        b.sprite.x = Phaser.Math.Between(20, OCEAN_HUNTER_WIDTH - 20);
      }
    }

    const stepDt = OCEAN_HUNTER_STEP_MS / 1000;
    this.stepAccumulatorMs += Math.min(100, deltaMs);
    while (this.stepAccumulatorMs >= OCEAN_HUNTER_STEP_MS && !this.completed) {
      this.stepAccumulatorMs -= OCEAN_HUNTER_STEP_MS;
      const moveLeft = Boolean(this.cursors?.left.isDown || this.keyA?.isDown);
      const moveRight = Boolean(this.cursors?.right.isDown || this.keyD?.isDown);
      if (moveLeft && !moveRight) {
        this.aimAngle = Math.max(-Math.PI + 0.2, this.aimAngle - 2.2 * stepDt);
        this.cannonBarrel.setRotation(this.aimAngle + Math.PI / 2);
      } else if (moveRight && !moveLeft) {
        this.aimAngle = Math.min(-0.2, this.aimAngle + 2.2 * stepDt);
        this.cannonBarrel.setRotation(this.aimAngle + Math.PI / 2);
      }
      if (this.isPointerDown || this.isButtonFireDown || this.spaceKey?.isDown) {
        this.tryFire();
      }
      const events = this.sim.step(OCEAN_HUNTER_STEP_MS);

      if (events.newLevel !== null) {
        this.showBanner(`WAVE ${events.newLevel}`);
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.levelUp(this.muted, this.cfg.masterVolume);
        }
      }
      if (events.bossSpawnedName) {
        this.showBanner(`BOSS ALERT: ${events.bossSpawnedName.toUpperCase()}!`);
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.bossAlert(this.muted, this.cfg.masterVolume);
        }
      }
      if (events.octopusSpawned) {
        this.showBanner('INK OCTOPUS! Shoot around the ink');
      }
      if (events.frenzyStarted) {
        this.showBanner('FRENZY! Final seconds - fish are faster');
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.bossAlert(this.muted, this.cfg.masterVolume);
        }
      }
      for (const ink of events.inkBursts) {
        this.spawnInkSplash(ink.x, ink.y);
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.inkSquirt(this.muted, this.cfg.masterVolume);
        }
      }
      for (const a of events.absorbed) {
        this.spawnSmallPuff(a.x, a.y, 0x6366f1);
      }
      for (const zap of events.jellyZaps) {
        this.spawnSmallPuff(zap.x, zap.y, 0xfacc15);
        const label = zap.penalty > 0 ? `ZAP! -${zap.penalty}` : 'ZAP!';
        this.spawnZapText(zap.x, zap.y, label);
        if (this.cfg.screenShakeEnabled && !this.cb.reducedMotion) {
          this.cameras.main.shake(180, 0.006);
        }
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.zap(this.muted, this.cfg.masterVolume);
        }
      }
      for (const hit of events.hits) {
        const vis = this.fishVisuals.get(hit.uid);
        if (vis) {
          vis.sprite.setTint(0xfef08a);
          this.time.delayedCall(60, () => {
            if (vis.sprite.active) vis.sprite.clearTint();
          });
        }
        if (this.cfg.soundEffectsEnabled) {
          oceanAudio.hitFish(this.muted, this.cfg.masterVolume);
        }
      }
      for (const cap of events.captured) {
        this.spawnCaptureEffects(
          cap.x,
          cap.y,
          cap.isBoss
            ? `+${cap.earned} BOSS!`
            : cap.combo > 1
              ? `+${cap.earned} (${cap.combo}x)`
              : `+${cap.earned}`,
          cap.isBoss,
        );
        if (cap.isBoss) {
          if (this.cfg.screenShakeEnabled && !this.cb.reducedMotion) {
            this.cameras.main.shake();
          }
          if (this.cfg.soundEffectsEnabled) {
            oceanAudio.bossDefeat(this.muted, this.cfg.masterVolume);
          }
        } else if (this.cfg.soundEffectsEnabled) {
          oceanAudio.captureFish(this.muted, this.cfg.masterVolume, cap.tier);
        }
      }

      if (this.sim.score !== this.lastReportedScore) {
        this.lastReportedScore = this.sim.score;
        this.cb.onScoreChange(this.sim.score);
      }

      if (this.sim.elapsedMs >= this.cfg.sessionDurationSeconds * 1000) {
        this.finishSession();
        return;
      }
    }

    this.syncVisuals();
    if (this.sim.inkClouds.length > 0) this.drawInk();
    else this.inkGraphics?.clear();
    this.updateStatusVisuals();
    this.hudEmitAccumulator += deltaMs;
    if (this.hudEmitAccumulator >= 160) {
      this.hudEmitAccumulator = 0;
      this.emitHud();
    }
  }

  private drawInk(): void {
    const g = this.inkGraphics;
    if (!g) return;
    g.clear();
    for (const cloud of this.sim.inkClouds) {
      const r = this.sim.inkRadiusNow(cloud);
      const remaining = Math.max(0, cloud.expiresMs - this.sim.elapsedMs);
      const fade = Math.min(1, remaining / 500);
      g.fillStyle(0x1e1b4b, 0.78 * fade);
      g.fillCircle(cloud.x, cloud.y, r);
      g.fillStyle(0x312e81, 0.55 * fade);
      g.fillCircle(cloud.x - r * 0.35, cloud.y + r * 0.1, r * 0.62);
      g.fillCircle(cloud.x + r * 0.4, cloud.y - r * 0.15, r * 0.5);
      g.lineStyle(2, 0x6366f1, 0.35 * fade);
      g.strokeCircle(cloud.x, cloud.y, r);
    }
  }

  private updateStatusVisuals(): void {
    const jammed = this.sim.isJammed();
    if (this.jamText) {
      this.jamText.setVisible(jammed);
    }
    this.cannonBarrel.setTint(jammed ? 0xef4444 : 0xffffff);
    if (this.frenzyTint) {
      const pulse = 0.04 + 0.03 * Math.sin(this.sim.elapsedMs / 220);
      this.frenzyTint.setAlpha(this.sim.frenzyActive && !this.cb.reducedMotion ? pulse : 0);
    }
  }

  private emitHud(): void {
    const boss = this.sim.fishes.find((f) => f.isBoss);
    const totalCaptured = Object.values(this.sim.fishCapturedBySpecies).reduce((a, b) => a + b, 0);
    this.cb.onHudUpdate({
      score: this.sim.score,
      practiceCredits: this.sim.practiceCredits,
      level: this.sim.getCurrentLevel(),
      maxLevels: this.cfg.maxLevels,
      timeRemainingSeconds: Math.max(
        0,
        Math.ceil(this.cfg.sessionDurationSeconds - this.sim.elapsedMs / 1000),
      ),
      combo: this.sim.combo,
      shotsFired: this.sim.shotsFired,
      shotsHit: this.sim.shotsHit,
      totalCaptured,
      bossesDefeated: this.sim.bossesDefeated,
      bossActive: boss
        ? {
            name: boss.species.name,
            hp: Math.max(0, boss.hp),
            maxHp: boss.maxHp,
          }
        : null,
      jammed: this.sim.isJammed(),
      frenzy: this.sim.frenzyActive,
      jellyZaps: this.sim.jellyZaps,
    });
  }

  private finishSession(): void {
    if (this.completed) return;
    this.completed = true;
    oceanAudio.stopAmbientMusic();
    this.emitHud();

    const defaultIdx = Math.max(0, this.cfg.entryFeeOptions.indexOf(this.cfg.defaultEntryFee));
    const targetScore = this.cfg.targetScoreByFee[defaultIdx] ?? this.cfg.targetScoreByFee[2] ?? 7500;
    this.cb.onComplete({
      reportedScore: this.sim.score,
      durationSeconds: Math.max(1, Math.round(this.sim.elapsedMs / 1000)),
      shots: this.shotLog,
      clientOutcome: this.sim.score >= targetScore ? 'WIN' : 'LOSS',
    });
  }

  shutdown(): void {
    this.isPointerDown = false;
    this.isButtonFireDown = false;
    this.input?.removeAllListeners();
    this.input?.keyboard?.removeAllListeners();
    oceanAudio.stopAmbientMusic();
  }
}
