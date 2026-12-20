import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[784,988,1175],.099,.058,3400),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#02625844','#0b383dcc');
    sprite(g,f.hero,93,86,169,168);
    lettering(g,'JUICE PRESS',281,48,21,'#ffed71');
    lettering(g,'Link 3 touching fruits',279,88,16);
    lettering(g,'of the same size code',279,115,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,v=s.board[i]!;
     const size=61+5*v;
     g.fillStyle='#994b15';g.fillRect(x-44,y+32,88,9);
     if(s.selected.includes(i))glow(g,x,y,48,'#fbff80');
     sprite(g,f.prop,x,y,size,size,.05*Math.sin(i+t*4));
     lettering(g,String(v),x,y+11,23);
    }
  }
} satisfies Production;
