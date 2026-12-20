import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CCC_W = 960;
export const CCC_H = 560;

export interface PrismBlock {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  tier: number;
}

export class CrystalChainCrusherSim extends TickSimBase {
  private readonly rng: () => number;
  blocks: PrismBlock[] = [];
  nextId = 1;

  paddleX = CCC_W / 2;
  paddleTargetX = CCC_W / 2;
  paddleW = 148;

  ballX = CCC_W / 2;
  ballY = CCC_H - 92;
  ballVx = 240;
  ballVy = -350;

  cores = 3;
  wideMs = 0;
  pulseCdMs = 0;
  wave = 1;
  crushed = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:crystal-chain-crusher:breaker`);
    this.ballVx = this.rng() < 0.5 ? 255 : -255;
    this.spawnWave();
  }

  private spawnWave(): void {
    this.blocks = [];
    const cols = 9;
    const rows = 4;
    const bw = 88;
    const bh = 28;
    const ox = (CCC_W - cols * (bw + 6)) / 2 + bw / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (this.rng() < 0.14) continue;
        const tier = this.rng() < 0.25 ? 2 : 1;
        this.blocks.push({
          id: this.nextId++,
          x: ox + c * (bw + 6),
          y: 66 + r * (bh + 8),
          w: bw,
          h: bh,
          hp: tier,
          tier,
        });
      }
    }
  }

  /** a: 0=movePaddle(x:0..CCC_W), 1=magneticPulse */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.paddleTargetX = Math.max(84, Math.min(CCC_W - 84, x));
    } else if (a === 1 && this.pulseCdMs <= 0) {
      this.pulseCdMs = 4200;
      this.wideMs = 3600;
      this.emit('power', Math.round(this.paddleX), CCC_H - 54, 65, 'MAGNETIC OVERCHARGE!');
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
    if (this.ballX > CCC_W - 18) { this.ballX = CCC_W - 18; this.ballVx = -Math.abs(this.ballVx); }
    if (this.ballY < 22) { this.ballY = 22; this.ballVy = Math.abs(this.ballVy); }

    // Paddle bounce
    const py = CCC_H - 46;
    if (
      this.ballVy > 0 &&
      this.ballY >= py - 14 &&
      this.ballY <= py + 12 &&
      Math.abs(this.ballX - this.paddleX) <= this.paddleW * 0.5 + 12
    ) {
      const hitOffset = (this.ballX - this.paddleX) / (this.paddleW * 0.5);
      const ang = -Math.PI / 2 + hitOffset * 0.92;
      const spd = 460;
      this.ballVx = Math.cos(ang) * spd;
      this.ballVy = Math.sin(ang) * spd;
      this.ballY = py - 15;
      this.emit('hit', Math.round(this.ballX), py, 0, '');
    }

    // Prism blocks collision
    for (const b of this.blocks) {
      if (b.hp <= 0) continue;
      if (Math.abs(this.ballX - b.x) <= b.w * 0.5 + 11 && Math.abs(this.ballY - b.y) <= b.h * 0.5 + 11) {
        b.hp -= 1;
        if (Math.abs(this.ballX - b.x) / (b.w * 0.5) > Math.abs(this.ballY - b.y) / (b.h * 0.5)) {
          this.ballVx = -this.ballVx;
        } else {
          this.ballVy = -this.ballVy;
        }
        if (b.hp <= 0) {
          this.crushed += 1;
          this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (b.tier > 1 ? 165 : 95) * this.streak;
          this.score += pts;
          this.emit(b.tier > 1 ? 'clear' : 'score', Math.round(b.x), Math.round(b.y), pts, b.tier > 1 ? `PRISM SHARD +${pts}` : `+${pts}`);
        }
        break;
      }
    }
    this.blocks = this.blocks.filter((b) => b.hp > 0);

    if (this.blocks.length === 0) {
      this.wave += 1;
      this.score += 650;
      this.emit('power', CCC_W / 2, CCC_H / 2, 650, `WAVE ${this.wave}! +650`);
      this.spawnWave();
    }

    if (this.ballY > CCC_H + 22) {
      this.cores -= 1; this.streak = 1;
      this.emit('bad', Math.round(this.ballX), CCC_H - 36, 0, 'ORB LOST!');
      if (this.cores <= 0) { this.end(); return; }
      this.ballX = this.paddleX; this.ballY = py - 24;
      this.ballVx = this.rng() < 0.5 ? 250 : -250; this.ballVy = -370;
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.pulseCdMs <= 0 && rng() < 0.15) return [1, Math.round(this.paddleX), 0];
    const aim = Math.max(84, Math.min(CCC_W - 84, Math.round(this.ballX + (rng() - 0.5) * 38)));
    return [0, aim, 0];
  }

  summary(): Record<string, unknown> {
    return { crushed: this.crushed, wave: this.wave, coresLeft: this.cores, bestStreak: this.bestStreak };
  }
}

export const CRYSTAL_CHAIN_CRUSHER = defineTickGame<TickConfigBase, CrystalChainCrusherSim>({
  meta: {
    id: 'crystal-chain-crusher',
    name: 'Crystal Chain Crusher',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Neon Prism Breaker: deflect supercharged Prism Orbs smoothly across Neon Crystal Waves & activate Wide Magnet Overcharge.',
    instructions: 'Slide paddle with Mouse/Touch or A/D to deflect Prism Orbs cleanly; Space widens paddle with Magnetic Overcharge!',
    controls: 'Pointer or A/D moves paddle; Space activates Wide Magnetic Paddle.',
    displayOrder: 184,
    width: CCC_W,
    height: CCC_H,
    inputBounds: { aMax: 1, xMax: CCC_W, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [57095, 65590, 69073, 74695],
    params: {},
  },
  create: (seed, cfg) => new CrystalChainCrusherSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
