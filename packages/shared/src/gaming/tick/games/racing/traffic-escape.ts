import { createSeededRng } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export interface TrafficEscapeConfig extends TickConfigBase {
  startIntervalMs: number;
  minIntervalMs: number;
  carSpeed: number;
  patienceMs: number;
  crashesAllowed: number;
}

/** Logical layout (portrait 420x620). Crossroads centred at (210, 330); each road is 100 px wide. */
export const TRAFFIC_ESCAPE_VIEW = {
  w: 420,
  h: 620,
  cx: 210,
  cy: 330,
  half: 50,
  /** Lane centres: 0 southbound x, 1 northbound x, 2 eastbound y, 3 westbound y. */
  lanes: [185, 235, 355, 305],
} as const;
/** Tap a car at (x, y), or use x as a lane index to toggle its lead car. */
export const TRAFFIC_ESCAPE_ACTIONS = { tap: 1, toggleLane: 2 } as const;

export type TrafficEscapeKind = 'car' | 'truck' | 'sport' | 'ambulance';
export interface TrafficEscapeCar {
  id: number;
  lane: number;
  kind: TrafficEscapeKind;
  /** Distance travelled from the spawn point (front bumper). */
  s: number;
  len: number;
  wid: number;
  speed: number;
  maxSpeed: number;
  stopped: boolean;
  everStopped: boolean;
  waitMs: number;
  color: number;
}

const V = TRAFFIC_ESCAPE_VIEW;
const SPAWN_BACK = 40;
/** Front-bumper distance at the stop line, and where the far side of the box is cleared. */
const STOP_S = V.cy - V.half - 8 + SPAWN_BACK;
const CLEAR_S = V.cy + V.half + SPAWN_BACK;
const EXIT_S = [660, 700, 580, 580];
/** Lanes start at different distances so every car appears right at the screen edge. */
const SPAWN_S = [0, 70, 120, 120];

/** Centre position + axis of a car. */
export function trafficEscapeCarPos(c: TrafficEscapeCar): { x: number; y: number; vertical: boolean } {
  const mid = c.s - SPAWN_BACK - c.len / 2;
  switch (c.lane) {
    case 0:
      return { x: V.lanes[0], y: mid, vertical: true };
    case 1:
      return { x: V.lanes[1], y: 2 * V.cy - mid, vertical: true };
    case 2:
      return { x: mid + V.cx - V.cy, y: V.lanes[2], vertical: false };
    default:
      return { x: V.cx + V.cy - mid, y: V.lanes[3], vertical: false };
  }
}

function canToggle(c: TrafficEscapeCar): boolean {
  return c.kind !== 'ambulance' && c.s <= STOP_S;
}

/**
 * Crossroads controller. Cars arrive on four lanes from seeded timers; the player taps cars to
 * hold them at the stop line or wave them on. Cars queue safely behind each other, but crossing
 * traffic in the box collides. Impatient cars go by themselves after a while; ambulances never stop.
 */
export class TrafficEscapeSim extends TickSimBase {
  cars: TrafficEscapeCar[] = [];
  crashesLeft: number;
  exited = 0;
  smooth = 0;
  ambulances = 0;
  crashes = 0;
  bonus = 0;
  streak = 0;
  streakMs = 0;
  level = 1;
  private timers: number[] = [];
  private nextId = 1;
  private readonly rng: () => number;

