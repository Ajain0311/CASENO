import * as Phaser from 'phaser';
import type {
  OceanHunterConfig,
  OceanHunterFishSpeciesConfig,
} from '@caseno/shared/gaming';
import { oceanAudio } from './ocean-audio';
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

interface ActiveFish {
  sprite: Phaser.GameObjects.Image;
  hpBarBg: Phaser.GameObjects.Rectangle | null;
  hpBarFill: Phaser.GameObjects.Rectangle | null;
  species: OceanHunterFishSpeciesConfig;
  hp: number;
  maxHp: number;
  vx: number;
  baseY: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  isBoss: boolean;
}

interface ActiveBolt {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  damage: number;
}

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 560;

export class OceanHunterScene extends Phaser.Scene {
  private readonly cb: OceanHunterSceneCallbacks;
  private cfg: OceanHunterConfig;
  private muted: boolean;
  private pausedState: boolean;
  private powerMultiplier = 1;
  private multiShotActive = false;

  private cannonBarrel!: Phaser.GameObjects.Image;
  private cannonBase!: Phaser.GameObjects.Image;
  private aimAngle = -Math.PI / 2;
  private isPointerDown = false;
  private lastShotAt = 0;

  private fishes: ActiveFish[] = [];
  private bolts: ActiveBolt[] = [];
  private ambientBubbles: Array<{ sprite: Phaser.GameObjects.Image; speed: number }> = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey?: Phaser.Input.Keyboard.Key;

  private score = 0;
  private practiceCredits = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private bossesDefeated = 0;
  private fishCapturedBySpecies: Record<string, number> = {};
  private combo = 1;
  private maxCombo = 1;
  private lastCaptureAt = 0;

  private elapsedSeconds = 0;
  private spawnCooldownMs = 0;
  private nextBossAtSeconds: number;
  private bossSpawnedCount = 0;
  private completed = false;
  private hudEmitAccumulator = 0;

  private bannerText?: Phaser.GameObjects.Text;

  constructor(callbacks: OceanHunterSceneCallbacks) {
    super({ key: 'OceanHunterScene' });
    this.cb = callbacks;
    this.cfg = callbacks.config;
    this.muted = callbacks.initialMuted;
    this.pausedState = callbacks.initialPaused;
    this.practiceCredits = callbacks.config.practiceCreditsPerSession;
    this.powerMultiplier = Math.min(3, Math.max(1, callbacks.config.cannonPower));
    this.nextBossAtSeconds = callbacks.config.bossEnabled
      ? callbacks.config.bossSpawnIntervalSeconds
      : Number.POSITIVE_INFINITY;
  }

