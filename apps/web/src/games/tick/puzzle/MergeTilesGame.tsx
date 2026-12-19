import { plate as artPlate, path as artPath, wash as artWash, moon as artMoon, type Paint } from '../../kit/scenery';
import { MERGE_TILES, type MergeTilesConfig, type MergeTilesSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { bevelRect, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

const scenery:Paint=(g,w,h)=>{

  artWash(g,w,h,'#0a3542','#0c1529');
  for(let i=0;i<8;i++){
    g.strokeStyle='#39d4b933';
    g.lineWidth=2;
    g.strokeRect(i*6,i*6,w-i*12,h-i*12);
  }
  for(const x of [34,w-35])artMoon(g,x,30,12,'#b8ffcd','#137d70');

};

interface Ui {
  start: { x: number; y: number } | null;
  born: Map<number, number>;
  lastIds: number[];
}

const PALETTE: Record<number, [string, string]> = {
  2: ['#1e3a5f', '#e0f2fe'],
  4: ['#1d4e89', '#e0f2fe'],
  8: ['#0e7490', '#ecfeff'],
  16: ['#0f766e', '#f0fdfa'],
  32: ['#15803d', '#f0fdf4'],
  64: ['#a16207', '#fefce8'],
  128: ['#c2410c', '#fff7ed'],
  256: ['#be123c', '#fff1f2'],
  512: ['#a21caf', '#fdf4ff'],
  1024: ['#6d28d9', '#f5f3ff'],
  2048: ['#f59e0b', '#1c1917'],
};
const colorFor = (v: number): [string, string] => PALETTE[v] ?? ['#fde047', '#1c1917'];

const KEY_DIR: Record<string, number> = {
  ArrowUp: 0, w: 0, W: 0,
  ArrowRight: 1, d: 1, D: 1,
  ArrowDown: 2, s: 2, S: 2,
  ArrowLeft: 3, a: 3, A: 3,
};

const BOARD = { x: 20, y: 60, size: 440 };

const client: TickClientGame<MergeTilesConfig, MergeTilesSim, Ui> = {
  def: MERGE_TILES,
  backdrop: '#0b1222',
  initUi: () => ({ start: null, born: new Map(), lastIds: [] }),
  pointerDown: (_s, p, ui) => {
    ui.start = { x: p.x, y: p.y };
  },
  pointerUp: (_s, p, ui) => {
    const st = ui.start;
    ui.start = null;
    if (!st) return;
    const dx = p.x - st.x;
    const dy = p.y - st.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) return [dx > 0 ? 1 : 3];
    return [dy > 0 ? 2 : 0];
  },
  keyDown: (_s, key) => (key in KEY_DIR ? [KEY_DIR[key]!] : null),
  captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => [
    { label: 'Best', value: sim.best, tone: 'accent' },
    { label: 'Moves', value: sim.moves },
  ],
  onFx: (fx, api, sim) => {
    const n = sim.n;
    const cell = BOARD.size / n;
    if (fx.kind === 'merge' && fx.x !== undefined) {
      const cx = BOARD.x + (fx.x % n) * cell + cell / 2;
      const cy = BOARD.y + Math.floor(fx.x / n) * cell + cell / 2;
      const val = fx.v ?? 2;
      api.burst(cx, cy, colorFor(val)[0], 10, 140);
      api.pop(cx, cy - 10, `+${val}`, '#fde68a', 18);
      const step = Math.max(0, Math.min(10, Math.round(Math.log2(Math.max(4, val))) - 2));
      if (val >= 256) api.gameSfx?.('milestone');
      else if (val >= 64) api.gameSfx?.('doubleMerge', { step: step % 5 });
      else api.gameSfx?.('tileMerge', { step });
    } else if (fx.kind === 'move') api.gameSfx?.('tileSlide');
    else if (fx.kind === 'stuck') api.sfx('lose');
  },
  draw: (g, sim, ui, now) => {
    artPlate(g,480,560,scenery);
    label(g, 'MERGE TILES', 240, 30, 22, '#7dd3fc', 'center', 900);
    const n = sim.n;
    const cell = BOARD.size / n;
    const pad = 7;
    rrect(g, BOARD.x - 6, BOARD.y - 6, BOARD.size + 12, BOARD.size + 12, 18, '#111c33', '#1e3a5f', 2);
    for (let i = 0; i < n * n; i += 1) {
      const x = BOARD.x + (i % n) * cell + pad;
      const y = BOARD.y + Math.floor(i / n) * cell + pad;
      rrect(g, x, y, cell - pad * 2, cell - pad * 2, 12, 'rgba(148,163,184,0.08)');
    }
    for (let i = 0; i < n * n; i += 1) {
      const v = sim.cells[i]!;
      if (!v) continue;
      const id = sim.ids[i]!;
      if (!ui.born.has(id)) ui.born.set(id, now);
      const age = Math.min(1, (now - ui.born.get(id)!) / 140);
      const scale = 0.6 + 0.4 * age;
      const size = (cell - pad * 2) * scale;
      const cx = BOARD.x + (i % n) * cell + cell / 2;
      const cy = BOARD.y + Math.floor(i / n) * cell + cell / 2;
      const [bg, fg] = colorFor(v);

      const q=size/100;
      artPath(g,'M-47 -31 -32 -47H32L47 -31V31L32 47H-32L-47 31Z',bg,cx,cy,q);
      artPath(g,'M-47 -31 -32 -47H32L47 -31 29 -38H-28L-40 -26V22L-47 31Z','#ffffff66',cx,cy,q);
      artPath(g,'M-47 31 -31 39H31L47 31 32 47H-32Z','#0e163577',cx,cy,q);
      for(let n=0;n<Math.min(10,Math.log2(v));n++){
        g.fillStyle=fg;
        g.fillRect(cx+(n-4.5)*q*6,cy+31*q,3*q,3*q);
      }
      const fs = v >= 1024 ? 26 : v >= 128 ? 32 : 38;
      label(g, String(v), cx, cy + 1, fs * (n === 5 ? 0.8 : 1) * scale, fg, 'center', 900);
    }
    if (ui.born.size > 64) {
      const live = new Set(sim.ids);
      for (const k of ui.born.keys()) if (!live.has(k)) ui.born.delete(k);
    }
    label(g, 'Swipe to slide · equal tiles merge', 240, 530, 13, 'rgba(203,213,225,0.7)');
  },
};

export default function MergeTilesGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
