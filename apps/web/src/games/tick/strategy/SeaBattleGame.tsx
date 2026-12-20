import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import {
  SEA_BATTLE,
  SEA_BATTLE_SIZE,
  SEA_HIT,
  SEA_MISS,
  SEA_SUNK,
  type SeaBattleConfig,
  type SeaBattleSim,
  type SeaShip,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, hit, statChip, thinkingDots, type Btn } from './board-kit';

const W = 480;
const H = 720;
const N = SEA_BATTLE_SIZE;
const BIG = { x: 56, y: 108, cell: 38 };
const MINI = { x: 30, y: 528, cell: 16 };
const BTN_REROLL: Btn = { x: 40, y: 560, w: 190, h: 52 };
const BTN_START: Btn = { x: 250, y: 560, w: 190, h: 52 };
const COLS = 'ABCDEFGHIJ';

interface Splash {
  board: 'enemy' | 'home';
  cell: number;
  kind: 'miss' | 'hit';
  at: number;
}

interface Ui {
  cursor: number;
  hover: number;
  splashes: Splash[];
  resultAt: number;
  resultKey: number;
}

type Grid = { x: number; y: number; cell: number };

function sea(g: CanvasRenderingContext2D, G: Grid, now: number, alpha = 1): void {
  const size = G.cell * N;
  const grd = g.createLinearGradient(G.x, G.y, G.x + size, G.y + size);
  grd.addColorStop(0, '#0b3a66');
  grd.addColorStop(1, '#06203d');
  g.globalAlpha = alpha;
  rrect(g, G.x - 4, G.y - 4, size + 8, size + 8, 10, grd, 'rgba(125,211,252,0.45)', 2);
  g.save();
  g.beginPath();
  g.rect(G.x, G.y, size, size);
  g.clip();
  g.strokeStyle = 'rgba(147,197,253,0.08)';
  g.lineWidth = 2;
  for (let k = 0; k < 8; k += 1) {
    const yy = G.y + ((k + 0.5) * size) / 8;
    g.beginPath();
    for (let x = 0; x <= size; x += 8) {
      const y = yy + Math.sin((x + now / 18 + k * 40) / 22) * 3;
      if (x === 0) g.moveTo(G.x + x, y);
      else g.lineTo(G.x + x, y);
    }
    g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(125,211,252,0.18)';
  g.lineWidth = 1;
  g.beginPath();
  for (let k = 1; k < N; k += 1) {
    g.moveTo(G.x + k * G.cell, G.y);
    g.lineTo(G.x + k * G.cell, G.y + size);
    g.moveTo(G.x, G.y + k * G.cell);
    g.lineTo(G.x + size, G.y + k * G.cell);
  }
  g.stroke();
  g.globalAlpha = 1;
}

function ship(g: CanvasRenderingContext2D, G: Grid, s: SeaShip, sunk: boolean): void {
  const a = s.cells[0]!;
  const b = s.cells[s.cells.length - 1]!;
  const x0 = G.x + (a % N) * G.cell + 3;
  const y0 = G.y + Math.floor(a / N) * G.cell + 3;
  const x1 = G.x + (b % N) * G.cell + G.cell - 3;
  const y1 = G.y + Math.floor(b / N) * G.cell + G.cell - 3;
  // Soft water shadow beneath hull.
  rrect(g, x0 + 2, y0 + 3, x1 - x0, y1 - y0, Math.min(x1 - x0, y1 - y0) / 2, 'rgba(2,6,23,0.45)');

  g.save();
  g.translate((x0+x1)/2,(y0+y1)/2);
  if(y1-y0>x1-x0)g.rotate(Math.PI/2);
  g.scale(Math.max(x1-x0,y1-y0)/100,Math.min(x1-x0,y1-y0)/24);
  artPath(g,'M-50 -7 -38 -12H28L50 0 28 12H-38L-50 7Z',sunk?'#772b33':'#cbe3e8');
  artPath(g,'M-45 0H45L27 10H-37Z',sunk?'#4a1622':'#6c889c');
  g.restore();
  // Inner deck centerline & bridge turrets.
  const horiz = x1 - x0 > y1 - y0;
  if (horiz) rrect(g, x0 + 8, (y0 + y1) / 2 - 2, Math.max(4, x1 - x0 - 16), 4, 2, 'rgba(15,23,42,0.22)');
  else rrect(g, (x0 + x1) / 2 - 2, y0 + 8, 4, Math.max(4, y1 - y0 - 16), 2, 'rgba(15,23,42,0.22)');
  const dots = s.cells.length <= 2 ? [0.5] : s.cells.slice(1, -1).map((_, k) => k + 1);
  for (const d of dots) {
    const f = d / (s.cells.length - 1);
    const cx = (x0 + x1) / 2 + (x1 - x0) * (f - 0.5) * (s.cells.length <= 2 ? 0 : 1);
    const cy = (y0 + y1) / 2 + (y1 - y0) * (f - 0.5) * (s.cells.length <= 2 ? 0 : 1);
    circle(g, cx, cy, G.cell * 0.15, sunk ? '#991b1b' : '#334155', sunk ? '#fca5a5' : '#e2e8f0', 1.2);
  }
}

function marks(g: CanvasRenderingContext2D, G: Grid, shots: Int8Array, now: number): void {
  for (let i = 0; i < N * N; i += 1) {
    const st = shots[i];
    if (!st) continue;
    const cx = G.x + (i % N) * G.cell + G.cell / 2;
    const cy = G.y + Math.floor(i / N) * G.cell + G.cell / 2;
    if (st === SEA_MISS) circle(g, cx, cy, G.cell * 0.12, 'rgba(226,232,240,0.7)');
    else if (st === SEA_HIT) {
      const f = 0.8 + 0.2 * Math.sin(now / 90 + i);
      circle(g, cx, cy, G.cell * 0.36 * f, 'rgba(249,115,22,0.55)');
      circle(g, cx, cy, G.cell * 0.2, '#fde047');
      g.strokeStyle = '#7c2d12';
      g.lineWidth = Math.max(1.5, G.cell * 0.07);
      g.beginPath();
      g.moveTo(cx - G.cell * 0.18, cy - G.cell * 0.18);
      g.lineTo(cx + G.cell * 0.18, cy + G.cell * 0.18);
      g.moveTo(cx + G.cell * 0.18, cy - G.cell * 0.18);
      g.lineTo(cx - G.cell * 0.18, cy + G.cell * 0.18);
      g.stroke();
    } else if (st === SEA_SUNK) {
      g.strokeStyle = '#fecaca';
      g.lineWidth = Math.max(1.5, G.cell * 0.06);
      g.beginPath();
      g.moveTo(cx - G.cell * 0.2, cy - G.cell * 0.2);
      g.lineTo(cx + G.cell * 0.2, cy + G.cell * 0.2);
      g.moveTo(cx + G.cell * 0.2, cy - G.cell * 0.2);
      g.lineTo(cx - G.cell * 0.2, cy + G.cell * 0.2);
      g.stroke();
    }
  }
}

const cellAt = (G: Grid, x: number, y: number) => {
  const c = Math.floor((x - G.x) / G.cell);
  const r = Math.floor((y - G.y) / G.cell);
  return r >= 0 && r < N && c >= 0 && c < N ? r * N + c : -1;
};

function fleetStrip(g: CanvasRenderingContext2D, x: number, y: number, ships: SeaShip[], title: string, color: string): void {
  label(g, title, x, y, 11, '#94a3b8', 'left', 800);
  let yy = y + 14;
  for (const s of ships) {
    const sunk = s.hits >= s.cells.length;
    for (let k = 0; k < s.cells.length; k += 1) {
      rrect(g, x + k * 15, yy, 13, 9, 3, sunk ? 'rgba(127,29,29,0.8)' : k < s.hits ? '#f97316' : color);
    }
    yy += 14;
  }
}

export function create(art:Art){
  const client: TickClientGame<SeaBattleConfig, SeaBattleSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[165,330,247],.26,.07,890),
    def: SEA_BATTLE,
    backdrop: '#03101f',
    initUi: () => ({ cursor: 44, hover: -1, splashes: [], resultAt: 0, resultKey: -1 }),
    pointerDown: (sim, p, ui) => {
      if (sim.phase === 'setup') {
        if (hit(BTN_REROLL, p.x, p.y)) return sim.rerollsLeft > 0 ? [1] : null;
        if (hit(BTN_START, p.x, p.y)) return [2];
        return null;
      }
      const c = cellAt(BIG, p.x, p.y);
      if (c < 0) return null;
      ui.cursor = c;
      return sim.phase === 'you' && sim.enemy.shots[c] === 0 ? [0, c] : null;
    },
    pointerMove: (_s, p, ui) => {
      ui.hover = cellAt(BIG, p.x, p.y);
    },
    keyDown: (sim, key, ui) => {
      if (sim.phase === 'setup') {
        if (key === 'r' || key === 'R') return sim.rerollsLeft > 0 ? [1] : null;
        if (key === 's' || key === 'S' || key === 'Enter' || key === ' ') return [2];
        return null;
      }
      let r = Math.floor(ui.cursor / N);
      let c = ui.cursor % N;
      if (key === 'ArrowLeft') c = Math.max(0, c - 1);
      else if (key === 'ArrowRight') c = Math.min(N - 1, c + 1);
      else if (key === 'ArrowUp') r = Math.max(0, r - 1);
      else if (key === 'ArrowDown') r = Math.min(N - 1, r + 1);
      else if (key === ' ' || key === 'Enter') return sim.phase === 'you' && sim.enemy.shots[ui.cursor] === 0 ? [0, ui.cursor] : null;
      ui.cursor = r * N + c;
      ui.hover = -1;
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'W-L', value: `${sim.wins}-${sim.losses}`, tone: 'accent' },
      { label: 'Accuracy', value: `${sim.accuracyPct()}%` },
    ],
    onFx: (fx, api, _sim, ui) => {
      const i = fx.x ?? 0;
      const big = { x: BIG.x + (i % N) * BIG.cell + BIG.cell / 2, y: BIG.y + Math.floor(i / N) * BIG.cell + BIG.cell / 2 };
      const mini = { x: MINI.x + (i % N) * MINI.cell + MINI.cell / 2, y: MINI.y + Math.floor(i / N) * MINI.cell + MINI.cell / 2 };
      const now = performance.now();
      const pan = (big.x / W) * 2 - 1;
      if (fx.kind === 'miss') {
        api.gameSfx?.('waterSplash', { pan });
        ui.splashes.push({ board: 'enemy', cell: i, kind: 'miss', at: now });
      } else if (fx.kind === 'hit' || fx.kind === 'sunk') {
        api.gameSfx?.('fleetScore', { pan, volumeScale: fx.kind === 'sunk' ? 1.15 : 0.9 });
        api.burst(big.x, big.y, '#f97316', fx.kind === 'sunk' ? 30 : 14, fx.kind === 'sunk' ? 240 : 150);
        api.pop(big.x, big.y - 18, `+${fx.v}`, '#fde68a', fx.kind === 'sunk' ? 22 : 16);
        if (fx.kind === 'sunk') api.shake(6);
        ui.splashes.push({ board: 'enemy', cell: i, kind: 'hit', at: now });
      } else if (fx.kind === 'hmiss') {
        api.gameSfx?.('turnChange');
        ui.splashes.push({ board: 'home', cell: i, kind: 'miss', at: now });
      } else if (fx.kind === 'hhit' || fx.kind === 'hsunk') {
        api.gameSfx?.('fleetScore', { pitchShift: 0.75 });
        api.burst(mini.x, mini.y, '#ef4444', 10, 90);
        api.shake(fx.kind === 'hsunk' ? 5 : 2);
        ui.splashes.push({ board: 'home', cell: i, kind: 'hit', at: now });
      } else if (fx.kind === 'win') {
        api.gameSfx?.('fleetScore', { pitchShift: 1.25 });
        api.burst(W / 2, 290, '#fde047', 40, 280);
      } else if (fx.kind === 'loss') api.sfx('lose');
      else if (fx.kind === 'reroll') api.gameSfx?.('gridSelect');
      else if (fx.kind === 'start') api.gameSfx?.('turnChange');
      else if (fx.kind === 'setup') api.gameSfx?.('gridSelect');
      if (ui.splashes.length > 12) ui.splashes.splice(0, ui.splashes.length - 12);
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#09244a66','#010f28ee');
      sprite(g,art.hero,208,26,82,45,.04*Math.sin(seconds*2));
      sprite(g,art.prop,49,95,50,50,.16*Math.sin(seconds));

      label(g, 'SEA BATTLE', 20, 30, 24, '#7dd3fc', 'left', 900);
      label(g, `Battle ${sim.battleIndex + 1} · shots ${sim.shotsFired} · hits ${sim.hitsLanded}`, 20, 56, 13, '#94a3b8', 'left', 600);
      statChip(g, W - 20 - 92 * 2 - 6, 10, 'WINS', String(sim.wins), '#7dd3fc');
      statChip(g, W - 20 - 92, 10, 'ACCURACY', `${sim.accuracyPct()}%`, '#fde68a');

      const pn = performance.now();
      if (sim.phase === 'setup') {
        label(g, 'YOUR FLEET', W / 2, 90, 15, '#e0f2fe', 'center', 900);
        sea(g, BIG, now);
        for (const s of sim.home.ships) ship(g, BIG, s, false);
        for (let k = 0; k < N; k += 1) {
          label(g, COLS[k]!, BIG.x + k * BIG.cell + BIG.cell / 2, BIG.y + N * BIG.cell + 12, 10, 'rgba(148,163,184,0.7)', 'center', 700);
          label(g, String(k + 1), BIG.x - 14, BIG.y + k * BIG.cell + BIG.cell / 2, 10, 'rgba(148,163,184,0.7)', 'center', 700);
        }
        button(g, BTN_REROLL, `↻ Re-roll (${sim.rerollsLeft})`, '#7dd3fc', { disabled: sim.rerollsLeft <= 0, size: 16 });
        button(g, BTN_START, '▶ Start battle', '#fde047', { active: true, size: 16 });
        label(g, 'Ships never touch. Happy with the layout? Start the battle!', W / 2, 640, 13, 'rgba(224,242,254,0.75)', 'center', 600);
      } else {
        label(g, 'ENEMY WATERS', W / 2, 90, 15, '#fecaca', 'center', 900);
        sea(g, BIG, now);
        for (const s of sim.enemy.ships) if (s.hits >= s.cells.length) ship(g, BIG, s, true);
        marks(g, BIG, sim.enemy.shots, now);
        // axis labels
        for (let k = 0; k < N; k += 1) {
          label(g, COLS[k]!, BIG.x + k * BIG.cell + BIG.cell / 2, BIG.y + N * BIG.cell + 12, 10, 'rgba(148,163,184,0.7)', 'center', 700);
          label(g, String(k + 1), BIG.x - 14, BIG.y + k * BIG.cell + BIG.cell / 2, 10, 'rgba(148,163,184,0.7)', 'center', 700);
        }
        // aim reticle
        if (sim.phase === 'you') {
          const c = ui.hover >= 0 ? ui.hover : ui.cursor;
          const cx = BIG.x + (c % N) * BIG.cell + BIG.cell / 2;
          const cy = BIG.y + Math.floor(c / N) * BIG.cell + BIG.cell / 2;
          const ok = sim.enemy.shots[c] === 0;
          const col = ok ? '#fde047' : 'rgba(148,163,184,0.5)';
          g.strokeStyle = col;
          g.lineWidth = 2;
          const r = BIG.cell * (0.36 + 0.05 * Math.sin(now / 150));
          g.beginPath();
          g.arc(cx, cy, r, 0, Math.PI * 2);
          g.moveTo(cx - r - 5, cy);
          g.lineTo(cx - r + 5, cy);
          g.moveTo(cx + r - 5, cy);
          g.lineTo(cx + r + 5, cy);
          g.moveTo(cx, cy - r - 5);
          g.lineTo(cx, cy - r + 5);
          g.moveTo(cx, cy + r - 5);
          g.lineTo(cx, cy + r + 5);
          g.stroke();
        }
        // your fleet panel
        label(g, 'YOUR FLEET', MINI.x, MINI.y - 12, 11, '#94a3b8', 'left', 800);
        sea(g, MINI, now);
        for (const s of sim.home.ships) ship(g, MINI, s, s.hits >= s.cells.length);
        marks(g, MINI, sim.home.shots, now);
        fleetStrip(g, 228, MINI.y - 12, sim.enemy.ships, 'ENEMY SHIPS', '#94a3b8');
        fleetStrip(g, 340, MINI.y - 12, sim.home.ships, 'YOURS', '#7dd3fc');
        const sy = MINI.y + 108;
        if (sim.phase === 'you') label(g, 'Your shot — pick a square', 228, sy, 14, '#fde68a', 'left', 800);
        else if (sim.phase === 'house') {
          label(g, 'House is aiming', 228, sy, 14, '#fecaca', 'left', 800);
          thinkingDots(g, 368, sy + 1, now, '#f87171');
        }
        label(g, 'Hit 15 · sink 20/cell · win 800 + spare shots', 228, sy + 26, 11, 'rgba(203,213,225,0.7)', 'left', 600);
      }

      // splash rings
      for (const s of ui.splashes) {
        const t = (pn - s.at) / 600;
        if (t > 1) continue;
        const G = s.board === 'enemy' ? BIG : MINI;
        const cx = G.x + (s.cell % N) * G.cell + G.cell / 2;
        const cy = G.y + Math.floor(s.cell / N) * G.cell + G.cell / 2;
        circle(g, cx, cy, G.cell * (0.2 + t * 0.9), undefined, s.kind === 'hit' ? `rgba(249,115,22,${1 - t})` : `rgba(224,242,254,${1 - t})`, 2.5);
      }

      if (sim.phase === 'result') {
        const key = sim.wins * 1000 + sim.losses;
        if (ui.resultKey !== key) {
          ui.resultKey = key;
          ui.resultAt = now;
        }
        const t = now - ui.resultAt;
        if (sim.lastResult === 'loss') for (const s of sim.enemy.ships) if (s.hits < s.cells.length) ship(g, BIG, s, false);
        if (t > 500) {
          const win = sim.lastResult === 'win';
          banner(g, W / 2, BIG.y + BIG.cell * 5, win ? 'VICTORY!' : 'FLEET LOST', win ? `+${sim.lastGain} · next battle…` : 'next battle…', win ? '#fde047' : '#f87171', clamp01((t - 500) / 250));
        }
      }
    },
  };

  return function SeaBattleGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
