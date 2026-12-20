import { type Art, note, sprite, vista } from '../../kit/materials';
import { path } from '../../kit/scenery';
import {
  DEEP_SEA_DIVE,
  DEEP_SEA_DIVE_DOCK as DOCK,
  DEEP_SEA_DIVE_H as H,
  DEEP_SEA_DIVE_INPUT_CAP,
  DEEP_SEA_DIVE_RELICS,
  DEEP_SEA_DIVE_VENT_RADIUS,
  DEEP_SEA_DIVE_W as W,
  type DeepSeaDiveConfig,
  type DeepSeaDiveSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple, TickPointer } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { ShootInputBudget } from './input-budget';

const RELIC_COLORS = ['#ffd7a1', '#eadeaf', '#9df3df'] as const;
const MOVEMENT_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', 'A', 'D', 'W', 'S'];
const TIER_LINES = [152, 289, 445];

interface Ui {
  budget: ShootInputBudget;
  pointer: number | null;
  pending: { x: number; y: number } | null;
  target: { x: number; y: number } | null;
  lastHeading: number;
}

function queueTarget(p: TickPointer, ui: Ui): void {
  if (p.y < 72) return;
  ui.pending = { x: Math.round(p.x), y: Math.round(p.y) };
}

function heldDirection(keys: ReadonlySet<string>): number {
  const axisX =
    Number(keys.has('ArrowRight') || keys.has('d') || keys.has('D')) -
    Number(keys.has('ArrowLeft') || keys.has('a') || keys.has('A'));
  const axisY =
    Number(keys.has('ArrowDown') || keys.has('s') || keys.has('S')) -
    Number(keys.has('ArrowUp') || keys.has('w') || keys.has('W'));
  return (axisY + 1) * 3 + axisX + 1;
}

