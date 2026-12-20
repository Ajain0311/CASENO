import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash } from '../../kit/scenery';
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

interface Pulse {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  map: HTMLCanvasElement;
  sent: number[];
  pulses: Pulse[];
  lastToggleAt: number;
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


  artWash(g,V.w,V.h,'#333759','#2a2742','#553341');
  for(let j=0;j<50;j++){
    const x=j*159%V.w,y=j*103%V.h;
    artPath(g,'M0 0H61V34H0Z M5 5H56V29H5Z','#a6a6d033',x,y);
  }
  // Sidewalks & greenery strips in the four city quadrants.
  const quadrants = [
    [0, 0, V.cx - 58, V.cy - 58],
    [V.cx + 58, 0, V.w - (V.cx + 58), V.cy - 58],
    [0, V.cy + 58, V.cx - 58, V.h - (V.cy + 58)],
    [V.cx + 58, V.cy + 58, V.w - (V.cx + 58), V.h - (V.cy + 58)],
  ] as const;
  for (const [qx, qy, qw, qh] of quadrants) {
    g.fillStyle = '#3c4257';
    g.fillRect(qx, qy, qw, qh);
    g.fillStyle = '#25353a';
    g.fillRect(qx + 8, qy + 8, Math.max(0, qw - 16), Math.max(0, qh - 16));
  }

  // Road shoulders & asphalt.
  g.fillStyle = '#62657f';
  g.fillRect(V.cx - 58, 0, 116, V.h);
  g.fillRect(0, V.cy - 58, V.w, 116);
  g.fillStyle = '#2c3144';
  g.fillRect(V.cx - V.half, 0, V.half * 2, V.h);
  g.fillRect(0, V.cy - V.half, V.w, V.half * 2);

  // Subtle asphalt grain bands.
  g.fillStyle = 'rgba(255,255,255,0.02)';
  for (let y = 6; y < V.h; y += 14) g.fillRect(V.cx - V.half + 3, y, V.half * 2 - 6, 3);
  for (let x = 6; x < V.w; x += 14) g.fillRect(x, V.cy - V.half + 3, 3, V.half * 2 - 6);

  // Intersection box subtle diagonal hatch.
  g.strokeStyle = 'rgba(255,214,130,0.12)';
  g.lineWidth = 2;
  g.strokeRect(V.cx - V.half + 2, V.cy - V.half + 2, V.half * 2 - 4, V.half * 2 - 4);

  g.fillStyle = '#c99171';
  for (let y = 0; y < V.h; y += 25) {
    if (y < V.cy - 73 || y > V.cy + 65) g.fillRect(V.cx - 1, y, 2, 12);
  }
  for (let x = 0; x < V.w; x += 25) {
    if (x < V.cx - 73 || x > V.cx + 65) g.fillRect(x, V.cy - 1, 12, 2);
  }

