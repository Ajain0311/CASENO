import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('triangle',[390,312,466],.105,.045,1900),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#f1cb6022','#021e36aa');
    lettering(g,'CANAL REGATTA',200,55,25);
    lettering(g,'Release between the buoys',200,102,17);
    const x=53+.294*s.floatPosition,target=53+.294*s.goal[0]!,r=.294*s.tolerance;
    g.fillStyle='#f6ffa955';g.fillRect(target-r,160,r*2,232);
    for(const b of [target-r-19,target+r+19])sprite(g,f.prop,b,219+4*Math.sin(t*3+b),59,80);
    sprite(g,f.hero,x,341+4*Math.sin(t*6),147,146);
    g.fillStyle='#fffc87';g.fillRect(x-2,235,4,68);
    lettering(g,'RELEASE',200,465,27);
    lettering(g,'Tap here when the line is in the gate',200,501,16);
  }
} satisfies Production;
