import {
  BOAT_RACING,
  BOAT_RACING_ACTIONS as ACTION,
  BOAT_RACING_VIEW as V,
  type BoatRacingConfig,
  type BoatRacingSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawButton, inButton, rateOk, steerFrom } from './racing-ui';

interface Ui {
  steer: Map<number, -1 | 1>;
  sent: number[];
}

const LEFT = { x: 56, y: 553, r: 32 };
const RIGHT = { x: 142, y: 553, r: 32 };
const BOOST = { x: 355, y: 553, r: 38 };
const BANK_STEP = 20;

function distanceAt(sim: BoatRacingSim, y: number): number {
  return sim.distance + (V.boatY - y) / V.scale;
}

function drawFineWater(g: CanvasRenderingContext2D, sim: BoatRacingSim, now: number): void {
  const grid = 44;
  const first = Math.floor(distanceAt(sim, V.h) / grid);
  const last = Math.ceil(distanceAt(sim, 0) / grid);
  for (let row = first; row <= last; row += 1) {
    const distance = row * grid;
    const y = V.boatY - (distance - sim.distance) * V.scale;
    const center = sim.centerAt(distance);
    const halfWidth = sim.halfWidthAt(distance);
    for (let i = -2; i <= 2; i += 1) {
      const x = center + i * 38 + Math.sin(i * 8 + row * 1.8 + now / 680) * 9;
      const length = 9 + 8 * Math.sin(row * 9 + i);
      g.fillStyle = row % 3 === 0 ? 'rgba(159,242,219,.29)' : 'rgba(194,240,255,.14)';
      rrect(g, x, y, length, 2, 1, g.fillStyle);
    }
    if (row % 3 !== 0) continue;
    for (const side of [-1, 1]) {
      const x = center + side * (halfWidth + 11);
      circle(g, x, y, 5, '#856b59');
      circle(g, x + side * 4, y + 5, 4, '#baa180');
      circle(g, x + side * 9, y + 9, 5, '#486761');
      circle(g, x + side * 12, y + 12, 3, '#769478');
    }
  }
  // Flowing water foam & sun glints
  g.fillStyle = 'rgba(224,242,254,0.18)';
  for (let i = 0; i < 6; i += 1) {
    const wy = ((sim.distance * V.scale + i * 110) % (V.h + 40)) - 20;
    const wx = sim.centerAt(distanceAt(sim, wy)) + Math.sin(i * 2.3) * 45;
    g.fillRect(wx - 8, wy, 16, 2);
  }
}

function drawChannel(g: CanvasRenderingContext2D, sim: BoatRacingSim, now: number): void {
  const shore = g.createLinearGradient(0, 0, V.w, V.h);
  shore.addColorStop(0, '#cfad7e');
  shore.addColorStop(0.55, '#8c725f');
  shore.addColorStop(1, '#d0a984');
  g.fillStyle = shore;
  g.fillRect(0, 0, V.w, V.h);

  const water = g.createLinearGradient(0, 0, V.w, V.h);
  water.addColorStop(0, '#23a695');
  water.addColorStop(0.4, '#0a756e');
  water.addColorStop(1, '#15435e');
  g.beginPath();
  for (let y = 0; y <= V.h; y += BANK_STEP) {
    const distance = distanceAt(sim, y);
    g.lineTo(sim.centerAt(distance) - sim.halfWidthAt(distance), y);
  }
  for (let y = V.h; y >= 0; y -= BANK_STEP) {
    const distance = distanceAt(sim, y);
    g.lineTo(sim.centerAt(distance) + sim.halfWidthAt(distance), y);
  }
  g.closePath();
  g.fillStyle = water;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#e0dfbc';
  g.stroke();

  g.lineWidth = 1;
  g.strokeStyle = 'rgba(166,238,219,.38)';
  for (const side of [-1, 1]) {
    g.beginPath();
    for (let y = 0; y <= V.h; y += BANK_STEP) {
      const distance = distanceAt(sim, y);
      g.lineTo(sim.centerAt(distance) + side * (sim.halfWidthAt(distance) - 10), y);
    }
    g.stroke();
  }
  drawFineWater(g, sim, now);
}

