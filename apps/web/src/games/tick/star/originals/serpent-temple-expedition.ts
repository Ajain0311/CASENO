import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('triangle',[147,220,293],.22,.076,820),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#63341066','#230c03cc');
    lettering(g,'Return to the altar',200,53,26,'#ffe9ae',319,'Georgia');
    lettering(g,'Move to a neighbouring stepping stone',200,99,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(s.blocked.includes(i)){
      g.fillStyle='#211709cc';g.fillRect(x-40,y-39,80,78);continue;
     }
     g.fillStyle='#95724c';g.fillRect(x-40,y-34,80,74);
     g.fillStyle='#efc589';g.fillRect(x-40,y-40,80,68);
     if(i===s.player)sprite(g,f.hero,x,y-9,90,90,.03*Math.cos(t*4));
     if(i===s.routeGoal)sprite(g,f.prop,x,y-10,83,83);
    }
    flecks(f,'#ffdab477',8,27);
  }
} satisfies Production;
