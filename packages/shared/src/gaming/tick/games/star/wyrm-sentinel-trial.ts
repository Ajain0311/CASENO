import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WYRM_W = 960;
export const WYRM_H = 560;
export const ALTAR_X = WYRM_W / 2;
export const ALTAR_Y = WYRM_H / 2;

export class WyrmSentinelTrialSim extends TickSimBase {
  private readonly rng: () => number;
  foes: Array<{ id: number; kind: 'imp' | 'wyvern'; x: number; y: number; hp: number; maxHp: number; radius: number }> = [];
  flames: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  scales: Array<{ id: number; x: number; y: number; ttlMs: number }> = [];
  nextId = 1;

  dx = ALTAR_X;
  dy = ALTAR_Y - 100;
  dirX = 0;
  dirY = 0;
  aimX = ALTAR_X + 120;
  aimY = ALTAR_Y;
  hasAim = false;

  gems = 3;
  flameLv = 1;
  roarCdMs = 0;
  roarFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 650;

  slain = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:wyrm-sentinel:altar`);
    this.spawnFoe('imp');
    this.spawnFoe('imp');
  }

  private spawnFoe(force?: 'imp' | 'wyvern'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const ang = this.rng() * Math.PI * 2;
    const x = ALTAR_X + Math.cos(ang) * 510;
    const y = ALTAR_Y + Math.sin(ang) * 510;
    const kind = force ?? (diff > 0.3 && this.rng() < 0.22 ? 'wyvern' : 'imp');
    const hp = kind === 'wyvern' ? 5 : 2;
    this.foes.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'wyvern' ? 24 : 16 });
  }

  /** a: 0=flyTarget, 1=aim, 2=roarSweep, 3=flyVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.dx, dy = y - this.dy, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x;
      this.aimY = y;
      this.hasAim = true;
    } else if (a === 2) {
      if (this.roarCdMs <= 0) {
        this.roarCdMs = 2600;
        this.roarFxMs = 360;
        for (const f of this.foes) {
          if (Math.hypot(f.x - this.dx, f.y - this.dy) < 230) f.hp -= 4;
        }
        this.emit('clear', Math.round(this.dx), Math.round(this.dy), 40, 'DRAGON ROAR!');
      }
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.roarCdMs > 0) this.roarCdMs = Math.max(0, this.roarCdMs - ms);
    if (this.roarFxMs > 0) this.roarFxMs = Math.max(0, this.roarFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.dx = Math.max(36, Math.min(WYRM_W - 36, this.dx + this.dirX * 260 * dt));
    this.dy = Math.max(36, Math.min(WYRM_H - 36, this.dy + this.dirY * 260 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.foes.length < 22) {
      this.spawnCdMs = Math.max(380, 920 - diff * 480);
      this.spawnFoe();
    }

    let aimAngle = Math.atan2(this.aimY - this.dy, this.aimX - this.dx);
    if (!this.hasAim && this.foes.length > 0) {
      let best = this.foes[0]!, bestD = Infinity;
      for (const f of this.foes) {
        const d = Math.hypot(f.x - this.dx, f.y - this.dy);
        if (d < bestD) { bestD = d; best = f; }
      }
      aimAngle = Math.atan2(best.y - this.dy, best.x - this.dx);
    }

    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 190;
      const spread = this.flameLv === 1 ? [0] : this.flameLv === 2 ? [-0.14, 0.14] : [-0.24, 0, 0.24];
      for (const off of spread) {
        const a = aimAngle + off;
        this.flames.push({
          id: this.nextId++,
          x: this.dx + Math.cos(a) * 18,
          y: this.dy + Math.sin(a) * 18,
          vx: Math.cos(a) * 580,
          vy: Math.sin(a) * 580,
          lifeMs: 1200,
        });
      }
    }

    for (const fl of this.flames) {
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      fl.lifeMs -= ms;
    }

    for (const f of this.foes) {
      for (const fl of this.flames) {
        if (fl.lifeMs <= 0) continue;
        if (Math.hypot(fl.x - f.x, fl.y - f.y) < f.radius + 10) {
          fl.lifeMs = 0;
          f.hp -= 1;
          if (f.hp <= 0) break;
        }
      }
      if (f.hp <= 0) {
        this.slain += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (f.kind === 'wyvern' ? 120 : 45) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(f.x), Math.round(f.y), pts, `+${pts}`);
        if (this.slain % 7 === 0) this.scales.push({ id: this.nextId++, x: f.x, y: f.y, ttlMs: 8000 });
        continue;
      }

      const gx = ALTAR_X - f.x, gy = ALTAR_Y - f.y, dist = Math.max(1, Math.hypot(gx, gy));
      const spd = (f.kind === 'wyvern' ? 74 : 112) + diff * 40;
      f.x += (gx / dist) * spd * dt;
      f.y += (gy / dist) * spd * dt;

      if (dist < f.radius + 36 || Math.hypot(f.x - this.dx, f.y - this.dy) < f.radius + 18) {
        f.hp = 0;
        if (this.invulnMs <= 0) {
          this.gems -= 1;
          this.invulnMs = 1200;
          this.streak = 1;
          this.emit('bad', ALTAR_X, ALTAR_Y, 0, 'ALTAR HIT!');
          if (this.gems <= 0) this.end();
        }
      }
    }

    for (const s of this.scales) {
      s.ttlMs -= ms;
      if (Math.hypot(s.x - this.dx, s.y - this.dy) < 32) {
        s.ttlMs = 0;
        this.flameLv = Math.min(3, this.flameLv + 1);
        this.score += 130;
        this.emit('power', Math.round(s.x), Math.round(s.y), 130, `DRAGONFIRE LV${this.flameLv}`);
      }
    }

    this.foes = this.foes.filter((f) => f.hp > 0);
    this.flames = this.flames.filter((fl) => fl.lifeMs > 0 && fl.x > -20 && fl.x < WYRM_W + 20 && fl.y > -20 && fl.y < WYRM_H + 20);
    this.scales = this.scales.filter((s) => s.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.roarCdMs <= 0 && this.foes.filter((f) => Math.hypot(f.x - this.dx, f.y - this.dy) < 200).length >= 3) {
      return [2, Math.round(this.dx), Math.round(this.dy)];
    }
    const sc = this.scales[0];
    if (sc) return [0, Math.round(sc.x), Math.round(sc.y)];
    const ang = (this.elapsedMs * 0.0024) + (rng() - 0.5) * 0.3;
    return [0, Math.round(ALTAR_X + Math.cos(ang) * 140), Math.round(ALTAR_Y + Math.sin(ang) * 140)];
  }

  summary(): Record<string, unknown> {
    return { slain: this.slain, flameLv: this.flameLv, gemsLeft: this.gems, bestStreak: this.bestStreak };
  }
}

export const WYRM_SENTINEL_TRIAL = defineTickGame<TickConfigBase, WyrmSentinelTrialSim>({
  meta: {
    id: 'wyrm-sentinel-trial',
    name: 'Wyrm Sentinel Trial',
    category: 'shooting',
    engineVersion: '1.0.0',
    description: '360° volcanic altar defense: pilot an Ember Drake firing Dragonfire volleys, grabbing Wyrm Scales, and sweeping mobs with Dragon Roar.',
    instructions: 'Guard the molten Wyrm Egg Altar! Fly around the spire firing fireballs at swarming gargoyles & siege wyverns. Press Space for Dragon Roar!',
    controls: 'WASD / Arrows or drag to fly; mouse to aim Dragonfire; Space/Shift for Dragon Roar.',
    displayOrder: 139,
    width: WYRM_W,
    height: WYRM_H,
    inputBounds: { aMax: 3, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    targetScoreByFee: [82035, 85620, 88167, 90025],
    params: {},
  },
  create: (seed, cfg) => new WyrmSentinelTrialSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 160 === 0 ? sim.botNextAction(rng) : null),
});
