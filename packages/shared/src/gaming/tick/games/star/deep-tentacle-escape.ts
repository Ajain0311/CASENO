import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TENTACLE_W = 400;
export const TENTACLE_H = 540;
const CHANNELS = 4;

export interface FissureWave {
  id: number;
  y: number; // -40 -> 540 (descending toward Inka at y=405)
  /** true = tentacle arm blocks this channel */
  arms: [boolean, boolean, boolean, boolean];
  stunned: boolean;
  bubbleChannel: number; // -1 or 0..3
  pearlChannel: number; // -1 or 0..3
  resolved: boolean;
}

export class DeepTentacleEscapeSim extends TickSimBase {
  private readonly rng: () => number;
  channel = 1;
  smoothChannel = 1;
  inkCharge = 1000; // 0..1000
  inkFlashMs = 0;
  pearlMs = 0;
  lastChannelChangeMs = -9999;

  waves: FissureWave[] = [];
  nextWaveId = 1;
  spawnAcc = 0;

  escapes = 0;
  razorEscapes = 0;
  stunnedCount = 0;
  streak = 1;
  bestStreak = 1;
  mistakes = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:deep-tentacle-escape`);
    this.spawnWave(60);
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private spawnWave(startY = -40): void {
    const id = this.nextWaveId++;
    const diff = Math.min(1, this.elapsedMs / 45000);
    const order = seededShuffle([0, 1, 2, 3], this.rng);
    const arms: [boolean, boolean, boolean, boolean] = [false, false, false, false];
    const armCount = diff > 0.3 ? 2 : 1;
    for (let i = 0; i < armCount; i += 1) {
      arms[order[i]!] = true;
    }

    const safe = [0, 1, 2, 3].filter((i) => !arms[i]);
    const bubbleChannel = safe[this.rand(safe.length)] ?? 0;
    const pearlChannel = id % 7 === 0 ? safe[(this.rand(safe.length))] ?? -1 : -1;

    this.waves.push({
      id,
      y: startY,
      arms,
      stunned: false,
      bubbleChannel,
      pearlChannel,
      resolved: false,
    });
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 4) return;
    if (a <= 3) {
      if (this.channel !== a) {
        this.channel = a;
        this.lastChannelChangeMs = this.elapsedMs;
      }
      return;
    }
    // Ink Pulse stuns the nearest approaching tentacle wave!
    if (a === 4 && this.inkCharge >= 1000) {
      this.inkCharge = 0;
      this.inkFlashMs = 450;
      const target = this.waves.find((w) => !w.resolved && !w.stunned && w.y < 430);
      if (target) {
        target.stunned = true;
        this.stunnedCount += 1;
        this.streak = Math.min(5, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = 35 * this.streak;
        this.score += pts;
        this.emit('ink', this.channel, Math.round(target.y), pts, `INK STUN +${pts}`);
      } else {
        this.emit('ink', this.channel, 360, 0, 'INK!');
      }
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / 45000);

    if (this.pearlMs > 0) this.pearlMs = Math.max(0, this.pearlMs - ms);
    if (this.inkFlashMs > 0) this.inkFlashMs = Math.max(0, this.inkFlashMs - ms);
    this.inkCharge = Math.min(1000, this.inkCharge + ms * 0.24);

    const cd = this.channel - this.smoothChannel;
    if (Math.abs(cd) < 11 * dt) this.smoothChannel = this.channel;
    else this.smoothChannel += Math.sign(cd) * 11 * dt;

    const speed = 185 + diff * 115;
    this.spawnAcc += ms;
    const interval = Math.max(660, 1080 - diff * 340);
    if (this.spawnAcc >= interval) {
      this.spawnAcc = 0;
      this.spawnWave(-40);
    }

    const squidY = 405;
    for (const wave of this.waves) {
      wave.y += speed * dt;
      if (!wave.resolved && wave.y >= squidY - 12) {
        wave.resolved = true;

        if (wave.pearlChannel === this.channel) {
          this.pearlMs = 4500;
          this.score += 45;
          this.emit('power', this.channel, squidY, 45, 'ABYSS PEARL!');
        }
        if (wave.bubbleChannel === this.channel) {
          this.inkCharge = Math.min(1000, this.inkCharge + 350);
          const bPts = 14 * this.streak;
          this.score += bPts;
          this.emit('bubble', this.channel, squidY - 24, bPts, `+${bPts}`);
        }

        const blocked = wave.arms[this.channel] && !wave.stunned;
        if (!blocked) {
          this.escapes += 1;
          this.streak = Math.min(5, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const razor = this.elapsedMs - this.lastChannelChangeMs <= 340;
          if (razor) this.razorEscapes += 1;
          const pts = (razor ? 34 : 20) * this.streak;
          this.score += pts;
          this.emit(razor ? 'razor' : 'clear', this.channel, squidY, pts, razor ? `RAZOR +${pts}` : `+${pts}`);
        } else if (this.pearlMs > 0) {
          const pts = 30 * this.streak;
          this.score += pts;
          this.emit('repel', this.channel, squidY, pts, `REPEL +${pts}`);
        } else {
          this.mistakes += 1;
          this.streak = 1;
          this.score = Math.max(0, this.score - 12);
          this.emit('bad', this.channel, squidY, 12, 'SNARED!');
        }
      }
    }

    this.waves = this.waves.filter((w) => w.y < TENTACLE_H + 60);
  }

  botNextAction(rng: () => number): number | null {
    const next = this.waves.find((w) => !w.resolved);
    if (!next) return null;
    if (next.arms[this.channel] && !next.stunned) {
      if (this.inkCharge >= 1000 && next.y > 260 && rng() > 0.45) return 4;
      const safe = [0, 1, 2, 3].filter((i) => !next.arms[i]);
      const pick = safe.find((i) => next.pearlChannel === i || next.bubbleChannel === i) ?? safe[0]!;
      return rng() > 0.16 ? pick : Math.floor(rng() * CHANNELS);
    }
    if (!next.arms[this.channel] && next.bubbleChannel >= 0 && !next.arms[next.bubbleChannel] && next.bubbleChannel !== this.channel && next.y < 320) {
      return next.bubbleChannel;
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return {
      escapes: this.escapes,
      razorEscapes: this.razorEscapes,
      stunnedCount: this.stunnedCount,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const DEEP_TENTACLE_ESCAPE = defineTickGame<TickConfigBase, DeepTentacleEscapeSim>({
  meta: {
    id: 'deep-tentacle-escape',
    name: 'Deep Tentacle Escape',
    category: 'racing',
    engineVersion: '1.0.0',
    description: 'Swim up 4 abyssal channels, ride thermal bubbles to charge Ink Pulse, and blind lunging kraken arms.',
    instructions: 'Steer into open bubble channels before kraken arms snap shut. Fire Ink Pulse to stun approaching tentacles.',
    controls: 'Tap channels (1–4 / ArrowLeft–Right) to swim; tap Ink Pulse (Space / ArrowUp) when charged.',
    displayOrder: 128,
    width: TENTACLE_W,
    height: TENTACLE_H,
    inputBounds: { aMax: 4, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [7950, 8015, 8075, 8125],
    params: {},
  },
  create: (seed, cfg) => new DeepTentacleEscapeSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 200 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
