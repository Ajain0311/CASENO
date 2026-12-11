import { createSeededRng } from '../rng.js';
import type {
  OceanHunterConfig,
  OceanHunterFishSpeciesConfig,
} from './ocean-hunter.js';

export const OCEAN_HUNTER_WIDTH = 960;
export const OCEAN_HUNTER_HEIGHT = 560;
export const OCEAN_HUNTER_STEP_MS = 20;

// Deterministic 1024-entry integer-scaled trig table (scale = 10000) to avoid
// cross-CPU/cross-JS-engine IEEE-754 Math.sin/Math.cos ULP differences.
const TRIG_TABLE_SIZE = 1024;
const TRIG_SCALE = 10000;
const SIN_TABLE = new Int32Array(TRIG_TABLE_SIZE);
for (let i = 0; i < TRIG_TABLE_SIZE; i += 1) {
  SIN_TABLE[i] = Math.round(Math.sin((i * 2 * Math.PI) / TRIG_TABLE_SIZE) * TRIG_SCALE);
}

function detSin(rad: number): number {
  const norm = ((rad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const idx = Math.floor((norm / (2 * Math.PI)) * TRIG_TABLE_SIZE) % TRIG_TABLE_SIZE;
  return (SIN_TABLE[idx] ?? 0) / TRIG_SCALE;
}

function detCos(rad: number): number {
  return detSin(rad + Math.PI / 2);
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Ink clouds grow to full size over this many milliseconds. */
const INK_GROW_MS = 300;
/** Fraction of the visible ink radius that absorbs plasma bolts. */
const INK_ABSORB_FACTOR = 0.8;
const OCTOPUS_INK_THROTTLE_MS = 1200;
const OCTOPUS_DASH_MS = 900;
const OCTOPUS_DASH_FACTOR = 2.4;
const FISH_DASH_MS = 700;
const FISH_DASH_FACTOR = 1.8;
const BOSS_INK_INTERVAL_MS = 5000;
const MAX_JELLIES = 3;
const FRENZY_SPEED_FACTOR = 1.2;
const SPREAD_COOLDOWN_FACTOR = 1.25;

export const OCEAN_HUNTER_OCTOPUS_SPECIES_ID = 'octopus';
export const OCEAN_HUNTER_JELLY_SPECIES_ID = 'jellyfish';

export type SimCreatureKind = 'fish' | 'octopus' | 'jelly' | 'boss';

export interface OceanHunterShotInput {
  tMs: number;
  angle: number;
  power?: number;
  multiShot?: boolean;
}

export interface SimFish {
  uid: number;
  kind: SimCreatureKind;
  species: OceanHunterFishSpeciesConfig;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  baseY: number;
  /** Base horizontal velocity (px/s) before dash / frenzy factors. */
  vx: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  fromLeft: boolean;
  isBoss: boolean;
  dashUntilMs: number;
  lastInkMs: number;
}

export interface SimBolt {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
}

export interface SimInkCloud {
  uid: number;
  x: number;
  y: number;
  radius: number;
  bornMs: number;
  expiresMs: number;
}

export interface SimCaptureEvent {
  uid: number;
  x: number;
  y: number;
  earned: number;
  combo: number;
  speciesId: string;
  tier: OceanHunterFishSpeciesConfig['tier'];
  isBoss: boolean;
  kind: SimCreatureKind;
}

export interface SimHitEvent {
  uid: number;
  x: number;
  y: number;
}

export interface SimJellyZapEvent {
  uid: number;
  x: number;
  y: number;
  penalty: number;
}

export interface SimStepEvents {
  captured: SimCaptureEvent[];
  hits: SimHitEvent[];
  bossSpawnedName: string | null;
  newLevel: number | null;
  inkBursts: SimInkCloud[];
  jellyZaps: SimJellyZapEvent[];
  absorbed: Array<{ x: number; y: number }>;
  octopusSpawned: boolean;
  frenzyStarted: boolean;
}

export class OceanHunterSim {
  readonly config: OceanHunterConfig;
  private readonly rng: () => number;
  private nextUid = 1;

  elapsedMs = 0;
  score = 0;
  practiceCredits: number;
  shotsFired = 0;
  shotsHit = 0;
  bossesDefeated = 0;
  jellyZaps = 0;
  inkAbsorbed = 0;
  combo = 1;
  maxCombo = 1;
  lastCaptureMs = -10_000;
  lastShotMs = -10_000;
  /** Cannon reload time (ms) that applies after the most recent shot. */
  activeCooldownMs: number;
  jammedUntilMs = -1;
  frenzyActive = false;
  fishCapturedBySpecies: Record<string, number> = {};

  fishes: SimFish[] = [];
  bolts: SimBolt[] = [];
  inkClouds: SimInkCloud[] = [];

  private spawnCooldownMs = 0;
  private nextBossAtMs: number;
  private bossSpawnedCount = 0;
  private nextOctopusAtMs: number;
  private nextJellyAtMs: number;
  private nextBossInkAtMs = Number.POSITIVE_INFINITY;

  constructor(seed: string, config: OceanHunterConfig) {
    this.config = config;
    this.rng = createSeededRng(seed);
    this.practiceCredits = config.practiceCreditsPerSession;
    this.activeCooldownMs = config.fireRateMs;
    this.nextBossAtMs = config.bossEnabled
      ? config.bossSpawnIntervalSeconds * 1000
      : Number.POSITIVE_INFINITY;
    this.nextOctopusAtMs = config.octopusEnabled
      ? Math.round(config.octopusSpawnIntervalSeconds * 500)
      : Number.POSITIVE_INFINITY;
    this.nextJellyAtMs = config.jellyfishEnabled
      ? Math.round(config.jellyfishSpawnIntervalSeconds * 750)
      : Number.POSITIVE_INFINITY;

    for (let i = 0; i < 6; i += 1) {
      this.spawnRandomFish(true);
    }
  }

  private randBetween(min: number, max: number): number {
    return min + this.rng() * (max - min);
  }

  private randInt(min: number, maxInclusive: number): number {
    return Math.floor(this.rng() * (maxInclusive - min + 1)) + min;
  }

  getCurrentLevel(): number {
    const elapsedSec = this.elapsedMs / 1000;
    const lvl = Math.floor(elapsedSec / this.config.levelDurationSeconds) + 1;
    return Math.min(this.config.maxLevels, Math.max(1, lvl));
  }

  isJammed(): boolean {
    return this.elapsedMs < this.jammedUntilMs;
  }

  /** Effective ink radius at the current time (clouds grow, then hold until they expire). */
  inkRadiusNow(cloud: SimInkCloud): number {
    const age = this.elapsedMs - cloud.bornMs;
    const growth = Math.min(1, Math.max(0, age) / INK_GROW_MS);
    return cloud.radius * (0.35 + 0.65 * growth);
  }

  private levelSpeedBoost(): number {
    return 1 + (this.getCurrentLevel() - 1) * this.config.levelSpeedStep;
  }

  private pickWeightedSpecies(): OceanHunterFishSpeciesConfig {
    const list = this.config.fishSpecies;
    const totalWeight = list.reduce((sum, s) => sum + s.spawnWeight, 0);
    let roll = this.rng() * totalWeight;
    for (const s of list) {
      roll -= s.spawnWeight;
      if (roll <= 0) return s;
    }
    return list[0]!;
  }

  private spawnRandomFish(initialSpread: boolean): void {
    const species = this.pickWeightedSpecies();
    const fromLeft = this.randInt(0, 1) === 0;
    const startX = initialSpread
      ? this.randInt(90, OCEAN_HUNTER_WIDTH - 90)
      : fromLeft
        ? -60
        : OCEAN_HUNTER_WIDTH + 60;
    const baseY = this.randInt(70, OCEAN_HUNTER_HEIGHT - 125);
    const levelIdx = this.getCurrentLevel() - 1;
    const speed = species.speed * this.config.difficultySpeedMultiplier * this.levelSpeedBoost();
    const vx = fromLeft ? speed : -speed;
    const waveScale = 1 + levelIdx * 0.2;

    this.fishes.push({
      uid: this.nextUid++,
      kind: 'fish',
      species,
      hp: species.durabilityHp,
      maxHp: species.durabilityHp,
      x: startX,
      y: baseY,
      baseY,
      vx,
      waveAmp: this.randBetween(6, 18) * waveScale,
      waveFreq: this.randBetween(1.4, 2.8),
      phase: this.randBetween(0, Math.PI * 2),
      fromLeft,
      isBoss: false,
      dashUntilMs: -1,
      lastInkMs: -10_000,
    });
  }

  private spawnOctopus(): void {
    const fromLeft = this.randInt(0, 1) === 0;
    const baseY = this.randInt(90, OCEAN_HUNTER_HEIGHT - 170);
    const speed = 72 * this.config.difficultySpeedMultiplier * this.levelSpeedBoost();
    const species: OceanHunterFishSpeciesConfig = {
      id: OCEAN_HUNTER_OCTOPUS_SPECIES_ID,
      name: 'Ink Octopus',
      tier: 'large',
      speed: 72,
      durabilityHp: this.config.octopusHp,
      scoreValue: this.config.octopusScoreValue,
      spawnWeight: 1,
      radius: 30,
    };
    this.fishes.push({
      uid: this.nextUid++,
      kind: 'octopus',
      species,
      hp: species.durabilityHp,
      maxHp: species.durabilityHp,
      x: fromLeft ? -70 : OCEAN_HUNTER_WIDTH + 70,
      y: baseY,
      baseY,
      vx: fromLeft ? speed : -speed,
      waveAmp: 22,
      waveFreq: 2,
      phase: this.randBetween(0, Math.PI * 2),
      fromLeft,
      isBoss: false,
      dashUntilMs: -1,
      lastInkMs: -10_000,
    });
  }

  private spawnJelly(): void {
    const fromLeft = this.randInt(0, 1) === 0;
    const baseY = this.randInt(130, OCEAN_HUNTER_HEIGHT - 180);
    const speed = this.randBetween(34, 52) * this.config.difficultySpeedMultiplier;
    const species: OceanHunterFishSpeciesConfig = {
      id: OCEAN_HUNTER_JELLY_SPECIES_ID,
      name: 'Shock Jellyfish',
      tier: 'small',
      speed: 40,
      durabilityHp: 1,
      scoreValue: 0,
      spawnWeight: 1,
      radius: 22,
    };
    this.fishes.push({
      uid: this.nextUid++,
      kind: 'jelly',
      species,
      hp: 1,
      maxHp: 1,
      x: fromLeft ? -40 : OCEAN_HUNTER_WIDTH + 40,
      y: baseY,
      baseY,
      vx: fromLeft ? speed : -speed,
      waveAmp: this.randBetween(34, 56),
      waveFreq: this.randBetween(0.9, 1.4),
      phase: this.randBetween(0, Math.PI * 2),
      fromLeft,
      isBoss: false,
      dashUntilMs: -1,
      lastInkMs: -10_000,
    });
  }

  private spawnBoss(): string {
    const fromLeft = this.bossSpawnedCount % 2 === 0;
    this.bossSpawnedCount += 1;
    const startX = fromLeft ? -110 : OCEAN_HUNTER_WIDTH + 110;
    const baseY = 170;
    const vx = fromLeft ? this.config.bossSpeed : -this.config.bossSpeed;

    const bossSpecies: OceanHunterFishSpeciesConfig = {
      id: 'boss-kraken',
      name: this.config.bossName,
      tier: 'rare',
      speed: this.config.bossSpeed,
      durabilityHp: this.config.bossHp,
      scoreValue: this.config.bossScoreValue,
      spawnWeight: 1,
      radius: 56,
    };

    this.fishes.push({
      uid: this.nextUid++,
      kind: 'boss',
      species: bossSpecies,
      hp: this.config.bossHp,
      maxHp: this.config.bossHp,
      x: startX,
      y: baseY,
      baseY,
      vx,
      waveAmp: 18,
      waveFreq: 1.2,
      phase: 0,
      fromLeft,
      isBoss: true,
      dashUntilMs: -1,
      lastInkMs: -10_000,
    });
    this.nextBossInkAtMs = this.elapsedMs + BOSS_INK_INTERVAL_MS;

    return this.config.bossName;
  }

  private releaseInk(x: number, y: number, radius: number, events: SimStepEvents): void {
    if (!this.config.inkEnabled) return;
    const cloud: SimInkCloud = {
      uid: this.nextUid++,
      x: round2(x),
      y: round2(y),
      radius: Math.round(radius),
      bornMs: this.elapsedMs,
      expiresMs: this.elapsedMs + this.config.inkDurationMs,
    };
    this.inkClouds.push(cloud);
    events.inkBursts.push(cloud);
  }

  /** Reload time for a shot of the given power / spread setting. */
  cooldownFor(power: number, multiShot: boolean): number {
    const powerFactor = 1 + this.config.powerCooldownStep * (power - 1);
    const spreadFactor = multiShot ? SPREAD_COOLDOWN_FACTOR : 1;
    return Math.round(this.config.fireRateMs * powerFactor * spreadFactor);
  }

  fire(angleRaw: number, powerRaw = 1, multiShotRaw = false): SimBolt[] {
    if (this.isJammed()) {
      return [];
    }
    if (this.elapsedMs - this.lastShotMs < this.activeCooldownMs) {
      return [];
    }

    const angle = Math.min(-0.2, Math.max(-Math.PI + 0.2, angleRaw));
    const power = Math.min(5, Math.max(1, Math.round(powerRaw)));
    const multiShot = this.config.multiShotEnabled && Boolean(multiShotRaw);
    const shotCount = multiShot ? 3 : 1;
    const cost = this.config.projectileCost * power * shotCount;

    if (this.practiceCredits < cost) {
      this.practiceCredits += Math.max(100, this.config.projectileCost * 10);
    }

    this.lastShotMs = this.elapsedMs;
    this.activeCooldownMs = this.cooldownFor(power, multiShot);
    this.practiceCredits = Math.max(0, this.practiceCredits - cost);
    this.shotsFired += shotCount;

    const angles = multiShot ? [angle - 0.14, angle, angle + 0.14] : [angle];
    const spawned: SimBolt[] = [];
    for (const a of angles) {
      const bolt: SimBolt = {
        uid: this.nextUid++,
        x: round2(OCEAN_HUNTER_WIDTH / 2 + detCos(a) * 44),
        y: round2(OCEAN_HUNTER_HEIGHT - 30 + detSin(a) * 44),
        vx: round2(detCos(a) * this.config.projectileSpeed),
        vy: round2(detSin(a) * this.config.projectileSpeed),
        damage: power,
      };
      this.bolts.push(bolt);
      spawned.push(bolt);
    }
    return spawned;
  }

  private registerCapture(fish: SimFish, events: SimStepEvents): void {
    if (this.elapsedMs - this.lastCaptureMs <= this.config.comboWindowMs) {
      this.combo = Math.min(this.config.comboMultiplierCap, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.lastCaptureMs = this.elapsedMs;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }

    const earned = fish.species.scoreValue * this.combo;
    this.score += earned;

    if (fish.isBoss) {
      this.bossesDefeated += 1;
      this.nextBossInkAtMs = Number.POSITIVE_INFINITY;
    } else {
      this.fishCapturedBySpecies[fish.species.id] =
        (this.fishCapturedBySpecies[fish.species.id] ?? 0) + 1;
      this.practiceCredits += Math.round(fish.species.scoreValue * 0.2);
    }

    events.captured.push({
      uid: fish.uid,
      x: fish.x,
      y: fish.y,
      earned,
      combo: this.combo,
      speciesId: fish.species.id,
      tier: fish.species.tier,
      isBoss: fish.isBoss,
      kind: fish.kind,
    });
  }

  private onCreatureWounded(fish: SimFish, events: SimStepEvents): void {
    if (fish.kind === 'octopus') {
      fish.dashUntilMs = this.elapsedMs + OCTOPUS_DASH_MS;
      if (this.elapsedMs - fish.lastInkMs >= OCTOPUS_INK_THROTTLE_MS) {
        fish.lastInkMs = this.elapsedMs;
        this.releaseInk(fish.x, fish.y, this.config.inkRadius, events);
        // Jet up or down to escape the ink cloud it just left behind.
        const jump = this.randInt(50, 90) * (this.randInt(0, 1) === 0 ? -1 : 1);
        fish.baseY = Math.min(OCEAN_HUNTER_HEIGHT - 150, Math.max(80, fish.baseY + jump));
      }
    } else if (fish.kind === 'fish' && fish.maxHp > 1) {
      fish.dashUntilMs = this.elapsedMs + FISH_DASH_MS;
    }
  }

  step(stepMs: number = OCEAN_HUNTER_STEP_MS): SimStepEvents {
    const events: SimStepEvents = {
      captured: [],
      hits: [],
      bossSpawnedName: null,
      newLevel: null,
      inkBursts: [],
      jellyZaps: [],
      absorbed: [],
      octopusSpawned: false,
      frenzyStarted: false,
    };

    const prevLevel = this.getCurrentLevel();
    this.elapsedMs += stepMs;
    const nextLevel = this.getCurrentLevel();
    if (nextLevel > prevLevel) {
      events.newLevel = nextLevel;
    }

    const dt = stepMs / 1000;

    const frenzyStartMs =
      this.config.frenzyFinalSeconds > 0
        ? (this.config.sessionDurationSeconds - this.config.frenzyFinalSeconds) * 1000
        : Number.POSITIVE_INFINITY;
    if (!this.frenzyActive && this.elapsedMs >= frenzyStartMs) {
      this.frenzyActive = true;
      events.frenzyStarted = true;
    }

    if (this.config.bossEnabled && this.elapsedMs >= this.nextBossAtMs) {
      this.nextBossAtMs += this.config.bossSpawnIntervalSeconds * 1000;
      if (!this.fishes.some((f) => f.isBoss)) {
        events.bossSpawnedName = this.spawnBoss();
      }
    }

    if (this.elapsedMs >= this.nextOctopusAtMs) {
      this.nextOctopusAtMs += this.config.octopusSpawnIntervalSeconds * 1000;
      if (!this.fishes.some((f) => f.kind === 'octopus')) {
        this.spawnOctopus();
        events.octopusSpawned = true;
      }
    }

    if (this.elapsedMs >= this.nextJellyAtMs) {
      const interval = this.config.jellyfishSpawnIntervalSeconds * 1000;
      this.nextJellyAtMs += this.frenzyActive ? Math.round(interval * 0.6) : interval;
      let jellyCount = 0;
      for (const f of this.fishes) if (f.kind === 'jelly') jellyCount += 1;
      if (jellyCount < MAX_JELLIES) {
        this.spawnJelly();
      }
    }

    this.spawnCooldownMs -= stepMs;
    let regularCount = 0;
    for (const f of this.fishes) if (f.kind === 'fish') regularCount += 1;
    const targetPopulation = 9 + nextLevel * 2 + (this.frenzyActive ? 4 : 0);
    if (this.spawnCooldownMs <= 0 && regularCount < targetPopulation) {
      this.spawnRandomFish(false);
      const baseCooldown = Math.max(420, 1050 - nextLevel * 110);
      this.spawnCooldownMs = this.frenzyActive ? Math.round(baseCooldown * 0.6) : baseCooldown;
    }

    // Kraken boss squirts ink toward the cannon at a fixed cadence while on screen.
    if (this.elapsedMs >= this.nextBossInkAtMs) {
      this.nextBossInkAtMs += BOSS_INK_INTERVAL_MS;
      const boss = this.fishes.find((f) => f.isBoss);
      if (boss && boss.x > 40 && boss.x < OCEAN_HUNTER_WIDTH - 40) {
        this.releaseInk(boss.x, boss.y + 70, this.config.inkRadius * 1.3, events);
      }
    }

    for (let i = this.inkClouds.length - 1; i >= 0; i -= 1) {
      if (this.elapsedMs >= this.inkClouds[i]!.expiresMs) {
        this.inkClouds.splice(i, 1);
      }
    }

    const frenzyFactor = this.frenzyActive ? FRENZY_SPEED_FACTOR : 1;
    for (let i = this.fishes.length - 1; i >= 0; i -= 1) {
      const f = this.fishes[i]!;
      let speedFactor = f.kind === 'fish' ? frenzyFactor : 1;
      if (this.elapsedMs < f.dashUntilMs) {
        speedFactor *= f.kind === 'octopus' ? OCTOPUS_DASH_FACTOR : FISH_DASH_FACTOR;
      }
      f.x = round2(f.x + f.vx * speedFactor * dt);
      f.phase += f.waveFreq * dt;
      f.y = round2(f.baseY + detSin(f.phase) * f.waveAmp);

      if (f.x < -150 || f.x > OCEAN_HUNTER_WIDTH + 150) {
        this.fishes.splice(i, 1);
      }
    }

    for (let bIdx = this.bolts.length - 1; bIdx >= 0; bIdx -= 1) {
      const bolt = this.bolts[bIdx]!;
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;

      if (
        bolt.x < -30 ||
        bolt.x > OCEAN_HUNTER_WIDTH + 30 ||
        bolt.y < -30 ||
        bolt.y > OCEAN_HUNTER_HEIGHT + 30
      ) {
        this.bolts.splice(bIdx, 1);
        continue;
      }

      let absorbed = false;
      for (const cloud of this.inkClouds) {
        const dx = bolt.x - cloud.x;
        const dy = bolt.y - cloud.y;
        const r = this.inkRadiusNow(cloud) * INK_ABSORB_FACTOR;
        if (dx * dx + dy * dy <= r * r) {
          absorbed = true;
          break;
        }
      }
      if (absorbed) {
        this.inkAbsorbed += 1;
        events.absorbed.push({ x: round2(bolt.x), y: round2(bolt.y) });
        this.bolts.splice(bIdx, 1);
        continue;
      }

      let hitTarget = false;
      for (let fIdx = this.fishes.length - 1; fIdx >= 0; fIdx -= 1) {
        const fish = this.fishes[fIdx]!;
        const dx = bolt.x - fish.x;
        const dy = bolt.y - fish.y;
        const hitRadius = fish.species.radius + this.config.hitRadiusBonus;
        if (dx * dx + dy * dy > hitRadius * hitRadius) continue;

        hitTarget = true;

        if (fish.kind === 'jelly') {
          // Hazard: zapping a jellyfish costs points, breaks the combo and jams the cannon.
          const penalty = Math.min(this.score, this.config.jellyfishPenalty);
          this.score -= penalty;
          this.combo = 1;
          this.jellyZaps += 1;
          this.jammedUntilMs = this.elapsedMs + this.config.jellyfishJamMs;
          events.jellyZaps.push({ uid: fish.uid, x: fish.x, y: fish.y, penalty });
          this.fishes.splice(fIdx, 1);
          break;
        }

        this.shotsHit += 1;
        fish.hp -= bolt.damage;

        if (fish.hp <= 0) {
          this.registerCapture(fish, events);
          this.fishes.splice(fIdx, 1);
        } else {
          events.hits.push({ uid: fish.uid, x: fish.x, y: fish.y });
          this.onCreatureWounded(fish, events);
        }
        break;
      }

      if (hitTarget) {
        this.bolts.splice(bIdx, 1);
      }
    }

    if (this.combo > 1 && this.elapsedMs - this.lastCaptureMs > this.config.comboWindowMs) {
      this.combo = 1;
    }

    return events;
  }
}
