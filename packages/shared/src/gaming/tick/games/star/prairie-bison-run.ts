import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BISON_W = 400;
export const BISON_H = 540;

export type PrairieObj = 'boulder' | 'brush' | 'calf' | 'rally' | null;

export interface PrairieWave {
  id: number;
  progress: number; // 0 (horizon) -> 1 (herd plane)
  lanes: [PrairieObj, PrairieObj, PrairieObj];
  dustLane: number; // -1 or 0..2 swirling crosswind dust funnel
  resolved: boolean;
}

export class PrairieBisonRunSim extends TickSimBase {
  private readonly rng: () => number;
  lane = 1;
  smoothLane = 1;
  wideFormation = true;
  formationBlend = 1; // 1 = wide, 0 = tight column
  calves = 2; // 1..5 living herd size
  rallyMs = 0;

  waves: PrairieWave[] = [];
  nextWaveId = 1;
  spawnAcc = 0;

  rescued = 0;
  needles = 0;
  streak = 1;
  bestStreak = 1;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:prairie-bison-run`);
    this.spawnWave(0.22);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnWave(initialProgress = 0): void {
    const id = this.nextWaveId++;
    const diff = Math.min(1, this.elapsedMs / 45000);
    const lanes: [PrairieObj, PrairieObj, PrairieObj] = [null, null, null];
    const order = seededShuffle([0, 1, 2], this.rng);

    // Every 3rd wave after start is a Twin Boulder Needle (requires Tight Column in the 1 open lane!)
    if (id >= 3 && id % 3 === 0) {
      lanes[order[0]!] = 'boulder';
      lanes[order[1]!] = 'boulder';
      if (this.rng() > 0.4) lanes[order[2]!] = 'calf';
    } else {
      lanes[order[0]!] = 'boulder';
      lanes[order[1]!] = id % 7 === 0 ? 'rally' : this.rng() > 0.35 ? 'calf' : 'brush';
      if (this.rng() > 0.45) lanes[order[2]!] = 'brush';
    }

    const dustLane = diff > 0.25 && id % 4 === 0 ? this.rand(3) : -1;
    this.waves.push({ id, progress: initialProgress, lanes, dustLane, resolved: false });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 3) return;
    if (a <= 2) {
      this.lane = a;
      return;
    }
    this.wideFormation = !this.wideFormation;
    this.emit('formation', this.lane, 390, this.wideFormation ? 1 : 0, this.wideFormation ? 'WIDE!' : 'TIGHT!');
  }

  private coveredLanes(): number[] {
    if (!this.wideFormation) return [this.lane];
    const set = new Set<number>([this.lane]);
    if (this.lane > 0) set.add(this.lane - 1);
    if (this.lane < 2) set.add(this.lane + 1);
    return Array.from(set);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.rallyMs > 0) this.rallyMs = Math.max(0, this.rallyMs - ms);

    const ld = this.lane - this.smoothLane;
    if (Math.abs(ld) < 10 * dt) this.smoothLane = this.lane;
    else this.smoothLane += Math.sign(ld) * 10 * dt;

    const targetBlend = this.wideFormation ? 1 : 0;
    const bd = targetBlend - this.formationBlend;
    if (Math.abs(bd) < 9 * dt) this.formationBlend = targetBlend;
    else this.formationBlend += Math.sign(bd) * 9 * dt;

    const speed = 0.54 + diff * 0.26;
    this.spawnAcc += ms;
    const interval = Math.max(720, 1140 - diff * 340);
    if (this.spawnAcc >= interval) {
      this.spawnAcc = 0;
      this.spawnWave(0);
    }

    for (const wave of this.waves) {
      wave.progress += speed * dt;
      if (!wave.resolved && wave.progress >= 0.87) {
        wave.resolved = true;
        const footprint = this.rallyMs > 0 ? [0, 1, 2] : this.coveredLanes();

        let hitBoulder = false;
        let rescuedHere = 0;
        let trampledBrush = 0;
        let gotRally = false;

        for (const l of footprint) {
          const obj = wave.lanes[l];
          if (obj === 'boulder') {
            if (this.rallyMs > 0) {
              trampledBrush += 1;
            } else {
              hitBoulder = true;
            }
          } else if (obj === 'calf') {
            rescuedHere += 1;
          } else if (obj === 'brush') {
            trampledBrush += 1;
          } else if (obj === 'rally') {
            gotRally = true;
          }
        }

        if (gotRally) {
          this.rallyMs = 4200;
          this.calves = Math.min(5, this.calves + 1);
          this.score += 50;
          this.emit('power', this.lane, 390, 50, 'HORN RALLY!');
        }

        if (hitBoulder) {
          this.mistakes += 1;
          this.streak = 1;
          this.calves = Math.max(1, this.calves - 1);
          this.score = Math.max(0, this.score - 12);
          this.emit('bad', this.lane, 390, 12, 'BOULDER!');
        } else {
          const isNeedle = wave.lanes.filter((o) => o === 'boulder').length === 2 && !this.wideFormation;
          if (isNeedle) this.needles += 1;
          if (rescuedHere > 0) {
            this.rescued += rescuedHere;
            this.calves = Math.min(5, this.calves + rescuedHere);
          }
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);

          const herdBonus = this.calves * 5;
          const pts =
            (18 + herdBonus + (isNeedle ? 28 : 0) + rescuedHere * 22 + trampledBrush * 12) *
            this.streak;
          this.score += pts;
          const label = isNeedle
            ? `NEEDLE +${pts}`
            : rescuedHere > 0
              ? `CALF +${pts}`
              : `+${pts}`;
          this.emit(isNeedle || rescuedHere > 0 ? 'great' : 'clear', this.lane, 390, pts, label);
        }
      }
    }

    this.waves = this.waves.filter((w) => w.progress < 1.15);
  }

  botNextAction(rng: () => number): number | null {
    const next = this.waves.find((w) => !w.resolved);
    if (!next) return null;

    const boulderCount = next.lanes.filter((o) => o === 'boulder').length;
    if (boulderCount >= 2 && this.rallyMs <= 0) {
      const openLane = [0, 1, 2].find((i) => next.lanes[i] !== 'boulder');
      if (openLane !== undefined && this.lane !== openLane) return openLane;
      if (this.wideFormation) return 3;
      return null;
    }

    // Single boulder: pick wide if safe on edge or tight to scoop calf
    const safeLanes = [0, 1, 2].filter((i) => next.lanes[i] !== 'boulder');
    const bIdx = next.lanes.indexOf('boulder');
    // If wide covers boulder, switch to tight or move away from boulder
    const covered = this.coveredLanes();
    if (bIdx >= 0 && covered.includes(bIdx) && this.rallyMs <= 0) {
      if (bIdx === 0 && this.lane !== 2) return rng() > 0.12 ? 2 : Math.floor(rng() * 3);
      if (bIdx === 2 && this.lane !== 0) return rng() > 0.12 ? 0 : Math.floor(rng() * 3);
      if (this.wideFormation) return 3;
      const pick = safeLanes[0]!;
      return pick !== this.lane ? pick : null;
    }
    if (!this.wideFormation && bIdx !== 1) return 3;
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      rescued: this.rescued,
      needles: this.needles,
      herdSize: this.calves,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const PRAIRIE_BISON_RUN = defineTickGame<TickConfigBase, PrairieBisonRunSim>({
  meta: {
    id: 'prairie-bison-run',
    name: 'Prairie Bison Run',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Toggle between Wide Stampede and Tight Column to sweep stray calves while threading twin canyon boulders.',
    instructions: 'Steer across 3 prairie trails. Toggle Tight Column to slip between twin boulders; switch to Wide Stampede to rescue calves and crush brush!',
    controls: 'Tap lanes (1–3 / ArrowLeft–Right) to steer; tap Formation / Herd (Space / ArrowUp) to toggle Tight vs Wide.',
    displayOrder: 134,
    width: BISON_W,
    height: BISON_H,
    inputBounds: { aMax: 3, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [14800, 15350, 15750, 16300],
    params: {},
  },
  create: (seed, cfg) => new PrairieBisonRunSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 200 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
