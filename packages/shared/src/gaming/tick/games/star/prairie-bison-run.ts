import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BISON_W = 960;
export const BISON_H = 560;
const DUNE_X = 190;
const MIN_Y = 80;
const MAX_Y = 485;

export type PrairieItemKind = 'boulder' | 'crate' | 'calf' | 'wagon' | 'dynamite';

export interface PrairieEntity {
  id: number;
  kind: PrairieItemKind;
  x: number;
  y: number;
  vx: number;
  hp: number;
  radius: number;
  hit: boolean;
}

export class PrairieBisonRunSim extends TickSimBase {
  private readonly rng: () => number;
  entities: PrairieEntity[] = [];
  nextId = 1;

  duneY = BISON_H / 2;
  targetY = BISON_H / 2;
  duneVy = 0;
  vaultZ = 0;
  vaultVz = 0;

  herd = 2; // 1..6 live bison in formation! Zero = wipeout!
  maxHerd = 6;
  rallyMs = 0;
  invulnMs = 0;

  scrollSpeed = 275;
  spawnTimerMs = 450;
  wagonsSmashed = 0;
  calvesJoined = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:prairie-bison-run:stampede`);
    this.spawnWave();
  }

  private spawnWave(): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const pattern = Math.floor(this.rng() * 5);
    const rx = BISON_W + 60;

    if (pattern === 0) {
      // Bandit Dynamite Wagon!
      const wy = 140 + this.rng() * (BISON_H - 280);
      this.entities.push({ id: this.nextId++, kind: 'wagon', x: rx, y: wy, vx: -85, hp: 3, radius: 34, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'crate', x: rx - 90, y: wy + (wy > 280 ? -90 : 90), vx: 0, hp: 1, radius: 22, hit: false });
    } else if (pattern === 1) {
      // Twin canyon boulders + wandering stray calf
      const gy = 160 + this.rng() * (BISON_H - 320);
      this.entities.push({ id: this.nextId++, kind: 'boulder', x: rx, y: gy - 110, vx: 0, hp: 99, radius: 28, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'boulder', x: rx, y: gy + 110, vx: 0, hp: 99, radius: 28, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'calf', x: rx + 35, y: gy, vx: 0, hp: 1, radius: 20, hit: false });
    } else if (pattern === 2) {
      // Crate smash line + Dynamite toss
      const cy = 120 + this.rng() * (BISON_H - 240);
      this.entities.push({ id: this.nextId++, kind: 'crate', x: rx, y: cy, vx: 0, hp: 1, radius: 22, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'crate', x: rx + 58, y: cy, vx: 0, hp: 1, radius: 22, hit: false });
      if (diff > 0.25) {
        this.entities.push({ id: this.nextId++, kind: 'dynamite', x: rx + 40, y: cy > 280 ? 130 : 420, vx: -30, hp: 1, radius: 20, hit: false });
      }
    } else if (pattern === 3) {
      // Double calf rescue opportunity
      this.entities.push({ id: this.nextId++, kind: 'calf', x: rx, y: 150 + this.rng() * 80, vx: 0, hp: 1, radius: 20, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'calf', x: rx + 50, y: 330 + this.rng() * 80, vx: 0, hp: 1, radius: 20, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'boulder', x: rx + 20, y: 270, vx: 0, hp: 99, radius: 26, hit: false });
    } else {
      // Jumpable cliff boulder wall (Lasso Vault over or steer around edges)
      const by = 180 + this.rng() * 200;
      this.entities.push({ id: this.nextId++, kind: 'boulder', x: rx, y: by, vx: 0, hp: 99, radius: 26, hit: false });
      this.entities.push({ id: this.nextId++, kind: 'crate', x: rx + 70, y: by, vx: 0, hp: 1, radius: 22, hit: false });
    }
  }

  /**
   * a: 0=steerY(y:0..560), 1=lassoVault
   */
  input(a: number, _x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetY = Math.max(MIN_Y, Math.min(MAX_Y, y));
    } else if (a === 1) {
      if (this.vaultZ <= 1) {
        this.vaultVz = 470;
        this.emit('good', DUNE_X, Math.round(this.duneY), 15, 'LASSO VAULT!');
      }
    }
  }

  private damageHerd(label: string): void {
    if (this.invulnMs > 0 || this.rallyMs > 0) return;
    this.herd -= 1;
    this.invulnMs = 1100;
    this.streak = 1;
    this.emit('bad', DUNE_X, Math.round(this.duneY), 0, label);
    if (this.herd <= 0) this.end();
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    if (this.rallyMs > 0) this.rallyMs = Math.max(0, this.rallyMs - ms);

    this.scrollSpeed = 275 + diff * 155 + this.herd * 14;
    this.score += Math.round(dt * 28 * this.herd);

    // Smooth responsive steering
    const dy = this.targetY - this.duneY;
    this.duneVy += (dy * 15 - this.duneVy * 9) * dt;
    this.duneY = Math.max(MIN_Y, Math.min(MAX_Y, this.duneY + this.duneVy * dt));

    // Lasso Vault vertical arc
    if (this.vaultZ > 0 || this.vaultVz > 0) {
      this.vaultZ += this.vaultVz * dt;
      this.vaultVz -= 1300 * dt;
      if (this.vaultZ <= 0) {
        this.vaultZ = 0;
        this.vaultVz = 0;
      }
    }

    this.spawnTimerMs -= ms;
    if (this.spawnTimerMs <= 0) {
      this.spawnTimerMs = Math.max(540, 1020 - diff * 400);
      this.spawnWave();
    }

    const herdSpread = 22 + (this.herd - 1) * 14;
    for (const ent of this.entities) {
      ent.x -= (this.scrollSpeed - ent.vx) * dt;
      if (ent.hit) continue;

      if (Math.abs(ent.x - DUNE_X) < ent.radius + 26 && Math.abs(ent.y - this.duneY) < ent.radius + herdSpread * 0.72) {
        if (ent.kind === 'calf') {
          ent.hit = true;
          this.calvesJoined += 1;
          this.herd = Math.min(this.maxHerd, this.herd + 1);
          if (this.herd === this.maxHerd) this.rallyMs = 3500;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 110 * this.streak;
          this.score += pts;
          this.emit('score', Math.round(ent.x), Math.round(ent.y), pts, this.herd === this.maxHerd ? 'FULL HERD RALLY!' : `CALF +${pts}`);
        } else if (ent.kind === 'crate') {
          ent.hit = true;
          const pts = 55 * this.herd;
          this.score += pts;
          this.emit('good', Math.round(ent.x), Math.round(ent.y), pts, `SMASH +${pts}`);
        } else if (ent.kind === 'wagon') {
          ent.hit = true;
          this.wagonsSmashed += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 180 * this.herd;
          this.score += pts;
          this.emit('clear', Math.round(ent.x), Math.round(ent.y), pts, `WAGON SMASH! +${pts}`);
        } else if (ent.kind === 'boulder') {
          if (this.vaultZ > 32) continue; // clean lasso vault!
          ent.hit = true;
          if (this.rallyMs > 0) {
            this.score += 120;
            this.emit('clear', Math.round(ent.x), Math.round(ent.y), 120, 'CRUSH!');
          } else {
            this.damageHerd('BOULDER HIT!');
          }
        } else if (ent.kind === 'dynamite') {
          if (this.vaultZ > 32) continue;
          ent.hit = true;
          this.damageHerd('BOOM!');
        }
      }
    }

    this.entities = this.entities.filter((e) => !e.hit && e.x > -80);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.entities.find((e) => !e.hit && (e.kind === 'boulder' || e.kind === 'dynamite') && e.x > DUNE_X - 10 && e.x < DUNE_X + 190 && Math.abs(e.y - this.duneY) < 62);
    if (danger) {
      if (danger.x < DUNE_X + 95 && this.vaultZ <= 1 && rng() > 0.35) return [1, 0, Math.round(this.duneY)];
      const evadeY = danger.y > BISON_H / 2 ? Math.max(95, danger.y - 140) : Math.min(BISON_H - 95, danger.y + 140);
      return [0, 0, Math.round(evadeY)];
    }
    const goal = this.entities.find((e) => !e.hit && (e.kind === 'calf' || e.kind === 'wagon' || e.kind === 'crate') && e.x > DUNE_X);
    if (goal) {
      const y = Math.round(goal.y + (rng() - 0.5) * 35);
      return [0, 0, Math.max(MIN_Y, Math.min(MAX_Y, y))];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      herdLeft: this.herd,
      calvesJoined: this.calvesJoined,
      wagonsSmashed: this.wagonsSmashed,
      bestStreak: this.bestStreak,
    };
  }
}

export const PRAIRIE_BISON_RUN = defineTickGame<TickConfigBase, PrairieBisonRunSim>({
  meta: {
    id: 'prairie-bison-run',
    name: 'Prairie Bison Run',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Rodeo stampede across a sunset canyon: sweep stray calves into a 6-bison phalanx, lasso-vault boulders, smash crates, and ram Bandit Wagons.',
    instructions: 'Steer Dune freely across the canyon! Scoop calves into your living herd, smash crates & Bandit Wagons, and Lasso Vault over boulders before losing all bison!',
    controls: 'Move mouse/drag or W/S (Up/Down) to steer; Click/Space to Lasso Vault.',
    displayOrder: 134,
    width: BISON_W,
    height: BISON_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 51,
    targetScoreByFee: [85472, 90727, 93529, 98517],
    params: {},
  },
  create: (seed, cfg) => new PrairieBisonRunSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 150 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