  // Painted lane direction arrows on incoming asphalt.
  g.fillStyle = 'rgba(226,232,240,0.22)';
  g.font = '700 18px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('↓', V.cx - 24, V.cy - 102);
  g.fillText('↑', V.cx + 24, V.cy + 102);
  g.fillText('→', V.cx - 102, V.cy + 24);
  g.fillText('←', V.cx + 102, V.cy - 24);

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
    rrect(g, x + 8, y + 9, w, h, 11, '#0e1320');
    rrect(g, x, y, w, h, 10, '#3b435d', '#68708c', 2);
    rrect(g, x + 8, y + 9, w - 16, h - 18, 7, '#293147');
    rrect(g, x + w / 2 - 20, y + h / 2 - 14, 40, 28, 6, '#212737', '#49556c', 2);
    circle(g, x + w / 2 - 9, y + h / 2, 5, '#192030', '#4f5d78', 1);
    circle(g, x + w / 2 + 9, y + h / 2, 4, '#192030', '#4f5d78', 1);
    for (let i = 16; i < h - 12; i += 16) {
      rrect(g, x + 12, y + i, 3, 8, 1, '#e7a171');
      rrect(g, x + w - 15, y + i, 3, 8, 1, '#6ec7d0');
    }
  }

  // Miniature roadside trees with soft shadows.
  for (const [tx, ty] of [
    [140, 80], [274, 150], [138, 520], [274, 540], [72, 184], [352, 192],
  ] as const) {
    circle(g, tx + 3, ty + 4, 11, 'rgba(8,11,18,0.45)');
    circle(g, tx, ty, 11, '#2d5a4c', '#457d69', 1.5);
    circle(g, tx - 3, ty - 3, 5, 'rgba(134,239,172,0.22)');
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

export function create(art:Art){
  function drawCar(g: CanvasRenderingContext2D, c: TrafficEscapeCar, now: number, patienceMs: number): void {
    const { x, y } = trafficEscapeCarPos(c);
    if (x < -40 || x > V.w + 40 || y < -40 || y > V.h + 40) return;
    const emergency = c.kind === 'ambulance';
    const [body, shade] = emergency ? ['#f5f4ff', '#a1a7be'] : RACING_CAR_COLORS[c.color]!;
    const remaining = c.stopped ? Math.max(0, 1 - c.waitMs / patienceMs) : 1;
    const impatientJitter = c.stopped && remaining < 0.35 ? Math.sin(now * 0.045 + c.id) * 1.4 : 0;

    // Exhaust dust puff behind moving cars.
    if (!c.stopped && c.speed > 20) {
      const h = HEADINGS[c.lane]!;
      const backX = x - Math.sin(h) * (c.len * 0.55);
      const backY = y + Math.cos(h) * (c.len * 0.55);
      const puff = (now * 0.012 + c.id * 1.7) % 1;
      circle(g, backX, backY, 3 + puff * 5, `rgba(203,213,225,${0.26 * (1 - puff)})`);
    }

    g.save();
    g.translate(x + impatientJitter, y);
    g.rotate(HEADINGS[c.lane]!);

    // Soft ground contact shadow.
    rrect(g, -c.wid / 2 + 3, -c.len / 2 + 4, c.wid, c.len, 7, 'rgba(6,9,16,0.45)');

    // Headlight cones.
    g.fillStyle = 'rgba(255,229,158,.15)';
    g.beginPath();
    g.moveTo(-c.wid * 0.38, -c.len / 2);
    g.lineTo(c.wid * 0.38, -c.len / 2);
    g.lineTo(c.wid * 0.85, -c.len / 2 - 26);
    g.lineTo(-c.wid * 0.85, -c.len / 2 - 26);
    g.closePath();
    g.fill();

    // Side mirrors.
    rrect(g, -c.wid / 2 - 3, -c.len * 0.14, 3, 5, 1, shade);
    rrect(g, c.wid / 2, -c.len * 0.14, 3, 5, 1, shade);

    if(!emergency && c.kind!=='truck')g.drawImage(art.prop,-c.wid,-c.len*.52,c.wid*2,c.len*1.04);
    else drawTopCar(g, 0, 0, c.wid, c.len, body, shade, {
      truck: c.kind === 'truck',
      brake: c.stopped || c.speed < 15,
      stripe: c.kind === 'sport' ? '#e0e7ff' : emergency ? '#c83e70' : undefined,
    });


    artPath(g,'M-8 6 0 -5 8 6 0 2Z','#fff4c4',0,1,c.wid/24);
    if(c.kind==='truck')for(let j=0;j<4;j++){
      g.fillStyle='#15182966';
      g.fillRect(-c.wid*.36,c.len*(.16+j*.07),c.wid*.72,1.5);
    }
    if (c.stopped) {
      // Glowing brake halo when held.
      circle(g, -c.wid * 0.3, c.len / 2, 4, 'rgba(255,95,95,0.55)');
      circle(g, c.wid * 0.3, c.len / 2, 4, 'rgba(255,95,95,0.55)');
    }

    if (emergency) {
      const blue = Math.floor(now / 130) % 2 === 0;
      circle(g, -5, -3, 5, blue ? '#7dd3fc' : '#28569b');
      circle(g, 5, -3, 5, blue ? '#a33e67' : '#fda4af');
    }
    g.restore();

    if (c.stopped) {
      const accent = remaining < 0.3 ? '#ff806b' : '#ffca76';
      rrect(g, x - 20, y + 12, 40, 8, 4, '#131725', accent, 1);
      if (remaining > 0) rrect(g, x - 18, y + 14, 36 * remaining, 4, 2, accent);
    }
  }

  function laneInput(sim: TrafficEscapeSim, ui: Ui, lane: number): TickInputTuple | null {
    return sim.laneCar(lane) && rateOk(ui.sent, sim.elapsedMs) ? [ACTION.toggleLane, lane] : null;
  }

  const client: TickClientGame<TrafficEscapeConfig, TrafficEscapeSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[331,497,662],.13,.069,1600),
    def: TRAFFIC_ESCAPE,
    backdrop: '#181c2c',
    initUi: () => ({ map: makeMap(), sent: [], pulses: [], lastToggleAt: 0 }),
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
    onFx: (fx, api, _sim, ui) => {
      const x = Math.max(38, Math.min(V.w - 38, fx.x ?? V.cx));
      const y = Math.max(36, Math.min(V.h - 36, fx.y ?? V.cy));
      const pan = (x / V.w) * 2 - 1;
      const now = performance.now();
      switch (fx.kind) {
        case 'stop':
          api.gameSfx?.('blockedBump', { pan });
          ui.pulses.push({ x, y, start: now, until: now + 380, color: '#ffca76' });
          ui.lastToggleAt = now;
          break;
        case 'go':
          api.gameSfx?.('vehicleStart', { pan });
          ui.pulses.push({ x, y, start: now, until: now + 380, color: '#8ff0cf' });
          ui.lastToggleAt = now;
          break;
        case 'siren':
          api.gameSfx?.('hornHonk', { pan, pitchShift: 1.15 });
          api.pop(V.cx, V.cy - 84, 'AMBULANCE', '#bae6fd', 18);
          break;
        case 'exit':
          api.gameSfx?.('escapeSuccess', { pan });
          ui.pulses.push({ x, y, start: now, until: now + 450, color: '#baf7d4' });
          api.burst(x, y, '#8ff0cf', 8, 120);
          api.pop(x, y, `+${fx.v}`, '#baf7d4', 18);
          break;
        case 'impatient':
          api.gameSfx?.('hornHonk', { pan });
          ui.pulses.push({ x, y, start: now, until: now + 420, color: '#ff806b' });
          api.pop(x, y - 24, 'GOING!', '#ffb780', 15);
          break;
        case 'level':
          api.gameSfx?.('escapeSuccess');
          api.pop(V.cx, V.cy - 85, `STAGE ${fx.v}`, '#bce6ff', 21);
          break;
        case 'crash':
          api.gameSfx?.('blockedBump', { pan, volumeScale: 1.3 });
          api.burst(x, y, '#ff9b68', 22, 185);
          api.shake(9);
          api.pop(x, y - 28, 'COLLISION', '#ffd2bf', 18);
          break;
      }
    },
    draw: (g, sim, ui, now, cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#1e153999','#030512cc');
      g.globalAlpha=.84;
      g.drawImage(ui.map, 0, 0, V.w, V.h);
      g.globalAlpha=1;
      sprite(g,art.hero,V.w*.15,V.h*.18,91,91,.04*Math.sin(seconds*4));

      // Expanding interaction & exit ripples.
      for (let i = ui.pulses.length - 1; i >= 0; i--) {
        const p = ui.pulses[i]!;
        if (now >= p.until) {
          ui.pulses.splice(i, 1);
          continue;
        }
        const t = (now - p.start) / (p.until - p.start);
        g.save();
        g.globalAlpha = (1 - t) * 0.75;
        circle(g, p.x, p.y, 14 + t * 28, undefined, p.color, 2.5);
        g.restore();
      }

      for (const c of sim.cars) drawCar(g, c, now, cfg.patienceMs);

      // Pulsing lane control buttons with live status indicator.
      const pulseAlpha = 0.55 + Math.sin(now * 0.006) * 0.25;
      LANES.forEach((b, lane) => {
        const car = sim.laneCar(lane);
        const accent = !car ? '#718099' : car.stopped ? '#ffca76' : '#8ff0cf';
        rrect(g, b.x - BUTTON_W / 2 + 2, b.y - BUTTON_H / 2 + 3, BUTTON_W, BUTTON_H, 13, 'rgba(7,10,18,0.5)');
        rrect(g, b.x - BUTTON_W / 2, b.y - BUTTON_H / 2, BUTTON_W, BUTTON_H, 13, '#171e2e', accent, car ? 1.8 : 1.2);
        if (car) {
          g.save();
          g.globalAlpha = pulseAlpha;
          circle(g, b.x + BUTTON_W / 2 - 10, b.y - BUTTON_H / 2 + 10, 3.5, accent);
          g.restore();
        }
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

  return function TrafficEscapeGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
