import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[523,659,784,1047],.12,.06,4100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#94064533','#420125aa');
    sprite(g,f.hero,87,85,165,165);
    lettering(g,'PAINT A LINE',275,36,21);
    lettering(g,'Find flower',275,74,16);
    lettering(g,String(s.board[s.goal[s.marked.length]!]??''),275,123,44,'#fff680');
    flecks(f,'#ffd161cc',90,46);
    for(let i=0;i<16;i++){
     const x=66+89*(i%4),y=215+(i>>2)*89,on=s.marked.includes(i);
     if(on)glow(g,x,y,50,'#ffca16');
     sprite(g,f.prop,x,y,87,87,i+t*.18,on?.32:1);
     g.fillStyle=on?'#197345':'#59052f';g.beginPath();g.arc(x,y,23,0,2*Math.PI);g.fill();
     lettering(g,on?'✓':String(s.board[i]),x,y,24);
    }
  }
} satisfies Production;
