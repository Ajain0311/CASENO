import { STAR_W, STAR_H, type StarPuzzleSim, type TickConfigBase, type TickGameDefinition } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import { caption, glow, textures, type Brush } from '../../kit/stage';
import type { TickClientGame } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

type Ui={ pending:number|null; cache:ReturnType<typeof textures> };
type Art={
  bg:string;
  accent:string;
  landscape:(b:Brush)=>void;
  prompt:(g:Brush,s:StarPuzzleSim)=>void;
  piece:(b:Brush,active:boolean)=>void;
};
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


export function puzzle(def:TickGameDefinition<TickConfigBase,StarPuzzleSim>,theme:Art){
  const game:TickClientGame<TickConfigBase,StarPuzzleSim,Ui>={
    def, backdrop: theme.bg, initUi: () => ({ pending:null,cache:textures() }),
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
        api.burst(STAR_W / 2, 112, theme.accent, 15, 100);
        api.pop(STAR_W / 2, 130, fx.text ?? '', theme.accent, 22);
      }
      if (fx.kind === 'bad') api.pop(STAR_W / 2, 130, '−10', '#ffb4ad', 20);
    },

    draw(g,s,{cache}){
      g.save();
      const bg=cache('landscape',STAR_W,STAR_H,b=>{
        b.fillStyle=theme.bg;
        b.fillRect(0,0,STAR_W,STAR_H);
        theme.landscape(b);
      });
      g.drawImage(bg,0,0,STAR_W,STAR_H);
      caption(g,def.meta.name,180,22,22);
      theme.prompt(g,s);
      for(let i=0;i<9;i++){
        const x=73+i%3*107,y=201+Math.floor(i/3)*107;
        const active=s.selected.includes(i);
        const sprite=cache(String(active),96,96,b=>theme.piece(b,active));
        if(active)glow(g,x,y,60,theme.accent);
        g.drawImage(sprite,x-48,y-48,96,96);
        caption(g,String(s.board[i]),x,y-1,32,active?theme.bg:'#ffffff');
        caption(g,String(i+1),x,y+30,11,active?theme.bg:theme.accent);
      }
      g.restore();
    },
  };
  return function Puzzle(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}
