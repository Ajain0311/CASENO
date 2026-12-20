import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[311,466,698],.29,.075,410),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#070320cc','#100932ee');
    sprite(g,f.hero,90,87,163,166);
    const preview=s.age<s.previewMs;
    lettering(g,preview?'SCAN SECTORS':'MAP SECTORS',278,49,21,'#f1ccff');
    lettering(g,preview?'Remember the galaxies':s.selected.length+' / '+s.goal.length,277,102,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=preview?s.goal.includes(i):s.selected.includes(i);
     g.strokeStyle='#b999e788';g.strokeRect(x-39,y-39,78,78);
     if(on)sprite(g,f.prop,x,y,91,91,t*.64+i);
     lettering(g,String(s.board[i]),x,y,22);
    }
  }
} satisfies Production;
