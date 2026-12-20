import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('triangle',[220,330,440,660],.29,.09,510),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#a0431255','#411202ee');
    glow(g,292,97,154,'#ffe28d');
    sprite(g,f.hero,282,107,210,209);
    lettering(g,'ALIGN THE SUN',102,78,19,'#fff6c4',185,'Georgia');
    lettering(g,'Tap on a match',102,112,16);
    flecks(f,'#ffde8199',-55,9);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+i*117,locked=s.selected.includes(i),target=s.goal[i]!;
     const lit=locked||target===values[i];
     g.fillStyle=lit?'#ffe29788':'#270c0477';g.fillRect(x-18,252,36,202);
     if(lit)glow(g,x,431,78,'#ffbc27');
     sprite(g,f.prop,x,265,112,112,locked?0:t*(i+1));
     g.fillStyle='#561f08da';g.beginPath();g.arc(x,265,24,0,2*Math.PI);g.fill();
     lettering(g,String(locked?target:values[i]),x,265,32);
     lettering(g,String(target),x,431,39,lit?'#ffffb7':'white');
     lettering(g,locked?'LIT':'BEAM '+(i+1),x,487,14);
    }
  }
} satisfies Production;
