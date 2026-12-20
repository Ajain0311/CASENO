import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WING_W = 400;
export const WING_H = 540;
const BIRD_X = 92;
const SKY_TOP = 64;
const LAVA_FLOOR = 478;

export interface ForgeColumn {
  id: number;
  x: number;
  pipeTopY: number; // height of lower copper pipe rising from floor (y from pipeTopY to LAVA_FLOOR)
  ringY: number;
  ringTaken: boolean;
  mistY: number; // cooling mist stream
  mistTaken: boolean;
  plumeY: number; // hot exhaust plume
  frostFeather: boolean;
  frostTaken: boolean;
  skimmed: boolean;
  hit: boolean;
  passed: boolean;
}

export class EmberwingFlightSim extends TickSimBase {
  private readonly rng: () => number;
  birdY = 220;
  birdVy = 0;
  /** Energy-conserving airspeed (150..390 px/s): dive gains speed, climb spends speed */
  airspeed = 230;
  wingHeat = 0; // 0..1000
  frostMs = 0;
  /** 0 = glide, 1 = swoop up, 2 = tuck dive */
  control = 0;

  columns: ForgeColumn[] = [];
  nextColId = 1;
  spawnAccPx = 0;

  ringsCleared = 0;
  skims = 0;
  cooled = 0;
  streak = 1;
  bestStreak = 1;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:emberwing-flight`);
    this.spawnCol(420);
    this.spawnCol(640);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnCol(xPos: number): void {
    const id = this.nextColId++;
    const diff = Math.min(1, this.elapsedMs / 45000);
    const pipeTopY = Math.round(305 + (this.rng() - 0.35) * (95 + diff * 35));
    const ringY = Math.round(Math.max(SKY_TOP + 45, Math.min(pipeTopY - 46, 125 + this.rng() * 145)));
    const mistY = Math.round(Math.max(SKY_TOP + 55, pipeTopY - 52));
    const plumeY = id >= 3 && id % 2 === 1 ? Math.round(ringY + (ringY > 190 ? -68 : 68)) : -1;
    const frostFeather = id % 7 === 0;

    this.columns.push({
      id,
      x: xPos,
      pipeTopY,
      ringY,
      ringTaken: false,
      mistY,
      mistTaken: false,
      plumeY,
      frostFeather,
      frostTaken: false,
      skimmed: false,
      hit: false,
      passed: false,
    });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 2) return;
    this.control = a;
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.frostMs > 0) {
      this.frostMs = Math.max(0, this.frostMs - ms);
      this.wingHeat = 0;
    } else {
      this.wingHeat = Math.max(0, this.wingHeat - ms * 0.08);
    }

    const overheated = this.wingHeat >= 880 && this.frostMs <= 0;
    const climbFactor = overheated ? 0.58 : 1;

    // Glider dive-swoop dynamics
    if (this.control === 2) {
      this.birdVy = Math.min(340, this.birdVy + 920 * dt);
      this.airspeed = Math.min(390, this.airspeed + 140 * dt);
    } else if (this.control === 1) {
      const lift = (520 + (this.airspeed - 160) * 1.45) * climbFactor;
      this.birdVy = Math.max(-320, this.birdVy - lift * dt);
      this.airspeed = Math.max(155, this.airspeed - 75 * dt);
    } else {
      // Gentle natural glide sink
      this.birdVy = Math.max(-240, Math.min(220, this.birdVy + 260 * dt));
      this.airspeed = this.airspeed + (235 + diff * 65 - this.airspeed) * 1.5 * dt;
    }

    this.birdY += this.birdVy * dt;
    if (this.birdY < SKY_TOP + 18) {
      this.birdY = SKY_TOP + 18;
      this.birdVy = Math.max(0, this.birdVy * 0.3);
    } else if (this.birdY > LAVA_FLOOR - 22) {
      this.birdY = LAVA_FLOOR - 22;
      this.birdVy = -140;
      if (this.frostMs <= 0) {
        this.wingHeat = Math.min(1000, this.wingHeat + 240);
      }
    }

    const dx = this.airspeed * dt;
    this.spawnAccPx += dx;
    if (this.spawnAccPx >= 220) {
      this.spawnAccPx -= 220;
      const rightMost = this.columns.reduce((m, c) => Math.max(m, c.x), 380);
      this.spawnCol(Math.max(430, rightMost + 220));
    }

    const magnetRange = this.frostMs > 0 ? 78 : 34;
    for (const col of this.columns) {
      col.x -= dx;

      // Sky Ring
      if (!col.ringTaken && Math.abs(col.x - BIRD_X) < magnetRange && Math.abs(this.birdY - col.ringY) < magnetRange) {
        col.ringTaken = true;
        this.ringsCleared += 1;
        this.streak = Math.min(5, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = 32 * this.streak;
        this.score += pts;
        this.emit('ring', BIRD_X, col.ringY, pts, `RING +${pts}`);
      }

      // Cooling Mist / Frost Feather
      if (col.frostFeather && !col.frostTaken && Math.abs(col.x + 64 - BIRD_X) < 32 && Math.abs(this.birdY - col.mistY) < 34) {
        col.frostTaken = true;
        this.frostMs = 5000;
        this.wingHeat = 0;
        this.score += 45;
        this.emit('power', BIRD_X, Math.round(this.birdY), 45, 'FROST FEATHER!');
      } else if (!col.mistTaken && Math.abs(col.x + 58 - BIRD_X) < 28 && Math.abs(this.birdY - col.mistY) < 30) {
        col.mistTaken = true;
        this.cooled += 1;
        this.wingHeat = Math.max(0, this.wingHeat - 450);
        this.airspeed = Math.min(390, this.airspeed + 45);
        const pts = 24 * this.streak;
        this.score += pts;
        this.emit('cool', BIRD_X, col.mistY, pts, `COOL +${pts}`);
      }

      // Exhaust plume heat
      if (col.plumeY > 0 && Math.abs(col.x - 42 - BIRD_X) < 24 && Math.abs(this.birdY - col.plumeY) < 26) {
        if (this.frostMs <= 0) {
          this.wingHeat = Math.min(1000, this.wingHeat + 26);
        }
      }

      // Copper pipe collision or Talon Skim
      if (!col.hit && Math.abs(col.x - BIRD_X) < 24) {
        if (this.birdY + 15 > col.pipeTopY) {
          col.hit = true;
          if (this.frostMs > 0) {
            this.score += 20;
            this.birdVy = -180;
            this.emit('skim', BIRD_X, Math.round(this.birdY), 20, 'FROST BOUNCE');
          } else {
            this.mistakes += 1;
            this.streak = 1;
            this.score = Math.max(0, this.score - 12);
            this.birdVy = -200;
            this.emit('bad', BIRD_X, Math.round(this.birdY), 12, 'PIPE HIT!');
          }
        } else if (!col.skimmed && col.pipeTopY - (this.birdY + 15) < 22) {
          col.skimmed = true;
          this.skims += 1;
          this.airspeed = Math.min(390, this.airspeed + 35);
          const pts = 22 * this.streak;
          this.score += pts;
          this.emit('skim', BIRD_X, Math.round(this.birdY), pts, `TALON SKIM +${pts}`);
        }
      }

      if (!col.passed && col.x < BIRD_X - 28) {
        col.passed = true;
        if (!col.hit) {
          this.score += 14;
        }
      }
    }

    this.columns = this.columns.filter((c) => c.x > -90);
  }

  botNextAction(rng: () => number): number | null {
    const col = this.columns.find((c) => c.x >= BIRD_X - 15);
    if (!col) return this.control !== 0 ? 0 : null;
    const goalY = !col.ringTaken ? col.ringY : col.pipeTopY - 40;
    const dy = goalY - this.birdY;
    let desired = 0;
    if (dy < -16 || this.birdY > col.pipeTopY - 38) desired = 1;
    else if (dy > 24 && this.birdY < col.pipeTopY - 75) desired = 2;
    if (rng() < 0.05) desired = Math.floor(rng() * 3);
    return desired === this.control ? null : desired;
  }

  summary(): Record<string, unknown> {
    return {
      ringsCleared: this.ringsCleared,
      skims: this.skims,
      cooled: this.cooled,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const EMBERWING_FLIGHT = defineTickGame<TickConfigBase, EmberwingFlightSim>({
  meta: {
    id: 'emberwing-flight',
    name: 'Emberwing Flight',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Dive to build glider airspeed above molten forge pipes, swoop through Sky Rings, and vent heat in Cooling Mist.',
    instructions: 'Hold Dive (bottom half / Down) to build airspeed; hold Climb (top half / Up / Space) to swoop through Sky Rings. Skim copper pipes and hit cyan mist!',
    controls: 'Hold top half (or W / ArrowUp / Space) to swoop up; hold bottom half (or S / ArrowDown) to dive.',
    displayOrder: 132,
    width: WING_W,
    height: WING_H,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 10,
    targetScoreByFee: [11000, 11850, 12500, 13600],
    params: {},
  },
  create: (seed, cfg) => new EmberwingFlightSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 140 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
