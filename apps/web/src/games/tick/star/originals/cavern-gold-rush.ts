import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[146,587,1174],.09,.054,6500),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#10080344','#13080699');
    sprite(g,f.hero,88,86,166,166);
    lettering(g,'TRACE A SEAM',276,53,21,'#ffeaa1',210);
    lettering(g,'Tap 3 adjacent equal grades',272,89,14,'white',215);
    lettering(g,s.selected.length+' / 3',273,132,24);
    flecks(f,'#ffe6b1aa',33,-8);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+89*Math.floor(i/4),grade=s.board[i]!;
     const index=s.selected.indexOf(i);
     if(index>=0)glow(g,x,y,61,'#8bffe6');
     const size=50+grade*6;
     sprite(g,f.prop,x,y,size,size,i*.91,index<0?.83:1);
     g.fillStyle='#140901cc';g.beginPath();g.arc(x,y,18,0,Math.PI*2);g.fill();
     lettering(g,String(grade),x,y,23,index<0?'white':'#8bffe6');
    }
  }
} satisfies Production;
