import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  ENDLESS_ROAD,
  ENDLESS_ROAD_ACTION,
  ENDLESS_ROAD_CELL,
  ENDLESS_ROAD_H,
  ENDLESS_ROAD_HOP_MS,
  ENDLESS_ROAD_W,
  type EndlessRoadConfig,
  type EndlessRoadRow,
  type EndlessRoadSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickEmit } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const W = ENDLESS_ROAD_W;
const H = ENDLESS_ROAD_H;
const C = ENDLESS_ROAD_CELL;
const BASE = H - 70;

interface HopDust {
  x: number;
  row: number;
  start: number;
  until: number;
}

interface Ui {
  cam: number;
  last: number;
  start: { x: number; y: number } | null;
  swiped: boolean;
  from: { x: number; row: number };
  pos: { x: number; row: number };
  dust: { x: number; y: number; r: number; s: number }[];
  hops: HopDust[];
}

const CAR_COLORS = ['#f87171', '#60a5fa', '#fbbf24', '#a78bfa'];
const KEY_ACT: Record<string, number> = {
  ArrowUp: 0,
  w: 0,
  W: 0,
  ' ': 0,
  ArrowRight: 1,
  d: 1,
  D: 1,
  ArrowDown: 2,
  s: 2,
  S: 2,
  ArrowLeft: 3,
  a: 3,
  A: 3,
};

/** Screen y of the bottom edge of a world row. */
const rowY = (ui: Ui, row: number) => BASE - (row - ui.cam) * C;

const hop = (sim: EndlessRoadSim, a: number): TickEmit =>
  sim.over || sim.hopping() || !sim.meter.room(sim.elapsedMs) ? null : [a];

