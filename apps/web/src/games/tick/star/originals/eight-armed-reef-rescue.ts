import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: trigger,
  cue: note('sine',[343,440,659,997],.095,.042,1030),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#00416344','#021733cc');
    lettering(g,'Cut the net',200,49,32,'#f5ffe5',320,'Georgia');
    flecks(f,'#77deffcc',-26,22);
    const x=46+.308*s.floatPosition,k=46+.308*s.goal[0]!,r=.308*s.tolerance;
    for(let i=0;i<5;i++)sprite(g,f.prop,8+i*97,172,134,132,i*.4);
    g.fillStyle='#72ffae88';g.fillRect(k-r,112,2*r,127);
    glow(g,k,172,42,'#6affbb');
    lettering(g,'CUT',k,171,16);
    sprite(g,f.hero,x,317+6*Math.sin(3*t),168,168,.065*Math.cos(t*5));
    g.fillStyle='#fff';g.fillRect(x-2,194,4,55);
    lettering(g,'SNIP',200,462,28);
    lettering(g,'Tap here with the pointer inside green',200,500,16);
  }
} satisfies Production;
