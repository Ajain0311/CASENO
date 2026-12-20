import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sine',[165,330,495],.18,.056,830),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#15350444','#04130bcc');
    sprite(g,f.hero,200,116+Math.sin(t*2)*3,213,204);
    lettering(g,'GUARD THE SHRINE',200,235,23);
    lettering(g,'Tap the stance when the staff meets gold',200,269,15);
    const x=81+s.goal[0]!*117,y=283+.21*s.beatPhase;
    for(let i=0;i<3;i++){
     const cx=81+i*117;
     g.fillStyle=i===s.goal[0]?'#ffedaa33':'#10221988';g.fillRect(cx-53,297,106,220);
     lettering(g,['LOW','CENTRE','HIGH'][i]!,cx,498,16);
    }
    g.fillStyle='#ffcc4e77';g.fillRect(25,419.5-.21*s.tolerance,350,.42*s.tolerance);
    g.fillStyle='#ffeb94';g.fillRect(25,418,350,3);
    sprite(g,f.prop,x,y,83,83,.78);
  }
} satisfies Production;
