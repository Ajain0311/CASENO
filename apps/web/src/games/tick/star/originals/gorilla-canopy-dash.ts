import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('triangle',[95,72,60],.128,.109,450),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#102d0966','#051a08bb',1.6,1);
    lettering(g,'CATCH THE NEXT VINE',200,57,22);
    lettering(g,'Jump before you fall',200,111,17);
    const p=s.age/s.eventMs;
    for(let i=0;i<3;i++){
     const x=81+117*i,y=174+p*138;
     if(i!==s.obstacleLane){
      g.fillStyle='#39511b';g.fillRect(x-5,145,10,y-144);
      sprite(g,f.prop,x,y,125,128,.17*Math.sin(t*3+i));
     }else lettering(g,'GAP',x,y,20);
     lettering(g,i===s.bonusLane?'+20':String(i+1),x,484,21);
    }
    sprite(g,f.hero,s.lane<0?200:81+s.lane*117,403-62*Math.sin(Math.PI*p),146,141,.13*Math.sin(t*6));
    flecks(f,'#f7ea7a99',77,-22);
  }
} satisfies Production;
