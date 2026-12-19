import { plate as artPlate, path as artPath, wash as artWash, horizon as artHorizon, constellation as artConstellation, type Paint } from '../../kit/scenery';
import {
  HILL_RIDER,
  HILL_RIDER_CONTROLS as CONTROLS,
  HILL_RIDER_VIEW as V,
  type HillRiderConfig,
  type HillRiderSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { drawButton, inButton, rateOk } from './racing-ui';

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#553965','#f27e63','#ffce7c');
  artHorizon(g,w,h,'M0 0V-190H9L19 -287 44 -285 50 -197 68 -206 71 -147 101 -191V0Z','#a94c4f',115,3);
  artConstellation(g,w,95,50,'#fff3cc99');

};

interface Ui {
  held: Map<number, number>;
  sent: number[];
}

const BUTTONS = [
  { x: 51, y: 346, r: 31, mask: CONTROLS.back, icon: '←', sub: 'LEAN', color: '#5f7ba7' },
  { x: 132, y: 346, r: 31, mask: CONTROLS.forward, icon: '→', sub: 'LEAN', color: '#5f7ba7' },
  { x: 503, y: 346, r: 31, mask: CONTROLS.brake, icon: '↓', sub: 'BRAKE', color: '#c78266' },
  { x: 587, y: 346, r: 34, mask: CONTROLS.gas, icon: '↑', sub: 'GAS', color: '#55b49b' },
] as const;
const KEYS = [
  { mask: CONTROLS.gas, keys: ['ArrowUp', 'w', 'W'] },
  { mask: CONTROLS.brake, keys: ['ArrowDown', 's', 'S'] },
  { mask: CONTROLS.back, keys: ['ArrowLeft', 'a', 'A'] },
  { mask: CONTROLS.forward, keys: ['ArrowRight', 'd', 'D'] },
];

function drawMountain(g: CanvasRenderingContext2D, offset: number, base: number, range: number, paint: string): void {
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(0, V.h);
  for (let x = -8; x <= V.w + 6; x += 8) {
    const p = x + offset;
    const surface = base + range * (0.65 * Math.sin(p / 91) + 0.21 * Math.cos(p / 46) + 0.14 * Math.sin(p / 19));
    g.lineTo(x, surface);
  }
  g.lineTo(V.w + 8, V.h);
  g.closePath();
  g.fill();
}

function drawSky(g: CanvasRenderingContext2D, distance: number): void {
  artPlate(g,V.w,V.h,scenery);
  const sunX = 512 - distance / 135;
  const sun = g.createRadialGradient(sunX, 92, 9, sunX, 92, 89);
  sun.addColorStop(0, '#ffdc96');
  sun.addColorStop(0.39, 'rgba(254,181,124,.45)');
  sun.addColorStop(1, 'rgba(245,162,145,0)');
  circle(g, sunX, 92, 89, sun);
  circle(g, sunX, 92, 34, '#ffe1a7');
  for (let i = 0; i < 34; i += 1) {
    const x = ((i * 93 + 29 - distance / 110) % 650 + 650) % 650;
    const y = 10 + (i * 23 % 118);
    circle(g, x, y, i % 6 === 0 ? 1.35 : 0.8, 'rgba(247,236,225,.64)');
  }
  drawMountain(g, distance * 0.13, 164, 44, '#786082');
  drawMountain(g, distance * 0.31 + 230, 200, 47, '#4c4666');
}

