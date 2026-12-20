import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('triangle',[493,740,987,1480],.24,.085,580),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#1c146777','#100c52da',1.45,.9);
    lettering(g,'Cross the sky bridge',200,49,26,'#fff4bc',340,'Georgia');
    lettering(g,'Choose a marble arch before landing',200,89,16);
    const p=Math.min(1,s.age/s.eventMs);
    for(let i=0;i<3;i++){
     const x=81+i*117;
     if(i!==s.obstacleLane){
      const y=184+177*p;
      if(i===s.bonusLane)glow(g,x,y,95,'#ffd650');
      sprite(g,f.prop,x,y,80+p*48,90+p*45);
      g.fillStyle='#f8eccc55';g.fillRect(x-39,y+51,78,466-y);
     }else lettering(g,'GAP',x,314,17,'#fff');
     lettering(g,i===s.bonusLane?'+20':String(i+1),x,492,21);
    }
    sprite(g,f.hero,s.lane<0?200:81+s.lane*117,414-12*Math.abs(Math.sin(t*9)),134,117,.055*Math.sin(t*8));
  }
} satisfies Production;
