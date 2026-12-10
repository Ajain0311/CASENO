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

export interface OceanHunterShotInput {
  tMs: number;
  angle: number;
  power?: number;
  multiShot?: boolean;
}

export interface SimFish {
  uid: number;
  species: OceanHunterFishSpeciesConfig;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  fromLeft: boolean;
  isBoss: boolean;
}

export interface SimBolt {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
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
}

export interface SimHitEvent {
  uid: number;
  x: number;
  y: number;
}

export interface SimStepEvents {
  captured: SimCaptureEvent[];
  hits: SimHitEvent[];
  bossSpawnedName: string | null;
  newLevel: number | null;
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
  combo = 1;
  maxCombo = 1;
  lastCaptureMs = -10_000;
  lastShotMs = -10_000;
  fishCapturedBySpecies: Record<string, number> = {};

  fishes: SimFish[] = [];
  bolts: SimBolt[] = [];

  private spawnCooldownMs = 0;
  private nextBossAtMs: number;
  private bossSpawnedCount = 0;

  constructor(seed: string, config: OceanHunterConfig) {
    this.config = config;
    this.rng = createSeededRng(seed);
    this.practiceCredits = config.practiceCreditsPerSession;
    this.nextBossAtMs = config.bossEnabled
      ? config.bossSpawnIntervalSeconds * 1000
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
    const levelBoost = 1 + (this.getCurrentLevel() - 1) * 0.1;
    const speed = species.speed * this.config.difficultySpeedMultiplier * levelBoost;
    const vx = fromLeft ? speed : -speed;

    this.fishes.push({
      uid: this.nextUid++,
      species,
      hp: species.durabilityHp,
      maxHp: species.durabilityHp,
      x: startX,
      y: baseY,
      baseY,
      vx,
      waveAmp: this.randBetween(6, 18),
      waveFreq: this.randBetween(1.4, 2.8),
      phase: this.randBetween(0, Math.PI * 2),
      fromLeft,
      isBoss: false,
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
    });

    return this.config.bossName;
  }

  fire(angleRaw: number, powerRaw = 1, multiShotRaw = false): SimBolt[] {
    if (this.elapsedMs - this.lastShotMs < this.config.fireRateMs) {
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
    this.practiceCredits = Math.max(0, this.practiceCredits - cost);
    this.shotsFired += shotCount;

    const angles = multiShot ? [angle - 0.14, angle, angle + 0.14] : [angle];
    const spawned: SimBolt[] = [];
    for (const a of angles) {
      const bolt: SimBolt = {
        uid: this.nextUid++,
        x: Math.round((OCEAN_HUNTER_WIDTH / 2 + detCos(a) * 44) * 100) / 100,
        y: Math.round((OCEAN_HUNTER_HEIGHT - 30 + detSin(a) * 44) * 100) / 100,
        vx: Math.round(detCos(a) * this.config.projectileSpeed * 100) / 100,
        vy: Math.round(detSin(a) * this.config.projectileSpeed * 100) / 100,
        damage: power,
      };
      this.bolts.push(bolt);
      spawned.push(bolt);
    }
    return spawned;
  }

  step(stepMs: number = OCEAN_HUNTER_STEP_MS): SimStepEvents {
    const events: SimStepEvents = {
      captured: [],
      hits: [],
      bossSpawnedName: null,
      newLevel: null,
    };

    const prevLevel = this.getCurrentLevel();
    this.elapsedMs += stepMs;
    const nextLevel = this.getCurrentLevel();
    if (nextLevel > prevLevel) {
      events.newLevel = nextLevel;
    }

    const dt = stepMs / 1000;

    if (this.config.bossEnabled && this.elapsedMs >= this.nextBossAtMs) {
      this.nextBossAtMs += this.config.bossSpawnIntervalSeconds * 1000;
      if (!this.fishes.some((f) => f.isBoss)) {
        events.bossSpawnedName = this.spawnBoss();
      }
    }

    this.spawnCooldownMs -= stepMs;
    const targetPopulation = 9 + nextLevel * 2;
    if (this.spawnCooldownMs <= 0 && this.fishes.length < targetPopulation) {
      this.spawnRandomFish(false);
      this.spawnCooldownMs = Math.max(420, 1050 - nextLevel * 110);
    }

    for (let i = this.fishes.length - 1; i >= 0; i -= 1) {
      const f = this.fishes[i]!;
      f.x = Math.round((f.x + f.vx * dt) * 100) / 100;
      f.phase += f.waveFreq * dt;
      f.y = Math.round((f.baseY + detSin(f.phase) * f.waveAmp) * 100) / 100;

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

      let hitTarget = false;
      for (let fIdx = this.fishes.length - 1; fIdx >= 0; fIdx -= 1) {
        const fish = this.fishes[fIdx]!;
        const dx = bolt.x - fish.x;
        const dy = bolt.y - fish.y;
        const hitRadius = fish.species.radius + 10;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
          hitTarget = true;
          this.shotsHit += 1;
          fish.hp -= bolt.damage;

          if (fish.hp <= 0) {
            if (this.elapsedMs - this.lastCaptureMs <= 2600) {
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
            });
            this.fishes.splice(fIdx, 1);
          } else {
            events.hits.push({ uid: fish.uid, x: fish.x, y: fish.y });
          }
          break;
        }
      }

      if (hitTarget) {
        this.bolts.splice(bIdx, 1);
      }
    }

    if (this.combo > 1 && this.elapsedMs - this.lastCaptureMs > 2600) {
      this.combo = 1;
    }

    return events;
  }
}