export function create(art: Art) {
  function drawRow(
    g: CanvasRenderingContext2D,
    sim: EndlessRoadSim,
    r: EndlessRoadRow,
    idx: number,
    y0: number,
    now: number,
  ): void {
    const y = y0 - C;
    const t = sim.elapsedMs;
    if (r.kind === 'grass') {
      g.fillStyle = idx % 2 === 0 ? '#57b08d' : '#439978';
      g.fillRect(0, y, W, C);
      for (let n = 0; n < 22; n++)
        artPath(
          g,
          'M-5 0 -6 -4 0 -2 2 -9 4 -3 9 -5 5 0Z',
          '#16473155',
          (idx * 11 + n * 89) % W,
          y + 11 + ((n * 17) % (C - 12)),
        );
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 6; i += 1) {
        const fx = ((idx * 97 + i * 61) % W) + 4;
        const fy = y + 8 + ((idx * 13 + i * 17) % 24);
        circle(g, fx, fy, 1.6, i % 2 ? 'rgba(254,240,138,0.8)' : 'rgba(255,255,255,0.6)');
      }
      for (const c of r.trees) {
        const cx = c * C + C / 2;
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.beginPath();
        g.ellipse(cx + 3, y + C - 6, 15, 5, 0, 0, Math.PI * 2);
        g.fill();
        rrect(g, cx - 3, y + C - 16, 6, 12, 2, '#7c4a24');
        circle(g, cx, y + 14, 14, gloss(g, cx, y + 14, 14, '#bbf7d0', '#15803d'));
        circle(g, cx - 8, y + 20, 9, '#22a052');
        circle(g, cx + 8, y + 19, 9, '#1f9a4c');
      }
      if (r.coinCol >= 0) {
        const cx = r.coinCol * C + C / 2;
        const w = Math.max(2, Math.abs(Math.cos(now / 200 + idx)) * 9);
        g.save();
        g.shadowColor = '#facc15';
        g.shadowBlur = 10;
        g.beginPath();
        g.ellipse(cx, y + C / 2 + Math.sin(now / 250) * 2, w, 9, 0, 0, Math.PI * 2);
        g.fillStyle = gloss(g, cx, y + C / 2, 9, '#fef9c3', '#d97706');
        g.fill();
        g.restore();
      }
      return;
    }
    if (r.kind === 'road') {
      g.fillStyle = '#363d4d';
      g.fillRect(0, y, W, C);
      // Guardrail posts along road shoulders.
      g.fillStyle = '#94a3b8';
      g.fillRect(0, y + 2, 10, C - 4);
      g.fillRect(W - 10, y + 2, 10, C - 4);
      const prev = sim.rows[idx - 1];
      if (prev?.kind === 'road') {
        g.fillStyle = 'rgba(255,255,255,0.55)';
        for (let x = 14; x < W - 14; x += 34) g.fillRect(x, y + C - 1.5, 18, 3);
      } else {
        g.fillStyle = '#cbd5e1';
        g.fillRect(0, y + C - 3, W, 3);
      }
      for (const it of r.items) {
        const x = sim.itemX(r, it, t);
        if (x > W + 10 || x + it.len < -10) continue;
        const color = CAR_COLORS[it.look % CAR_COLORS.length]!;
        // Contact shadow.
        g.fillStyle = 'rgba(0,0,0,0.32)';
        g.fillRect(x + 3, y + C - 9, it.len, 6);
        // Visible wheels along top and bottom edges.
        g.fillStyle = '#0f172a';
        g.fillRect(x + 6, y + 4, 9, 4);
        g.fillRect(x + it.len - 15, y + 4, 9, 4);
        g.fillRect(x + 6, y + C - 8, 9, 4);
        g.fillRect(x + it.len - 15, y + C - 8, 9, 4);

        // Headlight beam cone.
        g.fillStyle = 'rgba(254, 240, 138, 0.14)';
        g.beginPath();
        if (r.dir > 0) {
          g.moveTo(x + it.len, y + 10);
          g.lineTo(x + it.len + 26, y + 4);
          g.lineTo(x + it.len + 26, y + C - 4);
          g.lineTo(x + it.len, y + C - 10);
        } else {
          g.moveTo(x, y + 10);
          g.lineTo(x - 26, y + 4);
          g.lineTo(x - 26, y + C - 4);
          g.lineTo(x, y + C - 10);
        }
        g.closePath();
        g.fill();

        rrect(g, x, y + 7, it.len, C - 14, 9, color, 'rgba(0,0,0,0.35)', 1.2);
        // Roof specular highlight.
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(x + 6, y + 9, it.len - 12, 2);
        // cabin/windows
        const long = it.len > C;
        const cabW = long ? it.len - 16 : it.len * 0.5;
        const cabX = r.dir > 0 ? x + (long ? 6 : it.len * 0.18) : x + it.len - cabW - (long ? 6 : it.len * 0.18);
        rrect(g, cabX, y + 11, cabW, C - 22, 5, 'rgba(219,234,254,0.88)');
        if (long) {
          g.fillStyle = color;
          for (let wx = cabX + 14; wx < cabX + cabW - 6; wx += 16) g.fillRect(wx, y + 11, 3, C - 22);
        }
        // headlights & tail lights
        sprite(g, art.prop, x + it.len / 2, y + C / 2, C * 0.88, C * 0.88);
        const hx = r.dir > 0 ? x + it.len - 3 : x + 1;
        const tx = r.dir > 0 ? x + 1 : x + it.len - 3;
        g.fillStyle = '#fef9c3';
        g.fillRect(hx, y + 10, 2.5, 4);
        g.fillRect(hx, y + C - 14, 2.5, 4);
        g.fillStyle = '#ef4444';
        g.fillRect(tx, y + 10, 2, 4);
        g.fillRect(tx, y + C - 14, 2, 4);
      }
      return;
    }
    if (r.kind === 'river') {
      const grd = g.createLinearGradient(0, y, 0, y + C);
      grd.addColorStop(0, '#38bdf8');
      grd.addColorStop(1, '#0284c7');
      g.fillStyle = grd;
      g.fillRect(0, y, W, C);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 4; i += 1) {
        const wx = ((((i * 97 + (now / 30) * r.dir + idx * 41) % (W + 40)) + W + 40) % (W + 40)) - 20;
        g.beginPath();
        g.moveTo(wx, y + 10 + i * 7);
        g.quadraticCurveTo(wx + 8, y + 6 + i * 7, wx + 16, y + 10 + i * 7);
        g.stroke();
      }
      for (const it of r.items) {
        const x = sim.itemX(r, it, t);
        if (x > W + 10 || x + it.len < -10) continue;
        rrect(g, x, y + 6, it.len, C - 12, 12, '#92582a', 'rgba(69,26,3,0.6)', 1.2);
        g.fillStyle = 'rgba(255,255,255,0.15)';
        g.fillRect(x + 8, y + 10, it.len - 16, 3);
        g.strokeStyle = 'rgba(69,26,3,0.6)';
        g.lineWidth = 1;
        for (const ex of [x + 9, x + it.len - 9]) circle(g, ex, y + C / 2, 6, '#c08552', 'rgba(69,26,3,0.6)', 1);
      }
      return;
    }
    // rail
    g.fillStyle = '#8b8378';
    g.fillRect(0, y, W, C);
    g.fillStyle = '#5b4636';
    for (let x = 2; x < W; x += 16) g.fillRect(x, y + 6, 6, C - 12);
    g.fillStyle = '#d1d5db';
    g.fillRect(0, y + 11, W, 3);
    g.fillRect(0, y + C - 14, W, 3);
    const warn = sim.trainWarning(r, t);
    const tx = sim.trainX(r, t);
    // signal post
    rrect(g, 4, y - 2, 12, 18, 3, '#1f2937');
    const blink = (warn || tx !== null) && Math.floor(now / 160) % 2 === 0;
    circle(g, 10, y + 7, 4, blink ? '#ef4444' : '#4b5563');
    if (blink) {
      g.save();
      g.shadowColor = '#ef4444';
      g.shadowBlur = 12;
      circle(g, 10, y + 7, 4, '#f87171');
      g.restore();
    }
    if (tx !== null) {
      rrect(g, tx, y + 4, 360, C - 8, 10, '#dc2626', 'rgba(0,0,0,0.35)', 1);
      g.fillStyle = 'rgba(219,234,254,0.85)';
      for (let wx = tx + 18; wx < tx + 340; wx += 30) g.fillRect(wx, y + 10, 18, 10);
      g.fillStyle = '#fef9c3';
      g.fillRect(r.dir > 0 ? tx + 354 : tx + 2, y + 14, 4, 10);
    }
  }

  function drawPlayer(g: CanvasRenderingContext2D, sim: EndlessRoadSim, ui: Ui, now: number): void {
    let x = sim.px;
    let row = sim.row;
    let lift = 0;
    if (sim.hopping()) {
      const k = 1 - (sim.hopUntil - sim.elapsedMs) / ENDLESS_ROAD_HOP_MS;
      x = ui.from.x + (sim.px - ui.from.x) * k;
      row = ui.from.row + (sim.row - ui.from.row) * k;
      lift = Math.sin(k * Math.PI) * 14;
    } else ui.pos = { x: sim.px, row: sim.row };
    const y = rowY(ui, row) - C / 2;
    if (sim.death === 'water') {
      for (let i = 0; i < 3; i += 1) {
        const k = (now / 700 + i / 3) % 1;
        circle(g, x, y, 6 + k * 18, undefined, `rgba(255,255,255,${0.8 * (1 - k)})`, 2);
      }
      return;
    }
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.beginPath();
    g.ellipse(x, y + 12, 12 - lift * 0.3, 4, 0, 0, Math.PI * 2);
    g.fill();
    const squash = sim.death === 'car' || sim.death === 'train' ? 0.35 : 1;
    g.save();
    g.translate(x, y - lift + (1 - squash) * 10);
    g.scale(1 + (1 - squash), squash);
    sprite(g, art.hero, 0, 0, C, C, (sim.lastDir * Math.PI) / 2);
    g.restore();
  }

  const client: TickClientGame<EndlessRoadConfig, EndlessRoadSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [310, 465, 620], 0.12, 0.065, 1705),
    def: ENDLESS_ROAD,
    backdrop: '#7aba5e',
    initUi: (sim) => ({
      cam: sim.row - 3,
      last: 0,
      start: null,
      swiped: false,
      from: { x: sim.px, row: sim.row },
      pos: { x: sim.px, row: sim.row },
      dust: Array.from({ length: 26 }, () => ({
        x: Math.random() * W,
        y: Math.random() * 90,
        r: 10 + Math.random() * 26,
        s: 0.5 + Math.random(),
      })),
      hops: [],
    }),
    pointerDown: (_s, p, ui) => {
      ui.start = { x: p.x, y: p.y };
      ui.swiped = false;
    },
    pointerMove: (sim, p, ui) => {
      const st = ui.start;
      if (!st || ui.swiped) return null;
      const dx = p.x - st.x;
      const dy = p.y - st.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return null;
      ui.swiped = true;
      if (Math.abs(dx) > Math.abs(dy))
        return hop(sim, dx > 0 ? ENDLESS_ROAD_ACTION.right : ENDLESS_ROAD_ACTION.left);
      return hop(sim, dy > 0 ? ENDLESS_ROAD_ACTION.down : ENDLESS_ROAD_ACTION.up);
    },
    pointerUp: (sim, p, ui) => {
      const tap = ui.start && !ui.swiped;
      ui.start = null;
      ui.swiped = false;
      if (!tap) return null;
      // tap: the outer edges sidestep, anywhere else hops forward
      if (p.x < W * 0.2) return hop(sim, ENDLESS_ROAD_ACTION.left);
      if (p.x > W * 0.8) return hop(sim, ENDLESS_ROAD_ACTION.right);
      return hop(sim, ENDLESS_ROAD_ACTION.up);
    },
    keyDown: (sim, key) => (key in KEY_ACT ? hop(sim, KEY_ACT[key]!) : null),
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
    hud: (sim) => [
      { label: 'Rows', value: sim.maxRow, tone: 'accent' },
      { label: 'Coins', value: sim.coinsTaken },
    ],
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 0;
      const y = rowY(ui, fx.y ?? 0) - C / 2;
      const pan = (x / W) * 2 - 1;
      switch (fx.kind) {
        case 'hop': {
          const hNow = performance.now();
          ui.hops.push({ x: ui.pos.x, row: ui.pos.row, start: hNow, until: hNow + 280 });
          ui.from = { ...ui.pos };
          api.gameSfx?.('roadHop', { pan });
          break;
        }
        case 'coin':
          api.burst(x, y, '#facc15', 12, 150);
          api.pop(x, y - 18, `+${fx.v}`, '#fde68a', 16);
          api.gameSfx?.('safeZone', { pan });
          break;
        case 'milestone':
          api.pop(W / 2, 120, `${fx.v} ROWS!`, '#ffffff', 26);
          api.gameSfx?.('safeZone', { pitchShift: 1.18 });
          break;
        case 'die':
          if (fx.text === 'water') {
            api.burst(x, y, '#bae6fd', 22, 180);
            api.gameSfx?.('waterSplash', { pan });
          } else if (fx.text === 'storm') {
            api.burst(x, y, '#d6b98c', 26, 200);
            api.gameSfx?.('trafficPass', { pan });
          } else {
            api.burst(x, y, '#5eead4', 20, 220);
            api.shake(10);
            api.gameSfx?.('trafficPass', { pan });
          }
          api.sfx('lose');
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#4e350d80',
        '#030b19c0',
      );
      const dt = ui.last ? Math.min(0.05, (now - ui.last) / 1000) : 0;
      ui.last = now;
      const target = Math.max(sim.row - 3, sim.storm - 1.5);
      ui.cam += (target - ui.cam) * Math.min(1, dt * 5);
      const lo = Math.max(0, Math.floor(ui.cam) - 3);
      const hi = Math.ceil(ui.cam + H / C + 2);
      g.fillStyle = '#7aba5e';
      g.globalAlpha = 0.55;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      for (let i = hi; i >= lo; i -= 1) {
        const r = sim.rows[i];
        if (!r) continue;
        drawRow(g, sim, r, i, rowY(ui, i), now);
      }

      // Hop dust rings.
      for (let i = ui.hops.length - 1; i >= 0; i -= 1) {
        const h = ui.hops[i]!;
        if (now >= h.until) {
          ui.hops.splice(i, 1);
          continue;
        }
        const ht = (now - h.start) / (h.until - h.start);
        const hy = rowY(ui, h.row) - C / 2 + 8;
        g.save();
        g.globalAlpha = (1 - ht) * 0.55;
        circle(g, h.x, hy, 5 + ht * 13, undefined, '#fef3c7', 1.8);
        g.restore();
      }

      drawPlayer(g, sim, ui, now);

      // Warm golden-hour sunset horizon wash at the top edge.
      const sunset = g.createLinearGradient(0, 0, 0, 88);
      sunset.addColorStop(0, 'rgba(251, 146, 60, 0.28)');
      sunset.addColorStop(0.55, 'rgba(244, 114, 182, 0.10)');
      sunset.addColorStop(1, 'rgba(251, 146, 60, 0)');
      g.fillStyle = sunset;
      g.fillRect(0, 0, W, 88);

      // the dust storm rolling in from behind
      const sy = rowY(ui, sim.storm);
      if (sy < H + 60) {
        const grd = g.createLinearGradient(0, sy - 70, 0, sy + 20);
        grd.addColorStop(0, 'rgba(214,185,140,0)');
        grd.addColorStop(0.6, 'rgba(180,140,90,0.75)');
        grd.addColorStop(1, 'rgba(120,85,50,0.95)');
        g.fillStyle = grd;
        g.fillRect(0, sy - 70, W, 90);
        g.fillStyle = 'rgba(120,85,50,0.95)';
        g.fillRect(0, sy + 20, W, Math.max(0, H - sy));
        for (const d of ui.dust) {
          const x = ((d.x + now * 0.05 * d.s) % (W + 60)) - 30;
          g.fillStyle = 'rgba(214,185,140,0.35)';
          g.beginPath();
          g.arc(x, sy - 30 + d.y * 0.6 + Math.sin(now / 400 + d.x) * 6, d.r * 0.7, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (sim.elapsedMs < 3000 && !sim.over) {
        g.globalAlpha = Math.max(0, 1 - sim.elapsedMs / 3000);
        rrect(g, 30, 70, W - 60, 44, 14, 'rgba(15,23,42,0.6)');
        label(g, 'Tap to hop · swipe to sidestep', W / 2, 92, 15, '#f8fafc', 'center', 800);
        g.globalAlpha = 1;
      }
      if (sim.over) {
        const msg: Record<string, string> = {
          car: 'SPLAT!',
          train: 'WHOOSH!',
          water: 'SPLASH!',
          storm: 'SWEPT AWAY!',
          edge: 'DRIFTED OFF!',
        };
        rrect(g, 30, H / 2 - 70, W - 60, 96, 18, 'rgba(15,23,42,0.8)', 'rgba(255,255,255,0.3)', 1.5);
        label(
          g,
          sim.death ? (msg[sim.death] ?? 'OUCH!') : "TIME'S UP!",
          W / 2,
          H / 2 - 38,
          28,
          sim.death ? '#fda4af' : '#a7f3d0',
          'center',
          900,
        );
        label(g, `${sim.maxRow} rows · ${sim.coinsTaken} coins`, W / 2, H / 2 - 4, 15, '#e2e8f0');
      }
    },
  };

  return function EndlessRoadGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
