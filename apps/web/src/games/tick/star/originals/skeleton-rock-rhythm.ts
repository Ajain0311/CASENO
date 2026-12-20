import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('square',[147,86,54],.054,.048,4400),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#4a0d4166','#10091bdd');
    sprite(g,f.hero,200,104,208,199,.047*Math.sin(13*t));
    lettering(g,'Tap the drum as the pick hits the rim',200,234,16);
    for(let i=0;i<3;i++){
     const x=81+117*i;
     if(s.goal[0]===i){
      glow(g,x,414,84,'#ff183e');
      g.fillStyle='#ffd56d99';g.fillRect(x-50,374-s.tolerance*.2,100,.4*s.tolerance);
     }
     sprite(g,f.prop,x,404,114,114);
     lettering(g,String(i+1),x,489,19);
    }
    lettering(g,'▼',81+s.goal[0]!*117,244+.2*s.beatPhase,30,'#ffde66');
  }
} satisfies Production;
