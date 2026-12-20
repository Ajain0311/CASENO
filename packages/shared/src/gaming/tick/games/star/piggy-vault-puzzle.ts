import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const PIGGY_W = 960;
export const PIGGY_H = 560;
const CANNON_X = PIGGY_W / 2;
const CANNON_Y = 48;
const GRAVITY = 540;
const BALL_R = 11;

export type PegKind = 'brass' | 'ruby' | 'tnt' | 'split';

export interface VaultPeg {
  id: number;
  x: number;
  y: number;
  r: number;
  kind: PegKind;
  hit: boolean;
}

export interface VaultBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hits: number;
  active: boolean;
}

export class PiggyVaultPuzzleSim extends TickSimBase {
  private readonly rng: () => number;
  pegs: VaultPeg[] = [];
  balls: VaultBall[] = [];
  nextId = 1;

  aimAngle = Math.PI * 0.5; // straight down = PI/2 (range 0.25..PI-0.25)
  ballsLeft = 12;
  bucketX = PIGGY_W / 2;
  bucketDir = 1;

  vaultsCleared = 0;
  pegsHit = 0;
  streak = 1;
  bestStreak = 1;
  rubyRemaining = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:piggy-vault-puzzle:peggle`);
    this.buildVaultBoard();
  }

  private buildVaultBoard(): void {
    this.pegs = [];
    const rows = 5;
    const cols = 8;
    const totalW = 700;
    const startX = (PIGGY_W - totalW) / 2;
    const rubyIndices = new Set<number>();
    while (rubyIndices.size < 8) {
      rubyIndices.add(Math.floor(this.rng() * (rows * cols)));
    }
    const tntIdx = Math.floor(this.rng() * (rows * cols));
    const splitIdx = (tntIdx + 11) % (rows * cols);

    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const stagger = r % 2 === 1 ? 42 : 0;
        const px = startX + c * (totalW / (cols - 1)) + stagger * 0.65 - 15;
        const py = 155 + r * 62 + (this.rng() - 0.5) * 14;
        const kind: PegKind =
          idx === tntIdx ? 'tnt' : idx === splitIdx ? 'split' : rubyIndices.has(idx) ? 'ruby' : 'brass';
        this.pegs.push({
          id: this.nextId++,
          x: Math.max(95, Math.min(PIGGY_W - 95, px)),
          y: py,
          r: kind === 'tnt' || kind === 'split' ? 16 : 13,
          kind,
          hit: false,
        });
        idx += 1;
      }
    }
    this.rubyRemaining = this.pegs.filter((p) => p.kind === 'ruby').length;
  }

  /**
   * a: 0=aimAngle(x:0..360 maps to 0.25..PI-0.25), 1=fire(with optional angle x:0..360)
   */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    const clampedX = Math.max(0, Math.min(360, x));
    const angle = 0.24 + (clampedX / 360) * (Math.PI - 0.48);
    if (a === 0) {
      this.aimAngle = angle;
    } else if (a === 1) {
      this.aimAngle = angle;
      if (this.balls.length > 0 || this.ballsLeft <= 0) return;
      this.ballsLeft -= 1;
      const spd = 610;
      this.balls.push({
        x: CANNON_X + Math.cos(angle) * 28,
        y: CANNON_Y + Math.sin(angle) * 28,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        hits: 0,
        active: true,
      });
      this.emit('hit', CANNON_X, CANNON_Y, 0, 'FIRE!');
    }
  }

  private detonateTnt(cx: number, cy: number): void {
    let blastCount = 0;
    for (const p of this.pegs) {
      if (!p.hit && Math.hypot(p.x - cx, p.y - cy) < 115) {
        p.hit = true;
        blastCount += 1;
        this.pegsHit += 1;
        if (p.kind === 'ruby') this.rubyRemaining -= 1;
      }
    }
    const pts = (120 + blastCount * 45) * this.streak;
    this.score += pts;
    this.emit('clear', Math.round(cx), Math.round(cy), pts, `TNT BLAST! +${pts}`);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    // Moving bullion catcher bucket at bottom
    const bucketSpd = 185 + this.vaultsCleared * 25;
    this.bucketX += this.bucketDir * bucketSpd * dt;
    if (this.bucketX > PIGGY_W - 110) { this.bucketX = PIGGY_W - 110; this.bucketDir = -1; }
    if (this.bucketX < 110) { this.bucketX = 110; this.bucketDir = 1; }

    for (const b of this.balls) {
      if (!b.active) continue;
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Side wall bounces
      if (b.x < 55 + BALL_R) { b.x = 55 + BALL_R; b.vx = Math.abs(b.vx) * 0.88; }
      if (b.x > PIGGY_W - 55 - BALL_R) { b.x = PIGGY_W - 55 - BALL_R; b.vx = -Math.abs(b.vx) * 0.88; }
      if (b.y < 36 + BALL_R) { b.y = 36 + BALL_R; b.vy = Math.abs(b.vy) * 0.88; }

      // Peg collisions
      for (const p of this.pegs) {
        if (p.hit) continue;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_R + p.r;
        if (dist < minDist && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = p.x + nx * minDist;
          b.y = p.y + ny * minDist;
          const dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 0.84;
          b.vy = (b.vy - 2 * dot * ny) * 0.84;
          if (Math.hypot(b.vx, b.vy) < 200) {
            b.vx += nx * 130;
            b.vy += ny * 130;
          }

          p.hit = true;
          b.hits += 1;
          this.pegsHit += 1;
          this.streak = Math.min(6, 1 + Math.floor(b.hits / 2));
          this.bestStreak = Math.max(this.bestStreak, this.streak);

          if (p.kind === 'tnt') {
            this.detonateTnt(p.x, p.y);
          } else if (p.kind === 'split') {
            this.balls.push({ x: b.x, y: b.y, vx: -b.vx * 0.9, vy: -Math.abs(b.vy) * 0.85, hits: b.hits, active: true });
            const pts = 110 * this.streak;
            this.score += pts;
            this.emit('power', Math.round(p.x), Math.round(p.y), pts, `SPLIT BALL! +${pts}`);
          } else {
            if (p.kind === 'ruby') this.rubyRemaining -= 1;
            const base = p.kind === 'ruby' ? 95 : 35;
            const pts = base * this.streak;
            this.score += pts;
            this.emit(p.kind === 'ruby' ? 'score' : 'good', Math.round(p.x), Math.round(p.y), pts, p.kind === 'ruby' ? `RUBY +${pts}` : `+${pts}`);
          }
        }
      }

      // Catcher bucket check!
      if (b.y >= PIGGY_H - 36 && b.y <= PIGGY_H - 8 && Math.abs(b.x - this.bucketX) < 62) {
        b.active = false;
        this.ballsLeft += 1;
        this.score += 120;
        this.emit('power', Math.round(this.bucketX), PIGGY_H - 36, 120, '+1 FREE BALL!');
      } else if (b.y > PIGGY_H + 24) {
        b.active = false;
      }
    }

    const hadActive = this.balls.length > 0;
    this.balls = this.balls.filter((b) => b.active);
    if (hadActive && this.balls.length === 0) {
      if (this.rubyRemaining <= 0) {
        this.vaultsCleared += 1;
        const vaultBonus = 450 + this.ballsLeft * 45;
        this.score += vaultBonus;
        this.ballsLeft = Math.min(14, this.ballsLeft + 4);
        this.emit('clear', PIGGY_W / 2, PIGGY_H / 2, vaultBonus, `VAULT CRACKED! +${vaultBonus}`);
        this.buildVaultBoard();
      } else if (this.ballsLeft <= 0) {
        this.emit('bad', PIGGY_W / 2, PIGGY_H / 2, 0, 'OUT OF BULLION!');
        this.end();
      }
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.balls.length > 0 || this.ballsLeft <= 0) return null;
    const rubies = this.pegs.filter((p) => !p.hit && (p.kind === 'ruby' || p.kind === 'tnt'));
    const pick = rubies.length > 0 ? rubies[Math.floor(rng() * rubies.length)]! : this.pegs.find((p) => !p.hit);
    if (!pick) return [1, 180, 0];
    const angle = Math.atan2(pick.y - CANNON_Y, pick.x - CANNON_X);
    const norm = Math.max(0, Math.min(360, Math.round(((angle - 0.24) / (Math.PI - 0.48)) * 360 + (rng() - 0.5) * 18)));
    return [1, norm, 0];
  }

  summary(): Record<string, unknown> {
    return {
      vaultsCleared: this.vaultsCleared,
      pegsHit: this.pegsHit,
      ballsLeft: this.ballsLeft,
      bestStreak: this.bestStreak,
    };
  }
}

export const PIGGY_VAULT_PUZZLE = defineTickGame<TickConfigBase, PiggyVaultPuzzleSim>({
  meta: {
    id: 'piggy-vault-puzzle',
    name: 'Piggy Vault Puzzle',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Peggle-style brass bank cannon: ricochet bullion balls off Ruby Locks, TNT kegs, and Multi-Ball split gears before catching drops in Pip’s rolling cart.',
    instructions: 'Aim the Brass Bullion Cannon and fire! Clear all glowing Ruby Lock pegs to crack the vault, trigger TNT Kegs, and catch balls in the bottom cart for +1 Free Ball!',
    controls: 'Move mouse/drag to aim; Click/tap/Space to fire Cannon.',
    displayOrder: 103,
    width: PIGGY_W,
    height: PIGGY_H,
    inputBounds: { aMax: 1, xMax: 360, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [25065, 28215, 29166, 30660],
    params: {},
  },
  create: (seed, cfg) => new PiggyVaultPuzzleSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 450 !== 0) return null;
    return sim.botNextAction(rng);
  },
});