export function create(art: Art) {
  function drawRelic(g: CanvasRenderingContext2D, x: number, y: number, tier: number, now: number): void {
    g.save();
    g.translate(x, y + Math.sin(now / 470 + x) * 2.5);
    const color = RELIC_COLORS[tier]!;
    circle(g, 0, 0, 19, '#101d29bc', '#b8edef5f', 1.2);
    sprite(g, art.prop, 0, 0, 33, 33, 0, 0.72);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 1.5;
    if (tier === 0) {
      g.beginPath();
      g.moveTo(0, 10);
      g.quadraticCurveTo(-16, 1, -10, -7);
      g.quadraticCurveTo(-3, -14, 0, -9);
      g.quadraticCurveTo(3, -14, 10, -7);
      g.quadraticCurveTo(16, 1, 0, 10);
      g.fill();
      g.strokeStyle = '#8b5237';
      for (const edge of [-7, 0, 7]) {
        g.beginPath();
        g.moveTo(0, 7);
        g.lineTo(edge, -6);
        g.stroke();
      }
    } else if (tier === 1) {
      g.save();
      g.rotate(-0.4);
      rrect(g, -11, -9, 22, 18, 6, color, '#fff4c3');
      g.strokeStyle = '#7e6d4b';
      g.beginPath();
      g.arc(1, 1, 5, Math.PI * 0.25, Math.PI * 1.85);
      g.stroke();
      g.restore();
    } else {
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(9, -5);
      g.lineTo(6, 9);
      g.lineTo(-5, 12);
      g.lineTo(-10, -3);
      g.closePath();
      g.fill();
      g.strokeStyle = '#37898a';
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(1, 4);
      g.lineTo(6, 9);
      g.moveTo(1, 4);
      g.lineTo(-10, -3);
      g.stroke();
    }
    g.restore();
  }

  function drawSub(g: CanvasRenderingContext2D, sim: DeepSeaDiveSim, now: number): void {
    g.save();
    g.translate(sim.x, sim.y);
    g.scale(sim.heading, 1);

    path(g, 'M13 -4 78 -28 78 21 13 5Z', '#fffca12b');
    sprite(g, art.hero, 0, 0, 54, 50, Math.sin(now / 440) * 0.06);
    for (let i = 0; i < 4; i++) {
      const a = (now / 650 + i * 0.25) % 1;
      circle(g, -22 - a * 24, -a * a * 22, 1 + a * 2, undefined, '#c1ffff88');
    }
    g.restore();
  }

  function drawWater(g: CanvasRenderingContext2D, now: number): void {
    TIER_LINES.forEach((y, tier) => {
      g.strokeStyle = '#8dd5e343';
      g.lineWidth = 1;
      g.setLineDash([3, 10]);
      g.beginPath();
      g.moveTo(12, y);
      g.lineTo(W - 11, y);
      g.stroke();
      g.setLineDash([]);
      const relic = DEEP_SEA_DIVE_RELICS[tier]!;
      label(g, `${relic.name} · ${relic.points} pts`, 18, y + 11, 11, '#c4e7e4', 'left', 650);
    });

    for (let i = 0; i < 18; i += 1) {
      const y = 104 + ((504 + i * 53 - ((now * (0.014 + (i % 3) * 0.004)) % 504)) % 504);
      const x = ((i * 89 + 44) % W) + Math.sin(now / 740 + i) * 10;
      circle(g, x, y, 1.2 + (i % 4) * 0.45, undefined, '#b7f6ea38');
    }

    // Seafloor terrain, sunken ruins & swaying kelp
    g.fillStyle = '#04121d';
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 28) {
      g.lineTo(x, H - 16 - Math.sin(x * 0.04) * 6);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    // Sunken ruin pillars
    rrect(g, 34, H - 46, 12, 32, 2, 'rgba(30, 58, 74, 0.7)');
    rrect(g, 52, H - 36, 12, 22, 2, 'rgba(30, 58, 74, 0.7)');
    // Swaying kelp
    g.strokeStyle = 'rgba(20, 184, 166, 0.45)';
    g.lineWidth = 3.5;
    for (const kx of [96, 210, 328, 386]) {
      const sway = Math.sin(now / 520 + kx) * 7;
      g.beginPath();
      g.moveTo(kx, H - 12);
      g.quadraticCurveTo(kx + sway, H - 36, kx + sway * 1.4, H - 58);
      g.stroke();
    }
  }

  const client: TickClientGame<DeepSeaDiveConfig, DeepSeaDiveSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [294, 441, 588], 0.12, 0.065, 1617),
    def: DEEP_SEA_DIVE,
    backdrop: '#071a25',
    initUi: () => ({
      budget: new ShootInputBudget(DEEP_SEA_DIVE_INPUT_CAP, 1400),
      pointer: null,
      pending: null,
      target: null,
      lastHeading: 4,
    }),
    pointerDown: (_sim, p, ui) => {
      if (ui.pointer !== null || p.y < 72) return null;
      ui.pointer = p.id;
      queueTarget(p, ui);
      return null;
    },
    pointerMove: (_sim, p, ui) => {
      if (ui.pointer !== p.id) return null;
      const previous = ui.pending ?? ui.target;
      if (!previous || Math.max(Math.abs(previous.x - p.x), Math.abs(previous.y - p.y)) >= 13) queueTarget(p, ui);
      return null;
    },
    pointerUp: (_sim, p, ui) => {
      if (ui.pointer === p.id) ui.pointer = null;
      return null;
    },
    tick: (sim, ui, keys) => {
      const heading = heldDirection(keys);
      if (heading !== ui.lastHeading && ui.budget.can(sim.elapsedMs, false)) {
        ui.lastHeading = heading;
        ui.target = null;
        ui.pending = null;
        return ui.budget.use(sim.elapsedMs, [[1, heading]]);
      }
      if (heading !== 4 || !ui.pending || !ui.budget.can(sim.elapsedMs, true)) return null;
      ui.target = ui.pending;
      ui.pending = null;
      const action: TickInputTuple = [0, ui.target.x, ui.target.y];
      return ui.budget.use(sim.elapsedMs, [action]);
    },
    captureKeys: MOVEMENT_KEYS,
    hud: (sim) => [
      { label: 'Sector', value: sim.sector },
      { label: 'Recovered', value: sim.recovered, tone: 'good' },
    ],
    audioParams: (sim, cfg) => ({
      speed: Math.min(1, Math.hypot(sim.goalX - sim.x, sim.goalY - sim.y) / 140),
      tension: Math.max(0, Math.min(1, 1 - sim.tankMs / Math.max(1, cfg.airSeconds * 1000))),
      intensity: sim.inVent ? 0.9 : 0.45,
    }),
    onFx: (fx, api) => {
      if (fx.kind === 'relic' && fx.x !== undefined && fx.y !== undefined) {
        api.burst(fx.x, fx.y, '#a9ecdf', 9, 92);
        api.gameSfx?.('treasureChime', { pan: (fx.x / W) * 2 - 1 });
      } else if (fx.kind === 'bank') {
        api.burst(DOCK.x, DOCK.y, '#b9ffd8', 18, 145);
        api.pop(DOCK.x, DOCK.y + 30, `+${fx.v ?? 0} banked`, '#d4ffdf');
        api.gameSfx?.('depthMilestone');
      } else if (fx.kind === 'sector') {
        api.gameSfx?.('diveMove');
      } else if (fx.kind === 'air') {
        api.gameSfx?.('hazardHit');
      }
    },
    draw: (g, sim, ui, now, cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#03264080',
        '#030b19c0',
      );
      drawWater(g, now);
      const air = sim.tankMs / (cfg.airSeconds * 1000);
      const airColor = air > 0.3 ? '#8decda' : '#ffb397';
      label(g, 'AIR', 20, 23, 11, '#ceeaea', 'left');
      label(g, `${Math.ceil(sim.tankMs / 1000)} s`, 208, 23, 13, airColor, 'right');
      rrect(g, 20, 34, 188, 14, 7, '#0b222b', '#80b6bb');
      if (air > 0) rrect(g, 23, 37, Math.max(2, 182 * air), 8, 4, airColor);
      label(g, `CARGO ${sim.cargoCount}/${cfg.cargoSlots}`, W - 20, 24, 12, '#ceeaea', 'right');
      label(g, `${sim.cargoValue} pts to bank`, W - 20, 41, 14, '#fce7b2', 'right', 800);
      if (sim.inVent) label(g, 'Thermal vent · air draining faster', 20, 66, 12, '#ffe5bc', 'left', 750);
      else if (sim.cargoFull) label(g, 'Cargo full · return to dock', 20, 66, 12, '#d3fff0', 'left', 750);

      rrect(
        g,
        DOCK.x - DOCK.halfWidth,
        87,
        DOCK.halfWidth * 2,
        DOCK.bottom - 87,
        9,
        sim.docked ? '#acf9df56' : '#7bf9de22',
        '#a2ffde',
        1.7,
      );
      label(g, 'Dock', DOCK.x, 77, 13, '#dcffe9');
      for (const vent of sim.vents) {
        const r = DEEP_SEA_DIVE_VENT_RADIUS;
        const heat = g.createRadialGradient(vent.x, vent.y, 0, vent.x, vent.y, r);
        heat.addColorStop(0, '#ffa77a70');
        heat.addColorStop(1, '#ff905e06');
        g.fillStyle = heat;
        g.beginPath();
        g.arc(vent.x, vent.y, r, 0, Math.PI * 2);
        g.fill();
        circle(g, vent.x, vent.y, r, undefined, '#f5a57c8f');
        for (let n = 0; n < 3; n += 1) {
          const phase = (now / 900 + n / 3) % 1;
          circle(
            g,
            vent.x + Math.sin(phase * 9 + n) * 6,
            vent.y + 10 - phase * 22,
            2 + phase * 1.5,
            undefined,
            '#ffe7a996',
          );
        }
      }

      for (const relic of sim.relics) drawRelic(g, relic.x, relic.y, relic.tier, now);
      if (ui.target && Math.hypot(sim.goalX - sim.x, sim.goalY - sim.y) > 14) {
        circle(g, sim.goalX, sim.goalY, 8, undefined, '#c4f9f6a9', 1.3);
        circle(g, sim.goalX, sim.goalY, 2, '#e5ffe8d8');
      }
      drawSub(g, sim, now);
      if (sim.outOfAir) {
        rrect(g, 58, 279, W - 116, 82, 18, '#182d38', '#efb993', 2);
        label(g, 'Out of air', W / 2, 307, 23, '#fff4d8', 'center', 850);
        label(g, 'Only docked cargo scored', W / 2, 338, 13, '#d4e5e8');
      }
    },
  };

  return function DeepSeaDiveGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
