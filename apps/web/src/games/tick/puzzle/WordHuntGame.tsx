import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath } from '../../kit/scenery';
import { WORD_HUNT, WORD_HUNT_BREAK_MS, WORD_HUNT_N, type WordHuntConfig, type WordHuntSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const W = 480;
const H = 640;
const N = WORD_HUNT_N;
const CELL = 44;
const GX = 20;
const GY = 58;
const GS = CELL * N;
const HUES = ['#f472b6', '#60a5fa', '#34d399', '#fbbf24', '#a78bfa', '#f87171', '#22d3ee', '#a3e635', '#fb923c', '#e879f9'];


interface Ui {
  start: number;
  end: number;
  pointer: number | null;
  cur: number;
  kb: boolean;
  miss: { a: number; b: number; t: number } | null;
  foundAt: Map<string, number>;
  gridAt: number;
  stamps: number[];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const cellAt = (x: number, y: number) =>
  x < GX || y < GY || x >= GX + GS || y >= GY + GS ? -1 : Math.floor((y - GY) / CELL) * N + Math.floor((x - GX) / CELL);
const cx = (i: number) => GX + (i % N) * CELL + CELL / 2;
const cy = (i: number) => GY + Math.floor(i / N) * CELL + CELL / 2;

/** Snap the pointer to the nearest of the 8 straight directions from the start cell. */
function snapEnd(start: number, x: number, y: number): number {
  const dx = (x - cx(start)) / CELL;
  const dy = (y - cy(start)) / CELL;
  const len = Math.round(Math.max(Math.abs(dx), Math.abs(dy)));
  if (len === 0) return start;
  const ang = Math.atan2(dy, dx);
  const oct = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
  const dirs: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const [sx, sy] = dirs[oct]!;
  let k = len;
  const x0 = start % N;
  const y0 = Math.floor(start / N);
  while (k > 0 && (x0 + sx * k < 0 || x0 + sx * k >= N || y0 + sy * k < 0 || y0 + sy * k >= N)) k -= 1;
  return (y0 + sy * k) * N + x0 + sx * k;
}

function capsule(g: CanvasRenderingContext2D, a: number, b: number, color: string, width: number) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx(a), cy(a));
  g.lineTo(cx(b), cy(b));
  g.stroke();
}

function submit(sim: WordHuntSim, ui: Ui, a: number, b: number): [number, number, number] | null {
  // Three submissions per second leaves room for the longest allowed replay payload.
  if (sim.breakMs > 0 || a === b || !sim.line(a, b) || !puzzleInputAllowed(ui.stamps, sim.elapsedMs, 3)) return null;
  return [0, a, b];
}

