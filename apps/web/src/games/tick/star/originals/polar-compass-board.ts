import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[523,1046,784],.225,.075,2000),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#1b416944','#022f5199');
    sprite(g,f.hero,309,88,167,171);
    lettering(g,'CROSS THE ICE',114,57,21);
    lettering(g,'Step toward the beacon',114,99,16);
    flecks(f,'#ffffffaa',37,-74);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89+2*Math.sin(i+t*2);
     if(s.blocked.includes(i)){
      g.fillStyle='#002b4499';g.fillRect(x-40,y-40,80,80);continue;
     }
     g.fillStyle='#7ecde3';g.beginPath();g.roundRect(x-39,y-30,78,69,16);g.fill();
     g.fillStyle='#dcf8ff';g.beginPath();g.roundRect(x-39,y-38,78,66,16);g.fill();
     if(i===s.player)sprite(g,f.hero,x,y-9,70,67);
     if(i===s.routeGoal){
      glow(g,x,y-20,40,'#ff7500');sprite(g,f.prop,x,y,77,77);
     }
    }
  }
} satisfies Production;
