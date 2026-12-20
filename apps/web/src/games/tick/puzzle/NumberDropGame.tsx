import { type Art, note, sprite, vista } from '../../kit/materials';
import { moon as artMoon } from '../../kit/scenery';
import {
  NUMBER_DROP,
  NUMBER_DROP_COLS,
  NUMBER_DROP_INPUT_CAP,
  NUMBER_DROP_ROWS,
  type NumberDropConfig,
  type NumberDropSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const { width: W, height: H } = NUMBER_DROP.meta;
const CELL = 54;
const LEFT = (W - CELL * NUMBER_DROP_COLS) / 2;
const TOP = 84;
const FLOOR = TOP + NUMBER_DROP_ROWS * CELL;
const COLORS = ['#70e9db', '#a9f078', '#f5df75', '#f2ac77', '#f2869a', '#d8a8fc', '#90bdff'];

interface Position {
  y: number;
  from: number;
  at: number;
}


interface Ui {
  selected: number;
  recent: number[];
  positions: Map<number, Position>;
}

const centerX = (col: number) => LEFT + CELL * (col + 0.5);
const centerY = (row: number) => FLOOR - CELL * (row + 0.5);

function tileColor(value: number): string {
  return COLORS[Math.min(COLORS.length - 1, Math.round(Math.log2(value)) - 1)]!;
}

function drawCapsule(prop: HTMLImageElement,g: CanvasRenderingContext2D, x: number, y: number, value: number, size: number): void {
  const color = tileColor(value);

  artMoon(g,x,y,size*.49,'#ffffff',color);
  sprite(g,prop,x,y,size*1.12,size*1.12,0,.43);
  g.beginPath();
  g.arc(x,y,size*.4,.18,Math.PI*.86);
  g.strokeStyle='#ffffff88';
  g.lineWidth=2;
  g.stroke();
  label(g, String(value), x, y, value >= 1000 ? size * 0.33 : size * 0.43, '#071d24', 'center', 900);
}

function drop(sim: NumberDropSim, ui: Ui, col: number): TickInputTuple | null {
  ui.selected = col;
  return sim.canDrop(col) && puzzleInputAllowed(ui.recent, sim.elapsedMs, NUMBER_DROP_INPUT_CAP)
    ? [0, col]
    : null;
}

function visualY(position: Position, now: number): number {
  const progress = Math.min(1, Math.max(0, (now - position.at) / 170));
  return position.from + (position.y - position.from) * progress * progress;
}

export function create(art:Art){
  const client: TickClientGame<NumberDropConfig, NumberDropSim, Ui> = {
    environment: art.world.src,
    cue: note('sine',[261,523,784],.09,.056,2300),
    def: NUMBER_DROP,
    backdrop: '#07171e',
    initUi: () => ({ selected: 2, recent: [], positions: new Map() }),
    pointerDown: (sim, p, ui) => {
      if (p.y < TOP || p.y > FLOOR + 30) return null;
      const col = Math.floor((p.x - LEFT) / CELL);
      return col >= 0 && col < NUMBER_DROP_COLS ? drop(sim, ui, col) : null;
    },
    pointerMove: (_sim, p, ui) => {
      const col = Math.floor((p.x - LEFT) / CELL);
      if (p.y >= TOP && p.y <= FLOOR + 30 && col >= 0 && col < NUMBER_DROP_COLS) ui.selected = col;
    },
    keyDown: (sim, key, ui) => {
      if (key === 'ArrowLeft') ui.selected = Math.max(0, ui.selected - 1);
      if (key === 'ArrowRight') ui.selected = Math.min(NUMBER_DROP_COLS - 1, ui.selected + 1);
      if (key === 'Enter' || key === ' ' || key === 'ArrowDown') return drop(sim, ui, ui.selected);
      if (/^[1-6]$/.test(key)) return drop(sim, ui, Number(key) - 1);
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 'Enter', '1', '2', '3', '4', '5', '6'],
    hud: (sim) => [
      { label: 'Best tile', value: sim.best || '–', tone: 'accent' },
      { label: 'Best chain', value: sim.longestChain || '–' },
      { label: 'Drops', value: sim.drops },
    ],
    onFx: (fx, api) => {
      if (fx.kind === 'drop') api.gameSfx?.('blockDrop');
      if (fx.kind === 'full') api.sfx('lose');
      if (fx.kind === 'merge' && fx.x !== undefined && fx.y !== undefined) {
        const x = centerX(fx.x);
        const y = centerY(fx.y);
        const pan = (x / W) * 2 - 1;
        const val = fx.v ?? 4;
        api.gameSfx?.(val >= 64 ? 'chainMerge' : 'numberMerge', { pan, step: Math.min(8, Math.round(Math.log2(Math.max(4, val)))) });
        api.burst(x, y, '#7cfbd3', 10, 140);
        api.pop(x, y - 12, `+${fx.v}`, '#eafff9', 17);
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#01304566','#051a2edd');
      sprite(g,art.hero,211,35,70,67,.03*Math.sin(seconds*3));
      label(g, 'Number Drop', LEFT, 36, 24, '#edfffc', 'left', 800);
      label(g, 'DROP', 282, 17, 9, '#a1d9dc');
      label(g, 'NEXT', 344, 17, 9, '#a1d9dc');
      const pulseDrop = 1 + 0.05 * Math.sin(now / 180);
      g.save();
      g.translate(282, 46);
      g.scale(pulseDrop, pulseDrop);
      drawCapsule(art.prop,g, 0, 0, sim.next, 39);
      g.restore();
      drawCapsule(art.prop,g, 344, 46, sim.following, 33);

      rrect(g, LEFT - 9, TOP - 9, CELL * NUMBER_DROP_COLS + 18, CELL * NUMBER_DROP_ROWS + 18, 20, '#06161e', '#32626c', 2);
      const liveTiles = new Set<number>();
      for (let col = 0; col < NUMBER_DROP_COLS; col += 1) {
        const x = LEFT + col * CELL;
        const stack = sim.columns[col]!;
        const selected = ui.selected === col;
        const valid = sim.canDrop(col);
        const track = selected && valid ? '#164c51' : '#0d2b34';
        rrect(g, x + 2, TOP, CELL - 4, CELL * NUMBER_DROP_ROWS, 12, track, selected ? '#5abdbe' : undefined);
        for (let row = 0; row < NUMBER_DROP_ROWS; row += 1) {
          if (row >= stack.length) circle(g, centerX(col), centerY(row), 1.5, '#47828d');
        }
        if (selected && valid) {
          const y = centerY(stack.length);
          rrect(g, centerX(col) - 19, y - 19, 38, 38, 12, '#72e9db30', '#8affca', 1.5);
        }
        if (!valid && stack.length >= NUMBER_DROP_ROWS) {
          rrect(g, x + 5, TOP + 1, CELL - 10, 3, 1.5, '#ff937a');
        }
        stack.forEach((tile, row) => {
          liveTiles.add(tile.id);
          const y = centerY(row);
          let position = ui.positions.get(tile.id);
          if (!position || position.y !== y) {
            position = { at: now, y, from: position ? visualY(position, now) : TOP - CELL / 2 };
            ui.positions.set(tile.id, position);
          }
          g.save();
          g.beginPath();
          g.rect(x, TOP, CELL, FLOOR - TOP);
          g.clip();
          const vy = visualY(position, now);
          const age = now - position.at;
          const squash = age > 100 && age < 230 ? Math.sin(((age - 100) / 130) * Math.PI) * 0.14 : 0;
          g.translate(centerX(col), vy);
          g.scale(1 + squash, 1 - squash);
          drawCapsule(art.prop,g, 0, 0, tile.value, CELL - 10);
          g.restore();
        });
        label(g, String(col + 1), centerX(col), FLOOR + 24, 15, selected ? '#aeffde' : '#b8d8dd');
      }
      for (const id of ui.positions.keys()) {
        if (!liveTiles.has(id)) ui.positions.delete(id);
      }
      if (sim.toppedOut) {
        rrect(g, 92, 249, 236, 66, 15, '#11262e', '#ff937a', 2);
        label(g, 'All columns full', W / 2, 282, 24, '#ffc5b1', 'center', 900);
      }
    },
  };

  return function NumberDropGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
