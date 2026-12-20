import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[138,207,277],.227,.064,690),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#02144588','#030b20dd');
    lettering(g,'Signal fire',200,48,30,'#ffe5b7',320,'Georgia');
    lettering(g,'Climb across neighbouring battlements',200,98,16);
    flecks(f,'#ffaf6f99',-70,30);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(s.blocked.includes(i)){g.fillStyle='#010615dd';g.fillRect(x-41,y-41,82,82);continue}
     g.fillStyle='#5f6577';g.fillRect(x-39,y-26,78,64);
     g.fillStyle='#323443';g.fillRect(x-39,y+22,78,16);
     for(let j=0;j<3;j++)g.fillRect(x-39+j*29,y-40,20,15);
     if(i===s.player)sprite(g,f.hero,x,y-7,88,87);
     if(i===s.routeGoal){
      glow(g,x,y-11,52+6*Math.sin(t*12),'#ff6e18');sprite(g,f.prop,x,y,81,85);
     }
    }
  }
} satisfies Production;
