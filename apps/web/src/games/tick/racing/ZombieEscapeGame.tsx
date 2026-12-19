import { path as artPath, wash as artWash, moon as artMoon, horizon as artHorizon } from '../../kit/scenery';
import {
  ZOMBIE_ESCAPE, ZOMBIE_ESCAPE_VIEW as V, zombieEscapeDirection,
  type ZombieEscapeConfig, type ZombieEscapeSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect, vgrad } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { rateOk } from './racing-ui';

const STICK = { x: 113, y: 579 };
const FLASH = { x: 364, y: 579 };
const MINT = '#e5ff92';
const ORANGE = '#ffa567';

interface Ui {
  padId: number | null;
  padX: number;
  padY: number;
  flash: boolean;
  sent: number[];
  garden: HTMLCanvasElement;
}

function garden(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = V.w;
  canvas.height = V.h;
  const g = canvas.getContext('2d');
  if (!g) return canvas;

  artWash(g,V.w,V.h,'#133033','#1e0e29');
  artMoon(g,49,27,19,'#f9eed8','#8ccfbc');
  artHorizon(g,V.w,70,'M0 0 18 -21H7L31 -58 51 -22H40L61 0Z','#081d23',51,4);
  rrect(g, 10, 61, V.w - 20, V.bottom - V.top + 20, 19, '#242d31', '#7f6a90', 2);
  g.save();
  g.beginPath();
  g.roundRect(10, 61, V.w - 20, V.bottom - V.top + 20, 19);
  g.clip();
  for (let row = 0; row < 12; row += 1) {
    for (let col = 0; col < 15; col += 1) {
      const x = col * 33 + (row % 2) * 16;
      const y = 69 + row * 39;
      const hue = (row * 41 + col * 73) % 10;
      rrect(g, x, y, 29, 34, 5, hue > 5 ? '#283a36' : '#263334');
      if (hue === 7) {
        circle(g, x + 7, y + 15, 3, '#506d53');
        circle(g, x + 18, y + 24, 2, '#69677a');
      }
    }
  }
  const glow = g.createRadialGradient(244, 236, 9, 244, 236, 288);
  glow.addColorStop(0, '#bddc8b20');
  glow.addColorStop(1, '#0c16235e');
  g.fillStyle = glow;
  g.fillRect(10, 61, V.w - 20, 472);
  g.restore();
  rrect(g, 25, 547, V.w - 50, 83, 15, '#222837', '#736184', 1.5);
  return canvas;
}

function stick(ui: Ui, x: number, y: number): void {
  const dx = x - STICK.x;
  const dy = y - STICK.y;
  const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const scale = Math.min(1, 25 / length);
  ui.padX = dx * scale;
  ui.padY = dy * scale;
}