  constructor(seed: string, private readonly cfg: TrafficEscapeConfig) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:traffic-escape`);
    this.crashesLeft = cfg.crashesAllowed;
    for (let l = 0; l < 4; l += 1) this.timers.push(600 + Math.floor(this.rng() * 2600) + l * 300);
  }

  private interval(): number {
    const t = Math.min(1, this.elapsedMs / 80000);
    return this.cfg.startIntervalMs + (this.cfg.minIntervalMs - this.cfg.startIntervalMs) * t;
  }

  private spawn(lane: number): boolean {
    // Leave room behind the last car of the lane.
    const s0 = SPAWN_S[lane]!;
    for (const c of this.cars) if (c.lane === lane && c.s - c.len < s0 + 18) return false;
    const r = this.rng();
    // Only one ambulance at a time, so two unstoppable vehicles can never meet.
    const amb = this.elapsedMs > 20000 && r < 0.05 && !this.cars.some((c) => c.kind === 'ambulance');
    const kind: TrafficEscapeKind = amb ? 'ambulance' : r < 0.17 ? 'truck' : r < 0.32 && this.elapsedMs > 10000 ? 'sport' : 'car';
    const len = kind === 'truck' ? 64 : kind === 'ambulance' ? 50 : 40;
    const wid = kind === 'truck' ? 28 : 24;
    const base = this.cfg.carSpeed * (kind === 'truck' ? 0.75 : kind === 'sport' ? 1.35 : kind === 'ambulance' ? 1.25 : 1);
    const maxSpeed = Math.floor(base * (0.9 + this.rng() * 0.2));
    this.cars.push({
      id: this.nextId++,
      lane,
      kind,
      s: s0,
      len,
      wid,
      speed: maxSpeed * 0.8,
      maxSpeed,
      stopped: false,
      everStopped: false,
      waitMs: 0,
      color: Math.floor(this.rng() * 6),
    });
    if (amb) this.emit('siren', lane);
    return true;
  }

  carAt(x: number, y: number): TrafficEscapeCar | null {
    let best: TrafficEscapeCar | null = null;
    let bestD = 34 * 34;
    let bestCenter = Infinity;
    for (const c of this.cars) {
      const p = trafficEscapeCarPos(c);
      const dx = p.x - x;
      const dy = p.y - y;
      // Distance to the car's body rectangle, not just its centre.
      const hx = Math.max(0, Math.abs(dx) - (p.vertical ? c.wid : c.len) / 2);
      const hy = Math.max(0, Math.abs(dy) - (p.vertical ? c.len : c.wid) / 2);
      const d = hx * hx + hy * hy;
      const center = dx * dx + dy * dy;
      if (d < bestD || (best && d === bestD && center < bestCenter)) {
        bestD = d;
        bestCenter = center;
        best = c;
      }
    }
    return best;
  }

  laneCar(lane: number): TrafficEscapeCar | null {
    let lead: TrafficEscapeCar | null = null;
    for (const c of this.cars) {
      if (c.lane !== lane || !canToggle(c) || c.s < SPAWN_S[lane]! + SPAWN_BACK) continue;
      if (!lead || c.s > lead.s) lead = c;
    }
    return lead;
  }

  input(a: number, x: number, y: number): void {
    if (this.over) return;
    const c = a === TRAFFIC_ESCAPE_ACTIONS.tap ? this.carAt(x, y)
      : a === TRAFFIC_ESCAPE_ACTIONS.toggleLane ? this.laneCar(x) : null;
    if (!c || !canToggle(c)) return;
    c.stopped = !c.stopped;
    if (c.stopped) {
      c.everStopped = true;
      c.waitMs = 0;
    }
    const p = trafficEscapeCarPos(c);
    this.emit(c.stopped ? 'stop' : 'go', p.x, p.y, c.id);
  }

  inBox(c: TrafficEscapeCar): boolean {
    return c.s > STOP_S + 8 && c.s - c.len < CLEAR_S;
  }

  protected override update(ms: number): void {
    const dt = ms / 1000;
    const lvl = 1 + Math.floor(this.elapsedMs / 20000);
    if (lvl !== this.level) {
      this.level = lvl;
      this.emit('level', V.w / 2, 120, lvl);
    }
    for (let l = 0; l < 4; l += 1) {
      this.timers[l]! -= ms;
      if (this.timers[l]! <= 0) {
        if (this.spawn(l)) this.timers[l] = this.interval() * (0.7 + this.rng() * 0.9);
        else this.timers[l] = 400;
      }
    }
    if (this.streakMs > 0) {
      this.streakMs -= ms;
      if (this.streakMs <= 0) this.streak = 0;
    }

    // Order by progress so leaders move first.
    const order = [...this.cars].sort((a, b) => b.s - a.s);
    for (const c of order) {
      if (c.stopped) {
        c.waitMs += ms;
        if (c.waitMs >= this.cfg.patienceMs) {
          c.stopped = false;
          const p = trafficEscapeCarPos(c);
          this.emit('impatient', p.x, p.y, c.id);
        }
      }
      let limit = c.maxSpeed;
      if (c.stopped) limit = c.s < STOP_S ? Math.min(limit, Math.sqrt(2 * 700 * Math.max(0, STOP_S - c.s))) : 0;
      // Keep a gap to the car ahead in the same lane.
      for (const o of this.cars) {
        if (o === c || o.lane !== c.lane || o.s <= c.s) continue;
        const gap = o.s - o.len - c.s - 10;
        limit = Math.min(limit, Math.max(0, gap) * 5, gap < 30 ? o.speed : limit);
      }
      if (c.speed < limit) c.speed = Math.min(limit, c.speed + 260 * dt);
      else c.speed = Math.max(limit, c.speed - 900 * dt);
      const next = c.s + c.speed * dt;
      c.s = c.stopped ? Math.min(STOP_S, next) : next;
      if (c.stopped && c.s === STOP_S) c.speed = 0;
    }

    // Collisions between crossing traffic inside the box.
    for (let i = 0; i < this.cars.length && !this.over; i += 1) {
      const a = this.cars[i]!;
      if (a.lane > 1 || !this.inBox(a)) continue;
      const pa = trafficEscapeCarPos(a);
      for (let j = 0; j < this.cars.length; j += 1) {
        const b = this.cars[j]!;
        if (b.lane < 2 || !this.inBox(b)) continue;
        const pb = trafficEscapeCarPos(b);
        if (Math.abs(pa.x - pb.x) < (a.wid + b.len) / 2 - 3 && Math.abs(pa.y - pb.y) < (a.len + b.wid) / 2 - 3) {
          this.crashes += 1;
          this.crashesLeft -= 1;
          this.streak = 0;
          this.emit('crash', (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, this.crashesLeft);
          if (this.crashesLeft <= 0) {
            this.end();
            break;
          }
          this.cars = this.cars.filter((k) => k !== a && k !== b);
          i = -1;
          break;
        }
      }
    }
    if (this.over) return;

    const keep: TrafficEscapeCar[] = [];
    for (const c of this.cars) {
      const exit = EXIT_S[c.lane]!;
      if (c.s - c.len > exit) {
        this.exited += 1;
        this.streak += 1;
        this.streakMs = 1800;
        let pts = c.kind === 'ambulance' ? 30 : 10;
        if (!c.everStopped) {
          this.smooth += 1;
          pts += 5;
        }
        if (c.kind === 'ambulance') this.ambulances += 1;
        pts += Math.min(10, this.streak - 1);
        this.bonus += pts;
        const p = trafficEscapeCarPos({ ...c, s: exit - 4 });
        this.emit('exit', p.x, p.y, pts);
        continue;
      }
      keep.push(c);
    }
    this.cars = keep;
    this.score = this.bonus;
  }

  summary(): Record<string, unknown> {
    return { exited: this.exited, smooth: this.smooth, ambulances: this.ambulances, crashes: this.crashes, level: this.level };
  }
}

/** An on-screen point on the car's body (what a finger can actually touch), or null if hidden. */
function tapPoint(c: TrafficEscapeCar): [number, number, number] | null {
  const p = trafficEscapeCarPos(c);
  const hw = (p.vertical ? c.wid : c.len) / 2;
  const hh = (p.vertical ? c.len : c.wid) / 2;
  const x = Math.max(4, Math.min(V.w - 4, p.x));
  const y = Math.max(4, Math.min(V.h - 4, p.y));
  if (Math.abs(x - p.x) > hw - 2 || Math.abs(y - p.y) > hh - 2) return null;
  return [1, Math.round(x), Math.round(y)];
}

/** Seconds until a car reaches the box entry / clears it, at a given speed. */
function boxWindow(c: TrafficEscapeCar, speed: number): [number, number] {
  const v = Math.max(20, speed);
  return [Math.max(0, (STOP_S + 8 - c.s) / v), Math.max(0, (CLEAR_S + c.len - c.s) / v)];
}

export const TRAFFIC_ESCAPE = defineTickGame<TrafficEscapeConfig, TrafficEscapeSim>({
  meta: {
    id: 'traffic-escape',
    name: 'Traffic Escape',
    category: 'racing',
    description:
      'Run the night shift at a busy crossroads. Hold cars at the line or wave them through, keep every lane flowing and prevent collisions.',
    instructions:
      'Tap a car or use the lane controls to hold it before the crossing. Toggle again to release it. Vehicles score 10 points, ambulances score 30, and any vehicle you never stopped adds 5. Exits within 1.8 seconds of each other add up to 10 streak points per exit. Held cars eventually restart and ambulances always proceed. Each collision uses one chance.',
    controls: 'Tap or click a car, or use the on-screen lane controls or arrow keys.',
    displayOrder: 45,
    engineVersion: '1.0.0',
    width: 420,
    height: 620,
    inputBounds: { aMax: TRAFFIC_ESCAPE_ACTIONS.toggleLane, xMax: V.w, yMax: V.h },
    session: { def: 180, min: 180, max: 180 },
    targetScoreByFee: [2857, 2981, 3118, 3282],
    params: {
      startIntervalMs: { kind: 'int', min: 2000, max: 6000, def: 3800, label: 'Gap between cars at start (ms)' },
      minIntervalMs: { kind: 'int', min: 900, max: 3000, def: 1500, label: 'Gap between cars at peak (ms)' },
      carSpeed: { kind: 'int', min: 80, max: 220, def: 135, label: 'Car speed (px/s)' },
      patienceMs: { kind: 'int', min: 3000, max: 12000, def: 6500, label: 'Driver patience (ms)' },
      crashesAllowed: { kind: 'int', min: 1, max: 3, def: 1, label: 'Collisions allowed' },
    },
  },
  create: (seed, cfg) => new TrafficEscapeSim(seed, cfg),
  bot: (sim, rng) => {
    // A careful controller: predicts box-occupancy windows; holds the later arrival of any
    // conflicting pair, releases held cars once their path is clear. One tap per 100ms at most.
    if (sim.elapsedMs % 100 !== 0 || rng() < 0.12) return null;
    const margin = 0.45 + rng() * 0.2;
    // Cars still heading for the box; ones queued behind a held car are not (yet) a threat.
    const moving = sim.cars.filter((c) => !c.stopped && c.s - c.len < CLEAR_S && !(c.speed < 5 && c.s < STOP_S - 20));
    const conflict = (a: TrafficEscapeCar, aGo: boolean): boolean => {
      const [a0, a1] = boxWindow(a, aGo ? a.maxSpeed * 0.75 : a.speed);
      const vertical = a.lane < 2;
      for (const b of moving) {
        if (b === a || b.lane < 2 === vertical) continue;
        const [b0, b1] = boxWindow(b, b.speed > 5 ? b.speed : b.maxSpeed * 0.75);
        if (a0 < b1 + margin && b0 < a1 + margin) return true;
      }
      return false;
    };
    // 1) Hold a car that will meet crossing traffic (the one arriving later), if it can still stop.
    //    Most urgent first.
    const byArrival = [...moving].sort((p, q) => boxWindow(p, p.speed)[0] - boxWindow(q, q.speed)[0]);
    for (const a of byArrival) {
      if (a.kind === 'ambulance' || a.s > STOP_S - 6 || a.s < STOP_S - 160) continue;
      if (!conflict(a, false)) continue;
      const [a0] = boxWindow(a, a.speed);
      let later = true;
      for (const b of moving) {
        if (b.lane < 2 === a.lane < 2) continue;
        const [b0] = boxWindow(b, b.speed);
        if (b0 > a0 && b.kind !== 'ambulance' && b.s < STOP_S - 6) later = false;
      }
      if (!later) continue;
      const tp = tapPoint(a);
      if (tp) return tp;
    }
    // 2) Give a long-waiting held car its turn: hold the cross traffic still able to stop.
    let urgent: TrafficEscapeCar | null = null;
    for (const c of sim.cars) if (c.stopped && c.s >= STOP_S - 50 && c.waitMs > 2800 && (!urgent || c.waitMs > urgent.waitMs)) urgent = c;
    if (urgent && conflict(urgent, true)) {
      let hold: TrafficEscapeCar | null = null;
      for (const b of moving) {
        if (b.lane < 2 === urgent.lane < 2 || b.kind === 'ambulance' || b.s > STOP_S - 6 || b.s < STOP_S - 200) continue;
        if (!hold || b.s > hold.s) hold = b;
      }
      const tp = hold ? tapPoint(hold) : null;
      if (tp) return tp;
    }
    // 3) Release a held car whose path is clear: prefer the axis already flowing, then the longest wait.
    const flowingVertical = moving.some((c) => c.lane < 2 && sim.inBox(c));
    const flowingHorizontal = moving.some((c) => c.lane >= 2 && sim.inBox(c));
    let pick: TrafficEscapeCar | null = null;
    let pickVal = -1;
    for (const c of sim.cars) {
      if (!c.stopped || c.s < STOP_S - 50) continue;
      if (conflict(c, true)) continue;
      const val = c.waitMs + ((c.lane < 2 && flowingVertical) || (c.lane >= 2 && flowingHorizontal) ? 4000 : 0);
      if (val > pickVal) {
        pickVal = val;
        pick = c;
      }
    }
    if (pick) return tapPoint(pick);
    return null;
  },
});
