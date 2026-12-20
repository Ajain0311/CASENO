import { unitVector } from '../../../det-math.js';
import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const TANK_BATTLE_VIEW = { w: 640, h: 414, left: 22, right: 618, top: 54, bottom: 348 } as const;
export const TANK_BATTLE_BUMPERS = [
  { x: 235, y: 119, r: 26 }, { x: 320, y: 209, r: 34 }, { x: 405, y: 282, r: 26 },
] as const;
const V = TANK_BATTLE_VIEW;
const HULL = 15;
const ORB = 6;
const WANDER = [[524, 101], [542, 208], [492, 295], [425, 169], [127, 102], [152, 281]] as const;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

interface Point { x: number; y: number }
export interface TankBattleCart extends Point { aimX: number; aimY: number; hearts: number }
export interface TankBattleOrb extends Point { vx: number; vy: number; bounces: number; age: number; rival: boolean }
export interface TankBattleConfig extends TickConfigBase {
  driveSpeed: number;
  rivalSpeed: number;
  rivalIntervalMs: number;
  rivalHearts: number;
}

function distance(a: Point, b: Point): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

function steer(cart: Point, dx: number, dy: number): void {
  const next = { x: clamp(cart.x + dx, V.left + HULL, V.right - HULL), y: cart.y };
  if (!TANK_BATTLE_BUMPERS.some((b) => distance(b, next) < (b.r + HULL) ** 2)) cart.x = next.x;
  next.x = cart.x;
  next.y = clamp(cart.y + dy, V.top + HULL, V.bottom - HULL);
  if (!TANK_BATTLE_BUMPERS.some((b) => distance(b, next) < (b.r + HULL) ** 2)) cart.y = next.y;
}

function clearLane(from: Point, to: Point): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const size = dx * dx + dy * dy;
  if (size < 1) return false;
  for (const b of TANK_BATTLE_BUMPERS) {
    const projection = ((b.x - from.x) * dx + (b.y - from.y) * dy) / size;
    if (projection <= 0 || projection >= 1) continue;
    if (distance(b, { x: from.x + dx * projection, y: from.y + dy * projection }) <= (b.r + ORB + 2) ** 2) return false;
  }
  return true;
}

function chooseAim(from: Point, to: Point): Point {
  if (clearLane(from, to)) return to;
  for (const wall of [V.top + ORB, V.bottom - ORB]) {
    const length = Math.abs(wall - from.y) + Math.abs(wall - to.y);
    const impact = { x: from.x + (to.x - from.x) * Math.abs(wall - from.y) / length, y: wall };
    if (clearLane(from, impact) && clearLane(impact, to)) return impact;
  }
  return to;
}

