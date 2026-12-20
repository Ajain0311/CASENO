import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BDR_W = 960;
export const BDR_H = 560;

export interface LotusBrick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  tier: number;
}

export class BalanceDragonRhythmSim extends TickSimBase {
  private readonly rng: () => number;
  bricks: LotusBrick[] = [];
  nextId = 1;

  paddleX = BDR_W / 2;
  paddleTargetX = BDR_W / 2;
  paddleW = 148;

  ballX = BDR_W / 2;
  ballY = BDR_H - 92;
  ballVx = 240;
  ballVy = -350;

  orbs = 3;
  wideMs = 0;
  pulseCdMs = 0;
  wave = 1;
  crushed = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:balance-dragon-rhythm:breaker`);
    this.ballVx = this.rng() < 0.5 ? 255 : -255;
    this.spawnWave();
  }

  private spawnWave(): void {
    this.bricks = [];
    const cols = 9, rows = 4, bw = 88, bh = 28;
    const ox = (BDR_W - cols * (bw + 6)) / 2 + bw / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (this.rng() < 0.14) continue;
        const tier = this.rng() < 0.25 ? 2 : 1;
        this.bricks.push({ id: this.nextId++, x: ox + c * (bw + 6), y: 66 + r * (bh + 8), w: bw, h: bh, hp: tier, tier });
      }
    }
  }

  /** a: 0=movePaddle(x:0..BDR_W), 1=harmonyWide */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) this.paddleTargetX = Math.max(84, Math.min(BDR_W - 84, x));
    else if (a === 1 && this.pulseCdMs <= 0) {
      this.pulseCdMs = 4200; this.wideMs = 3600;
      this.emit('power', Math.round(this.paddleX), BDR_H - 54, 65, 'HARMONY WIDE!');
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.pulseCdMs > 0) this.pulseCdMs = Math.max(0, this.pulseCdMs - ms);
    if (this.wideMs > 0) this.wideMs = Math.max(0, this.wideMs - ms);
    this.paddleW = this.wideMs > 0 ? 216 : 148;
    this.paddleX += (this.paddleTargetX - this.paddleX) * Math.min(1, dt * 16);

    const diffMul = 1 + Math.min(0.45, this.elapsedMs / 120000);
    this.ballX += this.ballVx * diffMul * dt;
    this.ballY += this.ballVy * diffMul * dt;
    if (this.ballX < 18) { this.ballX = 18; this.ballVx = Math.abs(this.ballVx); }
    if (this.ballX > BDR_W - 18) { this.ballX = BDR_W - 18; this.ballVx = -Math.abs(this.ballVx); }
    if (this.ballY < 22) { this.ballY = 22; this.ballVy = Math.abs(this.ballVy); }

    const py = BDR_H - 46;
    if (this.ballVy > 0 && this.ballY >= py - 14 && this.ballY <= py + 12 && Math.abs(this.ballX - this.paddleX) <= this.paddleW * 0.5 + 12) {
      const hitOffset = (this.ballX - this.paddleX) / (this.paddleW * 0.5);
      const ang = -Math.PI / 2 + hitOffset * 0.92;
      this.ballVx = Math.cos(ang) * 460; this.ballVy = Math.sin(ang) * 460;
      this.ballY = py - 15;
      this.emit('hit', Math.round(this.ballX), py, 0, '');
    }

    for (const b of this.bricks) {
      if (b.hp <= 0) continue;
      if (Math.abs(this.ballX - b.x) <= b.w * 0.5 + 11 && Math.abs(this.ballY - b.y) <= b.h * 0.5 + 11) {
        b.hp -= 1;
        if (Math.abs(this.ballX - b.x) / (b.w * 0.5) > Math.abs(this.ballY - b.y) / (b.h * 0.5)) this.ballVx = -this.ballVx;
        else this.ballVy = -this.ballVy;
        if (b.hp <= 0) {
          this.crushed += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (b.tier > 1 ? 165 : 95) * this.streak; this.score += pts;
          this.emit(b.tier > 1 ? 'clear' : 'score', Math.round(b.x), Math.round(b.y), pts, b.tier > 1 ? `LOTUS +${pts}` : `+${pts}`);
        }
        break;
      }
    }
    this.bricks = this.bricks.filter((b) => b.hp > 0);

    if (this.bricks.length === 0) {
      this.wave += 1; this.score += 650;
      this.emit('power', BDR_W / 2, BDR_H / 2, 650, `WAVE ${this.wave}! +650`);
      this.spawnWave();
    }

    if (this.ballY > BDR_H + 22) {
      this.orbs -= 1; this.streak = 1;
      this.emit('bad', Math.round(this.ballX), BDR_H - 36, 0, 'ORB LOST!');
      if (this.orbs <= 0) { this.end(); return; }
      this.ballX = this.paddleX; this.ballY = py - 24;
      this.ballVx = this.rng() < 0.5 ? 250 : -250; this.ballVy = -370;
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.pulseCdMs <= 0 && rng() < 0.15) return [1, Math.round(this.paddleX), 0];
    return [0, Math.max(84, Math.min(BDR_W - 84, Math.round(this.ballX + (rng() - 0.5) * 38))), 0];
  }

  summary(): Record<string, unknown> {
    return { crushed: this.crushed, wave: this.wave, orbsLeft: this.orbs, bestStreak: this.bestStreak };
  }
}

export const BALANCE_DRAGON_RHYTHM = defineTickGame<TickConfigBase, BalanceDragonRhythmSim>({
  meta: {
    id: 'balance-dragon-rhythm',
    name: 'Balance Dragon Rhythm',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Yin-Yang Pearl Breaker: deflect Dragon Spirit Orbs through temple porcelain tiers with Harmony Wide Bar.',
    instructions: 'Slide Yin-Yang Paddle with Pointer or A/D to deflect Orbs smoothly; Space triggers Harmony Wide Bar!',
    controls: 'Pointer or A/D moves paddle; Space activates Harmony Wide Bar.',
    displayOrder: 159,
    width: BDR_W,
    height: BDR_H,
    inputBounds: { aMax: 1, xMax: BDR_W, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [62345, 63795, 65880, 69775],
    params: {},
  },
  create: (seed, cfg) => new BalanceDragonRhythmSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
