import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[554,659,988],.126,.097,2300),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#130839aa','#080223ee');
    sprite(g,f.hero,95,85,170,165);
    const preview=s.age<s.previewMs;
    lettering(g,preview?'TUNE IN':'RECALL',284,48,23,'#f4beff');
    lettering(g,preview?'Remember active signals':s.selected.length+' / '+s.goal.length,280,99,15);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=preview?s.goal.includes(i):s.selected.includes(i);
     g.fillStyle='#25184199';g.fillRect(x-39,y-39,78,78);
     if(on){
      glow(g,x,y,52,'#aa56ff');
      sprite(g,f.prop,x,y,85,85);
     }else{
      g.strokeStyle='#9875cc';g.beginPath();
      for(let j=0;j<74;j++)g.lineTo(x-37+j,y+6*Math.sin(t*4+j*.15+i));
      g.stroke();
     }
     lettering(g,String(s.board[i]),x,y,21);
    }
  }
} satisfies Production;
