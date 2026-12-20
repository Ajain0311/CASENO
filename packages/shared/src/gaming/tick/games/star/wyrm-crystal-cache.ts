import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WYRM2D_W = 960;
export const WYRM2D_H = 560;

export class WyrmCrystalCacheSim extends TickSimBase {
  private readonly rng: () => number;
  foes: Array<{ id: number; kind: 'sapper' | 'golem'; x: number; y: number; hp: number; maxHp: number; radius: number }> = [];
  bolts: Array<{ id: number; x: number; y: number; vx: number; vy: number; lifeMs: number }> = [];
  eggs: Array<{ id: number; x: number; y: number; upgrade: boolean; ttlMs: number }> = [];
  nextId = 1;

  px = WYRM2D_W / 2;
  py = WYRM2D_H / 2;
  dirX = 0;
  dirY = 0;
  aimX = WYRM2D_W * 0.72;
  aimY = WYRM2D_H / 2;
  hasAim = false;

  scales = 3;
  frostLv = 1;
  novaCdMs = 0;
  novaFxMs = 0;
  invulnMs = 0;
  fireCdMs = 0;
  spawnCdMs = 600;

  slain = 0;
  eggsTaken = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:wyrm-crystal-cache:arena`);
    this.spawnFoe('sapper');
    this.spawnFoe('sapper');
  }

  private spawnFoe(force?: 'sapper' | 'golem'): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? WYRM2D_W + 24 : 40 + this.rng() * (WYRM2D_W - 80);
    const y = side === 2 ? -24 : side === 3 ? WYRM2D_H + 24 : 40 + this.rng() * (WYRM2D_H - 80);
    const kind = force ?? (diff > 0.3 && this.rng() < 0.28 ? 'golem' : 'sapper');
    const hp = kind === 'golem' ? 4 : 2;
    this.foes.push({ id: this.nextId++, kind, x, y, hp, maxHp: hp, radius: kind === 'golem' ? 23 : 16 });
  }

  /** a: 0=moveTarget, 1=aim, 2=jadeNova, 3=moveVec */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0; this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1) {
      this.aimX = x; this.aimY = y; this.hasAim = true;
    } else if (a === 2 && this.novaCdMs <= 0) {
      this.novaCdMs = 4000; this.novaFxMs = 420;
      let hit = 0;
      for (const f of this.foes) {
        if (Math.hypot(f.x - this.px, f.y - this.py) < 225) { f.hp -= 3; hit += 1; }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), 95 + hit * 35, 'JADE TAIL NOVA!');
    } else if (a === 3) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.novaCdMs > 0) this.novaCdMs = Math.max(0, this.novaCdMs - ms);
    if (this.novaFxMs > 0) this.novaFxMs = Math.max(0, this.novaFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(32, Math.min(WYRM2D_W - 32, this.px + this.dirX * 225 * dt));
    this.py = Math.max(32, Math.min(WYRM2D_H - 32, this.py + this.dirY * 225 * dt));

    if (!this.hasAim && this.foes.length > 0) {
      let best = this.foes[0]!, bd = 1e9;
      for (const f of this.foes) {
        const d = Math.hypot(f.x - this.px, f.y - this.py);
        if (d < bd) { bd = d; best = f; }
      }
      this.aimX = best.x; this.aimY = best.y;
    }

    const aimAng = Math.atan2(this.aimY - this.py, this.aimX - this.px);
    this.fireCdMs -= ms;
    if (this.fireCdMs <= 0) {
      this.fireCdMs = 230;
      const spread = this.frostLv >= 3 ? [-0.14, 0, 0.14] : this.frostLv === 2 ? [-0.07, 0.07] : [0];
      for (const off of spread) {
        this.bolts.push({ id: this.nextId++, x: this.px, y: this.py, vx: Math.cos(aimAng + off) * 570, vy: Math.sin(aimAng + off) * 570, lifeMs: 920 });
      }
    }

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.foes.length < 18) {
      this.spawnCdMs = Math.max(460, 1080 - diff * 540);
      this.spawnFoe();
    }

    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.lifeMs -= ms;
      for (const f of this.foes) {
        if (f.hp <= 0) continue;
        if (Math.hypot(b.x - f.x, b.y - f.y) < f.radius + 9) { f.hp -= 1; b.lifeMs = 0; break; }
      }
    }
    this.bolts = this.bolts.filter((b) => b.lifeMs > 0);

    for (const f of this.foes) {
      if (f.hp <= 0) {
        this.slain += 1;
        this.streak = Math.min(6, this.streak + 1); this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (f.kind === 'golem' ? 195 : 105) * this.streak; this.score += pts;
        if (f.kind === 'golem' || this.rng() < 0.25) this.eggs.push({ id: this.nextId++, x: f.x, y: f.y, upgrade: f.kind === 'golem' && this.frostLv < 3, ttlMs: 9000 });
        this.emit('clear', Math.round(f.x), Math.round(f.y), pts, `+${pts}`);
        continue;
      }
      const dx = this.px - f.x, dy = this.py - f.y, d = Math.max(1, Math.hypot(dx, dy));
      const spd = (f.kind === 'golem' ? 68 : 104) + diff * 46;
      f.x += (dx / d) * spd * dt; f.y += (dy / d) * spd * dt;
      if (d < f.radius + 17 && this.invulnMs <= 0) {
        this.scales -= 1; this.invulnMs = 1500; this.streak = 1;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'MINER AMBUSH!');
        if (this.scales <= 0) { this.end(); return; }
      }
    }
    this.foes = this.foes.filter((f) => f.hp > 0);

    for (const e of this.eggs) {
      e.ttlMs -= ms;
      if (e.ttlMs > 0 && Math.hypot(e.x - this.px, e.y - this.py) < 28) {
        e.ttlMs = 0; this.eggsTaken += 1;
        if (e.upgrade && this.frostLv < 3) {
          this.frostLv += 1;
          this.emit('good', Math.round(e.x), Math.round(e.y), 140, `DRAGONFROST LV.${this.frostLv}!`);
        } else this.emit('good', Math.round(e.x), Math.round(e.y), 140, 'JADE +140');
        this.score += 140;
      }
    }
    this.eggs = this.eggs.filter((e) => e.ttlMs > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const close = this.foes.filter((f) => Math.hypot(f.x - this.px, f.y - this.py) < 110);
    if (close.length >= 2 && this.novaCdMs <= 0) return [2, Math.round(this.px), Math.round(this.py)];
    if (this.eggs.length > 0) return [0, Math.round(this.eggs[0]!.x), Math.round(this.eggs[0]!.y)];
    if (this.foes.length > 0 && rng() < 0.72) {
      const target = this.foes[0]!;
      return [1, Math.round(target.x), Math.round(target.y)];
    }
    return [0, Math.round(WYRM2D_W / 2 + (rng() - 0.5) * 320), Math.round(WYRM2D_H / 2 + (rng() - 0.5) * 200)];
  }

  summary(): Record<string, unknown> {
    return { slain: this.slain, eggsTaken: this.eggsTaken, scalesLeft: this.scales, bestStreak: this.bestStreak };
  }
}

export const WYRM_CRYSTAL_CACHE = defineTickGame<TickConfigBase, WyrmCrystalCacheSim>({
  meta: {
    id: 'wyrm-crystal-cache',
    name: 'Wyrm Crystal Cache',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 4 360° Jade Wyrm Cache Defender: blast Goblin Sappers & Crystal Golems with Dragonfrost Fan & Jade Tail Nova.',
    instructions: 'Fly 360° with WASD/drag, aim Dragonfrost Beams toward miners & Golems, collect Jade Eggs & Space unleashes Tail Nova!',
    controls: 'WASD/Arrows or drag to move; cursor aims frost; Space/Shift for Jade Nova.',
    displayOrder: 155,
    width: WYRM2D_W,
    height: WYRM2D_H,
    inputBounds: { aMax: 3, xMax: WYRM2D_W, yMax: WYRM2D_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 20,
    scorePercent: 68,
    targetScoreByFee: [84827, 89661, 91367, 97866],
    params: {},
  },
  create: (seed, cfg) => new WyrmCrystalCacheSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 150 === 0 ? sim.botNextAction(rng) : null),
});
