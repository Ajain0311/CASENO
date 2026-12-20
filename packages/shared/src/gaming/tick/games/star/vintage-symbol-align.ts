import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const VSA_W = 960;
export const VSA_H = 560;
const GRAVITY = 720;

export class VintageSymbolAlignSim extends TickSimBase {
  private readonly rng: () => number;
  cogs: Array<{ id: number; x: number; y: number }> = [];
  bells: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  pendules: Array<{ id: number; x: number; y: number; baseY: number }> = [];
  nextId = 1;

  px = 200;
  py = 230;
  pvx = 240;
  pvy = 0;

  attachedId: number | null = null;
  cableLen = 145;
  cableAng = -0.68;
  cableOmega = 0;

  springs = 3;
  invulnMs = 0;
  scrollX = 0;
  swings = 0;
  bellsTaken = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:vintage-symbol-align:clock`);
    this.cogs.push({ id: this.nextId++, x: 280, y: 95 });
    this.spawnUntil(VSA_W + 450);
    this.latchCog(this.cogs[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.cogs.length === 0 || this.cogs[this.cogs.length - 1]!.x < rightEdge) {
      const prev = this.cogs[this.cogs.length - 1]!;
      const nx = prev.x + 215 + this.rng() * 105;
      const ny = 80 + this.rng() * 80;
      this.cogs.push({ id: this.nextId++, x: nx, y: ny });

      this.bells.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.52,
        y: 195 + this.rng() * 155,
        gold: this.rng() < 0.3,
        taken: false,
      });

      if (this.cogs.length > 3 && this.rng() < 0.45) {
        const hy = 250 + this.rng() * 130;
        this.pendules.push({ id: this.nextId++, x: nx - 75, y: hy, baseY: hy });
      }
    }
  }

  private latchCog(a: { id: number; x: number; y: number }): void {
    this.attachedId = a.id;
    const dx = this.px - a.x, dy = this.py - a.y;
    this.cableLen = Math.max(105, Math.min(200, Math.hypot(dx, dy)));
    this.cableAng = Math.max(-1.05, Math.min(0.3, Math.atan2(dx, dy)));
    const tangVel = this.pvx * Math.cos(this.cableAng) - this.pvy * Math.sin(this.cableAng);
    this.cableOmega = Math.max(2.1, tangVel / this.cableLen);
    this.swings += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'COG LOCK!');
  }

  /** a: 0=latchForwardCog, 1=releaseVault */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedId === null) {
      let best: { id: number; x: number; y: number } | null = null, bestD = Infinity;
      for (const r of this.cogs) {
        if (r.x < this.px - 45) continue;
        const d = Math.hypot(r.x - this.px, r.y - this.py);
        if (d < 340 && d < bestD) { bestD = d; best = r; }
      }
      if (best) this.latchCog(best);
    } else if (a === 1 && this.attachedId !== null) {
      this.attachedId = null;
      const spd = this.cableOmega * this.cableLen;
      this.pvx = Math.max(230, Math.cos(this.cableAng) * spd * 1.15);
      this.pvy = Math.min(-175, -Math.sin(this.cableAng) * spd * 1.1 - 115);
      this.emit('hit', Math.round(this.px), Math.round(this.py), 0, 'TOWER VAULT!');
    }
  }

  private damageSpring(label: string): void {
    if (this.invulnMs > 0) return;
    this.springs -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.px), Math.round(this.py), 0, label);
    if (this.springs <= 0) { this.end(); return; }
    this.py = 175; this.pvx = 240; this.pvy = 0;
    const ahead = this.cogs.find((a) => a.x >= this.px) ?? this.cogs[0];
    if (ahead) { this.px = ahead.x - 95; this.latchCog(ahead); }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedId !== null) {
      const anc = this.cogs.find((a) => a.id === this.attachedId);
      if (anc) {
        this.cableOmega += (-(GRAVITY / this.cableLen) * Math.sin(this.cableAng) + 1.55) * dt;
        this.cableAng += this.cableOmega * dt;
        this.px = anc.x + Math.sin(this.cableAng) * this.cableLen;
        this.py = anc.y + Math.cos(this.cableAng) * this.cableLen;
        const speed = this.cableOmega * this.cableLen;
        this.pvx = Math.cos(this.cableAng) * speed;
        this.pvy = -Math.sin(this.cableAng) * speed;
      } else this.attachedId = null;
    } else {
      this.pvy += GRAVITY * dt;
      this.px += this.pvx * dt; this.py += this.pvy * dt;
      if (this.py < 45) { this.py = 45; this.pvy = Math.abs(this.pvy) * 0.4; }
      if (this.py > VSA_H - 28) { this.damageSpring('STEAM VENT!'); return; }
    }

    const prevScroll = this.scrollX;
    this.scrollX = Math.max(this.scrollX, this.px - VSA_W * 0.32);
    this.score += Math.round((this.scrollX - prevScroll) * 0.25);
    this.spawnUntil(this.scrollX + VSA_W + 420);

    for (const b of this.bells) {
      if (!b.taken && Math.hypot(b.x - this.px, b.y - this.py) < 42) {
        b.taken = true; this.bellsTaken += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (b.gold ? 180 : 100) * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(b.x), Math.round(b.y), pts, b.gold ? `CHRONO +${pts}` : `BELL +${pts}`);
      }
    }
    for (const h of this.pendules) {
      h.y = h.baseY + Math.sin(this.elapsedMs * 0.004 + h.id) * (44 + diff * 28);
      if (this.invulnMs <= 0 && Math.hypot(h.x - this.px, h.y - this.py) < 30) {
        this.damageSpring('STEAM SAW!'); return;
      }
    }
    this.cogs = this.cogs.filter((a) => a.x > this.scrollX - 180);
    this.bells = this.bells.filter((r) => r.x > this.scrollX - 120);
    this.pendules = this.pendules.filter((s) => s.x > this.scrollX - 120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedId !== null) {
      if (this.cableAng > 0.35 + rng() * 0.16 && this.cableOmega > 0) return [1, 0, 0];
      return null;
    }
    if (this.pvy > -25 || this.py > 250) {
      const ahead = this.cogs.find((a) => a.x >= this.px - 20 && Math.hypot(a.x - this.px, a.y - this.py) < 330);
      if (ahead) return [0, 0, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { bellsTaken: this.bellsTaken, swings: this.swings, springsLeft: this.springs, bestStreak: this.bestStreak };
  }
}

export const VINTAGE_SYMBOL_ALIGN = defineTickGame<TickConfigBase, VintageSymbolAlignSim>({
  meta: {
    id: 'vintage-symbol-align',
    name: 'Vintage Symbol Align',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Clockwork Pendulum Vault: swing across Brass Cogs gathering Antique Bells & Chronometers above Steam Saws.',
    instructions: 'Time the upward arc, Tap/Space to Vault cleanly into hovering Bells, then Tap again near forward Clock Cogs!',
    controls: 'Click / Tap / Space to release vault or grapple next Clock Cog.',
    displayOrder: 160,
    width: VSA_W,
    height: VSA_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [26226, 28591, 32632, 37808],
    params: {},
  },
  create: (seed, cfg) => new VintageSymbolAlignSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 100 === 0 ? sim.botNextAction(rng) : null),
});
