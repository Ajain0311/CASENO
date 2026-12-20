import { LEOPARD_RELIC_HUNT } from '@caseno/shared/gaming';
import { type Art, lettering, sprite, vista, flecks, note } from '../../kit/materials';
import { glow } from '../../kit/stage';
import { puzzle } from './puzzle';

export const create=(art:Art)=>puzzle(LEOPARD_RELIC_HUNT,art,{
  cue:note('triangle',[174,83,391],.15,.063,870),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#24150440','#071f17cd',1.12);
    glow(g,84,58,124,'#ffc45b99');
    sprite(g,f.hero,84,80,166,169,Math.sin(t*1.6)*.018);
    lettering(g,'FIND THE RELIC',252,43,15,'#ffeeb4');
    lettering(g,String(s.goal),252,94,59,'#fff0a0',110,'Georgia');
    flecks(f,'#fff5a5a0',-12,20);
    for(let i=0;i<9;i++){
      const x=73+i%3*107,y=201+Math.floor(i/3)*107;
      sprite(g,f.prop,x,y,112,112);
      lettering(g,String(s.board[i]),x,y,38,'#ffdf89',64,'Georgia');
      lettering(g,String(i+1),x+30,y+32,10);
      if(!f.low)glow(g,x-29,y-36,10,'#ffe479'+(Math.sin(t*2+i)>.8?'cc':'44'));
    }
  }
});
