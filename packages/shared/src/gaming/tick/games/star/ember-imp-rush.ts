import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const IMP_W = 400;
export const IMP_H = 540;
const IMP_X = 86;
const TOP_BOUND = 66;
const BOT_BOUND = 486;

export interface KilnGate {
  id: number;
  x: number;
  gapY: number;
  gapH: number;
  potY: number;
  potBroken: boolean;
  sparkY: number;
  sparkTaken: boolean;
  charcoal: boolean;
  charcoalTaken: boolean;
  passed: boolean;
  skimmed: boolean;
  hit: boolean;
}

export interface SteamVent {
  x: number;
  y: number;
  telegraphMs: number;
  activeMs: number;
}

export class EmberImpRushSim extends TickSimBase {
  private readonly rng: () => number;
  impY = 270;
  impVy = 0;
  /** 0 = coast, 1 = thrust up, 2 = fast dive */
  control = 0;
  scrollSpeed = 195;

  gates: KilnGate[] = [];
  vent: SteamVent | null = null;
  nextGateId = 1;
  spawnAccPx = 0;

  shieldMs = 0;
  streak = 1;
  bestStreak = 1;
  gatesCleared = 0;
  potsShattered = 0;
  skims = 0;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:ember-imp-rush`);
    this.spawnGate(430);
    this.spawnGate(650);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnGate(xPos: number): void {
    const id = this.nextGateId++;
    const progress = Math.min(1, this.elapsedMs / 45000);
    const gapH = Math.round(144 - progress * 28);
    const minCenter = TOP_BOUND + gapH / 2 + 28;
    const maxCenter = BOT_BOUND - gapH / 2 - 28;
    const gapY = Math.round(minCenter + this.rng() * (maxCenter - minCenter));

    const potOffset = (this.rng() - 0.5) * (gapH * 0.45);
    const potY = Math.round(gapY + potOffset);
    const sparkY = Math.round(gapY - potOffset * 0.8);
    const charcoal = id % 6 === 0;

    this.gates.push({
      id,
      x: xPos,
      gapY,
      gapH,
      potY,
      potBroken: false,
      sparkY,
      sparkTaken: false,
      charcoal,
      charcoalTaken: false,
      passed: false,
      skimmed: false,
      hit: false,
    });

    if (id >= 4 && id % 4 === 0 && !this.vent) {
      this.vent = {
        x: xPos + 115,
        y: TOP_BOUND + 70 + this.rand(280),
        telegraphMs: 900,
        activeMs: 750,
      };
    }
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 2) return;
    if (this.control !== a) {
      this.control = a;
      if (a === 1) this.emit('thrust', IMP_X, Math.round(this.impY));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const progress = Math.min(1, this.elapsedMs / 45000);
    this.scrollSpeed = 195 + progress * 115;

    if (this.shieldMs > 0) {
      this.shieldMs = Math.max(0, this.shieldMs - ms);
    }

    // Continuous vertical jetpack physics
    const accel = this.control === 1 ? -1180 : this.control === 2 ? 1280 : 680;
    this.impVy = Math.max(-340, Math.min(360, this.impVy + accel * dt));
    this.impY += this.impVy * dt;

    if (this.impY < TOP_BOUND + 18) {
      this.impY = TOP_BOUND + 18;
      this.impVy = Math.max(0, this.impVy * 0.2);
    } else if (this.impY > BOT_BOUND - 18) {
      this.impY = BOT_BOUND - 18;
      this.impVy = Math.min(0, this.impVy * 0.2);
    }

    const dx = this.scrollSpeed * dt;
    this.spawnAccPx += dx;
    if (this.spawnAccPx >= 220) {
      this.spawnAccPx -= 220;
      const rightMost = this.gates.reduce((m, g) => Math.max(m, g.x), 380);
      this.spawnGate(Math.max(430, rightMost + 220));
    }

    const impR = 19;
    for (const gate of this.gates) {
      gate.x -= dx;

      // Clay pot shatter inside gap
      if (!gate.potBroken && Math.abs(gate.x - IMP_X) < 28 && Math.abs(this.impY - gate.potY) < 32) {
        gate.potBroken = true;
        this.potsShattered += 1;
        const pts = 24 * this.streak;
        this.score += pts;
        this.emit('pot', Math.round(gate.x), gate.potY, pts, `POT +${pts}`);
      }

      // Gold spark or charcoal core
      if (gate.charcoal && !gate.charcoalTaken && Math.abs(gate.x + 65 - IMP_X) < 28 && Math.abs(this.impY - gate.gapY) < 36) {
        gate.charcoalTaken = true;
        this.shieldMs = 4200;
        this.score += 35;
        this.emit('power', IMP_X, Math.round(this.impY), 35, 'INFERNO SHIELD!');
      } else if (!gate.sparkTaken && Math.abs(gate.x - 36 - IMP_X) < 26 && Math.abs(this.impY - gate.sparkY) < 30) {
        gate.sparkTaken = true;
        const pts = 18 * this.streak;
        this.score += pts;
        this.emit('spark', IMP_X, gate.sparkY, pts, `+${pts}`);
      }

      // Shelf collision or near-skim
      const halfGap = gate.gapH / 2;
      const topShelfBottom = gate.gapY - halfGap;
      const botShelfTop = gate.gapY + halfGap;
      if (!gate.hit && Math.abs(gate.x - IMP_X) < 22) {
        const hitTop = this.impY - impR < topShelfBottom;
        const hitBot = this.impY + impR > botShelfTop;
        if (hitTop || hitBot) {
          gate.hit = true;
          if (this.shieldMs > 0) {
            const pts = 40 * this.streak;
            this.score += pts;
            this.emit('smash', IMP_X, Math.round(this.impY), pts, `SMASH +${pts}`);
          } else {
            this.mistakes += 1;
            this.streak = 1;
            this.score = Math.max(0, this.score - 12);
            this.impVy = hitTop ? 180 : -180;
            this.emit('bad', IMP_X, Math.round(this.impY), 12, 'SCORCH!');
          }
        } else if (!gate.skimmed) {
          const dTop = (this.impY - impR) - topShelfBottom;
          const dBot = botShelfTop - (this.impY + impR);
          if (Math.min(dTop, dBot) < 15) {
            gate.skimmed = true;
            this.skims += 1;
            const pts = 16 * this.streak;
            this.score += pts;
            this.emit('skim', IMP_X, Math.round(this.impY), pts, `SKIM +${pts}`);
          }
        }
      }

      if (!gate.passed && gate.x < IMP_X - 24) {
        gate.passed = true;
        if (!gate.hit) {
          this.gatesCleared += 1;
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 22 * this.streak;
          this.score += pts;
          this.emit('clear', IMP_X, Math.round(this.impY - 26), pts, `+${pts}`);
        }
      }
    }

    this.gates = this.gates.filter((g) => g.x > -80);

    if (this.vent) {
      this.vent.x -= dx;
      if (this.vent.telegraphMs > 0) {
        this.vent.telegraphMs = Math.max(0, this.vent.telegraphMs - ms);
      } else if (this.vent.activeMs > 0) {
        this.vent.activeMs = Math.max(0, this.vent.activeMs - ms);
        if (Math.abs(this.vent.x - IMP_X) < 26 && Math.abs(this.vent.y - this.impY) < 30) {
          if (this.shieldMs <= 0) {
            this.mistakes += 1;
            this.streak = 1;
            this.score = Math.max(0, this.score - 10);
            this.emit('bad', IMP_X, Math.round(this.impY), 10, 'STEAM!');
          }
          this.vent = null;
        }
      }
      if (this.vent && (this.vent.x < -50 || (this.vent.telegraphMs === 0 && this.vent.activeMs === 0))) {
        this.vent = null;
      }
    }
  }

  botNextAction(rng: () => number): number | null {
    const upcoming = this.gates.find((g) => g.x >= IMP_X - 10);
    if (!upcoming) return this.control !== 0 ? 0 : null;
    let targetY = upcoming.potBroken ? upcoming.gapY : upcoming.potY;
    if (this.vent && this.vent.x > IMP_X - 20 && this.vent.x < IMP_X + 110 && Math.abs(targetY - this.vent.y) < 44) {
      targetY = this.vent.y < 270 ? Math.min(BOT_BOUND - 45, this.vent.y + 68) : Math.max(TOP_BOUND + 45, this.vent.y - 68);
    }
    const diff = targetY - this.impY;
    let desired = 0;
    if (diff < -18 || this.impVy > 130) desired = 1;
    else if (diff > 28 && this.impVy < 80) desired = 2;
    else desired = 0;
    if (rng() < 0.04) desired = Math.floor(rng() * 3);
    return desired === this.control ? null : desired;
  }

  summary(): Record<string, unknown> {
    return {
      gatesCleared: this.gatesCleared,
      potsShattered: this.potsShattered,
      skims: this.skims,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const EMBER_IMP_RUSH = defineTickGame<TickConfigBase, EmberImpRushSim>({
  meta: {
    id: 'ember-imp-rush',
    name: 'Ember Imp Rush',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Pilot Cinder through a blazing porcelain kiln using real heat-jet thrust, shattering pots and skimming shelves.',
    instructions: 'Hold to fire heat jets and rise; release to coast down. Smash clay pots, skim shelves for sparks, and grab Blue Charcoal for Inferno Shield.',
    controls: 'Hold canvas (or Space / W / ArrowUp) to rise; hold ArrowDown / S to dive.',
    displayOrder: 105,
    width: IMP_W,
    height: IMP_H,
    inputBounds: { aMax: 2, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 10,
    targetScoreByFee: [6500, 7500, 8250, 9200],
    params: {},
  },
  create: (seed, cfg) => new EmberImpRushSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 140 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
