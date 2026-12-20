import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[174,130,261],.117,.078,2600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#26110333','#45270d88');
    sprite(g,f.hero,309,87,174,169);
    lettering(g,'FRESH TRACKS',111,52,21);
    lettering(g,'Tap the muddy print',113,100,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#dcb180bb';g.beginPath();g.ellipse(x,y,40,38,i,0,Math.PI*2);g.fill();
     if(i===s.huntIndex)sprite(g,f.prop,x,y,78,78,.3*Math.sin(i));
    }
    flecks(f,'#e1fbffcc',224,45,73);
  }
} satisfies Production;
