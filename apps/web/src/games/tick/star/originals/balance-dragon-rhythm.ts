import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: ({y})=>y<223?null:Math.min(2,Math.floor((y-223)/98)),
  cue: note('triangle',[220,330,440,550],.21,.067,550),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#23350644','#04251aaa');
    sprite(g,f.hero,200,86+4*Math.sin(4*t),197,164);
    lettering(g,'Balance the ribbon',200,185,23,'#fff6b9',339,'Georgia');
    lettering(g,'Tap the row on the centre stripe',200,219,16);
    const y=271+s.goal[0]!*98;
    for(let i=0;i<3;i++){
     const cy=271+i*98;
     g.fillStyle=i===s.goal[0]?'#09715499':'#05281099';g.fillRect(16,cy-41,368,82);
     g.fillStyle='#ffdb5c77';g.fillRect(200-.22*s.tolerance,cy-41,.44*s.tolerance,82);
     g.fillStyle='white';g.fillRect(199,cy-41,2,82);
     lettering(g,String(i+1),38,cy,15);
    }
    sprite(g,f.prop,200+(s.beatPhase-650)*.22,y,94,88,(650-s.beatPhase)*.00055);
  }
} satisfies Production;
