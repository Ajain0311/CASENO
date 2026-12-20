import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[261,392,523,784],.16,.055,3900),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#07373455','#072326aa');
    lettering(g,'Find the den',200,56,30,'#e9ffda',318,'Georgia');
    lettering(g,'Step beside the fox • avoid quartz',200,102,17);
    flecks(f,'#fff19baa',-22,23);
    for(let i=0;i<16;i++){
     const x=66+89*(i%4),y=215+89*Math.floor(i/4);
     const near=Math.abs(i%4-s.player%4)+Math.abs((i>>2)-(s.player>>2))===1;
     g.fillStyle=near&&!s.blocked.includes(i)?'#baeb9899':'#0e2215aa';
     g.beginPath();g.ellipse(x,y+8,40,34,0,0,Math.PI*2);g.fill();
     if(i===s.player)sprite(g,f.hero,x,y-5+2*Math.sin(t*6),94,94);
     else if(i===s.routeGoal){
      glow(g,x,y,53,'#ffdc60');lettering(g,'DEN',x,y,18);
     }else if(s.blocked.includes(i))sprite(g,f.prop,x,y,82,82,i*.1-.6);
    }
  }
} satisfies Production;