const client: TickClientGame<ZombieEscapeConfig, ZombieEscapeSim, Ui> = {
  def: ZOMBIE_ESCAPE,
  backdrop: '#151823',
  initUi: () => ({ padId: null, padX: 0, padY: 0, flash: false, sent: [], garden: garden() }),
  captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', ' '],
  keyDown: (_sim, key, ui) => {
    if (key === ' ') ui.flash = true;
  },
  pointerDown: (_sim, p, ui) => {
    if (Math.abs(p.x - FLASH.x) < 52 && Math.abs(p.y - FLASH.y) < 41) ui.flash = true;
    if (ui.padId === null && p.y >= 532 && p.x < V.w / 2) {
      ui.padId = p.id;
      stick(ui, p.x, p.y);
    }
  },
  pointerMove: (_sim, p, ui) => {
    if (p.id === ui.padId) stick(ui, p.x, p.y);
  },
  pointerUp: (_sim, p, ui) => {
    if (p.id === ui.padId) {
      ui.padId = null;
      ui.padX = 0;
      ui.padY = 0;
    }
  },
  tick: (sim, ui, keys) => {
    if (ui.flash) {
      if (sim.charges === 0 || sim.pulseMs > 0) ui.flash = false;
      else if (rateOk(ui.sent, sim.elapsedMs, 9)) {
        ui.flash = false;
        return [9];
      }
    }
    const held = (...names: string[]) => names.some((key) => keys.has(key));
    const dx = Number(held('ArrowRight', 'd', 'D')) - Number(held('ArrowLeft', 'a', 'A'));
    const dy = Number(held('ArrowDown', 's', 'S')) - Number(held('ArrowUp', 'w', 'W'));
    const px = Math.abs(ui.padX) >= 7 ? ui.padX : 0;
    const py = Math.abs(ui.padY) >= 7 ? ui.padY : 0;
    const direction = ui.padId === null ? zombieEscapeDirection(dx, dy) : zombieEscapeDirection(px, py);
    if (direction !== sim.direction && rateOk(ui.sent, sim.elapsedMs, 9)) return [direction];
    return null;
  },
  hud: (sim) => [
    { label: 'Hearts', value: sim.lives, tone: sim.lives === 1 ? 'bad' : 'accent' },
    { label: 'Escapes', value: sim.escapes },
  ],
  audioParams: (sim) => ({
    intensity: 0.7,
    tension: Math.min(1, Math.max(0.25, sim.walkers.length / 8)),
  }),
  onFx: (fx, api) => {
    const x = fx.x ?? 240;
    const y = fx.y ?? 290;
    const pan = (x / V.w) * 2 - 1;
    if (fx.kind === 'light' || fx.kind === 'escape') {
      api.gameSfx?.('escapeMilestone', { pan });
      api.burst(x, y, MINT, 16, 160);
      api.pop(x, y - 12, `+${fx.v}`, MINT, 19);
    } else if (fx.kind === 'gate') {
      api.gameSfx?.('runnerStep', { pan });
    } else if (fx.kind === 'bump') {
      api.gameSfx?.('zombieGroan', { pan });
      api.shake(4);
    } else if (fx.kind === 'pulse') {
      api.gameSfx?.('runnerJump', { pan });
      api.burst(x, y, '#ffddac', 20, 210);
    }
  },
  draw: (g, sim, ui, now, cfg) => {
    g.drawImage(ui.garden, 0, 0);
    label(g, sim.lantern ? 'Light the garden' : 'The exit is open', 222, 25, 25, '#fff1d8');
    const lamps = `${sim.lights} / ${cfg.lightsPerGate} lamps`;
    label(g, lamps, V.w - 15, 46, 13, MINT, 'right');
    for (let i = 0; i < sim.lives; i += 1) {
      circle(g, 26 + i * 22, 45, 6, ORANGE, '#ffdeb5', 1.2);
    }

    if (sim.lantern) {
      const { x, y } = sim.lantern;
      const bob = Math.sin(now / 200) * 4;
      circle(g, x, y, 22 + bob, '#e6ff9127', '#e6ff91a0', 2);
      rrect(g, x - 10, y - 8 + bob, 20, 20, 5, '#f5ff99', '#f4f9e1', 1);
      rrect(g, x - 6, y - 13 + bob, 12, 5, 2, '#f3fda8');
    } else {
      rrect(g, sim.gate.x - 31, sim.gate.y - 15, 62, 39, 13, '#9dce6c', '#edffd2', 2.5);
      label(g, 'EXIT', sim.gate.x, sim.gate.y + 4, 15, '#1b3928');
      circle(g, sim.gate.x, sim.gate.y + 3, 38 + Math.sin(now / 185) * 5, undefined, '#e6ff9180', 2);
    }

    for (const walker of sim.walkers) {
      const y = walker.y + Math.sin(now / 135 + walker.id * 0.9) * 2;
      const shuffle = Math.sin(now / 160 + walker.id) * 3;
      circle(g, walker.x, y + 7, 16, '#102321b0');
      // Outstretched zombie arms
      g.strokeStyle = walker.dazzled > 0 ? '#a78bfa' : '#84cc16';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(walker.x - 10, y - 4);
      g.lineTo(walker.x - 17, y + 4 + shuffle);
      g.moveTo(walker.x + 10, y - 4);
      g.lineTo(walker.x + 17, y + 4 - shuffle);
      g.stroke();

      artPath(g,'M-14 -9 -7 -15 4 -12 9 -15 15 -8 12 11 0 15 -12 11Z',walker.dazzled>0?'#806d96':'#76a642',walker.x,y);
      artPath(g,'M-13 -8 -9 -17 3 -14 13 -16 12 -9 -3 -12 -1 -7Z','#252037',walker.x,y+shuffle*.3);
      circle(g, walker.x - 5, y - 3, 2.5, '#fef08a');
      circle(g, walker.x + 5, y - 3, 2.5, '#fef08a');
      if (walker.dazzled > 0) label(g, '✧', walker.x, y - 21, 13, '#e9d0ff');
    }

    const { x, y } = sim.runner;
    if (sim.immuneMs > 0 && sim.pulseMs === 0) g.globalAlpha = 0.54 + Math.sin(now / 60) * 0.32;
    // Survivor lantern aura
    circle(g, x, y, 28 + Math.sin(now / 180) * 2, 'rgba(253, 224, 71, 0.1)');
    circle(g, x, y + 7, 16, '#172328');
    rrect(g, x - 11, y - 10, 22, 24, 8, '#38bdf8', '#0c4a6e', 2);
    circle(g, x, y - 6, 8, '#ffdec1', '#33445a', 2);
    rrect(g, x - 9, y - 14, 18, 7, 3, '#f59e0b');
    circle(g, x, y - 11, 2.5, '#fef08a');
    g.globalAlpha = 1;
    if (sim.pulseMs > 0) {
      const stage = 1 - sim.pulseMs / 650;
      g.globalAlpha = 1 - stage;
      circle(g, x, y, 8 + stage * 110, undefined, '#fff2b2', 3);
      g.globalAlpha = 1;
    }

    circle(g, STICK.x, STICK.y, 27, '#131c27', '#9e91c5', 2);
    circle(g, STICK.x + ui.padX, STICK.y + ui.padY, 13, '#a997d0', '#e7d6ff', 1);
    label(g, 'MOVE', STICK.x, 617, 11, '#d5c9e0');
    circle(g, FLASH.x, FLASH.y, 27, sim.charges > 0 ? '#e9cd76' : '#495064', '#cdb9a6', 2);
    label(g, '✦', FLASH.x, FLASH.y, 27, sim.charges > 0 ? '#373248' : '#bfc7dd');
    label(g, `FLASH ${sim.charges}`, FLASH.x, 617, 11, '#fff2cc');
  },
};

export default function ZombieEscapeGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
