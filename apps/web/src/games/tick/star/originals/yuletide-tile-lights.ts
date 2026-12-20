import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[784,988,1175,1568],.35,.104,4200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#12230977','#06190dcc');
    sprite(g,f.hero,311,89,173,169);
    lettering(g,'LIGHT THE ROW',114,50,21);
    lettering(g,'Bulb  '+s.board[s.goal[s.marked.length]!],114,106,32,'#ffe592');
    flecks(f,'#ffffffbb',42,11);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=s.marked.includes(i);
     g.fillStyle='#17390c';g.fillRect(x-45,y-39,90,5);
     if(on)glow(g,x,y,53,'#ff9b36');
     sprite(g,f.prop,x,y,86,84,Math.PI+.035*Math.sin(t+i),on?1:.65);
     lettering(g,on?'✓':String(s.board[i]),x,y+6,23);
    }
  }
} satisfies Production;
