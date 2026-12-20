import { type Art, note, sprite, vista } from '../../kit/materials';

import {
  SLIDE_TILES,
  SLIDE_TILES_INPUT_CAP,
  type SlideTilesConfig,
  type SlideTilesSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickInputTuple } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { puzzleInputAllowed } from './input-rate';

const { width: W, height: H } = SLIDE_TILES.meta;
const SIDE = 360;
const LEFT = (W - SIDE) / 2;
const TOP = 83;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};


interface Ui {
  slides: Map<number, { from: number; to: number; at: number }>;
  recent: number[];
  gained: number;
}

function move(sim: SlideTilesSim, ui: Ui, tile: number): TickInputTuple | null {
  return sim.canSlide(tile) && puzzleInputAllowed(ui.recent, sim.elapsedMs, SLIDE_TILES_INPUT_CAP)
    ? [0, tile]
    : null;
}

export function create(art:Art){
  const client: TickClientGame<SlideTilesConfig, SlideTilesSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[110,220,880],.077,.044,5150),
    def: SLIDE_TILES,
    backdrop: '#171316',
    initUi: () => ({ slides: new Map(), recent: [], gained: 0 }),
    pointerDown: (sim, pointer, ui) => {
      const cell = SIDE / sim.size;
      const col = Math.floor((pointer.x - LEFT) / cell);
      const row = Math.floor((pointer.y - TOP) / cell);
      if (col < 0 || row < 0 || col >= sim.size || row >= sim.size) return null;
      return move(sim, ui, row * sim.size + col);
    },
    keyDown: (sim, key, ui) => {
      const direction = ARROWS[key];
      if (!direction) return null;
      const col = (sim.empty % sim.size) + direction[0];
      const row = Math.floor(sim.empty / sim.size) + direction[1];
      if (col < 0 || row < 0 || col >= sim.size || row >= sim.size) return null;
      return move(sim, ui, row * sim.size + col);
    },
    captureKeys: Object.keys(ARROWS),
    hud: (sim) => [
      { label: 'Board', value: `${sim.level} · ${sim.size}×${sim.size}` },
      { label: 'Solved', value: sim.cleared, tone: 'good' },
      { label: 'Moves', value: sim.totalMoves },
    ],
    onFx: (fx, api, _sim, ui) => {
      if (fx.kind === 'slide' && fx.x !== undefined && fx.y !== undefined && fx.v !== undefined) {
        ui.slides.set(fx.v, { from: fx.x, to: fx.y, at: performance.now() });
        api.gameSfx?.('ceramicSlide');
        if (fx.y === fx.v - 1) api.gameSfx?.('lockedPlace');
      } else if (fx.kind === 'clear') {
        ui.gained = fx.v ?? 0;
        api.burst(W / 2, TOP + SIDE / 2, '#ffd790', 30, 280);
        api.gameSfx?.('boardSolve');
      } else if (fx.kind === 'board') {
        ui.slides.clear();
      }
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:W,height:H,low,still},'#3c1c0588','#190805cc');
      sprite(g,art.hero,W*.61,36,84,72,.03*Math.cos(seconds*3));
      label(g, 'Slide Tiles', LEFT, 38, 27, '#fff0ce', 'left', 800);
      label(g, `${sim.size} × ${sim.size}`, W - LEFT, 38, 15, '#e2ae67', 'right', 700);

      const cell = SIDE / sim.size;
      rrect(g, LEFT - 8, TOP - 8, SIDE + 16, SIDE + 16, 24, '#120d12', '#724530', 2);
      const left = (i: number) => LEFT + (i % sim.size) * cell;
      const top = (i: number) => TOP + Math.floor(i / sim.size) * cell;
      for (let i = 0; i < sim.board.length; i += 1) {
        rrect(g, left(i) + 4, top(i) + 4, cell - 8, cell - 8, 13, '#271c24', i === sim.empty ? '#8b6145' : '#362632');
      }

      sim.board.forEach((tile, i) => {
        if (tile === 0) return;
        const slide = ui.slides.get(tile);
        const progress = slide?.to === i ? Math.max(0, Math.min(1, (now - slide.at) / 120)) : 1;
        const offset = (1 - progress) ** 3;
        const lift = Math.sin(progress * Math.PI) * 5;
        const x = left(i) + 4 + (slide ? (left(slide.from) - left(i)) * offset : 0);
        const y = top(i) + 4 + (slide ? (top(slide.from) - top(i)) * offset : 0) - lift;
        const size = cell - 8;
        const isHome = i === tile - 1;
        const metal = g.createLinearGradient(x, y, x + size, y + size);
        metal.addColorStop(0, isHome ? '#ffedbe' : '#c9834e');
        metal.addColorStop(1, isHome ? '#dd9958' : '#90502f');
        rrect(g, x, y + 4 + lift * 0.6, size, size - 2, 13, 'rgba(0,0,0,0.38)');
        rrect(g, x, y, size, size - 4, 13, metal, sim.canSlide(i) ? '#ffe5ae' : '#a87350', sim.canSlide(i) ? 2 : 1);

        sprite(g,art.prop,x+size/2,y+size/2-2,size*1.13,size*1.13,0,.8);
        g.fillStyle='#edc378';
        g.beginPath();g.arc(x+size/2,y+size/2-2,size*.31,0,Math.PI*2);g.fill();
        if (isHome) {
          g.fillStyle = '#15803d';
          g.beginPath();
          g.arc(x + size - 12, y + 12, 3.5, 0, Math.PI * 2);
          g.fill();
        }
        label(g, String(tile), x + size / 2, y + size / 2 - 2, cell * 0.42, '#251620', 'center', 800);
      });

      label(g, 'Arrange 1–' + (sim.size ** 2 - 1) + ' in order, gap last', W / 2, 487, 15, '#fff0ce');
      label(g, 'Tap a tile beside the gap or use arrows', W / 2, 513, 13, '#dbbba0', 'center', 600);
      if (sim.breakMs > 0) {
        rrect(g, 74, 219, 272, 89, 18, '#251820', '#ffdda3', 2);
        label(g, 'Board complete', W / 2, 248, 24, '#fff0ce', 'center', 900);
        label(g, `+${ui.gained} points`, W / 2, 280, 17, '#ffdda3');
      }
    },
  };

  return function SlideTilesGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
