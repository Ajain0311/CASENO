import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[622,932,1244],.32,.081,340),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#08042988','#00061bee');
    sprite(g,f.hero,304,84,168,161);
    const show=s.age<s.previewMs;
    lettering(g,show?'FIND THE STARS':'RECALL THE SKY',113,48,22,'#fbeaa2',209,'Georgia');
    lettering(g,show?'Remember each position':s.selected.length+' / '+s.goal.length,111,101,16);
    flecks(f,'#ffffff99',3,2,44);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=show?s.goal.includes(i):s.selected.includes(i);
     g.strokeStyle='#807cb6';g.beginPath();g.arc(x,y,39,0,Math.PI*2);g.stroke();
     if(on){glow(g,x,y,49,'#edb352');sprite(g,f.prop,x,y,89,89,t*.25)}
     lettering(g,String(s.board[i]),x,y,19);
    }
  }
} satisfies Production;
