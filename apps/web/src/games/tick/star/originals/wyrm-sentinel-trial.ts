import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sawtooth',[104,83,52],.09,.062,1470),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#25081099','#170b06aa');
    sprite(g,f.hero,107,88,191,173,.022*Math.sin(3*t));
    lettering(g,'NEST WATCH',292,52,20,'#fff2ab',195,'Georgia');
    lettering(g,'Tap the egg thief',293,92,16);
    lettering(g,s.cleared+' repelled',293,131,16,'#efbc8e');
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#0f0d09bb';g.beginPath();g.ellipse(x,y,41,33,0,0,Math.PI*2);g.fill();
     if(i===s.huntIndex){
      glow(g,x,y,57,'#fa8735');sprite(g,f.prop,x,y+2*Math.sin(19*t),93,87);
     }else{
      const egg=g.createRadialGradient(x-7,y-9,3,x,y,31);
      egg.addColorStop(0,'#ffffbf');egg.addColorStop(1,'#865f3c');
      g.fillStyle=egg;g.beginPath();g.ellipse(x,y,16,23,Math.sin(i),0,Math.PI*2);g.fill();
     }
    }
    flecks(f,'#f69d4788',-23,12);
  }
} satisfies Production;
