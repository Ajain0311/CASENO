import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[932,1174,1396],.074,.082,6300),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#1a381833','#0e1e04bb');
    sprite(g,f.hero,87,88,162,161);
    lettering(g,'CLOVER PATCH',278,51,22,'#efffba',212,'Georgia');
    lettering(g,'Pair the hidden letters',279,102,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,done=s.marked.includes(i);
     if(done)glow(g,x,y,47,'#cbf358');
     sprite(g,f.prop,x,y,89,89,.12*Math.cos(t*1.8+i),done?.45:1);
     if(done||s.selected.includes(i))lettering(g,String.fromCharCode(64+s.board[i]!),x,y,34);
    }
  }
} satisfies Production;