function drawGates(g: CanvasRenderingContext2D, sim: BoatRacingSim, now: number): void {
  for (const gate of sim.gates) {
    const y = V.boatY - (gate.distance - sim.distance) * V.scale;
    if (y < -16 || y > V.h) continue;
    const active = gate === sim.gates[0];
    const light = active ? '#ffe0a4' : '#d3e9dc';
    g.save();
    g.strokeStyle = light;
    g.globalAlpha = active ? 0.88 : 0.55;
    g.lineWidth = 2;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.moveTo(gate.x - gate.halfWidth, y);
    g.lineTo(gate.x + gate.halfWidth, y);
    g.stroke();
    g.restore();

    for (const side of [-1, 1]) {
      const x = gate.x + gate.halfWidth * side;
      const hue = side === -1 ? '#ffc16e' : '#b9f6ec';
      const pulse = active ? Math.sin(now / 160) * 2 : 0;
      circle(g, x, y, 12 + pulse, 'rgba(165,240,228,.2)');
      circle(g, x + 2, y + 2, 8, '#153747');
      circle(g, x, y, 7, hue, '#194c55', 2);
      circle(g, x, y, 2.3, '#fff8e8');
    }
  }
}

function drawBoat(g: CanvasRenderingContext2D, sim: BoatRacingSim, now: number): void {
  const boosting = sim.boostMs > 0;
  const length = 20 + sim.speed / 4 + (boosting ? 26 : 0);
  g.save();
  g.translate(sim.x, V.boatY);
  g.rotate(sim.lateral / 395);
  const wake = g.createLinearGradient(0, 10, 0, length);
  wake.addColorStop(0, boosting ? '#f5e7b0' : '#d1fff3');
  wake.addColorStop(1, 'rgba(187,243,224,0)');
  g.strokeStyle = wake;
  g.lineWidth = boosting ? 3.5 : 2.5;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 6, 16);
    g.bezierCurveTo(side * 6, length / 2, side * (15 + Math.sin(now / 140) * 4), length * 0.72, side * 34, length);
    g.stroke();
  }

  g.globalAlpha = sim.bankCooldown > 450 && Math.floor(now / 85) % 2 ? 0.55 : 1;
  g.fillStyle = '#193647';
  g.beginPath();
  g.moveTo(2, -26);
  g.quadraticCurveTo(14, -11, 16, 6);
  g.lineTo(12, 25);
  g.lineTo(-9, 25);
  g.lineTo(-12, 8);
  g.quadraticCurveTo(-10, -12, 2, -26);
  g.closePath();
  g.fill();

  const hull = g.createLinearGradient(-12, 0, 13, 0);
  hull.addColorStop(0, '#dd824c');
  hull.addColorStop(0.4, '#fff2cc');
  hull.addColorStop(1, '#f4af6f');
  g.fillStyle = hull;
  g.beginPath();
  g.moveTo(0, -28);
  g.quadraticCurveTo(11, -13, 12, 3);
  g.lineTo(9, 20);
  g.lineTo(-9, 20);
  g.lineTo(-12, 3);
  g.quadraticCurveTo(-11, -13, 0, -28);
  g.closePath();
  g.fill();
  rrect(g, -6, -7, 12, 20, 5, '#34556a', '#9b642e', 1.2);
  rrect(g, -5, -6, 10, 5, 2, '#baeae8');
  // Windshield specular glint + bow spray
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.fillRect(-4, -5, 4, 2);
  rrect(g, -2, 15, 4, 8, 1.5, '#213e48');
  for (let i = 0; i < 3; i += 1) {
    const sy = 24 + ((now * 0.08 + i * 7) % 18);
    circle(g, (i - 1) * 3, sy, 2.2 - i * 0.3, 'rgba(224,242,254,0.65)');
  }
  g.restore();
}

