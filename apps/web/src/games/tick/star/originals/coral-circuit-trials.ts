import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[247,330,494],.14,.085,1330),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#00567899','#001b32ee');
    flecks(f,'#a6f5ffcc',-83,12);
    lettering(g,'PRESSURE RINGS',200,62,22);
    lettering(g,'Tap the lane as the diver enters coral',200,113,16);
    const x=81+s.goal[0]!*117,y=476-.30*s.beatPhase;
    for(let i=0;i<3;i++){
     const cx=81+i*117;
     g.fillStyle='#037aa155';g.fillRect(cx-52,171,104,311);
     if(i===s.goal[0])glow(g,cx,281,72,'#ff7348');
     sprite(g,f.prop,cx,281,117,117,.08*Math.sin(t*3+i));
     lettering(g,String(i+1),cx,504,17);
    }
    g.fillStyle='#ffbd8c66';g.fillRect(x-51,281-.30*s.tolerance,102,.60*s.tolerance);
    sprite(g,f.hero,x,y,109,108,-.17);
  }
} satisfies Production;
