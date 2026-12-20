import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const ORCHARD_W = 960;
export const ORCHARD_H = 560;
const GRAVITY = 480;
const CANNON_X = 480;
const CANNON_Y = 58;

export interface FruitPeg {
  id: number;
  x: number;
  y: number;
  r: number;
  gold: boolean;
  hit: boolean;
}

export class OrchardClusterPartySim extends TickSimBase {
  private readonly rng: () => number;
  pegs: FruitPeg[] = [];
  nextId = 1;

  aimAngle = 90;
  ballActive = false;
  bx = CANNON_X;
  by = CANNON_Y;
  bvx = 0;
  bvy = 0;

  shotsLeft = 14;
  shotPegsHit = 0;
  wave = 1;
  pegsCleared = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:orchard-cluster:peggle`);
    this.spawnWave();
  }

  private spawnWave(): void {
    this.pegs = [];
    const cols = 7;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = 165 + c * 105 + ((r % 2) * 34) + (this.rng() - 0.5) * 24;
        const py = 205 + r * 72 + (this.rng() - 0.5) * 16;
        this.pegs.push({
          id: this.nextId++,
          x: Math.max(85, Math.min(ORCHARD_W - 85, px)),
          y: py,
          r: 17,
          gold: this.rng() < 0.28,
          hit: false,
        });
      }
    }
  }

  /** a: 0=fireAim(angleDeg:15..165), 1=fireAt(x,y) */
  input(a: number, x: number, y: number): void {
    if (this.over || this.ballActive || this.shotsLeft <= 0) return;
    let angRad = (Math.max(15, Math.min(165, x)) * Math.PI) / 180;
    if (a === 1) {
      angRad = Math.atan2(Math.max(25, y - CANNON_Y), x - CANNON_X);
      angRad = Math.max(0.22, Math.min(Math.PI - 0.22, angRad));
    }
    this.aimAngle = Math.round((angRad * 180) / Math.PI);
    this.shotsLeft -= 1;
    this.ballActive = true;
    this.shotPegsHit = 0;
    this.bx = CANNON_X;
    this.by = CANNON_Y + 18;
    const spd = 620;
    this.bvx = Math.cos(angRad) * spd;
    this.bvy = Math.sin(angRad) * spd;
    this.emit('hit', CANNON_X, CANNON_Y, 0, 'LAUNCH!');
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (!this.ballActive) return;

    this.bvy += GRAVITY * dt;
    this.bx += this.bvx * dt;
    this.by += this.bvy * dt;

    if (this.bx < 28) { this.bx = 28; this.bvx = Math.abs(this.bvx) * 0.92; }
    if (this.bx > ORCHARD_W - 28) { this.bx = ORCHARD_W - 28; this.bvx = -Math.abs(this.bvx) * 0.92; }
    if (this.by < 26) { this.by = 26; this.bvy = Math.abs(this.bvy) * 0.88; }

    for (const p of this.pegs) {
      if (p.hit) continue;
      const dx = this.bx - p.x, dy = this.by - p.y, d = Math.hypot(dx, dy);
      if (d < p.r + 12) {
        p.hit = true;
        this.shotPegsHit += 1;
        this.pegsCleared += 1;
        this.streak = Math.min(6, Math.max(1, this.shotPegsHit));
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (p.gold ? 220 : 95) * this.streak;
        this.score += pts;
        const nx = dx / Math.max(1, d), ny = dy / Math.max(1, d);
        const dot = this.bvx * nx + this.bvy * ny;
        this.bvx = (this.bvx - 2 * dot * nx) * 0.88;
        this.bvy = (this.bvy - 2 * dot * ny) * 0.88 - 35;
        this.bx = p.x + nx * (p.r + 13);
        this.by = p.y + ny * (p.r + 13);
        this.emit(p.gold ? 'clear' : 'score', Math.round(p.x), Math.round(p.y), pts, p.gold ? `MELON +${pts}` : `+${pts}`);
        break;
      }
    }

    if (this.pegs.every((p) => p.hit)) {
      this.wave += 1;
      this.shotsLeft = Math.min(14, this.shotsLeft + 4);
      this.score += 650;
      this.emit('power', ORCHARD_W / 2, ORCHARD_H / 2, 650, `WAVE ${this.wave}! +650`);
      this.spawnWave();
    }

    if (this.by > ORCHARD_H + 24) {
      this.ballActive = false;
      this.bx = CANNON_X; this.by = CANNON_Y;
      if (this.shotsLeft <= 0) {
        this.emit('bad', CANNON_X, ORCHARD_H - 80, 0, 'OUT OF FRUIT!');
        this.end();
      }
    }
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.ballActive || this.shotsLeft <= 0) return null;
    const active = this.pegs.filter((p) => !p.hit);
    const gold = active.find((p) => p.gold) ?? active[0];
    if (!gold) return null;
    return [1, Math.round(gold.x + (rng() - 0.5) * 18), Math.round(gold.y)];
  }

  summary(): Record<string, unknown> {
    return { pegsCleared: this.pegsCleared, wave: this.wave, shotsLeft: this.shotsLeft, bestStreak: this.bestStreak };
  }
}

export const ORCHARD_CLUSTER_PARTY = defineTickGame<TickConfigBase, OrchardClusterPartySim>({
  meta: {
    id: 'orchard-cluster-party',
    name: 'Orchard Cluster Party',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Ricochet Fruit Peg Pinball: bounce Fiesta Fruit Orbs across hanging Mango & Melon pegs for ricochet fever bursts.',
    instructions: 'Aim downward with mouse/touch and Click to fire Fruit Orbs! Multi-peg ricochets build x6 combo waves.',
    controls: 'Pointer aims rebound angle; Click / Space fires Fiesta Fruit Orb.',
    displayOrder: 151,
    width: ORCHARD_W,
    height: ORCHARD_H,
    inputBounds: { aMax: 1, xMax: ORCHARD_W, yMax: ORCHARD_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 10,
    targetScoreByFee: [39145, 44075, 47936, 52800],
    params: {},
  },
  create: (seed, cfg) => new OrchardClusterPartySim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 200 === 0 ? sim.botNextAction(rng) : null),
});