export class TankBattleSim extends TickSimBase {
  readonly player: TankBattleCart = { x: 126, y: 206, aimX: 1, aimY: 0, hearts: 5 };
  readonly rival: TankBattleCart = { x: 514, y: 206, aimX: -1, aimY: 0, hearts: 0 };
  readonly orbs: TankBattleOrb[] = [];
  driveX = 0;
  driveY = 0;
  playerCooldown = 0;
  rivalCooldown = 850;
  playerGuardMs = 0;
  rivalResetMs = 0;
  wins = 0;
  hits = 0;
  banks = 0;
  launches = 0;
  private target = 0;
  private targetUntil = 0;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: TankBattleConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:tank-battle`);
    this.rival.hearts = cfg.rivalHearts;
    this.target = Math.floor(this.rng() * WANDER.length);
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    if (a === 0 && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x <= 2 && y >= 0 && y <= 2) {
      this.driveX = x - 1;
      this.driveY = y - 1;
    } else if (a === 1 && this.playerCooldown === 0 && (x !== this.player.x || y !== this.player.y)) {
      this.launch(this.player, x, y, false);
      this.playerCooldown = 390;
      this.launches += 1;
    }
  }

  private launch(cart: TankBattleCart, x: number, y: number, rival: boolean): void {
    const aim = unitVector(x - cart.x, y - cart.y);
    cart.aimX = aim.x;
    cart.aimY = aim.y;
    this.orbs.push({
      x: cart.x + aim.x * (HULL + ORB + 1),
      y: cart.y + aim.y * (HULL + ORB + 1),
      vx: aim.x * (rival ? 250 : 330),
      vy: aim.y * (rival ? 250 : 330),
      bounces: 0, age: 0, rival,
    });
    if (!rival) this.emit('orb', cart.x, cart.y);
  }

  private moveRival(ms: number): void {
    let [tx, ty] = WANDER[this.target]!;
    if (this.elapsedMs >= this.targetUntil || distance(this.rival, { x: tx, y: ty }) < 18 ** 2) {
      this.target = (this.target + 1 + Math.floor(this.rng() * (WANDER.length - 1))) % WANDER.length;
      this.targetUntil = this.elapsedMs + 1600 + Math.floor(this.rng() * 1600);
      [tx, ty] = WANDER[this.target]!;
    }
    const move = unitVector(tx - this.rival.x, ty - this.rival.y);
    const stride = this.cfg.rivalSpeed * Math.min(1.35, 1 + this.wins * 0.035) * ms / 1000;
    steer(this.rival, move.x * stride, move.y * stride);
    if (this.rivalCooldown > 0) return;
    const to = {
      x: clamp(this.player.x + this.driveX * 35 + this.rng() * 30 - 15, V.left, V.right),
      y: clamp(this.player.y + this.driveY * 35 + this.rng() * 30 - 15, V.top, V.bottom),
    };
    const aim = chooseAim(this.rival, to);
    this.launch(this.rival, aim.x, aim.y, true);
    this.rivalCooldown = Math.max(640, this.cfg.rivalIntervalMs - this.wins * 50);
  }

  private updateOrb(orb: TankBattleOrb, ms: number): boolean {
    orb.age += ms;
    if (orb.age > 1900 || orb.bounces > 3) return false;
    orb.x += orb.vx * ms / 1000;
    orb.y += orb.vy * ms / 1000;
    const bounces = orb.bounces;
    if (orb.x <= V.left + ORB || orb.x >= V.right - ORB) {
      orb.x = clamp(orb.x, V.left + ORB, V.right - ORB);
      orb.vx *= -1;
      orb.bounces += 1;
    }
    if (orb.y <= V.top + ORB || orb.y >= V.bottom - ORB) {
      orb.y = clamp(orb.y, V.top + ORB, V.bottom - ORB);
      orb.vy *= -1;
      orb.bounces += 1;
    }
    for (const bumper of TANK_BATTLE_BUMPERS) {
      const margin = bumper.r + ORB;
      if (distance(orb, bumper) >= margin ** 2) continue;
      const normal = unitVector(orb.x - bumper.x, orb.y - bumper.y);
      const dot = orb.vx * normal.x + orb.vy * normal.y;
      if (dot < 0) {
        orb.vx -= 2 * dot * normal.x;
        orb.vy -= 2 * dot * normal.y;
        orb.bounces += 1;
      }
      orb.x = bumper.x + normal.x * (margin + 0.1);
      orb.y = bumper.y + normal.y * (margin + 0.1);
    }
    if (orb.bounces !== bounces) this.emit('bank', orb.x, orb.y);
    const target = orb.rival ? this.player : this.rival;
    if (target.hearts === 0 || distance(target, orb) >= (HULL + ORB) ** 2) return true;
    if (orb.rival) {
      if (this.playerGuardMs === 0) {
        this.player.hearts -= 1;
        this.playerGuardMs = 1000;
        this.emit('hurt', target.x, target.y);
        if (this.player.hearts === 0) this.end();
      }
    } else {
      this.hits += 1;
      if (orb.bounces > 0) this.banks += 1;
      const points = 45 + Math.min(3, orb.bounces) * 20;
      this.score += points;
      this.rival.hearts -= 1;
      this.emit('hit', target.x, target.y, points);
      if (this.rival.hearts === 0) {
        this.wins += 1;
        this.score += 110;
        this.rivalResetMs = 1000;
        this.emit('clear', target.x, target.y, 110);
      }
    }
    return false;
  }

  protected override update(ms: number): void {
    this.playerGuardMs = Math.max(0, this.playerGuardMs - ms);
    this.playerCooldown = Math.max(0, this.playerCooldown - ms);
    this.rivalCooldown = Math.max(0, this.rivalCooldown - ms);
    const speed = this.cfg.driveSpeed * ms / 1000 * (this.driveX && this.driveY ? 0.7071067811865476 : 1);
    steer(this.player, this.driveX * speed, this.driveY * speed);
    if (this.rivalResetMs > 0) {
      this.rivalResetMs = Math.max(0, this.rivalResetMs - ms);
      if (this.rivalResetMs === 0) {
        this.rival.x = this.player.x < V.w / 2 ? 531 : 109;
        this.rival.y = this.player.y < (V.top + V.bottom) / 2 ? 297 : 108;
        this.rival.hearts = this.cfg.rivalHearts;
        this.rivalCooldown = 700;
        this.targetUntil = 0;
      }
    } else this.moveRival(ms);
    for (let i = this.orbs.length - 1; i >= 0; i -= 1) {
      if (!this.updateOrb(this.orbs[i]!, ms)) this.orbs.splice(i, 1);
      if (this.over) break;
    }
  }

  summary(): Record<string, unknown> {
    return { rivalsCleared: this.wins, hits: this.hits, bankHits: this.banks, launches: this.launches, hearts: this.player.hearts };
  }
}

export const TANK_BATTLE = defineTickGame<TankBattleConfig, TankBattleSim>({
  meta: {
    id: 'tank-battle',
    name: 'Tank Battle',
    category: 'racing',
    description: 'Drive a toy tank through a pinball arena. Bounce bright spring orbs off padded walls and score trick shots against a rival cart.',
    instructions: 'Drive with arrows, WASD or the on-screen pad. Tap the arena to launch an orb there, or press Space to aim toward the rival. Orbs bounce off walls and bumpers. Each hit scores 45 plus 20 per bounce for up to three bounces. Clear a rival for 110 more. Five rival hits end the round.',
    controls: 'Arrows or WASD, or drag the on-screen pad to drive. Tap the arena to aim and launch, or use Space.',
    displayOrder: 49,
    engineVersion: '1.0.0',
    width: V.w,
    height: V.h,
    inputBounds: { aMax: 1, xMax: V.w, yMax: V.h },
    maxInputsPerSecond: 9,
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [6215, 6980, 7187, 7640],
    params: {
      driveSpeed: { kind: 'int', min: 120, max: 220, def: 168, label: 'Player drive speed' },
      rivalSpeed: { kind: 'int', min: 55, max: 150, def: 97, label: 'Rival drive speed' },
      rivalIntervalMs: { kind: 'int', min: 720, max: 2100, def: 1180, label: 'Pause between rival launches (ms)' },
      rivalHearts: { kind: 'int', min: 2, max: 6, def: 3, label: 'Hits to clear a rival' },
    },
  },
  create: (seed, cfg) => new TankBattleSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 140 !== 0) return null;
    const p = sim.player;
    const r = sim.rival;
    if (sim.playerCooldown === 0 && r.hearts > 0 && rng() > 0.19) {
      const to = { x: r.x + rng() * 30 - 15, y: r.y + rng() * 27 - 13.5 };
      const aim = chooseAim(p, to);
      return [1, Math.round(aim.x), Math.round(aim.y)];
    }
    const near = sim.orbs.find((o) => o.rival && distance(o, p) < 72 ** 2 && (p.x - o.x) * o.vx + (p.y - o.y) * o.vy > 0);
    const dx = near ? Math.sign(-near.vy) * (p.x < 100 ? -1 : 1) : Math.sign((r.x < V.w / 2 ? V.right - 130 : V.left + 130) - p.x);
    const dy = near ? Math.sign(near.vx) * (p.y > 310 ? -1 : 1) : Math.sign(201 + (rng() - 0.5) * 120 - p.y);
    if (dx !== sim.driveX || dy !== sim.driveY) return [0, dx + 1, dy + 1];
    return null;
  },
});
