import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  TIC_TAC_TOE_PLUS,
  TTT_PLUS_HOUSE,
  TTT_PLUS_TIED,
  TTT_PLUS_YOU,
  type TicTacToePlusConfig,
  type TicTacToePlusSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, clamp01, easeOutCubic, statChip, thinkingDots } from './board-kit';

const W = 480;
const H = 640;
const X0 = 24;
const Y0 = 132;
const CELL = 48;
const SB = CELL * 3;
const CYAN = '#22d3ee';
const PINK = '#f472b6';

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

let arenaCache: HTMLCanvasElement | null = null;

function getArenaBase(): HTMLCanvasElement {
  if (arenaCache) return arenaCache;
  const pad = 12;
  const size = SB * 3 + pad * 2;
  const c = document.createElement('canvas');
  c.width = size * 2;
  c.height = size * 2;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(2, 2);

  const bg = g.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#140e34');
  bg.addColorStop(1, '#080519');
  rrect(g, 0, 0, size, size, 18, bg, 'rgba(167,139,250,0.42)', 2);
  rrect(g, pad - 2, pad - 2, SB * 3 + 4, SB * 3 + 4, 12, '#09061d', 'rgba(139,92,246,0.22)', 1);

  // Subtle recessed small-board wells and inner grid lines.
  for (let b = 0; b < 9; b += 1) {
    const bx = pad + (b % 3) * SB;
    const by = pad + Math.floor(b / 3) * SB;
    rrect(g, bx + 4, by + 4, SB - 8, SB - 8, 10, 'rgba(19, 14, 48, 0.55)');
    g.strokeStyle = 'rgba(196,181,253,0.24)';
    g.lineWidth = 1.4;
    g.beginPath();
    for (let k = 1; k < 3; k += 1) {
      g.moveTo(bx + k * CELL, by + 10);
      g.lineTo(bx + k * CELL, by + SB - 10);
      g.moveTo(bx + 10, by + k * CELL);
      g.lineTo(bx + SB - 10, by + k * CELL);
    }
    g.stroke();
  }

  // Crisp dimensional macro grid separators.
  g.strokeStyle = '#9f85f7';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  for (let k = 1; k < 3; k += 1) {
    g.moveTo(pad + k * SB, pad + 3);
    g.lineTo(pad + k * SB, pad + SB * 3 - 3);
    g.moveTo(pad + 3, pad + k * SB);
    g.lineTo(pad + SB * 3 - 3, pad + k * SB);
  }
  g.stroke();

  arenaCache = c;
  return c;
}


interface Ui {
  cursor: { r: number; c: number };
  hover: { r: number; c: number } | null;
  down: number;
  born: Map<number, number>;
  boardAt: Map<number, number>;
  resultAt: number;
  resultKey: number;
  lastPhase: string;
  phaseAt: number;
}

/** Global cell index (board*9+cell) -> screen row/col on the 9x9 grid. */
const toRC = (i: number) => {
  const b = Math.floor(i / 9);
  const c = i % 9;
  return { r: Math.floor(b / 3) * 3 + Math.floor(c / 3), c: (b % 3) * 3 + (c % 3) };
};
const fromRC = (r: number, c: number) => (Math.floor(r / 3) * 3 + Math.floor(c / 3)) * 9 + (r % 3) * 3 + (c % 3);
const pointRC = (x: number, y: number) => {
  const c = Math.floor((x - X0) / CELL);
  const r = Math.floor((y - Y0) / CELL);
  return r >= 0 && r < 9 && c >= 0 && c < 9 ? { r, c } : null;
};

function drawX(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, t: number, width: number, color = CYAN): void {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.shadowColor = color;
  g.shadowBlur = 10;
  const a = clamp01(t * 2);
  const b = clamp01(t * 2 - 1);
  g.beginPath();
  g.moveTo(cx - s, cy - s);
  g.lineTo(cx - s + 2 * s * a, cy - s + 2 * s * a);
  if (b > 0) {
    g.moveTo(cx + s, cy - s);
    g.lineTo(cx + s - 2 * s * b, cy - s + 2 * s * b);
  }
  g.stroke();
  g.lineWidth=Math.max(1,width*.22);
  g.strokeStyle='#fff8df';
  g.stroke();
  g.restore();
}

function drawO(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, t: number, width: number, color = PINK): void {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.beginPath();
  g.arc(cx, cy, s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(t));
  g.stroke();
  g.lineWidth=Math.max(1,width*.22);
  g.strokeStyle='#fff8df';
  g.stroke();
  g.restore();
}

