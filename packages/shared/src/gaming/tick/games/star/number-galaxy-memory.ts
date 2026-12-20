import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const GALAXY_W = 960;
export const GALAXY_H = 560;

export class NumberGalaxyMemorySim extends TickSimBase {
  private readonly rng: () => number;
  runes: Array<{ id: number; x: number; y: number; revealed: boolean; taken: boolean }> = [];
  wraiths: Array<{ id: number; x: number; y: number; hp: number; maxHp: number; stunMs: number }> = [];
  nextId = 1;

  px = GALAXY_W / 2;
  py = GALAXY_H / 2;
  dirX = 0;
  dirY = 0;
  echoCdMs = 0;
  echoFxMs = 0;
  invulnMs = 0;
  hulls = 3;

  runesCollected = 0;
  streak = 1;
  bestStreak = 1;
  spawnCdMs = 600;
  wraithCdMs = 1300;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:number-galaxy-memory:echo`);
    for (let i = 0; i < 4; i++) this.spawnRune(true);
    this.spawnWraith();
  }

  private spawnRune(revealed = false): void {
    this.runes.push({
      id: this.nextId++,
      x: 80 + this.rng() * (GALAXY_W - 160),
      y: 75 + this.rng() * (GALAXY_H - 150),
      revealed,
      taken: false,
    });
  }

  private spawnWraith(): void {
    const side = Math.floor(this.rng() * 4);
    const x = side === 0 ? -24 : side === 1 ? GALAXY_W + 24 : 60 + this.rng() * (GALAXY_W - 120);
    const y = side === 2 ? -24 : side === 3 ? GALAXY_H + 24 : 60 + this.rng() * (GALAXY_H - 120);
    this.wraiths.push({ id: this.nextId++, x, y, hp: 2, maxHp: 2, stunMs: 0 });
  }

  /** a: 0=steerTarget(x,y), 1=echoPulse, 2=steerVec(x:0..200,y:0..200) */
  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0) {
      const dx = x - this.px, dy = y - this.py, d = Math.hypot(dx, dy);
      this.dirX = d > 10 ? dx / d : 0;
      this.dirY = d > 10 ? dy / d : 0;
    } else if (a === 1 && this.echoCdMs <= 0) {
      this.echoCdMs = 1200;
      this.echoFxMs = 360;
      let rev = 0;
      for (const r of this.runes) {
        if (Math.hypot(r.x - this.px, r.y - this.py) < 290) {
          r.revealed = true;
          rev += 1;
        }
      }
      for (const w of this.wraiths) {
        if (Math.hypot(w.x - this.px, w.y - this.py) < 210) {
          w.stunMs = 1600;
          w.hp -= 1;
        }
      }
      this.emit('power', Math.round(this.px), Math.round(this.py), rev * 25, rev > 0 ? `ECHO REVEAL x${rev}!` : 'SONAR ECHO!');
    } else if (a === 2) {
      this.dirX = Math.max(-1, Math.min(1, (x - 100) / 100));
      this.dirY = Math.max(-1, Math.min(1, (y - 100) / 100));
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    if (this.echoCdMs > 0) this.echoCdMs = Math.max(0, this.echoCdMs - ms);
    if (this.echoFxMs > 0) this.echoFxMs = Math.max(0, this.echoFxMs - ms);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - ms);

    this.px = Math.max(36, Math.min(GALAXY_W - 36, this.px + this.dirX * 275 * dt));
    this.py = Math.max(36, Math.min(GALAXY_H - 36, this.py + this.dirY * 275 * dt));

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.runes.length < 7) {
      this.spawnCdMs = 680;
      this.spawnRune(false);
    }
    this.wraithCdMs -= ms;
    if (this.wraithCdMs <= 0 && this.wraiths.length < 7) {
      this.wraithCdMs = Math.max(950, 2100 - diff * 1000);
      this.spawnWraith();
    }

    for (const r of this.runes) {
      if (Math.hypot(r.x - this.px, r.y - this.py) < 38) {
        r.taken = true;
        this.runesCollected += 1;
        this.streak = Math.min(6, this.streak + 1);
        this.bestStreak = Math.max(this.bestStreak, this.streak);
        const pts = (r.revealed ? 125 : 70) * this.streak;
        this.score += pts;
        // Void burst damages nearest wraith!
        if (this.wraiths.length > 0) this.wraiths[0]!.hp -= 1;
        this.emit('score', Math.round(r.x), Math.round(r.y), pts, r.revealed ? `REVEALED RUNE +${pts}` : `RUNE +${pts}`);
      }
    }
    this.runes = this.runes.filter((r) => !r.taken);

    for (const w of this.wraiths) {
      if (w.hp <= 0) { this.score += 60 * this.streak; continue; }
      if (w.stunMs > 0) { w.stunMs = Math.max(0, w.stunMs - ms); continue; }
      const ang = Math.atan2(this.py - w.y, this.px - w.x);
      const spd = 92 + diff * 55;
      w.x += Math.cos(ang) * spd * dt;
      w.y += Math.sin(ang) * spd * dt;
      if (this.invulnMs <= 0 && Math.hypot(w.x - this.px, w.y - this.py) < 32) {
        this.hulls -= 1;
        this.invulnMs = 1400;
        this.streak = 1;
        w.hp = 0;
        this.emit('bad', Math.round(this.px), Math.round(this.py), 0, 'WRAITH STRIKE!');
        if (this.hulls <= 0) { this.end(); return; }
      }
    }
    this.wraiths = this.wraiths.filter((w) => w.hp > 0);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    const nearWraith = this.wraiths.find((w) => w.stunMs <= 0 && Math.hypot(w.x - this.px, w.y - this.py) < 130);
    const hiddenNearby = this.runes.some((r) => !r.revealed && Math.hypot(r.x - this.px, r.y - this.py) < 250);
    if ((nearWraith || hiddenNearby) && this.echoCdMs <= 0) {
      return [1, Math.round(this.px), Math.round(this.py)];
    }
    const rune = this.runes.find((r) => r.revealed) ?? this.runes[0];
    if (rune && rng() < 0.85) return [0, Math.round(rune.x), Math.round(rune.y)];
    return null;
  }

  summary(): Record<string, unknown> {
    return { runesCollected: this.runesCollected, hullsLeft: this.hulls, bestStreak: this.bestStreak };
  }
}

export const NUMBER_GALAXY_MEMORY = defineTickGame<TickConfigBase, NumberGalaxyMemorySim>({
  meta: {
    id: 'number-galaxy-memory',
    name: 'Number Galaxy Memory',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Phaser 360° Nebula Echolocation: trigger Sonar Echoes (Space) to reveal cloaked Astral Runes & stun Void Wraiths.',
    instructions: 'Pilot Void Mothership around Shadow Wraiths—press Space/Click for Echo Reveal boosting Rune values nearly 2x!',
    controls: 'WASD/Arrows or drag to move; Space/Shift/Click for Echo Reveal.',
    displayOrder: 158,
    width: GALAXY_W,
    height: GALAXY_H,
    inputBounds: { aMax: 2, xMax: GALAXY_W, yMax: GALAXY_H },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 18,
    scorePercent: 55,
    targetScoreByFee: [87546, 91404, 93607, 97850],
    params: {},
  },
  create: (seed, cfg) => new NumberGalaxyMemorySim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 170 === 0 ? sim.botNextAction(rng) : null),
});