const client: TickClientGame<BoatRacingConfig, BoatRacingSim, Ui> = {
  def: BOAT_RACING,
  backdrop: '#0e3f47',
  initUi: () => ({ steer: new Map(), sent: [] }),
  captureKeys: ['ArrowLeft', 'ArrowRight', ' '],
  pointerDown: (s, p, ui) => {
    if (inButton(LEFT, p.x, p.y)) ui.steer.set(p.id, -1);
    else if (inButton(RIGHT, p.x, p.y)) ui.steer.set(p.id, 1);
    else if (inButton(BOOST, p.x, p.y) && s.charge > 0 && !s.boostMs && rateOk(ui.sent, s.elapsedMs)) return [ACTION.boost];
  },
  pointerUp: (_s, p, ui) => { ui.steer.delete(p.id); },
  keyDown: (s, key, ui) => {
    if (key === ' ' && s.charge > 0 && !s.boostMs && rateOk(ui.sent, s.elapsedMs)) return [ACTION.boost];
  },
  tick: (s, ui, keys): TickInputTuple | null => {
    const held = [...ui.steer.values()];
    const steer = steerFrom(keys, held.includes(-1), held.includes(1));
    return steer !== s.steer && rateOk(ui.sent, s.elapsedMs) ? [ACTION.steer, steer + 1] : null;
  },
  hud: (s) => [
    { label: 'Gates', value: s.cleared, tone: 'good' },
    { label: 'Streak', value: s.streak, tone: 'accent' },
    { label: 'Hull', value: s.hull, tone: s.hull <= 1 ? 'bad' : undefined },
  ],
  audioParams: (s) => ({
    speed: s.boostMs > 0 ? 0.95 : 0.55,
    intensity: s.steer !== 0 ? 0.85 : 0.6,
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? V.w / 2;
    const y = fx.y ?? V.boatY;
    const pan = (x / V.w) * 2 - 1;
    if (fx.kind === 'gate') {
      api.gameSfx?.('gateClear', { pan });
      api.burst(x, y, '#c6ffe8', 10, 90);
      api.pop(x, y - 18, `+${fx.v}`, '#eefeda', 18);
    }
    if (fx.kind === 'miss') {
      api.gameSfx?.('waterSpray', { pan });
      api.pop(x, y - 22, 'MISSED', '#ffe1af', 14);
    }
    if (fx.kind === 'boost') {
      api.gameSfx?.('wakeBoost', { pan });
      api.burst(x, y + 12, '#ffdc8e', 14, 140);
    }
    if (fx.kind === 'bank') {
      api.gameSfx?.('buoyHit', { pan });
      api.shake(7);
      api.burst(x, y, '#ffb986', 18, 110);
      api.pop(x, y - 22, 'HULL HIT', '#ffd4b2', 16);
    }
  },
  draw: (g, s, ui, now) => {
    drawChannel(g, s, now);
    drawGates(g, s, now);
    drawBoat(g, s, now);
    drawButton(g, LEFT, '←', '#5187aa', s.steer < 0);
    drawButton(g, RIGHT, '→', '#5187aa', s.steer > 0);
    drawButton(g, BOOST, 'BOOST', '#d0954e', s.boostMs > 0, s.charge > 0 || s.boostMs > 0, String(s.charge));

    if (s.over) {
      rrect(g, 40, 273, 340, 78, 15, '#143645', '#c8eecf', 2);
      label(g, s.timeUp ? 'RACE COMPLETE' : 'HULL LOST', V.w / 2, 300, 23, '#f7f7dd', 'center', 850);
      label(g, `${s.cleared} gates · ${s.score} points`, V.w / 2, 328, 15, '#b7f3e1', 'center', 750);
    }
  },
};

export default function BoatRacingGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
