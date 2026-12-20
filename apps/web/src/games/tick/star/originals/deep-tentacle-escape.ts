import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[153,103,51],.145,.063,790),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#004462cc','#06051afa');
    flecks(f,'#97ccea88',-110,23,53);
    lettering(g,'OUTRUN THE KRAKEN',200,45,22);
    lettering(g,'Tap an open current',200,82,18,'#97fffa');
    const p=Math.min(1,s.age/s.eventMs);
    for(let i=0;i<3;i++){
     const x=81+117*i;
     g.fillStyle=i===s.lane?'#539de34d':'#002e5244';g.fillRect(x-56,125,111,394);
     if(i===s.obstacleLane){
      glow(g,x,409-157*p,89,'#ff1c2888');
      sprite(g,f.prop,x,478-196*p,149,200,Math.sin(t*7)*.14);
     }else if(i===s.bonusLane){
      glow(g,x,474-196*p,44,'#03d2f5');
      lettering(g,'+20',x,474-196*p,19);
     }
     lettering(g,String(i+1),x,149,17);
    }
    sprite(g,f.hero,s.lane<0?200:81+117*s.lane,231+9*Math.sin(t*6),113,116,-.54);
  }
} satisfies Production;