function drawTrail(g: CanvasRenderingContext2D, sim: HillRiderSim): void {
  const camera = sim.distance - V.riderX;
  const earth = g.createLinearGradient(0, 155, 0, V.h);
  earth.addColorStop(0, '#d19c77');
  earth.addColorStop(0.48, '#795866');
  earth.addColorStop(1, '#292c47');
  g.beginPath();
  g.moveTo(0, sim.groundAt(camera));
  for (let x = 0; x <= V.w; x += 4) g.lineTo(x, sim.groundAt(camera + x));
  g.lineTo(V.w, V.h);
  g.lineTo(0, V.h);
  g.closePath();
  g.fillStyle = earth;
  g.fill();

  g.beginPath();
  g.moveTo(0, sim.groundAt(camera));
  for (let x = 0; x <= V.w; x += 4) g.lineTo(x, sim.groundAt(camera + x));
  g.strokeStyle = '#f3bb8d';
  g.lineWidth = 3.5;
  g.stroke();

  for (let i = Math.floor(camera / 38); i * 38 < camera + V.w; i += 1) {
    const x = i * 38 - camera;
    const y = sim.groundAt(i * 38);
    const offset = Math.abs(i % 5);
    g.fillStyle = offset % 2 ? '#765260' : '#a8736e';
    rrect(g, x - 8, y + 13 + offset * 8, 12 + offset * 4, 2 + offset, 2, g.fillStyle);
    if (offset === 2) {
      g.strokeStyle = '#ffc99b';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 6, y - 8);
      g.moveTo(x, y);
      g.lineTo(x + 5, y - 11);
      g.stroke();
    }
  }

  for (let n = Math.max(1, Math.ceil(camera / V.markerGap)); n * V.markerGap < Math.min(sim.courseLength, camera + V.w); n += 1) {
    const x = n * V.markerGap - camera;
    const y = sim.groundAt(n * V.markerGap);
    rrect(g, x - 2, y - 33, 4, 34, 2, '#453956');
    g.fillStyle = '#ccf2c9';
    g.beginPath();
    g.moveTo(x + 2, y - 30);
    g.lineTo(x + 20, y - 25);
    g.lineTo(x + 2, y - 19);
    g.fill();
  }
  const finishX = sim.courseLength - camera;
  if (finishX >= -42 && finishX <= V.w + 20) {
    const finishY = sim.groundAt(sim.courseLength);
    rrect(g, finishX - 2, finishY - 51, 4, 52, 2, '#4d3e5d');
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        g.fillStyle = (row + col) % 2 ? '#303452' : '#fff5d9';
        g.fillRect(finishX + col * 7, finishY - 48 + row * 7, 7, 7);
      }
    }
  }
}

function drawLandingGuide(g: CanvasRenderingContext2D, sim: HillRiderSim): void {
  if (sim.grounded || sim.airMs < 100 || sim.over) return;
  for (let step = 1; step <= 15; step += 1) {
    const seconds = step * 0.08;
    const travel = sim.speed * seconds;
    const distance = sim.distance + travel;
    const x = V.riderX + travel;
    const y = sim.y + sim.fallSpeed * seconds + V.gravity / 2 * seconds * seconds;
    const ground = sim.groundAt(distance) - V.wheelClearance;
    if (y < ground) {
      circle(g, x, y, 2.5, 'rgba(230,248,203,.55)');
      continue;
    }
    const slope = sim.slopeAt(distance);
    const delta = slope - sim.tilt;
    const ready = Math.abs(delta) < 0.23;
    const color = ready ? '#bcf5c6' : '#ffdfae';
    g.save();
    g.translate(x, ground + 11);
    g.rotate(Math.atan(slope));
    rrect(g, -20, -1.5, 40, 3, 1.5, color);
    g.restore();
    const guide = ready ? 'ALIGNED' : delta > 0 ? 'LEAN FORWARD' : 'LEAN BACK';
    rrect(g, x - 54, ground - 37, 108, 22, 8, '#262740', color, 1);
    label(g, guide, x, ground - 26, 10.5, color, 'center', 800);
    return;
  }
}

function drawBike(g: CanvasRenderingContext2D, sim: HillRiderSim, now: number): void {
  // Dynamic ground contact shadow (shrinks with jump height)
  const groundY = sim.groundAt(sim.distance);
  const heightAbove = Math.max(0, groundY - V.wheelClearance - sim.y);
  const shadowScale = Math.max(0.35, 1 - heightAbove / 140);
  g.fillStyle = `rgba(15, 23, 42, ${0.38 * shadowScale})`;
  g.beginPath();
  g.ellipse(V.riderX, groundY - 2, 26 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(V.riderX, sim.y);
  g.rotate(Math.atan(sim.tilt));
  if (sim.recoveryMs > 300 && Math.floor(now / 80) % 2 === 1) g.globalAlpha = 0.58;
  // Grounded rear-wheel dust puffs
  if (sim.grounded && sim.speed > 40) {
    for (let i = 0; i < 3; i += 1) {
      const dx = -24 - ((now * 0.06 + i * 9) % 22);
      const dy = 8 - ((now * 0.02 + i * 3) % 8);
      circle(g, dx, dy, 3.2 - i * 0.6, 'rgba(253, 230, 138, 0.32)');
    }
  }
  // Forward headlight cone
  const hg = g.createLinearGradient(12, -14, 72, -10);
  hg.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
  hg.addColorStop(1, 'rgba(254, 249, 195, 0)');
  g.fillStyle = hg;
  g.beginPath();
  g.moveTo(12, -15);
  g.lineTo(72, -26);
  g.lineTo(72, -2);
  g.lineTo(12, -11);
  g.closePath();
  g.fill();
  for (const x of [-18, 18]) {
    circle(g, x, 2, 11, '#181c34', '#3f4268', 2);
    circle(g, x, 2, 6.7, '#ada3bc', '#e3c3a5', 1);
    g.save();
    g.translate(x, 2);
    g.rotate(sim.distance / 11);
    g.strokeStyle = '#555675';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-6, 0);
    g.lineTo(6, 0);
    g.moveTo(0, -6);
    g.lineTo(0, 6);
    g.stroke();
    g.restore();
    circle(g, x, 2, 2, '#ebe0ce');
  }
  g.strokeStyle = '#9bf1cd';
  g.lineWidth = 3;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-18, 2);
  g.lineTo(-10, -8);
  g.lineTo(8, -8);
  g.lineTo(0, 0);
  g.lineTo(-18, 2);
  g.moveTo(8, -8);
  g.lineTo(18, 2);
  g.lineTo(7, -17);
  g.stroke();
  rrect(g, -9, -9, 15, 9, 2.5, '#f19d78');
  rrect(g, -14, -13, 14, 4, 2, '#35334c');
  g.strokeStyle = '#e2cb9e';
  g.lineCap = 'round';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-11, -12);
  g.lineTo(-3, -22);
  g.lineTo(9, -15);
  g.stroke();

  artPath(g,'M-7 -22 -8 -31 -4 -36 5 -35 11 -30 6 -29 8 -22Z','#ff5539');
  artPath(g,'M-7 -29 11 -31 8 -28H-5Z','#ffdf4c');
  rrect(g, 2, -29, 5, 3.6, 1.1, '#3d5475');
  g.restore();
}

