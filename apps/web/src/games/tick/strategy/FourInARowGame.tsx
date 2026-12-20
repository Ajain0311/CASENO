import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, moon as artMoon } from '../../kit/scenery';
import {
  FOUR_IN_A_ROW,
  FOUR_ROW_COLS,
  FOUR_ROW_HOUSE,
  FOUR_ROW_ROWS,
  FOUR_ROW_YOU,
  type FourInARowConfig,
  type FourInARowSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, clamp01, easeOutBounce, statChip, thinkingDots } from './board-kit';

const W = 480;
const H = 640;
const CELL = 62;
const BX = (W - CELL * FOUR_ROW_COLS) / 2;
const BY = 176;
const BW = CELL * FOUR_ROW_COLS;
const BH = CELL * FOUR_ROW_ROWS;
const R = 24;
const DROP_Y = 140;
const FALL_MS = 420;


interface Ui {
  hover: number;
  pointerCol: number;
  /** Cell -> time it first appeared (for the falling animation). */
  born: Map<number, number>;
  resultAt: number;
  resultKey: number;
}

const colAt = (x: number): number => {
  const c = Math.floor((x - BX) / CELL);
  return c >= 0 && c < FOUR_ROW_COLS ? c : -1;
};
const cx = (c: number) => BX + c * CELL + CELL / 2;
const cy = (r: number) => BY + r * CELL + CELL / 2;