export function create(art:Art){
  const client: TickClientGame<WordHuntConfig, WordHuntSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[440,554,659],.13,.078,3110),
    def: WORD_HUNT,
    backdrop: '#120a1f',
    initUi: () => ({ start: -1, end: -1, pointer: null, cur: 0, kb: false, miss: null, foundAt: new Map(), gridAt: now(), stamps: [] }),
    pointerDown: (sim, p, ui) => {
      if (ui.pointer !== null || sim.breakMs > 0) return null;
      ui.kb = false;
      const c = cellAt(p.x, p.y);
      if (c < 0) return null;
      if (ui.start >= 0 && c !== ui.start) {
        // tap-tap mode: second tap ends the selection
        const s = ui.start;
        ui.start = -1;
        return submit(sim, ui, s, c);
      }
      ui.start = c;
      ui.end = c;
      ui.pointer = p.id;
      return null;
    },
    pointerMove: (_s, p, ui) => {
      if (ui.pointer === p.id && ui.start >= 0) ui.end = snapEnd(ui.start, p.x, p.y);
      return null;
    },
    pointerUp: (sim, p, ui) => {
      if (ui.pointer !== p.id) return null;
      ui.pointer = null;
      const start = ui.start;
      if (start < 0) return null;
      const end = snapEnd(start, p.x, p.y);
      if (end === start) return null; // keep start selected for tap-tap
      ui.start = -1;
      return submit(sim, ui, start, end);
    },
    keyDown: (sim, key, ui) => {
      if (ui.pointer !== null || sim.breakMs > 0) return null;
      const mv: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      const m = mv[key];
      if (m) {
        ui.kb = true;
        const x = Math.max(0, Math.min(N - 1, (ui.cur % N) + m[0]));
        const y = Math.max(0, Math.min(N - 1, Math.floor(ui.cur / N) + m[1]));
        ui.cur = y * N + x;
        return null;
      }
      if (key === 'Enter' || key === ' ') {
        ui.kb = true;
        if (ui.start < 0) {
          ui.start = ui.cur;
          return null;
        }
        const s = ui.start;
        ui.start = -1;
        return submit(sim, ui, s, ui.cur);
      }
      if (key === 'Escape') ui.start = -1;
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Grid', value: sim.level, tone: 'accent' },
      { label: 'Words', value: `${sim.words.filter((w) => w.found).length}/${sim.words.length}`, tone: 'good' },
    ],
    onFx: (fx, api, sim, ui) => {
      const t = now();
      if (fx.kind === 'found' && fx.x !== undefined && fx.y !== undefined) {
        ui.foundAt.set(fx.text ?? '', t);
        const mx = (cx(fx.x) + cx(fx.y)) / 2;
        const my = (cy(fx.x) + cy(fx.y)) / 2;
        api.burst(mx, my, '#fee497', 16, 160);
        api.pop(mx, my - 16, `${fx.text} +${fx.v}`, '#fde68a', 18);
        api.gameSfx?.((fx.text ?? '').length >= 6 ? 'longWord' : 'wordAccept', { pan: (mx / W) * 2 - 1 });
      } else if (fx.kind === 'miss' && fx.x !== undefined && fx.y !== undefined) {
        ui.miss = { a: fx.x, b: fx.y, t };
        api.gameSfx?.('wordReject');
      } else if (fx.kind === 'clear') {
        api.pop(W / 2, GY + GS / 2, 'GRID CLEAR!', '#86efac', 32);
        api.gameSfx?.('longWord', { pitchShift: 1.1 });
      } else if (fx.kind === 'grid') {
        ui.gridAt = t;
        ui.foundAt.clear();
        ui.pointer = null;
        ui.miss = null;
        ui.start = -1;
        if (sim.level > 1) api.gameSfx?.('letterSelect');
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#14260677','#102609bd');
      sprite(g,art.hero,39,26,64,52);
      sprite(g,art.prop,233,27,49,49,.12*Math.sin(seconds*3));
      label(g, 'WORD HUNT', 78, 30, 19, '#fee497', 'left', 900);
      label(g, sim.level >= 3 ? 'any direction · backwards too' : sim.level === 2 ? 'across · down · diagonal' : 'across · down', W - GX, 31, 12, 'rgba(251,207,232,0.7)', 'right', 700);
      rrect(g, GX - 6, GY - 6, GS + 12, GS + 12, 14, '#122715bb', 'rgba(249,168,212,0.3)', 2);
      // Beveled tabletop letter tiles
      for (let i = 0; i < N * N; i += 1) {
        const tx = cx(i) - CELL / 2 + 2;
        const ty = cy(i) - CELL / 2 + 2;

        const k=(CELL-4)/40;
        artPath(g,'M0 4 4 0H36L40 4V36L36 40H4L0 36Z','#40534f',tx,ty,k);
        artPath(g,'M0 4 4 0H36L40 4 4 5 3 36 0 33Z','#91b09e',tx,ty,k);
        artPath(g,'M3 34H37L40 36 36 40H4Z','#172522',tx,ty,k);
      }
      // found words
      sim.words.forEach((w, k) => {
        if (!w.found) return;
        const fa = ui.foundAt.get(w.word);
        const grow = fa !== undefined ? Math.min(1, (t - fa) / 220) : 1;
        g.globalAlpha = 0.5;
        capsule(g, w.start, w.end, HUES[k % HUES.length]!, CELL * 0.72 * grow);
        g.globalAlpha = 1;
      });
      // miss flash with shake
      const missShake = ui.miss && t - ui.miss.t < 400 ? Math.sin((t - ui.miss.t) / 18) * 4 * (1 - (t - ui.miss.t) / 400) : 0;
      if (ui.miss && t - ui.miss.t < 400 && sim.line(ui.miss.a, ui.miss.b)) {
        g.save();
        g.translate(missShake, 0);
        g.globalAlpha = 0.55 * (1 - (t - ui.miss.t) / 400);
        capsule(g, ui.miss.a, ui.miss.b, '#ef4444', CELL * 0.72);
        g.restore();
      }
      // live selection
      const selEnd = ui.pointer !== null ? ui.end : ui.kb ? ui.cur : ui.start;
      if (ui.start >= 0) {
        const ok = selEnd === ui.start || sim.line(ui.start, selEnd) !== null;
        g.globalAlpha = 0.6;
        capsule(g, ui.start, ok ? selEnd : ui.start, '#fde68a', CELL * 0.78);
        g.globalAlpha = 1;
      }
      for (let i = 0; i < N * N; i += 1) {
        const intro = Math.min(1, Math.max(0, (t - ui.gridAt - ((i % N) + Math.floor(i / N)) * 14) / 220));
        g.globalAlpha = intro;
        label(g, sim.letters[i] ?? '', cx(i), cy(i) + 1, 22 * (0.6 + 0.4 * intro), '#fdf4ff', 'center', 800);
      }
      g.globalAlpha = 1;
      if (ui.kb) rrect(g, cx(ui.cur) - CELL / 2 + 2, cy(ui.cur) - CELL / 2 + 2, CELL - 4, CELL - 4, 8, undefined, '#fde68a', 2);
      // word list
      const listY = GY + GS + 20;
      const cols = 3;
      const colW = (W - 2 * GX) / cols;
      sim.words.forEach((w, k) => {
        const x = GX + (k % cols) * colW + 8;
        const y = listY + Math.floor(k / cols) * 26;
        const col = w.found ? HUES[k % HUES.length]! : '#e9d5ff';
        label(g, w.word, x, y, 15, w.found ? col : '#e9d5ff', 'left', w.found ? 600 : 800);
        if (w.found) {
          g.font = '600 15px system-ui, sans-serif';
          const tw = g.measureText(w.word).width;
          g.strokeStyle = col;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(x - 2, y);
          g.lineTo(x + tw + 2, y);
          g.stroke();
        }
      });
      if (sim.breakMs > 0) {
        const a = Math.min(1, (WORD_HUNT_BREAK_MS - sim.breakMs) / 250);
        g.globalAlpha = a;
        rrect(g, W / 2 - 150, GY + GS / 2 - 48, 300, 96, 18, '#500724', '#fee497', 2);
        label(g, `GRID ${sim.level} CLEAR`, W / 2, GY + GS / 2 - 14, 24, '#fdf2f8', 'center', 900);
        label(g, `+${sim.lastLevelGain} · trickier grid next`, W / 2, GY + GS / 2 + 20, 14, '#fbcfe8', 'center', 700);
        g.globalAlpha = 1;
      }
    },
  };

  return function WordHuntGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
