import {
  TRAFFIC_ESCAPE,
  TRAFFIC_ESCAPE_ACTIONS as ACTION,
  TRAFFIC_ESCAPE_VIEW as V,
  trafficEscapeCarPos,
  type TrafficEscapeCar,
  type TrafficEscapeConfig,
  type TrafficEscapeSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawTopCar, rateOk, RACING_CAR_COLORS } from './racing-ui';

interface Ui {
  map: HTMLCanvasElement;
  sent: number[];
}

const LANES = [
  { key: 'ArrowUp', arrow: '↑', x: 45, y: 234 },
  { key: 'ArrowDown', arrow: '↓', x: 375, y: 426 },
  { key: 'ArrowLeft', arrow: '←', x: 45, y: 426 },
  { key: 'ArrowRight', arrow: '→', x: 375, y: 234 },
] as const;
const BUTTON_W = 74;
const BUTTON_H = 54;
const HEADINGS = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];

function makeMap(): HTMLCanvasElement {
  const map = document.createElement('canvas');
  map.width = V.w * 2;
  map.height = V.h * 2;
  const g = map.getContext('2d');
  if (!g) return map;
  g.scale(2, 2);

  const city = g.createLinearGradient(0, 0, V.w, V.h);
  city.addColorStop(0, '#213449');
  city.addColorStop(0.55, '#141827');
  city.addColorStop(1, '#32243b');
  g.fillStyle = city;
  g.fillRect(0, 0, V.w, V.h);
  g.fillStyle = '#62617b';
  g.fillRect(V.cx - 58, 0, 116, V.h);
  g.fillRect(0, V.cy - 58, V.w, 116);
  g.fillStyle = '#313548';
  g.fillRect(V.cx - V.half, 0, V.half * 2, V.h);
  g.fillRect(0, V.cy - V.half, V.w, V.half * 2);

  g.fillStyle = '#c99171';
  for (let y = 0; y < V.h; y += 25) {
    if (y < V.cy - 73 || y > V.cy + 65) g.fillRect(V.cx - 1, y, 2, 12);
  }
  for (let x = 0; x < V.w; x += 25) {
    if (x < V.cx - 73 || x > V.cx + 65) g.fillRect(x, V.cy - 1, 12, 2);
  }

  g.fillStyle = '#e7edfa';
  for (let i = -43; i <= 43; i += 14) {
    g.fillRect(V.cx + i, V.cy - 45, 7, 8);
    g.fillRect(V.cx + i, V.cy + 37, 7, 8);
    g.fillRect(V.cx - 45, V.cy + i, 8, 7);
    g.fillRect(V.cx + 37, V.cy + i, 8, 7);
  }
  // A stop bar for each incoming lane.
  g.fillRect(V.cx - 47, V.cy - 58, 44, 3);
  g.fillRect(V.cx + 3, V.cy + 55, 44, 3);
  g.fillRect(V.cx - 58, V.cy + 3, 3, 44);
  g.fillRect(V.cx + 55, V.cy - 47, 3, 44);

  for (const [x, y, w, h] of [
    [19, 34, 113, 125], [282, 29, 103, 148], [31, 477, 93, 104], [286, 487, 105, 97],
  ] as const) {
    rrect(g, x + 8, y + 9, w, h, 11, '#101522');
    rrect(g, x, y, w, h, 10, '#3b435d', '#68708c', 2);
    rrect(g, x + 8, y + 9, w - 16, h - 18, 7, '#293147');
    rrect(g, x + w / 2 - 20, y + h / 2 - 14, 40, 28, 6, '#212737', '#49556c', 2);
    for (let i = 16; i < h - 12; i += 16) {
      rrect(g, x + 12, y + i, 3, 8, 1, '#e7a171');
      rrect(g, x + w - 15, y + i, 3, 8, 1, '#6ec7d0');
    }
  }
  for (const [x, y] of [[122, 244], [298, 244], [122, 416], [298, 416]] as const) {
    const glow = g.createRadialGradient(x, y, 1, x, y, 31);
    glow.addColorStop(0, 'rgba(255,196,143,.46)');
    glow.addColorStop(1, 'rgba(255,196,143,0)');
    circle(g, x, y, 31, glow);
    circle(g, x, y, 4, '#ffdbb9', '#876855');
  }
  return map;
}

function drawCar(g: CanvasRenderingContext2D, c: TrafficEscapeCar, now: number, patienceMs: number): void {
  const { x, y } = trafficEscapeCarPos(c);
  if (x < -40 || x > V.w + 40 || y < -40 || y > V.h + 40) return;
  const emergency = c.kind === 'ambulance';
  const [body, shade] = emergency ? ['#f5f4ff', '#a1a7be'] : RACING_CAR_COLORS[c.color]!;
  g.save();
  g.translate(x, y);
  g.rotate(HEADINGS[c.lane]!);
  g.fillStyle = 'rgba(255,229,158,.13)';
  g.beginPath();
  g.moveTo(-c.wid * 0.38, -c.len / 2);
  g.lineTo(c.wid * 0.38, -c.len / 2);
  g.lineTo(c.wid * 0.8, -c.len / 2 - 24);
  g.lineTo(-c.wid * 0.8, -c.len / 2 - 24);
  g.closePath();
  g.fill();
  drawTopCar(g, 0, 0, c.wid, c.len, body, shade, {
    truck: c.kind === 'truck',
    brake: c.stopped || c.speed < 15,
    stripe: c.kind === 'sport' ? '#e0e7ff' : emergency ? '#c83e70' : undefined,
  });
  if (emergency) {
    const blue = Math.floor(now / 130) % 2 === 0;
    circle(g, -5, -3, 5, blue ? '#7dd3fc' : '#28569b');
    circle(g, 5, -3, 5, blue ? '#a33e67' : '#fda4af');
  }
  g.restore();

  if (c.stopped) {
    const remaining = Math.max(0, 1 - c.waitMs / patienceMs);
    const accent = remaining < 0.3 ? '#ff806b' : '#ffca76';
    rrect(g, x - 20, y + 12, 40, 8, 4, '#131725', accent, 1);
    if (remaining > 0) rrect(g, x - 18, y + 14, 36 * remaining, 4, 2, accent);
  }
}