const client: TickClientGame<HillRiderConfig, HillRiderSim, Ui> = {
  def: HILL_RIDER,
  backdrop: '#252842',
  initUi: () => ({ held: new Map(), sent: [] }),
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  pointerDown: (_s, p, ui) => {
    const button = BUTTONS.find((b) => inButton(b, p.x, p.y));
    if (button) ui.held.set(p.id, button.mask);
  },
  pointerUp: (_s, p, ui) => { ui.held.delete(p.id); },
  tick: (s, ui, keys): TickInputTuple | null => {
    let mask = 0;
    for (const bit of ui.held.values()) mask |= bit;
    for (const binding of KEYS) if (binding.keys.some((key) => keys.has(key))) mask |= binding.mask;
    return mask !== s.mask && rateOk(ui.sent, s.elapsedMs) ? [1, mask] : null;
  },
  hud: (sim) => [
    { label: 'Course', value: `${Math.floor(100 * sim.distance / sim.courseLength)}%`, tone: 'accent' },
    { label: 'Clean jumps', value: sim.cleanLandings, tone: 'good' },
    { label: 'Chances', value: sim.chances, tone: sim.chances <= 1 ? 'bad' : undefined },
  ],
  audioParams: (sim) => ({
    speed: Math.min(1, Math.max(0.2, Math.abs(sim.speed ?? 100) / 300)),
    intensity: sim.mask ? 0.85 : 0.5,
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? V.riderX;
    const y = fx.y ?? 213;
    switch (fx.kind) {
      case 'launch':
        api.gameSfx?.('throttleRev');
        api.burst(x, y + 6, '#d7a086', 8, 76);
        break;
      case 'land':
        api.gameSfx?.('suspensionLand');
        api.burst(x, y + 6, '#f7c694', 12, 120);
        api.pop(x + 28, y - 43, `${fx.text} +${fx.v}`, '#f9e6b2', 16);
        break;
      case 'marker':
        api.gameSfx?.('coinPickup');
        api.pop(x + 14, y - 10, '+20', '#c4f3d3', 14);
        break;
      case 'finish':
        api.sfx('win');
        api.burst(x + 18, y - 25, '#b7efcc', 26, 170);
        break;
      case 'crash':
        api.gameSfx?.('flipCrash');
        api.shake(7);
        api.burst(x, y + 8, '#ffae83', 21, 150);
        api.pop(x, y - 41, 'HARD LANDING', '#ffcfba', 17);
        break;
    }
  },
  draw: (g, sim, _ui, now) => {
    drawSky(g, sim.distance);
    drawTrail(g, sim);
    drawLandingGuide(g, sim);
    drawBike(g, sim, now);
    for (const b of BUTTONS) drawButton(g, b, b.icon, b.color, Boolean(sim.mask & b.mask), true, b.sub);
    if (sim.over) {
      rrect(g, 208, 77, 276, 76, 13, '#282847', '#edbf9b', 2);
      const headline = sim.completed ? 'RIDGE COMPLETE' : sim.timeUp ? 'TIME UP' : 'RIDE ENDED';
      label(g, headline, 346, 101, 21, '#fff2d6', 'center', 850);
      label(g, `${sim.score} points`, 346, 127, 15, '#c9f3d3', 'center', 750);
    }
  },
};

export default function HillRiderGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