export function create(art:Art){
  function disc(g: CanvasRenderingContext2D, x: number, y: number, side: number, alpha = 1): void {
    g.save();
    g.globalAlpha = alpha;

    const gold=side===FOUR_ROW_YOU;
    artMoon(g,x,y,R,gold?'#fff397':'#ffbac9',gold?'#e99318':'#cb123b');
    if(!gold)sprite(g,art.prop,x,y,R*2.3,R*2.3);
    artPath(g,gold?'M0 -14 5 -4 15 -3 8 5 10 15 0 10 -10 15 -8 5 -15 -3 -5 -4Z':'M0 -16 14 0 0 16 -14 0Z M0 -9 7 0 0 9 -7 0Z',gold?'#ad500c':'#ffebdb',x,y,R/23);
    circle(g,x,y,R*.83,undefined,'#fff2c299',1.5);
    g.restore();
  }

  let frameCache: { canvas: HTMLCanvasElement } | null = null;
  /** Board face with see-through holes, rendered once and reused every frame. */
  function boardFrame(): HTMLCanvasElement {
    if (frameCache) return frameCache.canvas;
    const c = document.createElement('canvas');
    c.width = (BW + 24) * 2;
    c.height = (BH + 24) * 2;
    const g = c.getContext('2d')!;
    g.scale(2, 2);
    const grd = g.createLinearGradient(0, 0, BW + 24, BH + 24);
    grd.addColorStop(0, '#3b4cca');
    grd.addColorStop(0.5, '#2a2f8f');
    grd.addColorStop(1, '#1b1d5e');
    g.beginPath();
    g.roundRect(0, 0, BW + 24, BH + 24, 22);
    for (let r = 0; r < FOUR_ROW_ROWS; r += 1) {
      for (let k = 0; k < FOUR_ROW_COLS; k += 1) {
        const x = 12 + k * CELL + CELL / 2;
        const y = 12 + r * CELL + CELL / 2;
        g.moveTo(x + R + 2, y);
        g.arc(x, y, R + 2, 0, Math.PI * 2);
      }
    }
    g.fillStyle = grd;
    g.fill('evenodd');
    // hole bevels
    for (let r = 0; r < FOUR_ROW_ROWS; r += 1) {
      for (let k = 0; k < FOUR_ROW_COLS; k += 1) {
        const x = 12 + k * CELL + CELL / 2;
        const y = 12 + r * CELL + CELL / 2;
        g.beginPath();
        g.arc(x, y, R + 2, Math.PI * 0.15, Math.PI * 0.85);
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 2;
        g.stroke();
        g.beginPath();
        g.arc(x, y, R + 2, Math.PI * 1.15, Math.PI * 1.85);
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.stroke();
      }
    }
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(165,180,252,0.55)';
    g.beginPath();
    g.roundRect(1.5, 1.5, BW + 21, BH + 21, 21);
    g.stroke();
    frameCache = { canvas: c };
    return c;
  }

  const client: TickClientGame<FourInARowConfig, FourInARowSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[196,293,392],.107,.047,1600),
    def: FOUR_IN_A_ROW,
    backdrop: '#0a0b24',
    initUi: () => ({ hover: 3, pointerCol: -1, born: new Map(), resultAt: 0, resultKey: -1 }),
    pointerDown: (_s, p, ui) => {
      const c = colAt(p.x);
      ui.pointerCol = p.y > 90 && p.y < BY + BH + 20 ? c : -1;
      if (c >= 0) ui.hover = c;
    },
    pointerMove: (_s, p, ui) => {
      const c = colAt(p.x);
      if (c >= 0) ui.hover = c;
    },
    pointerUp: (sim, p, ui) => {
      const c = colAt(p.x);
      const ok = ui.pointerCol >= 0 && c >= 0 && p.y > 90 && p.y < BY + BH + 20;
      ui.pointerCol = -1;
      if (!ok || sim.phase !== 'you' || !sim.canDrop(c)) return null;
      ui.hover = c;
      return [0, c];
    },
    keyDown: (sim, key, ui) => {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') ui.hover = Math.max(0, ui.hover - 1);
      else if (key === 'ArrowRight' || key === 'd' || key === 'D') ui.hover = Math.min(FOUR_ROW_COLS - 1, ui.hover + 1);
      else if (key === ' ' || key === 'Enter' || key === 'ArrowDown' || key === 's' || key === 'S') {
        return sim.phase === 'you' && sim.canDrop(ui.hover) ? [0, ui.hover] : null;
      } else if (key >= '1' && key <= '7') {
        const c = Number(key) - 1;
        ui.hover = c;
        return sim.phase === 'you' && sim.canDrop(c) ? [0, c] : null;
      }
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'W-D-L', value: `${sim.wins}-${sim.draws}-${sim.losses}`, tone: 'accent' },
      { label: 'Game', value: sim.gameIndex + 1 },
    ],
    onFx: (fx, api) => {
      const cell = fx.x ?? -1;
      const x = cell >= 0 ? cx(cell % FOUR_ROW_COLS) : W / 2;
      const y = cell >= 0 ? cy(Math.floor(cell / FOUR_ROW_COLS)) : H / 2;
      const pan = (x / W) * 2 - 1;
      if (fx.kind === 'drop') api.gameSfx?.(fx.v === FOUR_ROW_YOU ? 'discClack' : 'turnShift', { pan });
      else if (fx.kind === 'win') {
        api.gameSfx?.('connectFour');
        api.burst(x, y, '#fbbf24', 26, 220);
        api.pop(x, y - 30, `+${fx.v}`, '#fde68a', 26);
      } else if (fx.kind === 'loss') {
        api.sfx('lose');
        api.shake(6);
        if ((fx.v ?? 0) > 0) api.pop(W / 2, BY - 10, `+${fx.v}`, '#f9a8d4', 18);
      } else if (fx.kind === 'draw') {
        api.gameSfx?.('discClack', { pitchShift: 0.9 });
        api.pop(W / 2, BY - 10, `+${fx.v}`, '#a5b4fc', 22);
      } else if (fx.kind === 'newgame') api.gameSfx?.('discRelease');
    },
    draw: (g, sim, ui, now, _cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#23074466','#060422dd');
      sprite(g,art.hero,425,35,101,69,.035*Math.sin(seconds*3));


      // header
      label(g, 'FOUR IN A ROW', 24, 34, 24, '#c7d2fe', 'left', 900);
      label(g, `Game ${sim.gameIndex + 1} · ${sim.youStarted ? 'you start' : 'house starts'}`, 24, 60, 13, '#94a3b8', 'left', 600);
      statChip(g, W - 24 - 92 * 3 - 12, 70, 'WINS', String(sim.wins), '#fbbf24');
      statChip(g, W - 24 - 92 * 2 - 6, 70, 'DRAWS', String(sim.draws), '#a5b4fc');
      statChip(g, W - 24 - 92, 70, 'LOSSES', String(sim.losses), '#f472b6');

      // discs (behind the frame)
      const known = ui.born;
      for (let i = 0; i < FOUR_ROW_COLS * FOUR_ROW_ROWS; i += 1) {
        const v = sim.cell(i);
        if (v === 0) {
          known.delete(i);
          continue;
        }
        if (!known.has(i)) known.set(i, now);
        const r = Math.floor(i / FOUR_ROW_COLS);
        const c = i % FOUR_ROW_COLS;
        const t = clamp01((now - known.get(i)!) / (FALL_MS + r * 30));
        const y = DROP_Y + (cy(r) - DROP_Y) * easeOutBounce(t);
        disc(g, cx(c), y, v);
      }

      const playing = sim.phase === 'you';
      // drop preview / house hover
      if (playing) {
        const ok = sim.canDrop(ui.hover);
        const bob = Math.sin(now / 220) * 3;
        disc(g, cx(ui.hover), DROP_Y + bob, FOUR_ROW_YOU, ok ? 1 : 0.35);
        // column highlight + landing ghost
        if (ok) {
          g.fillStyle = 'rgba(251,191,36,0.07)';
          g.fillRect(BX + ui.hover * CELL, BY, CELL, BH);
        }
      } else if (sim.phase === 'house') {
        const sway = BX + BW / 2 + Math.sin(now / 340) * (BW / 2 - CELL / 2);
        disc(g, sway, DROP_Y, FOUR_ROW_HOUSE, 0.9);
        thinkingDots(g, sway, DROP_Y, now, '#fff');
      }

      g.drawImage(boardFrame(), BX - 12, BY - 12, BW + 24, BH + 24);

      // landing ghost on top of the frame hole
      if (playing && sim.canDrop(ui.hover)) {
        const lr = sim.landingRow(ui.hover);
        circle(g, cx(ui.hover), cy(lr), R - 3, undefined, 'rgba(253,230,138,0.55)', 2);
      }
      // last move marker
      if (sim.lastCell >= 0 && sim.phase !== 'result') {
        const t = known.get(sim.lastCell) ?? now;
        if (now - t > FALL_MS) {
          circle(g, cx(sim.lastCell % FOUR_ROW_COLS), cy(Math.floor(sim.lastCell / FOUR_ROW_COLS)), 5, '#ffffff');
        }
      }

      // decorative board supports & tournament pedestal
      rrect(g, BX - 18, BY + BH - 4, 14, 24, 4, '#242878', 'rgba(165,180,252,0.45)', 1.2);
      rrect(g, BX + BW + 4, BY + BH - 4, 14, 24, 4, '#242878', 'rgba(165,180,252,0.45)', 1.2);
      rrect(g, BX - 28, BY + BH + 12, BW + 56, 16, 8, '#1b1d5e', 'rgba(165,180,252,0.45)', 1.5);

      // result
      if (sim.phase === 'result') {
        const key = sim.wins * 10000 + sim.draws * 100 + sim.losses;
        if (ui.resultKey !== key) {
          ui.resultKey = key;
          ui.resultAt = now;
        }
        const t = now - ui.resultAt;
        if (sim.winLine.length >= 4 && t > FALL_MS) {
          const pulse = 0.6 + 0.4 * Math.sin(now / 120);
          g.save();
          g.shadowColor = sim.lastResult === 'win' ? '#fbbf24' : '#f472b6';
          g.shadowBlur = 18;
          for (const cell of sim.winLine) {
            circle(g, cx(cell % FOUR_ROW_COLS), cy(Math.floor(cell / FOUR_ROW_COLS)), R + 1, undefined, `rgba(255,255,255,${pulse})`, 4);
          }
          g.restore();
        }
        if (t > FALL_MS + 200) {
          const a = clamp01((t - FALL_MS - 200) / 250);
          const res = sim.lastResult;
          const title = res === 'win' ? 'YOU WIN!' : res === 'draw' ? 'DRAW' : 'HOUSE WINS';
          const color = res === 'win' ? '#fbbf24' : res === 'draw' ? '#a5b4fc' : '#f472b6';
          banner(g, W / 2, BY + BH / 2, title, `+${sim.lastGain} points · next game…`, color, a);
        }
      }

      // footer
      const status =
        sim.phase === 'you' ? 'Your move — tap a column' : sim.phase === 'house' ? 'House is thinking…' : 'Get ready for the next game';
      label(g, status, W / 2, BY + BH + 50, 17, sim.phase === 'you' ? '#fde68a' : '#cbd5e1', 'center', 800);
      label(g, 'Win 1000 + 30/unused disc + speed · Draw 400 · Loss 5/disc', W / 2, BY + BH + 78, 12, 'rgba(203,213,225,0.7)', 'center', 600);
    },
  };

  return function FourInARowGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
