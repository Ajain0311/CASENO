import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SPRING_W = 960;
export const SPRING_H = 560;
const GRAVITY = 720;

export class SpringRabbitMatchSim extends TickSimBase {
  private readonly rng: () => number;
  rings: Array<{ id: number; x: number; y: number }> = [];
  blooms: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  hornets: Array<{ id: number; x: number; y: number; baseY: number }> = [];
  nextId = 1;

  px = 200;
  py = 230;
  pvx = 240;
  pvy = 0;

  attachedId: number | null = null;
  sashLen = 145;
  sashAng = -0.68;
  sashOmega = 0;

  lives = 3;
  invulnMs = 0;
  scrollX = 0;
  swings = 0;
  bloomsTaken = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:spring-rabbit-match:vine`);
    this.rings.push({ id: this.nextId++, x: 280, y: 95 });
    this.spawnUntil(SPRING_W + 450);
    this.latchRing(this.rings[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.rings.length === 0 || this.rings[this.rings.length - 1]!.x < rightEdge) {
      const prev = this.rings[this.rings.length - 1]!;
      const nx = prev.x + 215 + this.rng() * 105;
      const ny = 80 + this.rng() * 80;
      this.rings.push({ id: this.nextId++, x: nx, y: ny });

      this.blooms.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.52,
        y: 195 + this.rng() * 155,
        gold: this.rng() < 0.3,
        taken: false,
      });

      if (this.rings.length > 3 && this.rng() < 0.45) {
        const hy = 250 + this.rng() * 130;
        this.hornets.push({ id: this.nextId++, x: nx - 75, y: hy, baseY: hy });
      }
    }
  }

  private latchRing(a: { id: number; x: number; y: number }): void {
    this.attachedId = a.id;
    const dx = this.px - a.x, dy = this.py - a.y;
    this.sashLen = Math.max(105, Math.min(200, Math.hypot(dx, dy)));
    this.sashAng = Math.max(-1.05, Math.min(0.3, Math.atan2(dx, dy)));
    const tangVel = this.pvx * Math.cos(this.sashAng) - this.pvy * Math.sin(this.sashAng);
    this.sashOmega = Math.max(2.1, tangVel / this.sashLen);
    this.swings += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'BLOSSOM LOCK!');
  }

  /** a: 0=latchForwardRing, 1=releaseVault */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedId === null) {
      let best: { id: number; x: number; y: number } | null = null, bestD = Infinity;
      for (const r of this.rings) {
        if (r.x < this.px - 45) continue;
        const d = Math.hypot(r.x - this.px, r.y - this.py);
        if (d < 340 && d < bestD) { bestD = d; best = r; }
      }
      if (best) this.latchRing(best);
    } else if (a === 1 && this.attachedId !== null) {
      this.attachedId = null;
      const spd = this.sashOmega * this.sashLen;
      this.pvx = Math.max(230, Math.cos(this.sashAng) * spd * 1.15);
      this.pvy = Math.min(-175, -Math.sin(this.sashAng) * spd * 1.1 - 115);
      this.emit('hit', Math.round(this.px), Math.round(this.py), 0, 'HARE LEAP!');
    }
  }

  private damageHare(label: string): void {
    if (this.invulnMs > 0) return;
    this.lives -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.px), Math.round(this.py), 0, label);
    if (this.lives <= 0) { this.end(); return; }
    this.py = 175; this.pvx = 240; this.pvy = 0;
    const ahead = this.rings.find((a) => a.x >= this.px) ?? this.rings[0];
    if (ahead) { this.px = ahead.x - 95; this.latchRing(ahead); }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedId !== null) {
      const anc = this.rings.find((a) => a.id === this.attachedId);
      if (anc) {
        this.sashOmega += (-(GRAVITY / this.sashLen) * Math.sin(this.sashAng) + 1.55) * dt;
        this.sashAng += this.sashOmega * dt;
        this.px = anc.x + Math.sin(this.sashAng) * this.sashLen;
        this.py = anc.y + Math.cos(this.sashAng) * this.sashLen;
        const speed = this.sashOmega * this.sashLen;
        this.pvx = Math.cos(this.sashAng) * speed;
        this.pvy = -Math.sin(this.sashAng) * speed;
      } else this.attachedId = null;
    } else {
      this.pvy += GRAVITY * dt;
      this.px += this.pvx * dt; this.py += this.pvy * dt;
      if (this.py < 45) { this.py = 45; this.pvy = Math.abs(this.pvy) * 0.4; }
      if (this.py > SPRING_H - 28) { this.damageHare('BRAMBLE PIT!'); return; }
    }

    const prevScroll = this.scrollX;
    this.scrollX = Math.max(this.scrollX, this.px - SPRING_W * 0.32);
    this.score += Math.round((this.scrollX - prevScroll) * 0.25);
    this.spawnUntil(this.scrollX + SPRING_W + 420);

    for (const b of this.blooms) {
      if (!b.taken && Math.hypot(b.x - this.px, b.y - this.py) < 42) {
        b.taken = true; this.bloomsTaken += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (b.gold ? 180 : 100) * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(b.x), Math.round(b.y), pts, b.gold ? `CARROT +${pts}` : `BLOOM +${pts}`);
      }
    }
    for (const h of this.hornets) {
      h.y = h.baseY + Math.sin(this.elapsedMs * 0.004 + h.id) * (44 + diff * 28);
      if (this.invulnMs <= 0 && Math.hypot(h.x - this.px, h.y - this.py) < 30) {
        this.damageHare('MEADOW HORNET!'); return;
      }
    }
    this.rings = this.rings.filter((a) => a.x > this.scrollX - 180);
    this.blooms = this.blooms.filter((r) => r.x > this.scrollX - 120);
    this.hornets = this.hornets.filter((s) => s.x > this.scrollX - 120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedId !== null) {
      if (this.sashAng > 0.35 + rng() * 0.16 && this.sashOmega > 0) return [1, 0, 0];
      return null;
    }
    if (this.pvy > -25 || this.py > 250) {
      const ahead = this.rings.find((a) => a.x >= this.px - 20 && Math.hypot(a.x - this.px, a.y - this.py) < 330);
      if (ahead) return [0, 0, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { bloomsTaken: this.bloomsTaken, swings: this.swings, livesLeft: this.lives, bestStreak: this.bestStreak };
  }
}

export const SPRING_RABBIT_MATCH = defineTickGame<TickConfigBase, SpringRabbitMatchSim>({
  meta: {
    id: 'spring-rabbit-match',
    name: 'Spring Rabbit Match',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Meadow Blossom Ribbon Swing: pendulum-vault through Golden Carrots & Bouquets above Bramble Spikes & Hornets.',
    instructions: 'Time the swing arc, Tap/Space to Vault cleanly into hovering Blooms, then Tap again near forward Meadow Rings!',
    controls: 'Click / Tap / Space to swing-vault or grapple next Meadow Ring.',
    displayOrder: 163,
    width: SPRING_W,
    height: SPRING_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [26044, 31201, 34974, 39667],
    params: {},
  },
  create: (seed, cfg) => new SpringRabbitMatchSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 100 === 0 ? sim.botNextAction(rng) : null),
});