function place(sim: TicTacToePlusSim, ui: Ui, r: number, c: number): [number, number] | null {
  ui.cursor = { r, c };
  const i = fromRC(r, c);
  return sim.phase === 'you' && sim.isLegal(i) ? [0, i] : null;
}

export function create(art:Art){
  const client: TickClientGame<TicTacToePlusConfig, TicTacToePlusSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[415,622,830],.123,.052,890),
    def: TIC_TAC_TOE_PLUS,
    backdrop: '#0d0820',
    initUi: () => ({ cursor: { r: 4, c: 4 }, hover: null, down: -1, born: new Map(), boardAt: new Map(), resultAt: 0, resultKey: -1, lastPhase: 'you', phaseAt: 0 }),
    pointerDown: (_s, p, ui) => {
      const rc = pointRC(p.x, p.y);
      ui.down = rc ? fromRC(rc.r, rc.c) : -1;
    },
    pointerMove: (_s, p, ui) => {
      ui.hover = pointRC(p.x, p.y);
    },
    pointerUp: (sim, p, ui) => {
      const rc = pointRC(p.x, p.y);
      const down = ui.down;
      ui.down = -1;
      if (!rc || fromRC(rc.r, rc.c) !== down) return null;
      return place(sim, ui, rc.r, rc.c);
    },
    keyDown: (sim, key, ui) => {
      const cur = ui.cursor;
      ui.hover = null;
      if (key === 'ArrowLeft') cur.c = Math.max(0, cur.c - 1);
      else if (key === 'ArrowRight') cur.c = Math.min(8, cur.c + 1);
      else if (key === 'ArrowUp') cur.r = Math.max(0, cur.r - 1);
      else if (key === 'ArrowDown') cur.r = Math.min(8, cur.r + 1);
      else if (key === ' ' || key === 'Enter') return place(sim, ui, cur.r, cur.c);
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'W-D-L', value: `${sim.wins}-${sim.draws}-${sim.losses}`, tone: 'accent' },
      { label: 'Boards', value: `${sim.boardsWon(TTT_PLUS_YOU)}:${sim.boardsWon(TTT_PLUS_HOUSE)}` },
    ],
    onFx: (fx, api) => {
      const rc = fx.x !== undefined && fx.x >= 0 ? toRC(fx.x) : { r: 4, c: 4 };
      const px = X0 + rc.c * CELL + CELL / 2;
      const py = Y0 + rc.r * CELL + CELL / 2;
      const pan = (px / W) * 2 - 1;
      if (fx.kind === 'place') api.gameSfx?.(fx.v === TTT_PLUS_YOU ? 'markX' : 'markO', { pan });
      else if (fx.kind === 'board') {
        const b = fx.x ?? 0;
        const bx = X0 + (b % 3) * SB + SB / 2;
        const by = Y0 + Math.floor(b / 3) * SB + SB / 2;
        if (fx.v === TTT_PLUS_YOU) {
          api.gameSfx?.('miniWin', { pan });
          api.burst(bx, by, CYAN, 18, 180);
        } else if (fx.v === TTT_PLUS_HOUSE) {
          api.gameSfx?.('markO', { pan, pitchShift: 0.7 });
          api.burst(bx, by, PINK, 12, 140);
        } else api.gameSfx?.('markO');
      } else if (fx.kind === 'win') {
        api.gameSfx?.('lineSweep');
        api.burst(px, py, '#fde047', 30, 240);
        api.pop(W / 2, Y0 - 16, `+${fx.v}`, '#fde68a', 26);
      } else if (fx.kind === 'loss') {
        api.sfx('lose');
        api.shake(6);
        if ((fx.v ?? 0) > 0) api.pop(W / 2, Y0 - 16, `+${fx.v}`, '#f9a8d4', 20);
      } else if (fx.kind === 'draw') {
        api.gameSfx?.('miniWin', { pitchShift: 0.85 });
        api.pop(W / 2, Y0 - 16, `+${fx.v}`, '#c4b5fd', 22);
      } else if (fx.kind === 'newgame') api.gameSfx?.('markX');
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#25063888','#100719ec');
      sprite(g,art.hero,423,36,94,71);
      sprite(g,art.prop,325,32,52,52,.12*Math.sin(seconds*3));

      label(g, 'TIC-TAC-TOE', 24, 30, 24, '#e9d5ff', 'left', 900);
      label(g, 'PLUS', 196, 30, 24, CYAN, 'left', 900);
      label(g, `Game ${sim.gameIndex + 1} · ${sim.youStarted ? 'you start' : 'house starts'} · you are ✕`, 24, 56, 13, '#a5b4fc', 'left', 600);
      statChip(g, 24, 70, 'WINS', String(sim.wins), CYAN);
      statChip(g, 122, 70, 'DRAWS', String(sim.draws), '#c4b5fd');
      statChip(g, 220, 70, 'LOSSES', String(sim.losses), PINK);
      statChip(g, W - 24 - 92, 70, 'BOARDS', `${sim.boardsWon(TTT_PLUS_YOU)} : ${sim.boardsWon(TTT_PLUS_HOUSE)}`, '#fde68a');

      if (sim.phase !== ui.lastPhase) {
        ui.lastPhase = sim.phase;
        ui.phaseAt = now;
      }
      const turnFlash = 1 - clamp01((now - ui.phaseAt) / 360);
      g.drawImage(getArenaBase(), X0 - 12, Y0 - 12, SB * 3 + 24, SB * 3 + 24);
      if (turnFlash > 0 && sim.phase !== 'result') {
        rrect(g, X0 - 12, Y0 - 12, SB * 3 + 24, SB * 3 + 24, 18, undefined, sim.phase === 'you' ? `rgba(34,211,238,${0.45 * turnFlash})` : `rgba(244,114,182,${0.4 * turnFlash})`, 3);
      }
      const active = sim.phase === 'you' ? new Set(sim.activeBoards()) : sim.phase === 'house' ? new Set(sim.activeBoards()) : new Set<number>();
      const yourTurn = sim.phase === 'you';
      for (let b = 0; b < 9; b += 1) {
        const bx = X0 + (b % 3) * SB;
        const by = Y0 + Math.floor(b / 3) * SB;
        if (active.has(b)) {
          const pulse = 0.55 + 0.45 * Math.sin(now / 260);
          const col = yourTurn ? `rgba(34,211,238,${0.1 + 0.08 * pulse})` : `rgba(244,114,182,${0.07 + 0.05 * pulse})`;
          rrect(g, bx + 4, by + 4, SB - 8, SB - 8, 12, col, yourTurn ? `rgba(34,211,238,${0.5 + 0.4 * pulse})` : 'rgba(244,114,182,0.45)', 2);
        }
      }

      // marks
      for (let i = 0; i < 81; i += 1) {
        const v = sim.cells[i]!;
        if (!v) {
          ui.born.delete(i);
          continue;
        }
        if (!ui.born.has(i)) ui.born.set(i, now);
        const t = easeOutCubic(clamp01((now - ui.born.get(i)!) / 220));
        const { r, c } = toRC(i);
        const cx = X0 + c * CELL + CELL / 2;
        const cy = Y0 + r * CELL + CELL / 2;
        const decided = sim.small[Math.floor(i / 9)] !== 0;
        g.globalAlpha = decided ? 0.35 : 1;
        if (v === TTT_PLUS_YOU) drawX(g, cx, cy, 13, t, 5);
        else drawO(g, cx, cy, 14, t, 5);
        g.globalAlpha = 1;
      }
      // finished small boards
      const winLine = sim.phase === 'result'
        ? WIN_LINES.find(([a, b, c]) => sim.small[a] && sim.small[a] !== TTT_PLUS_TIED && sim.small[a] === sim.small[b] && sim.small[a] === sim.small[c])
        : undefined;
      const winSet = winLine ? new Set<number>(winLine) : null;
      for (let b = 0; b < 9; b += 1) {
        const st = sim.small[b]!;
        if (!st) {
          ui.boardAt.delete(b);
          continue;
        }
        if (!ui.boardAt.has(b)) ui.boardAt.set(b, now + 120);
        const t = easeOutCubic(clamp01((now - ui.boardAt.get(b)!) / 380));
        const cx = X0 + (b % 3) * SB + SB / 2;
        const cy = Y0 + Math.floor(b / 3) * SB + SB / 2;
        const winPulse = winSet?.has(b) ? 1 + Math.sin(now * 0.008) * 0.06 : 1;
        if (st === TTT_PLUS_YOU) drawX(g, cx, cy, 44 * winPulse, t, 11);
        else if (st === TTT_PLUS_HOUSE) drawO(g, cx, cy, 48 * winPulse, t, 11);
        else if (st === TTT_PLUS_TIED) {
          g.globalAlpha = 0.6 * t;
          rrect(g, cx - SB / 2 + 8, cy - SB / 2 + 8, SB - 16, SB - 16, 12, 'rgba(71,85,105,0.55)');
          label(g, 'TIED', cx, cy, 18, '#cbd5e1', 'center', 900);
          g.globalAlpha = 1;
        }
      }
      // animated winning macro line
      if (winLine && sim.phase === 'result') {
        const a = winLine[0];
        const c = winLine[2];
        const ax = X0 + (a % 3) * SB + SB / 2;
        const ay = Y0 + Math.floor(a / 3) * SB + SB / 2;
        const cx = X0 + (c % 3) * SB + SB / 2;
        const cy = Y0 + Math.floor(c / 3) * SB + SB / 2;
        const lt = easeOutCubic(clamp01((now - ui.resultAt) / 360));
        g.save();
        g.strokeStyle = '#fde047';
        g.shadowColor = '#fde047';
        g.shadowBlur = 12;
        g.lineWidth = 7;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(ax + (cx - ax) * lt, ay + (cy - ay) * lt);
        g.stroke();
        g.restore();
      }
      // last move + cursor
      if (sim.lastCell >= 0) {
        const { r, c } = toRC(sim.lastCell);
        rrect(g, X0 + c * CELL + 5, Y0 + r * CELL + 5, CELL - 10, CELL - 10, 8, undefined, 'rgba(253,224,71,0.75)', 2);
      }
      if (yourTurn) {
        const cur = ui.hover ?? ui.cursor;
        const legal = sim.isLegal(fromRC(cur.r, cur.c));
        rrect(g, X0 + cur.c * CELL + 3, Y0 + cur.r * CELL + 3, CELL - 6, CELL - 6, 9, legal ? 'rgba(34,211,238,0.12)' : undefined, legal ? CYAN : 'rgba(148,163,184,0.4)', 2);
        if (legal && sim.cells[fromRC(cur.r, cur.c)] === 0) {
          g.globalAlpha = 0.35;
          drawX(g, X0 + cur.c * CELL + CELL / 2, Y0 + cur.r * CELL + CELL / 2, 12, 1, 4);
          g.globalAlpha = 1;
        }
      }

      // result
      const boardBottom = Y0 + SB * 3;
      if (sim.phase === 'result') {
        const key = sim.wins * 10000 + sim.draws * 100 + sim.losses;
        if (ui.resultKey !== key) {
          ui.resultKey = key;
          ui.resultAt = now;
        }
        const t = now - ui.resultAt;
        if (sim.winLine.length === 3) {
          const a = sim.winLine[0]!;
          const z = sim.winLine[2]!;
          const p = easeOutCubic(clamp01((t - 450) / 350));
          const ax = X0 + (a % 3) * SB + SB / 2;
          const ay = Y0 + Math.floor(a / 3) * SB + SB / 2;
          const zx = X0 + (z % 3) * SB + SB / 2;
          const zy = Y0 + Math.floor(z / 3) * SB + SB / 2;
          g.save();
          g.strokeStyle = '#fde047';
          g.shadowColor = '#fde047';
          g.shadowBlur = 16;
          g.lineWidth = 8;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(ax, ay);
          g.lineTo(ax + (zx - ax) * p, ay + (zy - ay) * p);
          g.stroke();
          g.restore();
        }
        if (t > 800) {
          const res = sim.lastResult;
          const title = res === 'win' ? 'YOU WIN!' : res === 'draw' ? 'DRAW' : 'HOUSE WINS';
          const color = res === 'win' ? '#fde047' : res === 'draw' ? '#c4b5fd' : PINK;
          banner(g, W / 2, Y0 + SB * 1.5, title, `+${sim.lastGain} points · next game…`, color, clamp01((t - 800) / 250));
        }
      }

      // footer
      if (sim.phase === 'you') {
        const act = sim.activeBoards();
        label(g, act.length === 1 ? 'Your move — play in the glowing board' : 'Your move — free choice: any open board', W / 2, boardBottom + 30, 16, '#a5f3fc', 'center', 800);
      } else if (sim.phase === 'house') {
        label(g, 'House is thinking', W / 2 - 14, boardBottom + 30, 16, '#fbcfe8', 'center', 800);
        thinkingDots(g, W / 2 + 76, boardBottom + 31, now, PINK);
      } else label(g, 'Get ready for the next game', W / 2, boardBottom + 30, 16, '#cbd5e1', 'center', 800);
      label(g, 'Your square picks the house’s next board · 3 boards in a row wins', W / 2, boardBottom + 56, 12, 'rgba(203,213,225,0.7)', 'center', 600);
    },
  };

  return function TicTacToePlusGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
