import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const WINTER_W = 960;
export const WINTER_H = 560;
const BELT_Y = [235, 345, 455] as const;

export interface FactoryItem {
  id: number;
  belt: 0 | 1 | 2;
  kind: 'gift' | 'gold' | 'bomb';
  x: number;
  y: number;
  vx: number;
  grabbed: boolean;
}

export class WinterSurpriseSearchSim extends TickSimBase {
  private readonly rng: () => number;
  items: FactoryItem[] = [];
  nextId = 1;

  craneX = WINTER_W / 2;
  targetX = WINTER_W / 2;
  clawY = 92;
  clawState: 'idle' | 'down' | 'up' = 'idle';
  holdingKind: 'gift' | 'gold' | 'bomb' | null = null;

  strikes = 3;
  spawnCdMs = 700;
  grabbedCount = 0;
  bombsCleared = 0;
  streak = 1;
  bestStreak = 1;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:winter-surprise:claw`);
    this.spawnItem(0);
    this.spawnItem(1);
  }

  private spawnItem(forceBelt?: 0 | 1 | 2): void {
    const diff = Math.min(1, this.elapsedMs / this.limitMs);
    const belt = forceBelt ?? (Math.floor(this.rng() * 3) as 0 | 1 | 2);
    const dir = belt % 2 === 0 ? 1 : -1;
    const x = dir === 1 ? -30 : WINTER_W + 30;
    const r = this.rng();
    const kind: FactoryItem['kind'] = r < 0.24 + diff * 0.14 ? 'bomb' : r < 0.48 ? 'gold' : 'gift';
    const spd = (115 + belt * 22 + diff * 80) * dir;
    this.items.push({ id: this.nextId++, belt, kind, x, y: BELT_Y[belt]!, vx: spd, grabbed: false });
  }

  /** a: 0=moveCraneX(x:0..960), 1=dropClaw */
  input(a: number, x: number, _y: number): void {
    if (this.over) return;
    if (a === 0) {
      this.targetX = Math.max(70, Math.min(WINTER_W - 70, x));
    } else if (a === 1) {
      this.targetX = Math.max(70, Math.min(WINTER_W - 70, x > 0 ? x : this.targetX));
      if (this.clawState === 'idle') {
        this.clawState = 'down';
      }
    }
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const diff = Math.min(1, this.elapsedMs / this.limitMs);

    // Smooth crane gantry trolley
    if (this.clawState === 'idle') {
      this.craneX += (this.targetX - this.craneX) * Math.min(1, dt * 11);
    }

    if (this.clawState === 'down') {
      this.clawY += 560 * dt;
      for (const it of this.items) {
        if (!it.grabbed && Math.hypot(it.x - this.craneX, it.y - this.clawY) < 42) {
          it.grabbed = true;
          this.holdingKind = it.kind;
          this.clawState = 'up';
          this.emit('hit', Math.round(it.x), Math.round(it.y), 0, 'SNAG!');
          break;
        }
      }
      if (this.clawY >= 475) {
        this.clawState = 'up';
      }
    } else if (this.clawState === 'up') {
      this.clawY -= 560 * dt;
      if (this.clawY <= 92) {
        this.clawY = 92;
        this.clawState = 'idle';
        if (this.holdingKind === 'bomb') {
          this.bombsCleared += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = 140 * this.streak;
          this.score += pts;
          this.emit('clear', Math.round(this.craneX), 92, pts, `BOMB DEFUSED! +${pts}`);
        } else if (this.holdingKind) {
          this.grabbedCount += 1;
          this.streak = Math.min(6, this.streak + 1);
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          const pts = (this.holdingKind === 'gold' ? 155 : 85) * this.streak;
          this.score += pts;
          this.emit('score', Math.round(this.craneX), 92, pts, this.holdingKind === 'gold' ? `GOLD GIFT +${pts}` : `+${pts}`);
        }
        this.holdingKind = null;
      }
    }

    this.spawnCdMs -= ms;
    if (this.spawnCdMs <= 0 && this.items.length < 14) {
      this.spawnCdMs = Math.max(480, 960 - diff * 380);
      this.spawnItem();
    }

    for (const it of this.items) {
      if (it.grabbed) continue;
      it.x += it.vx * dt;
      if ((it.vx > 0 && it.x > WINTER_W + 40) || (it.vx < 0 && it.x < -40)) {
        if (it.kind === 'bomb') {
          this.strikes -= 1;
          this.streak = 1;
          this.emit('bad', WINTER_W / 2, it.y, 0, 'BOMB EXPLODED!');
          if (this.strikes <= 0) this.end();
        }
        it.grabbed = true;
      }
    }
    this.items = this.items.filter((i) => !i.grabbed);
  }

  botNextAction(rng: () => number): [number, number?, number?] | null {
    if (this.clawState !== 'idle') return null;
    const bomb = this.items.find((i) => i.kind === 'bomb' && i.x > 160 && i.x < WINTER_W - 160);
    const gold = this.items.find((i) => i.kind === 'gold' && i.x > 160 && i.x < WINTER_W - 160);
    const pick = bomb ?? gold ?? this.items.find((i) => i.x > 140 && i.x < WINTER_W - 140);
    if (!pick) return null;
    const leadX = Math.max(80, Math.min(WINTER_W - 80, Math.round(pick.x + pick.vx * 0.28 + (rng() - 0.5) * 24)));
    return [1, leadX, 0];
  }

  summary(): Record<string, unknown> {
    return { grabbedCount: this.grabbedCount, bombsCleared: this.bombsCleared, strikesLeft: this.strikes, bestStreak: this.bestStreak };
  }
}

export const WINTER_SURPRISE_SEARCH = defineTickGame<TickConfigBase, WinterSurpriseSearchSim>({
  meta: {
    id: 'winter-surprise-search',
    name: 'Winter Surprise Search',
    category: 'arcade',
    engineVersion: '1.0.0',
    description: 'Magnetic Toy-Workshop Claw Crane: glide across rushing holiday belts to snag Gold Gifts & defuse ticking Snow-Bombs.',
    instructions: 'Move your Magnetic Crane above the 3 gift belts and Click/press Space to snag Golden Gifts and snatch red Snow-Bombs before they blow up!',
    controls: 'Move pointer or A/D to position crane; Click / Space to drop Magnetic Claw.',
    displayOrder: 146,
    width: WINTER_W,
    height: WINTER_H,
    inputBounds: { aMax: 1, xMax: 960, yMax: 0 },
    activityWindowMs: 10000,
    session: { def: 180, min: 180, max: 180 },
    maxInputsPerSecond: 14,
    targetScoreByFee: [14610, 16660, 17818, 19175],
    params: {},
  },
  create: (seed, cfg) => new WinterSurpriseSearchSim(seed, cfg),
  bot: (sim, rng) => (sim.elapsedMs % 220 === 0 ? sim.botNextAction(rng) : null),
});
