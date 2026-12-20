import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash } from '../../kit/scenery';
import {
  TANK_BATTLE, TANK_BATTLE_BUMPERS, TANK_BATTLE_VIEW as V,
  type TankBattleCart, type TankBattleConfig, type TankBattleSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { rateOk } from './racing-ui';

const BLUE = '#a5f8ff';
const PINK = '#ff92b8';
const GOLD = '#fff1a2';
const PAD = { x: 100, y: 381 };

interface Ripple {
  x: number;
  y: number;
  start: number;
  until: number;
  color: string;
}

interface Ui {
  map: HTMLCanvasElement;
  sent: number[];
  padId: number | null;
  dx: number;
  dy: number;
  shot: [number, number] | null;
  ripples: Ripple[];
}

function map(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = V.w;
  canvas.height = V.h;
  const g = canvas.getContext('2d');
  if (!g) return canvas;

  artWash(g,V.w,V.h,'#1a1629','#374358');
  for(let j=0;j<V.w;j+=21)artPath(g,'M0 0H11L20 15H9Z','#e99d3f',j,V.top-23);
  rrect(g, V.left - 6, V.top - 6, V.right - V.left + 12, V.bottom - V.top + 12, 13, '#171e3e', '#ecd3ff', 2);
  g.save();
  g.beginPath();
  g.roundRect(V.left, V.top, V.right - V.left, V.bottom - V.top, 9);
  g.clip();
  g.fillStyle = '#343761';
  g.fillRect(V.left, V.top, V.right - V.left, V.bottom - V.top);
  g.strokeStyle = '#9692bc33';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = V.left + 19; x < V.right; x += 31) {
    g.moveTo(x, V.top);
    g.lineTo(x, V.bottom);
  }
  for (let y = V.top + 10; y < V.bottom; y += 31) {
    g.moveTo(V.left, y);
    g.lineTo(V.right, y);
  }
  g.stroke();
  circle(g, 320, 201, 88, undefined, '#cec3f369', 1.5);
  circle(g, 320, 201, 113, undefined, '#cec3f333', 1);
  // Decorative corner arcade foliage & terrain patches.
  for (const [fx, fy] of [[V.left + 22, V.top + 22], [V.right - 22, V.top + 22], [V.left + 22, V.bottom - 22], [V.right - 22, V.bottom - 22]] as const) {
    circle(g, fx, fy, 14, 'rgba(34, 197, 94, 0.16)', 'rgba(74, 222, 128, 0.25)', 1);
  }
  g.restore();
  for (const b of TANK_BATTLE_BUMPERS) {
    circle(g, b.x + 3, b.y + 4, b.r + 2, '#1a1f3f');
    circle(g, b.x, b.y, b.r, '#f2bb81', '#fff0b4', 3);
    circle(g, b.x, b.y, b.r - 7, '#844782', '#fff1a29c', 2);
    circle(g, b.x, b.y, b.r * 0.3, '#ffc392');
  }
  rrect(g, 21, 360, 598, 45, 12, '#2e294d', '#8471ae', 1.2);
  return canvas;
}

