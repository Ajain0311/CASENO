import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const REEF_W = 960;
export const REEF_H = 560;
const WATER_GRAVITY = 560;

export class EightArmedReefRescueSim extends TickSimBase {
  private readonly rng: () => number;
  anchors: Array<{ id: number; x: number; y: number }> = [];
  cages: Array<{ id: number; x: number; y: number; gold: boolean; freed: boolean }> = [];
  eels: Array<{ id: number; x: number; y: number; baseY: number }> = [];
  nextId = 1;

  octoX = 200;
  octoY = 240;
  octoVx = 230;
  octoVy = 0;

  attachedId: number | null = null;
  tentacleLen = 140;
  tentacleAng = -0.65;
  tentacleOmega = 0;

  lives = 3;
  invulnMs = 0;
  scrollX = 0;
  freedCount = 0;
  whips = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:eight-armed-reef:grapple`);
    this.anchors.push({ id: this.nextId++, x: 280, y: 105 });
    this.spawnUntil(REEF_W + 450);
    this.latchAnchor(this.anchors[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.anchors.length === 0 || this.anchors[this.anchors.length - 1]!.x < rightEdge) {
      const prev = this.anchors[this.anchors.length - 1]!;
      const nx = prev.x + 215 + this.rng() * 105;
      const ny = 85 + this.rng() * 80;
      this.anchors.push({ id: this.nextId++, x: nx, y: ny });

      this.cages.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.52,
        y: 195 + this.rng() * 155,
        gold: this.rng() < 0.3,
        freed: false,
      });

      if (this.anchors.length > 3 && this.rng() < 0.45) {
        const ey = 250 + this.rng() * 130;
        this.eels.push({ id: this.nextId++, x: nx - 75, y: ey, baseY: ey });
      }
    }
  }

  private latchAnchor(a: { id: number; x: number; y: number }): void {
    this.attachedId = a.id;
    const dx = this.octoX - a.x, dy = this.octoY - a.y;
    this.tentacleLen = Math.max(95, Math.min(235, Math.hypot(dx, dy)));
    this.tentacleAng = Math.atan2(dx, dy);
    const tx = Math.cos(this.tentacleAng), ty = -Math.sin(this.tentacleAng);
    const tangVel = this.octoVx * tx + this.octoVy * ty;
    this.tentacleOmega = Math.max(2.0, tangVel / this.tentacleLen);
    this.whips += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'TENTACLE LOCK!');
  }

  /** a: 0=latchNearestForwardAnchor, 1=releaseWhip */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedId === null) {
      let best: { id: number; x: number; y: number } | null = null;
      let bestD = Infinity;
      for (const anc of this.anchors) {
        if (anc.x < this.octoX - 45) continue;
        const d = Math.hypot(anc.x - this.octoX, anc.y - this.octoY);
        if (d < 340 && d < bestD) { bestD = d; best = anc; }
      }
      if (best) this.latchAnchor(best);
    } else if (a === 1 && this.attachedId !== null) {
      this.attachedId = null;
      const spd = this.tentacleOmega * this.tentacleLen;
      this.octoVx = Math.max(230, Math.cos(this.tentacleAng) * spd * 1.15);
      this.octoVy = Math.min(-165, -Math.sin(this.tentacleAng) * spd * 1.1 - 110);
      this.emit('hit', Math.round(this.octoX), Math.round(this.octoY), 0, 'JET WHIP!');
    }
  }

  private damageOcto(label: string): void {
    if (this.invulnMs > 0) return;
    this.lives -= 1;
    this.invulnMs = 1500;
    this.streak = 1;
    this.emit('bad', Math.round(this.octoX), Math.round(this.octoY), 0, label);
    if (this.lives <= 0) { this.end(); return; }
    this.octoY = 175;
    this.octoVx = 240;
    this.octoVy = 0;
    const ahead = this.anchors.find((a) => a.x >= this.octoX) ?? this.anchors[0];
    if (ahead) {
      this.octoX = ahead.x - 95;
      this.latchAnchor(ahead);
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedId !== null) {
      const anc = this.anchors.find((a) => a.id === this.attachedId);
      if (anc) {
        const gAcc = -(WATER_GRAVITY / this.tentacleLen) * Math.sin(this.tentacleAng);
        this.tentacleOmega += gAcc * dt;
        this.tentacleOmega += 1.45 * dt;
        this.tentacleAng += this.tentacleOmega * dt;
        this.octoX = anc.x + Math.sin(this.tentacleAng) * this.tentacleLen;
        this.octoY = anc.y + Math.cos(this.tentacleAng) * this.tentacleLen;
        const speed = this.tentacleOmega * this.tentacleLen;
        this.octoVx = Math.cos(this.tentacleAng) * speed;
        this.octoVy = -Math.sin(this.tentacleAng) * speed;
      } else {
        this.attachedId = null;
      }
    } else {
      this.octoVy += WATER_GRAVITY * dt;
      this.octoX += this.octoVx * dt;
      this.octoY += this.octoVy * dt;
      if (this.octoY < 45) { this.octoY = 45; this.octoVy = Math.abs(this.octoVy) * 0.4; }
      if (this.octoY > REEF_H - 28) {
        this.damageOcto('TRENCH SPIKES!');
        return;
      }
    }

    const prevScroll = this.scrollX;
    this.scrollX = Math.max(this.scrollX, this.octoX - REEF_W * 0.32);
    this.score += Math.round((this.scrollX - prevScroll) * 0.25);

    this.spawnUntil(this.scrollX + REEF_W + 420);

    for (const c of this.cages) {
      if (!c.freed && Math.hypot(c.x - this.octoX, c.y - this.octoY) < 42) {
        c.freed = true;
        this.freedCount += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (c.gold ? 180 : 100) * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(c.x), Math.round(c.y), pts, c.gold ? `GOLD CAGE +${pts}` : `FREED +${pts}`);
      }
    }

    for (const e of this.eels) {
      e.y = e.baseY + Math.sin(this.elapsedMs * 0.004 + e.id) * (44 + diff * 28);
      if (this.invulnMs <= 0 && Math.hypot(e.x - this.octoX, e.y - this.octoY) < 30) {
        this.damageOcto('MORAY EEL!');
        return;
      }
    }

    this.anchors = this.anchors.filter((a) => a.x > this.scrollX - 180);
    this.cages = this.cages.filter((c) => c.x > this.scrollX - 120);
    this.eels = this.eels.filter((e) => e.x > this.scrollX - 120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedId !== null) {
      if (this.tentacleAng > 0.34 + rng() * 0.16 && this.tentacleOmega > 0) return [1, 0, 0];
      return null;
    }
    if (this.octoVy > -25 || this.octoY > 250) {
      const ahead = this.anchors.find((a) => a.x >= this.octoX - 20 && Math.hypot(a.x - this.octoX, a.y - this.octoY) < 330);
      if (ahead) return [0, 0, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { freedCount: this.freedCount, whips: this.whips, livesLeft: this.lives, bestStreak: this.bestStreak };
  }
}

export const EIGHT_ARMED_REEF_RESCUE = defineTickGame<TickConfigBase, EightArmedReefRescueSim>({
  meta: {
    id: 'eight-armed-reef-rescue',
    name: 'Eight-Armed Reef Rescue',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Underwater Tentacle-Whip Slingshot: grapple barnacle anchors, smash locked Clownfish Cages, and dodge patrolling Moray Eels.',
    instructions: 'Wait until the Octopus swings forward, Tap/Space to Jet-Whip through Fish Cages, then Tap again near the next Barnacle Anchor!',
    controls: 'Click / Tap / Space to whip off or latch Barnacle Anchors.',
    displayOrder: 133,
    width: REEF_W,
    height: REEF_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [49655, 58519, 61706, 68000],
    params: {},
  },
  create: (seed, cfg) => new EightArmedReefRescueSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 100 === 0 ? sim.botNextAction(rng) : null),
});
