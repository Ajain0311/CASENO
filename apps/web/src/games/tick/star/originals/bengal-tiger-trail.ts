import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('square',[194,109],.026,.058,6100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#172d0066','#05150999');
    sprite(g,f.hero,92,83,171,165);
    lettering(g,'FIELD CAMERA',274,50,19,'#fbef9f');
    lettering(g,'Tap the tiger to shoot',278,88,16);
    lettering(g,'FRAME  '+(1+s.cleared),278,126,14);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.strokeStyle='#efefc19c';g.lineWidth=1;g.strokeRect(x-40,y-40,80,80);
     if(i===s.huntIndex)sprite(g,f.prop,x,y,83,83,Math.sin(t*3)*.05);
     else{
      g.fillStyle='#25380b66';g.fillRect(x-40,y-40,80,80);
      g.fillStyle='#faffbeaa';g.fillRect(x-5,y,10,1);g.fillRect(x,y-5,1,10);
     }
    }
  }
} satisfies Production;
