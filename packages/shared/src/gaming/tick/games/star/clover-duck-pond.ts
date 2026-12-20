import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CLOVER_W = 960;
export const CLOVER_H = 560;

export class CloverDuckPondSim extends TickSimBase {
  private readonly rng: () => number;
  clovers: Array<{ id: number; x: number; y: number; fourLeaf: boolean; taken: boolean }> = [];
  pikes: Array<{ id: number; x: number; y: number; vx: number; vy: number; stunMs: number }> = [];
  nextId = 1;

  px = CLOVER_W / 2;
  py = CLOVER_H / 2;
  dirX = 0;
  dirY = 0;
  splashCdMs = 0;
  splashFxMs = 0;
  rainbowMs = 0;
  invulnMs = 0;
  hearts = 3;

  cloversFound = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 600;
  pikeCdMs = 1500;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:clover-duck-pond:current`);
    for (let i = 0; i < 5; i++) this.spawnClover();
    this.spawnPike();
  }

  private spawnClover(): void {
    this.clovers.push({
      id: this.nextId++,
      x: 75 + this.rng() * (CLOVER_W - 150),
      y: 75 + this.rng() * (CLOVER_H - 150),
      fourLeaf: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnPike(): void {
    const fromLeft = this.rng() < 0.5;
    this.pikes.push({
      id: this.nextId++,
      x: fromLeft ? -24 : CLOVER_W + 24,
      y: 80 + this.rng() * (CLOVER_H - 160),
      vx: (fromLeft ? 1 : -1) * (105 + this.rng() * 65),
      vy: (this.rng() - 0.5) * 55,
      stunMs: 0,
    });
  }

  /** a: 0=steerTarget(x,y), 1=hydroSplash, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.splashCdMs <= 0) {
      this.splashCdMs = 1300;
      this.splashFxMs = 340;
      let stunned = 0;
      for (const pk of this.pikes) {
        if (Math.hypot(pk.x - this.px, pk.y - this.py) < 190) {
          pk.stunMs = 2000;
          pk.vx *= -1;
          stunned += 1;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), stunned * 45, stunned > 0 ? 'SPLASH DEFLECT!' : 'SPLASH WAVE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.splashCdMs > 0) this.splashCdMs = Math.max(0, this.splashCdMs - ms);
    if (this.splashFxMs > 0) this.splashFxMs = Math.max(0, this.splashFxMs - ms);
    if (this.rainbowMs > 0) this.rainbowMs = Math.max(0, this.rainbowMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    // Subtle pond current drift along center channel
    const currentDriftX = Math.sin(this.elapsedMs * 0.0015) * (35 + diff * 35);
    const spd = this.rainbowMs > 0 ? 340 : 265;
    this.px = Math.max(36, Math.min(CLOVER_W - 36, this.px + (this.dirX * spd + currentDriftX) * dt));
    this.py = Math.max(36, Math.min(CLOVER_H - 36, this.py + this.dirY * spd * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.clovers.length < 8) {
      this.spawnCdMs = 750;
      this.spawnClover();
    }
    this.pikeCdMs -= ms;
    if (this.pikeCdMs <= 0 && this.pikes.length < 6) {
      this.pikeCdMs = Math.max(1200, 2600 - diff * 1100);
      this.spawnPike();
    }

    for (const c of this.clovers) {
      const pullDist = this.rainbowMs > 0 ? 150 : 42;
      const d = Math.hypot(c.x - this.px, c.y - this.py);
      if (this.rainbowMs > 0 && d < pullDist && d > 1) {
        c.x += ((this.px - c.x) / d) * 320 * dt;
        c.y += ((this.py - c.y) / d) * 320 * dt;
      }
      if (d < 36) {
        c.taken = true;
        this.cloversFound += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        if (c.fourLeaf) this.rainbowMs = 3600;
        const pts = (c.fourLeaf ? 160 : 85) * this.streak;
        this.score += pts;
        this.emit(c.fourLeaf ? 'clear' : 'score', Math.round(c.x), Math.round(c.y), pts, c.fourLeaf ? `RAINBOW +${pts}` : `+${pts}`);
      }
    }
    this.clovers = this.clovers.filter((c) => !c.taken);

    for (const pk of this.pikes) {
      if (pk.stunMs > 0) { pk.stunMs = Math.max(0, pk.stunMs - ms); continue; }
      pk.x += pk.vx * (1 + diff * 0.45) * dt;
      pk.y += pk.vy * dt;
      if (pk.x < 40 || pk.x > CLOVER_W - 40) pk.vx *= -1;
      if (pk.y < 50 || pk.y > CLOVER_H - 50) pk.vy *= -1;
      if (this.invulnMs <= 0 && this.rainbowMs <= 0 && Math.hypot(pk.x - this.px, pk.y - this.py) < 32) {
        this.hearts -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'PIKE BITE!');
        if (this.hearts <= 0) { this.end(); return; }
      }
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.pikes.find((p) => p.stunMs <= 0 && Math.hypot(p.x - this.px, p.y - this.py) < 120);
    if (danger && this.splashCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const clover = this.clovers.find((c) => c.fourLeaf) ?? this.clovers[0];
    if (clover && rng() < 0.85) return [0, Math.round(clover.x), Math.round(clover.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { cloversFound: this.cloversFound, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const CLOVER_DUCK_POND = defineTickGame<TickConfigBase, CloverDuckPondSim>({
  meta: {
    id: 'clover-duck-pond',
    name: 'Clover Duck Pond',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser Top-Down Stream Skiff: surf drifting clover currents, grab 4-Leaf Clovers for Rainbow Magnet Rush, and Splash away snapping Pike.',
    instructions: 'Pilot your skiff with WASD/drag against gentle river drift! Collect 4-Leaf Clovers for Rainbow Surge and Space/Shift to SplashPike.',
    controls: 'WASD/Arrows or pointer drag to steer; Space/Shift for Hydro-Splash.',
    displayOrder: 199,
    width: CLOVER_W,
    height: CLOVER_H,
    inputBounds: { aMax: 2, xMax: CLOVER_W, yMax: CLOVER_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 65,
    targetScoreByFee: [93944, 95700, 96378, 97679],
    params: {},
  },
  create: (seed, cfg) => new CloverDuckPondSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 180 === 0 ? sim.botNextAction(rng) : null),
});
