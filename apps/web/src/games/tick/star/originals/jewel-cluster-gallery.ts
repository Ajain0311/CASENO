import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[1174,1397,1760],.24,.052,5600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#07254e44','#040f34dd');
    sprite(g,f.hero,315,87,167,169);
    lettering(g,'SAPPHIRE HALL',116,49,20,'#d8f0ff',213,'Georgia');
    lettering(g,'Tap 3 adjacent stones',115,92,16);
    lettering(g,'of equal grade',115,117,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=s.selected.includes(i);
     g.fillStyle=on?'#55dafc':'#192338';g.fillRect(x-39,y+16,78,21);
     if(on)glow(g,x,y,48,'#55dafc');
     sprite(g,f.prop,x,y-7,85,85,t*.2+i);
     lettering(g,String(s.board[i]),x,y-7,24);
    }
  }
} satisfies Production;
