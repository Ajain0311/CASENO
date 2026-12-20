import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const SERPENT_W = 960;
export const SERPENT_H = 560;

export class SerpentTempleTrialSim extends TickSimBase {
  private readonly rng: () => number;
  gems: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  idols: Array<{ id: number; x: number; y: number; alive: boolean }> = [];
  segments: Array<{ x: number; y: number }> = [];
  nextId = 1;

  hx = SERPENT_W / 2;
  hy = SERPENT_H / 2;
  angle = 0;
  targetAngle = 0;

  dashMs = 0;
  dashCdMs = 0;
  invulnMs = 0;
  hearts = 3;
  tailLen = 8;

  gemsEaten = 0;
  idolsSmashed = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 600;
  idolCdMs = 1500;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:serpent-temple:glide`);
    for (let i = 0; i < 8; i++) this.segments.push({ x: this.hx - i * 16, y: this.hy });
    for (let i = 0; i < 5; i++) this.spawnGem();
    this.spawnIdol();
  }

  private spawnGem(): void {
    this.gems.push({
      id: this.nextId++,
      x: 75 + this.rng() * (SERPENT_W - 150),
      y: 75 + this.rng() * (SERPENT_H - 150),
      gold: this.rng() < 0.25,
      taken: false,
    });
  }

  private spawnIdol(): void {
    let x = 110 + this.rng() * (SERPENT_W - 220);
    let y = 100 + this.rng() * (SERPENT_H - 200);
    if (Math.hypot(x - this.hx, y - this.hy) < 120) x = this.hx > SERPENT_W / 2 ? 120 : SERPENT_W - 120;
    this.idols.push({ id: this.nextId++, x, y, alive: true });
  }

  /** a: 0=steerToward(x,y), 1=venomDash, 2=turnDeg(0..360) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      if (Math.hypot(x - this.hx, y - this.hy) > 12) this.targetAngle = Math.atan2(y - this.hy, x - this.hx);
    } else if (a === 1 && this.dashCdMs <= 0) {
      this.dashMs = 460;
      this.dashCdMs = 1300;
      this.emit('power', Math.round(this.hx), Math.round(this.hy), 25, 'VENOM DASH!');
    } else if (a === 2) {
      this.targetAngle = (x * Math.PI) / 180;
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.dashMs > 0) this.dashMs = Math.max(0, this.dashMs - ms);
    if (this.dashCdMs > 0) this.dashCdMs = Math.max(0, this.dashCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    let da = this.targetAngle - this.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    this.angle += da * Math.min(1, dt * 8.5);

    const spd = (225 + diff * 95) + (this.dashMs > 0 ? 185 : 0);
    this.hx += Math.cos(this.angle) * spd * dt;
    this.hy += Math.sin(this.angle) * spd * dt;

    // Gentle wall bounce or damage if hard impact
    if (this.hx < 28) { this.hx = 28; this.angle = Math.PI - this.angle; this.targetAngle = this.angle; }
    if (this.hx > SERPENT_W - 28) { this.hx = SERPENT_W - 28; this.angle = Math.PI - this.angle; this.targetAngle = this.angle; }
    if (this.hy < 28) { this.hy = 28; this.angle = -this.angle; this.targetAngle = this.angle; }
    if (this.hy > SERPENT_H - 28) { this.hy = SERPENT_H - 28; this.angle = -this.angle; this.targetAngle = this.angle; }

    this.segments.unshift({ x: this.hx, y: this.hy });
    if (this.segments.length > this.tailLen) this.segments.length = this.tailLen;

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.gems.length < 7) { this.spawnCdMs = 600; this.spawnGem(); }
    this.idolCdMs -= ms;
    if (this.idolCdMs <= 0 && this.idols.length < 6) { this.idolCdMs = Math.max(1500, 3200 - diff * 1400); this.spawnIdol(); }

    for (const g of this.gems) {
      if (Math.hypot(g.x - this.hx, g.y - this.hy) < 34) {
        g.taken = true;
        this.gemsEaten += 1;
        this.tailLen = Math.min(26, this.tailLen + 1);
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (g.gold ? 155 : 85) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(g.x), Math.round(g.y), pts, g.gold ? `LOTUS +${pts}` : `+${pts}`);
      }
    }
    this.gems = this.gems.filter((g) => !g.taken);

    for (const id of this.idols) {
      if (!id.alive) continue;
      if (Math.hypot(id.x - this.hx, id.y - this.hy) < 32) {
        id.alive = false;
        if (this.dashMs > 0) {
          this.idolsSmashed += 1;
          const pts = 140 * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(id.x), Math.round(id.y), pts, `IDOL SHATTER +${pts}`);
        } else if (this.invulnMs <= 0) {
          this.hearts -= 1;
          this.invulnMs = 1400;
          this.streak = 1;
          this.emit('bad', Math.round(this.hx), Math.round(this.hy), 0, 'STONE TRAP!');
          if (this.hearts <= 0) { this.end(); return; }
        }
      }
    }
    this.idols = this.idols.filter((i) => i.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const idol = this.idols.find((i) => Math.hypot(i.x - this.hx, i.y - this.hy) < 95);
    if (idol && this.dashCdMs <= 0) return [1, Math.round(this.hx), Math.round(this.hy)];
    const gem = this.gems[0];
    if (gem && rng() < 0.85) return [0, Math.round(gem.x), Math.round(gem.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { gemsEaten: this.gemsEaten, idolsSmashed: this.idolsSmashed, heartsLeft: this.hearts, bestStreak: this.bestStreak };
  }
}

export const SERPENT_TEMPLE_TRIAL = defineTickGame<TickConfigBase, SerpentTempleTrialSim>({
  meta: {
    id: 'serpent-temple-trial',
    name: 'Serpent Temple Trial',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Kinetic Jade Serpent Glide: steer 360° across temple mosaics, swallow Lotus Gems, and Venom-Dash through Stone Idols.',
    instructions: 'Steer continuously with cursor or A/D! Eat glowing Lotus Gems to grow tail combo & press Click/Space for Venom Dash smashing Stone Idols!',
    controls: 'Pointer or A/D to steer angle; Click/Space for Venom Dash.',
    displayOrder: 140,
    width: SERPENT_W,
    height: SERPENT_H,
    inputBounds: { aMax: 2, xMax: SERPENT_W, yMax: SERPENT_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 65,
    targetScoreByFee: [85329, 86830, 91789, 97760],
    params: {},
  },
  create: (seed, cfg) => new SerpentTempleTrialSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 160 === 0 ? sim.botNextAction(rng) : null),
});
