import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[880,1320,1760,2640],.17,.046,7200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#17324277','#091522dd');
    sprite(g,f.hero,103,86,178,169);
    lettering(g,'DIAMOND CUT',286,54,21,'#def6ff',207);
    lettering(g,'Link 3 equal grades',288,100,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=s.selected.includes(i);
     g.fillStyle=on?'#1286ad':'#041123bb';g.fillRect(x-40,y-40,80,80);
     sprite(g,f.prop,x,y-7,80,78,Math.sin(t*2+i)*.12);
     lettering(g,String(s.board[i]),x,y+26,20);
    }
  }
} satisfies Production;
