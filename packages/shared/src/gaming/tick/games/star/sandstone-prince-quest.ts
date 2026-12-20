import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SAND_W = 960;
export const SAND_H = 560;
const GRAVITY = 720;

export class SandstonePrinceQuestSim extends TickSimBase {
  private readonly rng: () => number;
  anchors: Array<{ id: number; x: number; y: number }> = [];
  rubies: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  scorpions: Array<{ id: number; x: number; y: number; baseY: number }> = [];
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
  rubiesTaken = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:sandstone-prince:sash`);
    this.anchors.push({ id: this.nextId++, x: 280, y: 95 });
    this.spawnUntil(SAND_W + 450);
    this.latchAnchor(this.anchors[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.anchors.length === 0 || this.anchors[this.anchors.length - 1]!.x < rightEdge) {
      const prev = this.anchors[this.anchors.length - 1]!;
      const nx = prev.x + 215 + this.rng() * 105;
      const ny = 80 + this.rng() * 80;
      this.anchors.push({ id: this.nextId++, x: nx, y: ny });

      this.rubies.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.52,
        y: 195 + this.rng() * 155,
        gold: this.rng() < 0.3,
        taken: false,
      });

      if (this.anchors.length > 3 && this.rng() < 0.45) {
        const sy = 250 + this.rng() * 130;
        this.scorpions.push({ id: this.nextId++, x: nx - 75, y: sy, baseY: sy });
      }
    }
  }

  private latchAnchor(a: { id: number; x: number; y: number }): void {
    this.attachedId = a.id;
    const dx = this.px - a.x, dy = this.py - a.y;
    this.sashLen = Math.max(95, Math.min(235, Math.hypot(dx, dy)));
    this.sashAng = Math.atan2(dx, dy);
    const tx = Math.cos(this.sashAng), ty = -Math.sin(this.sashAng);
    const tangVel = this.pvx * tx + this.pvy * ty;
    this.sashOmega = Math.max(2.1, tangVel / this.sashLen);
    this.swings += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'SASH LOCK!');
  }

  /** a: 0=latchForwardRing, 1=releaseSash */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedId === null) {
      let best: { id: number; x: number; y: number } | null = null, bestD = Infinity;
      for (const anc of this.anchors) {
        if (anc.x < this.px - 45) continue;
        const d = Math.hypot(anc.x - this.px, anc.y - this.py);
        if (d < 340 && d < bestD) { bestD = d; best = anc; }
      }
      if (best) this.latchAnchor(best);
    } else if (a === 1 && this.attachedId !== null) {
      this.attachedId = null;
      const spd = this.sashOmega * this.sashLen;
      this.pvx = Math.max(230, Math.cos(this.sashAng) * spd * 1.15);
      this.pvy = Math.min(-175, -Math.sin(this.sashAng) * spd * 1.1 - 115);
      this.emit('hit', Math.round(this.px), Math.round(this.py), 0, 'VAULT!');
    }
  }

  private damagePrince(label: string): void {
    if (this.invulnMs > 0) return;
    this.lives -= 1;
    this.invulnMs = 1500;
    this.streak = 1;
    this.emit('bad', Math.round(this.px), Math.round(this.py), 0, label);
    if (this.lives <= 0) { this.end(); return; }
    this.py = 175; this.pvx = 240; this.pvy = 0;
    const ahead = this.anchors.find((a) => a.x >= this.px) ?? this.anchors[0];
    if (ahead) { this.px = ahead.x - 95; this.latchAnchor(ahead); }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedId !== null) {
      const anc = this.anchors.find((a) => a.id === this.attachedId);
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
      this.px += this.pvx * dt;
      this.py += this.pvy * dt;
      if (this.py < 45) { this.py = 45; this.pvy = Math.abs(this.pvy) * 0.4; }
      if (this.py > SAND_H - 28) { this.damagePrince('SPIKE PIT!'); return; }
    }

    const prevScroll = this.scrollX;
    this.scrollX = Math.max(this.scrollX, this.px - SAND_W * 0.32);
    this.score += Math.round((this.scrollX - prevScroll) * 0.25);
    this.spawnUntil(this.scrollX + SAND_W + 420);

    for (const r of this.rubies) {
      if (!r.taken && Math.hypot(r.x - this.px, r.y - this.py) < 42) {
        r.taken = true; this.rubiesTaken += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (r.gold ? 180 : 100) * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(r.x), Math.round(r.y), pts, r.gold ? `CROWN CHEST +${pts}` : `RUBY +${pts}`);
      }
    }
    for (const s of this.scorpions) {
      s.y = s.baseY + Math.sin(this.elapsedMs * 0.004 + s.id) * (44 + diff * 28);
      if (this.invulnMs <= 0 && Math.hypot(s.x - this.px, s.y - this.py) < 30) {
        this.damagePrince('SCORPION!'); return;
      }
    }
    this.anchors = this.anchors.filter((a) => a.x > this.scrollX - 180);
    this.rubies = this.rubies.filter((r) => r.x > this.scrollX - 120);
    this.scorpions = this.scorpions.filter((s) => s.x > this.scrollX - 120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedId !== null) {
      if (this.sashAng > 0.35 + rng() * 0.16 && this.sashOmega > 0) return [1, 0, 0];
      return null;
    }
    if (this.pvy > -25 || this.py > 250) {
      const ahead = this.anchors.find((a) => a.x >= this.px - 20 && Math.hypot(a.x - this.px, a.y - this.py) < 330);
      if (ahead) return [0, 0, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { rubiesTaken: this.rubiesTaken, swings: this.swings, livesLeft: this.lives, bestStreak: this.bestStreak };
  }
}

export const SANDSTONE_PRINCE_QUEST = defineTickGame<TickConfigBase, SandstonePrinceQuestSim>({
  meta: {
    id: 'sandstone-prince-quest',
    name: 'Sandstone Prince Quest',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Silk Grapple Sash Swing: pendulum-vault through Palace Rubies and Crown Chests while clearing Spikes & Scorpions.',
    instructions: 'Time the swing arc, Tap/Space to Vault high into hovering Palace Rubies, then Tap again near forward Sandstone Rings!',
    controls: 'Click / Tap / Space to swing-vault or grapple next Courtyard Ring.',
    displayOrder: 143,
    width: SAND_W,
    height: SAND_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [50502, 60948, 62689, 69736],
    params: {},
  },
  create: (seed, cfg) => new SandstonePrinceQuestSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 100 === 0 ? sim.botNextAction(rng) : null),
});
