import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[329,493,659],.41,.09,570),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#07194999','#070c27aa');
    sprite(g,f.hero,312,87,167,171);
    lettering(g,'FERRY LINE',113,48,22,'#d2ebff',209,'Georgia');
    lettering(g,'Find '+s.board[s.goal[s.marked.length]!],111,103,30);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89+3*Math.sin(i+t*2),done=s.marked.includes(i);
     if(done)glow(g,x,y,52,'#a0efff');
     sprite(g,f.prop,x,y,88,88,0,done?.35:1);
     g.fillStyle='#051033ce';g.beginPath();g.arc(x,y,20,0,Math.PI*2);g.fill();
     lettering(g,done?'✓':String(s.board[i]),x,y,22);
    }
  }
} satisfies Production;