function laneInput(sim: TrafficEscapeSim, ui: Ui, lane: number): TickInputTuple | null {
  return sim.laneCar(lane) && rateOk(ui.sent, sim.elapsedMs) ? [ACTION.toggleLane, lane] : null;
}

const client: TickClientGame<TrafficEscapeConfig, TrafficEscapeSim, Ui> = {
  def: TRAFFIC_ESCAPE,
  backdrop: '#181c2c',
  initUi: () => ({ map: makeMap(), sent: [] }),
  captureKeys: LANES.map((lane) => lane.key),
  pointerDown: (sim, p, ui) => {
    const lane = LANES.findIndex((b) => Math.abs(p.x - b.x) <= BUTTON_W / 2 && Math.abs(p.y - b.y) <= BUTTON_H / 2);
    if (lane !== -1) return laneInput(sim, ui, lane);
    if (!sim.carAt(p.x, p.y) || !rateOk(ui.sent, sim.elapsedMs)) return null;
    return [ACTION.tap, p.x, p.y];
  },
  keyDown: (sim, key, ui) => laneInput(sim, ui, LANES.findIndex((lane) => lane.key === key)),
  hud: (sim) => [
    { label: 'Cleared', value: sim.exited, tone: 'good' },
    { label: 'Stage', value: sim.level, tone: 'accent' },
    { label: 'Chances', value: sim.crashesLeft, tone: sim.crashesLeft <= 1 ? 'bad' : undefined },
  ],
  onFx: (fx, api) => {
    const x = Math.max(38, Math.min(V.w - 38, fx.x ?? V.cx));
    const y = Math.max(36, Math.min(V.h - 36, fx.y ?? V.cy));
    switch (fx.kind) {
      case 'stop':
        api.sfx('tap');
        break;
      case 'go':
        api.sfx('select');
        break;
      case 'siren':
        api.sfx('whoosh');
        api.pop(V.cx, V.cy - 84, 'AMBULANCE', '#bae6fd', 18);
        break;
      case 'exit':
        api.sfx('coin');
        api.pop(x, y, `+${fx.v}`, '#baf7d4', 18);
        break;
      case 'impatient':
        api.sfx('bad');
        api.pop(x, y - 24, 'GOING!', '#ffb780', 15);
        break;
      case 'level':
        api.sfx('level');
        api.pop(V.cx, V.cy - 85, `STAGE ${fx.v}`, '#bce6ff', 21);
        break;
      case 'crash':
        api.sfx('boom');
        api.burst(x, y, '#ff9b68', 22, 185);
        api.shake(9);
        api.pop(x, y - 28, 'COLLISION', '#ffd2bf', 18);
        break;
    }
  },
  draw: (g, sim, ui, now, cfg) => {
    g.drawImage(ui.map, 0, 0, V.w, V.h);
    for (const c of sim.cars) drawCar(g, c, now, cfg.patienceMs);
    LANES.forEach((b, lane) => {
      const car = sim.laneCar(lane);
      const accent = !car ? '#718099' : car.stopped ? '#ffca76' : '#8ff0cf';
      rrect(g, b.x - BUTTON_W / 2, b.y - BUTTON_H / 2, BUTTON_W, BUTTON_H, 13, '#171e2e', accent, 1.5);
      label(g, b.arrow, b.x, b.y - 8, 22, accent, 'center', 800);
      label(g, car?.stopped ? 'RELEASE' : car ? 'HOLD' : 'CLEAR', b.x, b.y + 13, 10, '#eef2ff', 'center', 800);
    });
    if (sim.streak > 1) {
      rrect(g, 12, 178, 129, 25, 8, '#141b2a', '#8ff0cf', 1);
      label(g, `${sim.streak} EXIT STREAK`, 76, 190.5, 11, '#baf7d4', 'center', 800);
    }
    if (sim.over) {
      rrect(g, 43, V.cy - 39, V.w - 86, 78, 14, '#141b2a', '#a8bbdc', 2);
      label(g, sim.timeUp ? 'SHIFT COMPLETE' : 'SHIFT ENDED', V.cx, V.cy - 13, 24, '#eef2ff', 'center', 900);
      label(g, `${sim.exited} cleared · ${sim.score} points`, V.cx, V.cy + 16, 15, '#baf7d4', 'center', 700);
    }
  },
};

export default function TrafficEscapeGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
