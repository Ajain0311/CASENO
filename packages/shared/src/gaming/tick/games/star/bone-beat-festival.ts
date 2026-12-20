import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const BBF_W = 960;
export const BBF_H = 560;
const GRAVITY = 720;

export class BoneBeatFestivalSim extends TickSimBase {
  private readonly rng: () => number;
  candles: Array<{ id: number; x: number; y: number }> = [];
  skulls: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  drones: Array<{ id: number; x: number; y: number; baseY: number }> = [];
  nextId = 1;

  px = 200;
  py = 230;
  pvx = 240;
  pvy = 0;

  attachedId: number | null = null;
  ribbonLen = 145;
  ribbonAng = -0.68;
  ribbonOmega = 0;

  flames = 3;
  invulnMs = 0;
  scrollX = 0;
  swings = 0;
  skullsTaken = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:bone-beat-festival:fiesta`);
    this.candles.push({ id: this.nextId++, x: 280, y: 95 });
    this.spawnUntil(BBF_W + 450);
    this.latchCandle(this.candles[0]!);
  }

  private spawnUntil(rightEdge: number): void {
    while (this.candles.length === 0 || this.candles[this.candles.length - 1]!.x < rightEdge) {
      const prev = this.candles[this.candles.length - 1]!;
      const nx = prev.x + 215 + this.rng() * 105;
      const ny = 80 + this.rng() * 80;
      this.candles.push({ id: this.nextId++, x: nx, y: ny });

      this.skulls.push({
        id: this.nextId++,
        x: prev.x + (nx - prev.x) * 0.52,
        y: 195 + this.rng() * 155,
        gold: this.rng() < 0.3,
        taken: false,
      });

      if (this.candles.length > 3 && this.rng() < 0.45) {
        const hy = 250 + this.rng() * 130;
        this.drones.push({ id: this.nextId++, x: nx - 75, y: hy, baseY: hy });
      }
    }
  }

  private latchCandle(a: { id: number; x: number; y: number }): void {
    this.attachedId = a.id;
    const dx = this.px - a.x, dy = this.py - a.y;
    this.ribbonLen = Math.max(105, Math.min(200, Math.hypot(dx, dy)));
    this.ribbonAng = Math.max(-1.05, Math.min(0.3, Math.atan2(dx, dy)));
    const tangVel = this.pvx * Math.cos(this.ribbonAng) - this.pvy * Math.sin(this.ribbonAng);
    this.ribbonOmega = Math.max(2.1, tangVel / this.ribbonLen);
    this.swings += 1;
    this.emit('good', Math.round(a.x), Math.round(a.y), 15, 'MARIGOLD LOCK!');
  }

  /** a: 0=latchForwardCandle, 1=releaseVault */
  input(a: number, _x: number, _y: number): void {
    if (this.over) return;
    if (a === 0 && this.attachedId === null) {
      let best: { id: number; x: number; y: number } | null = null, bestD = Infinity;
      for (const r of this.candles) {
        if (r.x < this.px - 45) continue;
        const d = Math.hypot(r.x - this.px, r.y - this.py);
        if (d < 340 && d < bestD) { bestD = d; best = r; }
      }
      if (best) this.latchCandle(best);
    } else if (a === 1 && this.attachedId !== null) {
      this.attachedId = null;
      const spd = this.ribbonOmega * this.ribbonLen;
      this.pvx = Math.max(230, Math.cos(this.ribbonAng) * spd * 1.15);
      this.pvy = Math.min(-175, -Math.sin(this.ribbonAng) * spd * 1.1 - 115);
      this.emit('hit', Math.round(this.px), Math.round(this.py), 0, 'FIESTA VAULT!');
    }
  }

  private damageFlame(label: string): void {
    if (this.invulnMs > 0) return;
    this.flames -= 1; this.invulnMs = 1500; this.streak = 1;
    this.emit('bad', Math.round(this.px), Math.round(this.py), 0, label);
    if (this.flames <= 0) { this.end(); return; }
    this.py = 175; this.pvx = 240; this.pvy = 0;
    const ahead = this.candles.find((a) => a.x >= this.px) ?? this.candles[0];
    if (ahead) { this.px = ahead.x - 95; this.latchCandle(ahead); }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    if (this.attachedId !== null) {
      const anc = this.candles.find((a) => a.id === this.attachedId);
      if (anc) {
        this.ribbonOmega += (-(GRAVITY / this.ribbonLen) * Math.sin(this.ribbonAng) + 1.55) * dt;
        this.ribbonAng += this.ribbonOmega * dt;
        this.px = anc.x + Math.sin(this.ribbonAng) * this.ribbonLen;
        this.py = anc.y + Math.cos(this.ribbonAng) * this.ribbonLen;
        const speed = this.ribbonOmega * this.ribbonLen;
        this.pvx = Math.cos(this.ribbonAng) * speed;
        this.pvy = -Math.sin(this.ribbonAng) * speed;
      } else this.attachedId = null;
    } else {
      this.pvy += GRAVITY * dt;
      this.px += this.pvx * dt; this.py += this.pvy * dt;
      if (this.py < 45) { this.py = 45; this.pvy = Math.abs(this.pvy) * 0.4; }
      if (this.py > BBF_H - 28) { this.damageFlame('BONE SPIKES!'); return; }
    }

    const prevScroll = this.scrollX;
    this.scrollX = Math.max(this.scrollX, this.px - BBF_W * 0.32);
    this.score += Math.round((this.scrollX - prevScroll) * 0.25);
    this.spawnUntil(this.scrollX + BBF_W + 420);

    for (const s of this.skulls) {
      if (!s.taken && Math.hypot(s.x - this.px, s.y - this.py) < 42) {
        s.taken = true; this.skullsTaken += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (s.gold ? 180 : 100) * this.streak;
        this.score += pts;
        this.emit('clear', Math.round(s.x), Math.round(s.y), pts, s.gold ? `GOLD SKULL +${pts}` : `SKULL +${pts}`);
      }
    }
    for (const h of this.drones) {
      h.y = h.baseY + Math.sin(this.elapsedMs * 0.004 + h.id) * (44 + diff * 28);
      if (this.invulnMs <= 0 && Math.hypot(h.x - this.px, h.y - this.py) < 30) {
        this.damageFlame('CALAVERA DRONE!'); return;
      }
    }
    this.candles = this.candles.filter((a) => a.x > this.scrollX - 180);
    this.skulls = this.skulls.filter((r) => r.x > this.scrollX - 120);
    this.drones = this.drones.filter((s) => s.x > this.scrollX - 120);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.attachedId !== null) {
      if (this.ribbonAng > 0.35 + rng() * 0.16 && this.ribbonOmega > 0) return [1, 0, 0];
      return null;
    }
    if (this.pvy > -25 || this.py > 250) {
      const ahead = this.candles.find((a) => a.x >= this.px - 20 && Math.hypot(a.x - this.px, a.y - this.py) < 330);
      if (ahead) return [0, 0, 0];
    }
    return null;
  }

  summary(): Record<string, unknown> {
    return { skullsTaken: this.skullsTaken, swings: this.swings, flamesLeft: this.flames, bestStreak: this.bestStreak };
  }
}

export const BONE_BEAT_FESTIVAL = defineTickGame<TickConfigBase, BoneBeatFestivalSim>({
  meta: {
    id: 'bone-beat-festival',
    name: 'Bone Beat Festival',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Moonlit Marigold Ribbon Grapple: vault across Candle Rings snagging Sugar Skulls above Bone Spikes.',
    instructions: 'Time your upward arc, Tap/Space to Vault cleanly through Sugar Skulls, then Tap near forward Candle Rings!',
    controls: 'Click / Tap / Space to swing-vault or grapple next Candle Ring.',
    displayOrder: 137,
    width: BBF_W,
    height: BBF_H,
    inputBounds: { aMax: 1, xMax: 0, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [27177, 29385, 31646, 37308],
    params: {},
  },
  create: (seed, cfg) => new BoneBeatFestivalSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 100 === 0 ? sim.botNextAction(rng) : null),
});
