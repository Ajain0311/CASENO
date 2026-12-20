import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[986,1480,1244],.145,.055,5200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#27537455','#15284988');
    sprite(g,f.hero,300,89,186,171);
    lettering(g,'LOST MAIL',110,57,27);
    lettering(g,'Tap the blue parcel',108,98,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(i===s.huntIndex)sprite(g,f.prop,x,y-6+4*Math.sin(t*5),85,85);
     const snow=g.createLinearGradient(0,y+4,0,y+45);
     snow.addColorStop(0,'#fcffff');snow.addColorStop(1,'#9ac3e0');
     g.fillStyle=snow;g.beginPath();g.ellipse(x,y+25,48,19+.7*(i%6),0,0,2*Math.PI);g.fill();
    }
    flecks(f,'#ffffffdd',51,-12,65);
  }
} satisfies Production;
