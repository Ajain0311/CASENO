import {drawFrame, type Art, type Track} from '../../kit/materials';
import { STAR_W, STAR_H, type StarPuzzleSim, type TickConfigBase, type TickGameDefinition } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

type Ui={pending:number|null};
const grid = { x: 25, y: 153, cell: 96, gap: 11 };
function tileIndex(x: number, y: number): number | null {
  const dx = x - grid.x;
  const dy = y - grid.y;
  if (dx < 0 || dy < 0) return null;
  const pitch = grid.cell + grid.gap;
  const col = Math.floor(dx / pitch);
  const row = Math.floor(dy / pitch);
  return col < 3 && row < 3 && dx % pitch < grid.cell && dy % pitch < grid.cell ? row * 3 + col : null;
}


export function puzzle(def:TickGameDefinition<TickConfigBase,StarPuzzleSim>,art:Art,track:Track<StarPuzzleSim>){
  const game:TickClientGame<TickConfigBase,StarPuzzleSim,Ui>={
    def, environment:art.world.src, cue:track.cue, initUi: () => ({ pending:null }),
    pointerDown: (sim, p, ui) => {
      if (sim.elapsedMs >= sim.nextInputMs) ui.pending = tileIndex(p.x, p.y);
    },
    keyDown: (sim, key, ui) => {
      if (/^[1-9]$/.test(key) && sim.elapsedMs >= sim.nextInputMs) ui.pending = Number(key) - 1;
    },
    tick: (sim, ui) => {
      if (ui.pending === null || sim.elapsedMs < sim.nextInputMs) return null;
      const next = ui.pending;
      ui.pending = null;
      return [next];
    },
    hud: (sim) => [
      { label: 'Cleared', value: sim.cleared, tone: 'good' },
      { label: 'Mistakes', value: sim.mistakes },
    ],
    onFx: (fx, api) => {
      if (fx.kind === 'good') {
        api.burst(STAR_W / 2, 112, '#ffda84', 15, 100);
        api.pop(STAR_W / 2, 130, fx.text ?? '', '#ffda84', 22);
      }
      if (fx.kind === 'bad') api.pop(STAR_W / 2, 130, '−10', '#ffb4ad', 20);
    },

    draw:drawFrame(art,track,STAR_W,STAR_H),
  };
  return function Puzzle(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}
