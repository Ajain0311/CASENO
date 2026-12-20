import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[698,880,1046],.134,.071,2500),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#98205033','#51203aaa');
    sprite(g,f.hero,92,83,167,165);
    lettering(g,'SAVINGS CLUB',277,45,22,'#fff5ad',214);
    lettering(g,'Match the hidden',277,87,16);
    lettering(g,'deposit stamps',277,113,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(s.marked.includes(i)||s.selected.includes(i)){
      g.fillStyle=s.marked.includes(i)?'#7c295a':'#356774';g.beginPath();g.roundRect(x-36,y-31,72,62,14);g.fill();
      lettering(g,s.board[i]+'¢',x,y,26);
     }else sprite(g,f.prop,x,y,84,84,Math.sin(t*3+i)*.06);
    }
  }
} satisfies Production;
