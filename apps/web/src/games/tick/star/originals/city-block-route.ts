import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('triangle',[330,392,660],.19,.082,1600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#0c173e88','#04132dbb');
    sprite(g,f.hero,102,86,177,168);
    lettering(g,'TRAM DIVERSION',287,46,20,'#ffda65',207);
    lettering(g,'Route to the depot',286,92,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#152031bb';g.fillRect(x-39,y-39,78,78);
     g.fillStyle='#61738f';
     for(const d of [-7,7]){
      g.fillRect(x+d,y-45,2,90);g.fillRect(x-45,y+d,90,2);
     }
     if(i===s.player)sprite(g,f.hero,x,y+Math.sin(t*12),80,80);
     else if(s.blocked.includes(i))sprite(g,f.prop,x,y,81,80);
     else if(i===s.routeGoal){
      g.fillStyle='#0d7653';g.fillRect(x-38,y-18,76,36);lettering(g,'DEPOT',x,y,16);
     }
    }
  }
} satisfies Production;
