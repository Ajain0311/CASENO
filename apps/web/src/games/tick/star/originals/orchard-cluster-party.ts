import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[440,660,990],.098,.065,3100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#173f1c44','#1f350ccc');
    sprite(g,f.hero,88,86,163,166);
    lettering(g,'PICK A BUNCH',279,52,22,'#fffacf',205);
    lettering(g,'Tap 3 touching oranges',277,96,15);
    lettering(g,'of the same grade',277,119,15);
    flecks(f,'#ffed9488',22,10);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,grade=s.board[i]!,on=s.selected.includes(i);
     if(on)glow(g,x,y,61,'#fbff97');
     sprite(g,f.prop,x,y,76+grade*2,76+grade*2,.07*Math.sin(t*2+i),on?.5:1);
     lettering(g,on?'✓':String(grade),x,y+8,29);
    }
  }
} satisfies Production;