export function create(art:Art){
  function cart(g: CanvasRenderingContext2D, body: TankBattleCart, rival: boolean, glow: boolean, now = 0): void {
    g.save();
    g.translate(body.x, body.y);
    // Soft ground contact shadow.
    g.fillStyle = 'rgba(10,12,24,0.42)';
    g.beginPath();
    g.ellipse(2, 5, 19, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.rotate(Math.atan2(body.aimY, body.aimX));
    circle(g,0,0,20,undefined,rival?PINK:BLUE,2);
    sprite(g,rival?art.prop:art.hero,5,Math.sin(now/60)*.45,59,55);
    if(glow)circle(g,30,0,3,GOLD);
    g.restore();
  }

  const client: TickClientGame<TankBattleConfig, TankBattleSim, Ui> = {
    environment: art.world.src,
    cue: note('square',[70,105,140],.065,.051,650),
    def: TANK_BATTLE,
    backdrop: '#281d40',
    initUi: () => ({ map: map(), sent: [], padId: null, dx: 0, dy: 0, shot: null, ripples: [] }),
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', ' '],
    keyDown: (sim, key, ui) => {
      if (key === ' ' && sim.rival.hearts > 0) ui.shot = [sim.rival.x, sim.rival.y];
    },
    pointerDown: (_sim, p, ui) => {
      if (p.y >= 350 && p.x <= V.w / 2 && ui.padId === null) {
        ui.padId = p.id;
        ui.dx = p.x - PAD.x;
        ui.dy = p.y - PAD.y;
      } else if (p.x >= V.left && p.x <= V.right && p.y >= V.top && p.y <= V.bottom) ui.shot = [p.x, p.y];
    },
    pointerMove: (_sim, p, ui) => {
      if (p.id === ui.padId) {
        ui.dx = p.x - PAD.x;
        ui.dy = p.y - PAD.y;
      }
    },
    pointerUp: (_sim, p, ui) => {
      if (p.id === ui.padId) {
        ui.padId = null;
        ui.dx = 0;
        ui.dy = 0;
      }
    },
    tick: (sim, ui, keys) => {
      if (ui.shot && sim.playerCooldown === 0 && rateOk(ui.sent, sim.elapsedMs, 9)) {
        const shot = ui.shot;
        ui.shot = null;
        return [1, ...shot];
      }
      const has = (...names: string[]) => names.some((key) => keys.has(key));
      const segment = (v: number) => Math.abs(v) >= 7 ? Math.sign(v) : 0;
      const dx = ui.padId === null ? Number(has('ArrowRight', 'd', 'D')) - Number(has('ArrowLeft', 'a', 'A')) : segment(ui.dx);
      const dy = ui.padId === null ? Number(has('ArrowDown', 's', 'S')) - Number(has('ArrowUp', 'w', 'W')) : segment(ui.dy);
      if ((dx !== sim.driveX || dy !== sim.driveY) && rateOk(ui.sent, sim.elapsedMs, 9)) return [0, dx + 1, dy + 1];
      return null;
    },
    hud: (sim) => [
      { label: 'Rivals cleared', value: sim.wins, tone: 'accent' },
      { label: 'Bank hits', value: sim.banks },
    ],
    audioParams: (sim) => ({
      speed: Math.min(1, 0.35 + sim.orbs.length * 0.12),
      intensity: 0.65,
    }),
    onFx: (fx, api, _sim, ui) => {
      const x = fx.x ?? 320;
      const y = fx.y ?? 201;
      const pan = (x / 640) * 2 - 1;
      if (fx.kind === 'orb') api.gameSfx?.('cannonBoom', { pan });
      else if (fx.kind === 'bank') {
        const rNow = performance.now();
        ui.ripples.push({ x, y, start: rNow, until: rNow + 280, color: GOLD });
        api.gameSfx?.('shellImpact', { pan, volumeScale: 0.75 });
      } else if (fx.kind === 'hurt') {
        api.gameSfx?.('shellImpact', { pan });
        api.burst(x, y, PINK, 10, 130);
        api.shake(3);
      } else if (fx.kind === 'hit' || fx.kind === 'clear') {
        const rNow = performance.now();
        ui.ripples.push({ x, y, start: rNow, until: rNow + 360, color: fx.kind === 'clear' ? GOLD : BLUE });
        api.gameSfx?.(fx.kind === 'clear' ? 'teamScore' : 'shellImpact', { pan });
        api.burst(x, y, fx.kind === 'clear' ? GOLD : BLUE, 17, 130);
        api.pop(x, y - 14, `+${fx.v}`, GOLD, 17);
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#28282555','#141814aa');
      g.globalAlpha=.78;g.drawImage(ui.map, 0, 0);g.globalAlpha=1;
      for (let i = ui.ripples.length - 1; i >= 0; i -= 1) {
        const rp = ui.ripples[i]!;
        if (now >= rp.until) {
          ui.ripples.splice(i, 1);
          continue;
        }
        const rt = (now - rp.start) / (rp.until - rp.start);
        circle(g, rp.x, rp.y, 8 + rt * 24, undefined, rp.color, 2 * (1 - rt));
      }
      label(g, 'Tank Battle', 25, 25, 25, '#fff1eb', 'left');
      label(g, 'YOU', 225, 24, 12, BLUE, 'right');
      for (let i = 0; i < 5; i += 1) circle(g, 240 + i * 19, 24, 6, i < sim.player.hearts ? BLUE : '#705f84');
      label(g, 'RIVAL', 416, 24, 12, PINK, 'right');
      for (let i = 0; i < sim.rival.hearts; i += 1) circle(g, 431 + i * 19, 24, 6, PINK);

      if (sim.playerGuardMs > 0) g.globalAlpha = 0.57 + 0.37 * Math.sin(now / 65);
      cart(g, sim.player, false, sim.playerCooldown === 0, now);
      g.globalAlpha = 1;
      if (sim.rival.hearts > 0) cart(g, sim.rival, true, sim.rivalCooldown < 200, now);
      for (const orb of sim.orbs) {
        const color = orb.rival ? PINK : orb.bounces > 0 ? GOLD : BLUE;
        circle(g, orb.x - orb.vx * 0.023, orb.y - orb.vy * 0.023, 4, `${color}63`);
        circle(g, orb.x, orb.y, 6, color, '#fbf6ff', 1);
      }
      circle(g, PAD.x, PAD.y, 17, '#393568', '#ab9dce', 1.5);
      const dx = Math.min(12, Math.max(-12, ui.dx));
      const dy = Math.min(12, Math.max(-12, ui.dy));
      circle(g, PAD.x + dx, PAD.y + dy, 8, '#b5a4e3');
      label(g, 'DRIVE', 140, 381, 13, '#daceed', 'left');
      label(g, sim.playerCooldown === 0 ? 'Tap arena or Space to launch' : 'Loading spring orb…', 591, 382, 14, '#f5e7ff', 'right');
    },
  };

  return function TankBattleGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
