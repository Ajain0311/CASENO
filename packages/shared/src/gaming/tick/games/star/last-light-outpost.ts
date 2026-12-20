import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const OUTPOST_W = 960;
export const OUTPOST_H = 560;
export const CORE_X = OUTPOST_W / 2;
export const CORE_Y = OUTPOST_H / 2;

export interface CyberDrone {
  id: number;
  kind: 'scout' | 'tank';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  flashMs: number;
}

export interface RailBeam {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ttlMs: number;
}

export class LastLightOutpostSim extends TickSimBase {
  private readonly rng: () => number;
  drones: CyberDrone[] = [];
  beams: RailBeam[] = [];
  nextId = 1;

  px = CORE_X + 75;
  py = CORE_Y;
  dirX = 0;
  dirY = 0;
  aimX = OUTPOST_W * 0.8;
  aimY = CORE_Y;

  coreShields = 3;
  maxShields = 3;
  empCharge = 40; // 0..100 (100 -> EMP Nova!)
  fireCdMs = 0;
  spawnCdMs = 650;
  invulnMs = 0;

  kills = 0;
  multiPierces = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:last-light-outpost:railgun`);
    this.spawnDrone('scout');
    this.spawnDrone('scout');
  }

  private spawnDrone(force?: 'scout' | 'tank'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const angle = this.rng() * Math.PI * 2;
    const dist = 520;
    const x = CORE_X + Math.cos(angle) * dist;
    const y = CORE_Y + Math.sin(angle) * dist;
    const kind = force ?? (diff > 0.28 && this.rng() < 0.28 ? 'tank' : 'scout');
    const hp = kind === 'tank' ? 4 : 1;
    this.drones.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'tank' ? 22 : 15, flashMs: 0 });
  }

  private fireRailgun(tx: number, ty: number): void {
    if (this.fireCdMs > 0) return;
    this.fireCdMs = 240;
    const angle = Math.atan2(ty - this.py, tx - this.px);
    const ex = this.px + Math.cos(angle) * 900;
    const ey = this.py + Math.sin(angle) * 900;
    this.beams.push({ id: this.nextId++, x1: this.px, y1: this.py, x2: ex, y2: ey, ttlMs: 160 });

    const dx = ex - this.px, dy = ey - this.py, lenSq = dx * dx + dy * dy;
    let pierced = 0;
    for (const d of this.drones) {
      const t = Math.max(0, Math.min(1, ((d.x - this.px) * dx + (d.y - this.py) * dy) / lenSq));
      const cx = this.px + t * dx;
      const cy = this.py + t * dy;
      if (Math.hypot(d.x - cx, d.y - cy) <= d.radius + 14) {
        d.hp -= 2;
        d.flashMs = 100;
        pierced += 1;
      }
    }
    if (pierced >= 2) {
      this.multiPierces += 1;
      this.streak = Math.min(6, this.streak + 1);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const bonus = pierced * 45 * this.streak;
      this.score += bonus;
      this.emit('clear', Math.round(tx), Math.round(ty), bonus, `PIERCE x${pierced}! +${bonus}`);
    } else if (pierced === 1) {
      this.emit('hit', Math.round(tx), Math.round(ty), 0, 'ZAP');
    }
  }

  /** a: 0=moveTarget(x,y), 1=fireRail(x,y), 2=empNova, 3=moveVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x;
      this.aimY = y;
      this.fireRailgun(x, y);
    } else if (a === 2) {
      if (this.empCharge >= 50) {
        this.empCharge = 0;
        let zapped = 0;
        for (const d of this.drones) {
          if (Math.hypot(d.x - CORE_X, d.y - CORE_Y) < 320) {
            d.hp = 0;
            zapped += 1;
          }
        }
        const pts = (80 + zapped * 40) * this.streak;
        this.score += pts;
        this.emit('power', CORE_X, CORE_Y, pts, `EMP NOVA! +${pts}`);
      }
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.fireCdMs > 0) this.fireCdMs = Math.max(0, this.fireCdMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);
    this.empCharge = Math.min(100, this.empCharge + dt * 5.5);

    this.px = Math.max(40, Math.min(OUTPOST_W - 40, this.px + this.dirX * 230 * dt));
    this.py = Math.max(40, Math.min(OUTPOST_H - 40, this.py + this.dirY * 230 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.drones.length < 22) {
      this.spawnCdMs = Math.max(380, 960 - diff * 500);
      this.spawnDrone();
    }

    for (const d of this.drones) {
      if (d.flashMs > 0) d.flashMs = Math.max(0, d.flashMs - ms);
      if (d.hp <= 0) {
        this.kills += 1;
        this.empCharge = Math.min(100, this.empCharge + 7);
        const pts = (d.kind === 'tank' ? 85 : 40) * this.streak;
        this.score += pts;
        this.emit('score', Math.round(d.x), Math.round(d.y), pts, `+${pts}`);
        continue;
      }
      const dx = CORE_X - d.x, dy = CORE_Y - d.y, dist = Math.max(1, Math.hypot(dx, dy));
      const spd = (d.kind === 'tank' ? 76 : 112) + diff * 42;
      d.x += (dx / dist) * spd * dt;
      d.y += (dy / dist) * spd * dt;

      if (dist < d.radius + 36 || Math.hypot(d.x - this.px, d.y - this.py) < d.radius + 18) {
        d.hp = 0;
        if (this.invulnMs <= 0) {
          this.coreShields -= 1;
          this.invulnMs = 1200;
          this.streak = 1;
          this.emit('bad', CORE_X, CORE_Y, 0, 'CORE BREACH!');
          if (this.coreShields <= 0) this.end();
        }
      }
    }

    for (const b of this.beams) b.ttlMs -= ms;
    this.drones = this.drones.filter((d) => d.hp > 0);
    this.beams = this.beams.filter((b) => b.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.empCharge >= 85 && this.drones.filter((d) => Math.hypot(d.x - CORE_X, d.y - CORE_Y) < 250).length >= 3) {
      return [2, CORE_X, CORE_Y];
    }
    const target = this.drones[0];
    if (target && this.fireCdMs <= 0) {
      return [1, Math.max(0, Math.min(OUTPOST_W, Math.round(target.x + (rng() - 0.5) * 26))), Math.max(0, Math.min(OUTPOST_H, Math.round(target.y + (rng() - 0.5) * 26)))];
    }
    const ang = this.elapsedMs * 0.002;
    return [3, Math.round(Math.cos(ang) * 80 + 100), Math.round(Math.sin(ang) * 80 + 100)];
  }

  summary(): Record<string, unknown> {
    return { kills: this.kills, multiPierces: this.multiPierces, shieldsLeft: this.coreShields, bestStreak: this.bestStreak };
  }
}

export const LAST_LIGHT_OUTPOST = defineTickGame<TickConfigBase, LastLightOutpostSim>({
  meta: {
    id: 'last-light-outpost',
    name: 'Last Light Outpost',
    category: 'shooting',
    engineVersion: '1.0.0',
    description: 'Neon generator railgun defense: line up piercing beams through cyber drone swarms and trigger EMP Novas before 3 Core Shields break.',
    instructions: 'Move around the Neon Generator Core and fire Piercing Railgun Beams through aligned Cyber Drones! Hit Space when charged for an EMP Nova.',
    controls: 'WASD to orbit core; Click / pointer to fire Railgun; Space for EMP Nova.',
    displayOrder: 130,
    width: OUTPOST_W,
    height: OUTPOST_H,
    inputBounds: { aMax: 3, xMax: 960, yMax: 560 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 16,
    targetScoreByFee: [33830, 45005, 49355, 55510],
    params: {},
  },
  create: (seed, cfg) => new LastLightOutpostSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 180 === 0 ? sim.botNextAction(rng) : null),
});
