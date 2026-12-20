import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('triangle',[196,294,392,587],.145,.061,970),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#48261744','#2a0d10cc');
    lettering(g,'THE STANDARD',200,54,26,'#ffeeb2',330,'Georgia');
    lettering(g,'March to camp around fallen columns',200,106,16);
    flecks(f,'#f8d88b99',63,42);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#ecdaaf99';g.fillRect(x-40,y+21,80,16);
     g.fillStyle='#fff7ce77';g.fillRect(x-40,y-35,80,56);
     if(s.blocked.includes(i))sprite(g,f.prop,x,y-4,78,78);
     else if(i===s.player)sprite(g,f.hero,x,y-7+2*Math.cos(t*3),95,93);
     else if(i===s.routeGoal){
      g.fillStyle='#821822';g.fillRect(x-32,y-31,64,58);
      lettering(g,'CAMP',x,y,17);
     }
    }
  }
} satisfies Production;