  create(): void {
    registerOceanHunterTextures(this);
    this.drawUnderwaterBackdrop();

    // Cannon at bottom-center
    const cannonX = LOGICAL_WIDTH / 2;
    const cannonY = LOGICAL_HEIGHT - 18;
    this.cannonBarrel = this.add
      .image(cannonX, cannonY - 12, 'cannon-barrel')
      .setOrigin(0.5, 0.85)
      .setDepth(20);
    this.cannonBase = this.add
      .image(cannonX, cannonY, 'cannon-base')
      .setOrigin(0.5, 0.85)
      .setDepth(21);

    // Banner text for level up / boss alerts
    this.bannerText = this.add
      .text(LOGICAL_WIDTH / 2, 108, '', {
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

    // Input handlers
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
    }

    // Initial school of fish
    for (let i = 0; i < 6; i += 1) {
      this.spawnRandomFish(true);
    }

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
    bg.fillGradientStyle(0x03192b, 0x03192b, 0x064e6e, 0x042f49, 1);
    bg.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Sunlit surface rays
    if (this.cfg.graphicsQuality !== 'low') {
      const rays = this.add.graphics().setDepth(1);
      rays.fillStyle(0x38bdf8, 0.06);
      for (let i = 0; i < 5; i += 1) {
        const topX = 110 + i * 190;
        rays.fillTriangle(topX, 0, topX + 70, 0, topX + 160, LOGICAL_HEIGHT);
      }
    }

    // Seabed silhouettes
    const floor = this.add.graphics().setDepth(2);
    floor.fillStyle(0x02111d, 0.92);
    floor.fillRect(0, LOGICAL_HEIGHT - 28, LOGICAL_WIDTH, 28);
    floor.fillStyle(0x0b3954, 0.65);
    for (let x = 25; x < LOGICAL_WIDTH; x += 95) {
      floor.fillEllipse(x, LOGICAL_HEIGHT - 22, 74, 24);
    }

    // Ambient rising bubbles scaled by graphicsQuality
    const bubbleCount =
      this.cfg.graphicsQuality === 'low' ? 6 : this.cfg.graphicsQuality === 'medium' ? 14 : 24;
    for (let i = 0; i < bubbleCount; i += 1) {
      const sprite = this.add
        .image(
          Phaser.Math.Between(20, LOGICAL_WIDTH - 20),
          Phaser.Math.Between(20, LOGICAL_HEIGHT - 40),
          'bubble-particle',
        )
        .setDepth(3)
        .setAlpha(Phaser.Math.FloatBetween(0.2, 0.55))
        .setScale(Phaser.Math.FloatBetween(0.4, 1.0));
      this.ambientBubbles.push({
        sprite,
        speed: Phaser.Math.FloatBetween(18, 48),
      });
    }
  }

  private aimToward(px: number, py: number): void {
    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT - 30;
    const raw = Math.atan2(py - cy, px - cx);
    // Clamp upward arc between -168 deg and -12 deg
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
    this.finishSession('COMPLETED');
  }

  private getCurrentLevel(): number {
    const level = Math.floor(this.elapsedSeconds / this.cfg.levelDurationSeconds) + 1;
    return Math.min(this.cfg.maxLevels, Math.max(1, level));
  }

  private tryFire(): void {
    if (this.pausedState || this.completed) return;
    const now = this.time.now;
    if (now - this.lastShotAt < this.cfg.fireRateMs) return;

    const shotCount = this.multiShotActive ? 3 : 1;
    const cost = this.cfg.projectileCost * this.powerMultiplier * shotCount;
    if (this.practiceCredits < cost) {
      // Auto-replenish small practice reserve if player runs out mid-wave
      this.practiceCredits += Math.max(100, this.cfg.projectileCost * 10);
    }

    this.lastShotAt = now;
    this.practiceCredits = Math.max(0, this.practiceCredits - cost);
    this.shotsFired += shotCount;

    const angles = this.multiShotActive
      ? [this.aimAngle - 0.14, this.aimAngle, this.aimAngle + 0.14]
      : [this.aimAngle];

    for (const angle of angles) {
      const startX = LOGICAL_WIDTH / 2 + Math.cos(angle) * 44;
      const startY = LOGICAL_HEIGHT - 30 + Math.sin(angle) * 44;
      const bolt = this.add
        .image(startX, startY, 'plasma-bolt')
        .setDepth(18)
        .setScale(0.75 + this.powerMultiplier * 0.18);
      if (this.powerMultiplier >= 3) {
        bolt.setTint(0xfbbf24);
      } else if (this.powerMultiplier === 2) {
        bolt.setTint(0x34d399);
      }

      this.bolts.push({
        sprite: bolt,
        vx: Math.cos(angle) * this.cfg.projectileSpeed,
        vy: Math.sin(angle) * this.cfg.projectileSpeed,
        damage: this.powerMultiplier,
      });
    }

    // Subtle cannon recoil tween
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

  private pickWeightedSpecies(): OceanHunterFishSpeciesConfig {
    const list = this.cfg.fishSpecies;
    const totalWeight = list.reduce((sum, s) => sum + s.spawnWeight, 0);
    let roll = Phaser.Math.FloatBetween(0, totalWeight);
    for (const s of list) {
      roll -= s.spawnWeight;
      if (roll <= 0) return s;
    }
    return list[0]!;
  }

  private spawnRandomFish(initialSpread = false): void {
    const species = this.pickWeightedSpecies();
    const fromLeft = Phaser.Math.Between(0, 1) === 0;
    const startX = initialSpread
      ? Phaser.Math.Between(90, LOGICAL_WIDTH - 90)
      : fromLeft
        ? -60
        : LOGICAL_WIDTH + 60;
    const baseY = Phaser.Math.Between(70, LOGICAL_HEIGHT - 125);
    const levelBoost = 1 + (this.getCurrentLevel() - 1) * 0.1;
    const speed = species.speed * this.cfg.difficultySpeedMultiplier * levelBoost;
    const vx = fromLeft ? speed : -speed;

    const texKey = this.textures.exists(`fish-${species.id}`) ? `fish-${species.id}` : 'fish-clownfish';
    const sprite = this.add.image(startX, baseY, texKey).setDepth(10);
    if (!fromLeft) {
      sprite.setFlipX(true);
    }

    let hpBarBg: Phaser.GameObjects.Rectangle | null = null;
    let hpBarFill: Phaser.GameObjects.Rectangle | null = null;
    if (species.durabilityHp > 1) {
      hpBarBg = this.add.rectangle(startX, baseY - species.radius - 10, 38, 5, 0x0f172a, 0.85).setDepth(12);
      hpBarFill = this.add.rectangle(startX, baseY - species.radius - 10, 36, 3, 0x38bdf8, 1).setDepth(13);
    }

    this.fishes.push({
      sprite,
      hpBarBg,
      hpBarFill,
      species,
      hp: species.durabilityHp,
      maxHp: species.durabilityHp,
      vx,
      baseY,
      waveAmp: Phaser.Math.FloatBetween(6, 18),
      waveFreq: Phaser.Math.FloatBetween(1.4, 2.8),
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      isBoss: false,
    });
  }

  private spawnBoss(): void {
    const fromLeft = this.bossSpawnedCount % 2 === 0;
    this.bossSpawnedCount += 1;
    const startX = fromLeft ? -110 : LOGICAL_WIDTH + 110;
    const baseY = 170;
    const vx = fromLeft ? this.cfg.bossSpeed : -this.cfg.bossSpeed;

    const sprite = this.add.image(startX, baseY, 'boss-kraken').setDepth(14);
    if (!fromLeft) sprite.setFlipX(true);

    const bossSpecies: OceanHunterFishSpeciesConfig = {
      id: 'boss-kraken',
      name: this.cfg.bossName,
      tier: 'rare',
      speed: this.cfg.bossSpeed,
      durabilityHp: this.cfg.bossHp,
      scoreValue: this.cfg.bossScoreValue,
      spawnWeight: 1,
      radius: 56,
    };

    this.fishes.push({
      sprite,
      hpBarBg: null,
      hpBarFill: null,
      species: bossSpecies,
      hp: this.cfg.bossHp,
      maxHp: this.cfg.bossHp,
      vx,
      baseY,
      waveAmp: 18,
      waveFreq: 1.2,
      phase: 0,
      isBoss: true,
    });

    this.showBanner(`BOSS ALERT: ${this.cfg.bossName.toUpperCase()}!`);
    if (this.cfg.soundEffectsEnabled) {
      oceanAudio.bossAlert(this.muted, this.cfg.masterVolume);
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

  override update(_time: number, deltaMs: number): void {
    if (this.pausedState || this.completed) return;

    const dt = Math.min(0.05, deltaMs / 1000);
    const prevLevel = this.getCurrentLevel();
    this.elapsedSeconds += dt;
    const nextLevel = this.getCurrentLevel();

    if (nextLevel > prevLevel) {
      this.showBanner(`WAVE ${nextLevel}`);
      if (this.cfg.soundEffectsEnabled) {
        oceanAudio.levelUp(this.muted, this.cfg.masterVolume);
      }
    }

    // Keyboard controls
    if (this.cursors) {
      if (this.cursors.left.isDown) {
        this.aimAngle = Math.max(-Math.PI + 0.2, this.aimAngle - 2.2 * dt);
        this.cannonBarrel.setRotation(this.aimAngle + Math.PI / 2);
      } else if (this.cursors.right.isDown) {
        this.aimAngle = Math.min(-0.2, this.aimAngle + 2.2 * dt);
        this.cannonBarrel.setRotation(this.aimAngle + Math.PI / 2);
      }
    }
    if (this.isPointerDown || this.spaceKey?.isDown) {
      this.tryFire();
    }

    // Ambient bubbles
    for (const b of this.ambientBubbles) {
      b.sprite.y -= b.speed * dt;
      if (b.sprite.y < -15) {
        b.sprite.y = LOGICAL_HEIGHT + 12;
        b.sprite.x = Phaser.Math.Between(20, LOGICAL_WIDTH - 20);
      }
    }

    // Boss timer
    if (this.cfg.bossEnabled && this.elapsedSeconds >= this.nextBossAtSeconds) {
      this.nextBossAtSeconds += this.cfg.bossSpawnIntervalSeconds;
      if (!this.fishes.some((f) => f.isBoss)) {
        this.spawnBoss();
      }
    }

    // Fish spawn cadence
    this.spawnCooldownMs -= deltaMs;
    const targetPopulation = 9 + nextLevel * 2;
    if (this.spawnCooldownMs <= 0 && this.fishes.length < targetPopulation) {
      this.spawnRandomFish(false);
      this.spawnCooldownMs = Math.max(420, 1050 - nextLevel * 110);
    }

    // Move fishes
    for (let i = this.fishes.length - 1; i >= 0; i -= 1) {
      const f = this.fishes[i]!;
      f.sprite.x += f.vx * dt;
      f.phase += f.waveFreq * dt;
      f.sprite.y = f.baseY + Math.sin(f.phase) * f.waveAmp;

      if (f.hpBarBg && f.hpBarFill) {
        const barY = f.sprite.y - f.species.radius - 10;
        f.hpBarBg.setPosition(f.sprite.x, barY);
        const ratio = Math.max(0, f.hp / f.maxHp);
        f.hpBarFill.setPosition(f.sprite.x - (36 * (1 - ratio)) / 2, barY);
        f.hpBarFill.width = Math.max(1, 36 * ratio);
      }

      if (f.sprite.x < -150 || f.sprite.x > LOGICAL_WIDTH + 150) {
        this.destroyFishEntity(f);
        this.fishes.splice(i, 1);
      }
    }

    // Move bolts & check collisions
    for (let bIdx = this.bolts.length - 1; bIdx >= 0; bIdx -= 1) {
      const bolt = this.bolts[bIdx]!;
      bolt.sprite.x += bolt.vx * dt;
      bolt.sprite.y += bolt.vy * dt;

      if (
        bolt.sprite.x < -30 ||
        bolt.sprite.x > LOGICAL_WIDTH + 30 ||
        bolt.sprite.y < -30 ||
        bolt.sprite.y > LOGICAL_HEIGHT + 30
      ) {
        bolt.sprite.destroy();
        this.bolts.splice(bIdx, 1);
        continue;
      }

      let hitTarget = false;
      for (let fIdx = this.fishes.length - 1; fIdx >= 0; fIdx -= 1) {
        const fish = this.fishes[fIdx]!;
        const dx = bolt.sprite.x - fish.sprite.x;
        const dy = bolt.sprite.y - fish.sprite.y;
        const hitRadius = fish.species.radius + 10;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
          hitTarget = true;
          this.shotsHit += 1;
          fish.hp -= bolt.damage;

          if (fish.hp <= 0) {
            this.handleCapture(fish);
            this.destroyFishEntity(fish);
            this.fishes.splice(fIdx, 1);
          } else {
            fish.sprite.setTint(0xfef08a);
            this.time.delayedCall(60, () => {
              if (fish.sprite.active) fish.sprite.clearTint();
            });
            if (this.cfg.soundEffectsEnabled) {
              oceanAudio.hitFish(this.muted, this.cfg.masterVolume);
            }
          }
          break;
        }
      }

      if (hitTarget) {
        bolt.sprite.destroy();
        this.bolts.splice(bIdx, 1);
      }
    }

    // Combo decay after 2.6 seconds
    if (this.combo > 1 && this.elapsedSeconds - this.lastCaptureAt > 2.6) {
      this.combo = 1;
    }

    // Check session timer expiration
    if (this.elapsedSeconds >= this.cfg.sessionDurationSeconds) {
      this.finishSession(this.bossesDefeated > 0 || this.score >= 1000 ? 'WIN' : 'COMPLETED');
      return;
    }

    this.hudEmitAccumulator += deltaMs;
    if (this.hudEmitAccumulator >= 160) {
      this.hudEmitAccumulator = 0;
      this.emitHud();
    }
  }

  private handleCapture(fish: ActiveFish): void {
    if (this.elapsedSeconds - this.lastCaptureAt <= 2.6) {
      this.combo = Math.min(this.cfg.comboMultiplierCap, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.lastCaptureAt = this.elapsedSeconds;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }

    const earned = fish.species.scoreValue * this.combo;
    this.score += earned;
    this.cb.onScoreChange(this.score);

    if (fish.isBoss) {
      this.bossesDefeated += 1;
      this.spawnCaptureEffects(
        fish.sprite.x,
        fish.sprite.y,
        `+${earned} BOSS!`,
        true,
      );
      if (this.cfg.screenShakeEnabled && !this.cb.reducedMotion) {
        this.cameras.main.shake();
      }
      if (this.cfg.soundEffectsEnabled) {
        oceanAudio.bossDefeat(this.muted, this.cfg.masterVolume);
      }
    } else {
      this.fishCapturedBySpecies[fish.species.id] =
        (this.fishCapturedBySpecies[fish.species.id] ?? 0) + 1;
      this.practiceCredits += Math.round(fish.species.scoreValue * 0.2);
      this.spawnCaptureEffects(
        fish.sprite.x,
        fish.sprite.y,
        this.combo > 1 ? `+${earned} (${this.combo}x)` : `+${earned}`,
        false,
      );
      if (this.cfg.soundEffectsEnabled) {
        oceanAudio.captureFish(this.muted, this.cfg.masterVolume, fish.species.tier);
      }
    }
    this.emitHud();
  }

  private destroyFishEntity(f: ActiveFish): void {
    f.sprite.destroy();
    f.hpBarBg?.destroy();
    f.hpBarFill?.destroy();
  }

  private emitHud(): void {
    const boss = this.fishes.find((f) => f.isBoss);
    const totalCaptured = Object.values(this.fishCapturedBySpecies).reduce((a, b) => a + b, 0);
    this.cb.onHudUpdate({
      score: this.score,
      practiceCredits: this.practiceCredits,
      level: this.getCurrentLevel(),
      maxLevels: this.cfg.maxLevels,
      timeRemainingSeconds: Math.max(
        0,
        Math.ceil(this.cfg.sessionDurationSeconds - this.elapsedSeconds),
      ),
      combo: this.combo,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      totalCaptured,
      bossesDefeated: this.bossesDefeated,
      bossActive: boss
        ? {
            name: boss.species.name,
            hp: Math.max(0, boss.hp),
            maxHp: boss.maxHp,
          }
        : null,
    });
  }

  private finishSession(clientOutcome: 'WIN' | 'COMPLETED'): void {
    if (this.completed) return;
    this.completed = true;
    oceanAudio.stopAmbientMusic();
    this.emitHud();

    this.cb.onComplete({
      reportedScore: this.score,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      fishCapturedBySpecies: { ...this.fishCapturedBySpecies },
      bossesDefeated: this.bossesDefeated,
      maxCombo: this.maxCombo,
      levelReached: this.getCurrentLevel(),
      durationSeconds: Math.max(1, Math.round(this.elapsedSeconds)),
      clientOutcome,
    });
  }

  shutdown(): void {
    oceanAudio.stopAmbientMusic();
  }
}
