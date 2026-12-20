import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[1318,1174,1568],.24,.106,3200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#3e0d1344','#20324caa');
    sprite(g,f.hero,307,84,169,165);
    lettering(g,'TOY INSPECTION',115,56,21,'#ffecb3',218);
    lettering(g,'Tap the runaway train',115,108,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#64252a';g.fillRect(x-40,y-39,80,78);
     if(i===s.huntIndex){
      glow(g,x,y,54,'#ffd995');sprite(g,f.prop,x+5*Math.sin(t*6),y,73,73);
     }else{
      g.fillStyle='#205350';
      for(let j=0;j<6;j++)g.fillRect(x-36,y-35+12*j,72,10);
     }
     g.fillStyle='#f2ffff';g.fillRect(x-42,y+33,84,7);
    }
    flecks(f,'#ffffffcc',65,-16);
  }
} satisfies Production;
