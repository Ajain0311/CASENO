import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const GORILLA_W = 960;
export const GORILLA_H = 560;
const GRAVITY = 860;

export interface VineAnchor {
  id: number;
  x: number;
  y: number;
}

export interface CanopyFruit {
  id: number;
  x: number;
  y: number;
  golden: boolean;
  taken: boolean;
}

export class GorillaCanopyDashSim extends TickSimBase {
  private readonly rng: () => number;
  anchors: VineAnchor[] = [];
  fruits: CanopyFruit[] = [];
  wasps: Array<{ id: number; x: number; y: number; baseY: number }> = [];
  nextId = 1;

  kongX = 200;
  kongY = 230;
  kongVx = 240;
  kongVy = 0;

  attachedAnchorId: number | null = null;
  ropeLen = 150;
  ropeAngle = -0.7;
  ropeOmega = 0;

  lives = 3;
  invulnMs = 0;
  scrollX = 0;
  swings = 0;
  fruitsCollected = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:gorilla-canopy:pendulum`);
    this.anchors.push({ id: this.nextId++, x: 280, y: 90 });
    this.spawnUntil(GORILLA_W + 450);
    // Start latched cleanly swinging forward!
    this.latchAnchor(this.anchors[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.anchors.length === 0 || this.anchors[this.anchors.length - 1]!.x < rightEdge) {
      const prev = this.anchors[this.anchors.length - 1]!;
      const nx = prev.x + 210 + this.rng() * 110;
      const ny = 75 + this.rng() * 85;
      this.anchors.push({ id: this.nextId++, x: nx, y: ny });

      this.fruits.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.5,
        y: 200 + this.rng() * 150,
        golden: this.rng() < 0.3,
        taken: false,
      });

      if (this.anchors.length > 3 && this.rng() < 0.45) {
        const wy = 240 + this.rng() * 140;
        this.wasps.push({ id: this.nextId++, x: nx - 80, y: wy, baseY: wy });
      }
    }
  }

  private latchAnchor(a: VineAnchor): void {
    this.attachedAnchorId = a.id;
    const dx = this.kongX - a.x;
    const dy = this.kongY - a.y;
    this.ropeLen = Math.max(95, Math.min(240, Math.hypot(dx, dy)));
    this.ropeAngle = Math.atan2(dx, dy); // 0 = straight down, - = left, + = right
    const tangentX = Math.cos(this.ropeAngle);
    const tangentY = -Math.sin(this.ropeAngle);
    const tangVel = this.kongVx * tangentX + this.kongVy * tangentY;
    this.ropeOmega = Math.max(2.1, tangVel / this.ropeLen);
    this.swings += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'LATCH!');
  }

  /** a: 0=latchNearestForwardVine, 1=release */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedAnchorId === null) {
      let best: VineAnchor | null = null;
      let bestScore = Infinity;
      for (const anc of this.anchors) {
        if (anc.x < this.kongX - 45) continue;
        const d = Math.hypot(anc.x - this.kongX, anc.y - this.kongY);
        if (d < 340 && d < bestScore) { bestScore = d; best = anc; }
      }
      if (best) this.latchAnchor(best);
    } else if (a === 1 && this.attachedAnchorId !== null) {
      this.attachedAnchorId = null;
      // Convert angular velocity cleanly into launch velocity + gentle upward lift!
      const speed = this.ropeOmega * this.ropeLen;
      this.kongVx = Math.max(230, Math.cos(this.ropeAngle) * speed * 1.15);
      this.kongVy = Math.min(-180, -Math.sin(this.ropeAngle) * speed * 1.1 - 120);
      this.emit('hit', Math.round(this.kongX), Math.round(this.kongY), 0, 'FLING!');
    }
  }

  private hurtKong(label: string): void {
    if (this.invulnMs > 0) return;
    this.lives -= 1;
    this.invulnMs = 1500;
    this.streak = 1;
    this.attachedAnchorId = null;
    if (this.lives <= 0) {
      this.emit('bad', Math.round(this.kongX), Math.round(this.kongY), 0, label);
      this.end();
      return;
    }
    const nextAnc = this.anchors.find((a) => a.x >= this.kongX - 40) ?? this.anchors[0];
    if (nextAnc) {
      this.kongX = nextAnc.x - 90;
      this.kongY = nextAnc.y + 130;
      this.kongVx = 240;
      this.kongVy = -140;
      this.latchAnchor(nextAnc);
    }
    this.emit('bad', Math.round(this.kongX), Math.round(this.kongY), 0, label);
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedAnchorId !== null) {
      const anc = this.anchors.find((a) => a.id === this.attachedAnchorId);
      if (!anc) {
        this.attachedAnchorId = null;
      } else {
        const alpha = -(GRAVITY / this.ropeLen) * Math.sin(this.ropeAngle);
        this.ropeOmega += alpha * dt;
        this.ropeAngle += this.ropeOmega * dt;
        this.kongX = anc.x + Math.sin(this.ropeAngle) * this.ropeLen;
        this.kongY = anc.y + Math.cos(this.ropeAngle) * this.ropeLen;
        this.kongVx = Math.cos(this.ropeAngle) * this.ropeOmega * this.ropeLen;
        this.kongVy = -Math.sin(this.ropeAngle) * this.ropeOmega * this.ropeLen;

        // Auto-release gently at high forward arc (+1.05 rad) so swings never stall backward!
        if (this.ropeAngle > 1.05) {
          this.attachedAnchorId = null;
          this.kongVx = Math.max(250, Math.abs(this.kongVx));
          this.kongVy = Math.min(-210, this.kongVy - 80);
        }
      }
    } else {
      this.kongVy += GRAVITY * dt;
      this.kongX += this.kongVx * dt;
      this.kongY += this.kongVy * dt;
    }

    // Horizontal scrolling follows Kong cleanly
    let camShift = 0;
    if (this.kongX > GORILLA_W * 0.34) {
      camShift = this.kongX - GORILLA_W * 0.34;
      this.kongX = GORILLA_W * 0.34;
    }
    if (camShift > 0) {
      this.scrollX += camShift;
      this.score += Math.round(camShift * 0.25);
      for (const a of this.anchors) a.x -= camShift;
      for (const f of this.fruits) f.x -= camShift;
      for (const w of this.wasps) w.x -= camShift;
    }

    for (const f of this.fruits) {
      if (!f.taken && Math.hypot(f.x - this.kongX, f.y - this.kongY) < 42) {
        f.taken = true;
        this.fruitsCollected += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (f.golden ? 120 : 55) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(f.x), Math.round(f.y), pts, `+${pts}`);
      }
    }

    for (const w of this.wasps) {
      w.y = w.baseY + Math.sin(this.elapsedMs * 0.006 + w.id) * 28;
      if (Math.hypot(w.x - this.kongX, w.y - this.kongY) < 34) {
        this.hurtKong('WASP STING!');
      }
    }

    if (this.kongY > GORILLA_H + 30) {
      this.hurtKong('CANOPY FALL!');
    }

    this.anchors = this.anchors.filter((a) => a.x > -240 || a.id === this.attachedAnchorId);
    this.fruits = this.fruits.filter((f) => !f.taken && f.x > -80);
    this.wasps = this.wasps.filter((w) => w.x > -80);
    this.spawnUntil(GORILLA_W + 450);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedAnchorId !== null) {
      if (this.ropeAngle > (rng() < 0.15 ? 0.1 : 0.48)) return [1];
      return null;
    }
    if (this.kongVy > -40 || this.kongY > 250) {
      return [0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { swings: this.swings, fruitsCollected: this.fruitsCollected, livesLeft: this.lives, bestStreak: this.bestStreak };
  }
}

export const GORILLA_CANOPY_DASH = defineTickGame<TickConfigBase, GorillaCanopyDashSim>({
  meta: {
    id: 'gorilla-canopy-dash',
    name: 'Gorilla Canopy Dash',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'True pendulum vine-swinging across a lush jungle canopy: grab overhead branches, build momentum, fling through Golden Fruit, and dodge wasps.',
    instructions: 'Hold anywhere (or Space) to latch a glowing vine onto the next overhead canopy branch! Release cleanly near the top of your forward swing to launch across chasms!',
    controls: 'Hold pointer / Space to swing; Release to fling forward.',
    displayOrder: 182,
    width: GORILLA_W,
    height: GORILLA_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [35496, 38371, 39618, 44465],
    params: {},
  },
  create: (seed, cfg) => new GorillaCanopyDashSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 160 === 0 ? sim.botNextAction(rng) : null),
});
