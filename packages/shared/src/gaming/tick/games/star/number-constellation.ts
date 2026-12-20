import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const CONSTELL_W = 960;
export const CONSTELL_H = 560;

export class NumberConstellationSim extends TickSimBase {
  private readonly rng: () => number;
  stars: Array<{ id: number; x: number; y: number; gold: boolean; taken: boolean }> = [];
  meteors: Array<{ id: number; x: number; y: number; vx: number; vy: number; alive: boolean }> = [];
  trailPts: Array<{ x: number; y: number }> = [];
  nextId = 1;

  px = CONSTELL_W / 2;
  py = CONSTELL_H / 2;
  dirX = 0;
  dirY = 0;
  pulsarCdMs = 0;
  pulsarFxMs = 0;
  invulnMs = 0;
  shields = 3;

  triangles = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 600;
  meteorCdMs = 1400;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:number-constellation:weaver`);
    for (let i = 0; i < 6; i++) this.spawnStar();
    this.spawnMeteor();
  }

  private spawnStar(): void {
    this.stars.push({
      id: this.nextId++,
      x: 80 + this.rng() * (CONSTELL_W - 160),
      y: 75 + this.rng() * (CONSTELL_H - 150),
      gold: this.rng() < 0.28,
      taken: false,
    });
  }

  private spawnMeteor(): void {
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? CONSTELL_W + 24 : 80 + this.rng() * (CONSTELL_W - 160);
    const y = side === 2 ? -24 : side === 3 ? CONSTELL_H + 24 : 80 + this.rng() * (CONSTELL_H - 160);
    const ang = Math.atan2(CONSTELL_H / 2 - y + (this.rng() - 0.5) * 200, CONSTELL_W / 2 - x + (this.rng() - 0.5) * 200);
    const spd = 125 + this.rng() * 65;
    this.meteors.push({ id: this.nextId++, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, alive: true });
  }

  /** a: 0=steerTarget(x,y), 1=pulsarBlast, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.pulsarCdMs <= 0) {
      this.pulsarCdMs = 1500;
      this.pulsarFxMs = 340;
      let cleared = 0;
      for (const m of this.meteors) {
        if (m.alive && Math.hypot(m.x - this.px, m.y - this.py) < 210) {
          m.alive = false;
          cleared += 1;
          this.score += 75 * this.streak;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), cleared * 35, cleared > 0 ? `PULSAR WIPE x${cleared}!` : 'PULSAR WAVE!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.pulsarCdMs > 0) this.pulsarCdMs = Math.max(0, this.pulsarCdMs - ms);
    if (this.pulsarFxMs > 0) this.pulsarFxMs = Math.max(0, this.pulsarFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(CONSTELL_W - 36, this.px + this.dirX * 290 * dt));
    this.py = Math.max(36, Math.min(CONSTELL_H - 36, this.py + this.dirY * 290 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.stars.length < 7) {
      this.spawnCdMs = 600;
      this.spawnStar();
    }
    this.meteorCdMs -= ms;
    if (this.meteorCdMs <= 0 && this.meteors.length < 7) {
      this.meteorCdMs = Math.max(850, 1950 - diff * 900);
      this.spawnMeteor();
    }

    for (const s of this.stars) {
      if (Math.hypot(s.x - this.px, s.y - this.py) < 38) {
        s.taken = true;
        this.trailPts.push({ x: s.x, y: s.y });
        if (this.trailPts.length >= 3) {
          this.trailPts = [];
          this.triangles += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (s.gold ? 260 : 185) * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(s.x), Math.round(s.y), pts, `CONSTELLATION! +${pts}`);
        } else {
          const pts = (s.gold ? 95 : 55) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(s.x), Math.round(s.y), pts, `+${pts}`);
        }
      }
    }
    this.stars = this.stars.filter((s) => !s.taken);

    for (const m of this.meteors) {
      if (!m.alive) continue;
      m.x += m.vx * (1 + diff * 0.45) * dt;
      m.y += m.vy * (1 + diff * 0.45) * dt;
      if (m.x < -40 || m.x > CONSTELL_W + 40 || m.y < -40 || m.y > CONSTELL_H + 40) {
        m.alive = false;
        continue;
      }
      if (this.invulnMs <= 0 && Math.hypot(m.x - this.px, m.y - this.py) < 30) {
        this.shields -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        m.alive = false;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'METEOR IMPACT!');
        if (this.shields <= 0) { this.end(); return; }
      }
    }
    this.meteors = this.meteors.filter((m) => m.alive);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const danger = this.meteors.find((m) => Math.hypot(m.x - this.px, m.y - this.py) < 130);
    if (danger && this.pulsarCdMs <= 0) return [1, Math.round(this.px), Math.round(this.py)];
    const target = this.stars[0];
    if (target && rng() < 0.85) return [0, Math.round(target.x), Math.round(target.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { triangles: this.triangles, shieldsLeft: this.shields, bestStreak: this.bestStreak };
  }
}

export const NUMBER_CONSTELLATION = defineTickGame<TickConfigBase, NumberConstellationSim>({
  meta: {
    id: 'number-constellation',
    name: 'Number Constellation',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Cosmic Tether Starweaver: weave 3-Star Constellation Triangles in flight to ignite Supernovas and shatter drifting Meteoroids.',
    instructions: 'Fly across 3 Stars cleanly to complete each Constellation Triangle Supernova—Click/Space triggers Pulsar Meteor Wipe!',
    controls: 'WASD/Arrows or pointer drag to steer; Click/Space for Pulsar Blast.',
    displayOrder: 144,
    width: CONSTELL_W,
    height: CONSTELL_H,
    inputBounds: { aMax: 2, xMax: CONSTELL_W, yMax: CONSTELL_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 71,
    targetScoreByFee: [81213, 90099, 92429, 98733],
    params: {},
  },
  create: (seed, cfg) => new NumberConstellationSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
