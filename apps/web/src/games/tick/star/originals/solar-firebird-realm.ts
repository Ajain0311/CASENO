import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('triangle',[587,880,1174],.21,.032,5810),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#7e1b1144','#440d06dd');
    sprite(g,f.hero,200,94+4*Math.sin(5*t),200,175);
    flecks(f,'#ffcf47aa',-121,33);
    lettering(g,'Tap the rising feather on the beam',200,194,16);
    const y=490-.32*s.beatPhase,x=81+s.goal[0]!*117;
    for(let i=0;i<3;i++){
     const cx=81+i*117;
     const fire=g.createLinearGradient(cx-54,0,cx+54,0);
     fire.addColorStop(0,'#fff00000');fire.addColorStop(.5,i===s.goal[0]?'#ff882377':'#ff9a1633');fire.addColorStop(1,'#fff00000');
     g.fillStyle=fire;g.fillRect(cx-55,214,110,315);
     lettering(g,['DAWN','NOON','DUSK'][i]!,cx,511,15);
    }
    g.fillStyle='#ffd06266';g.fillRect(25,282-.32*s.tolerance,350,.64*s.tolerance);
    g.fillStyle='#ffffba';g.fillRect(25,280,350,4);
    glow(g,x,y,60,'#ff712a');
    sprite(g,f.prop,x,y,83,83,-.59+.16*Math.sin(6*t));
  }
} satisfies Production;
