import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('sine',[215,660,930],.155,.092,650),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#006c9d99','#00192ced');
    flecks(f,'#addfffff',-74,23);
    lettering(g,'REEF SURVEY',200,37,22);
    const y=85+.30*s.floatPosition,target=85+.30*s.goal[0]!,r=.30*s.tolerance;
    for(let i=0;i<4;i++)sprite(g,f.prop,356,130+i*89,144,143,Math.PI*.3);
    g.fillStyle='#7effdb88';g.fillRect(0,target-r,400,2*r);
    g.fillStyle='#d8fff4';g.fillRect(0,target-1,400,2);
    sprite(g,f.hero,133,y,175,175,.08*Math.sin(t*3));
    g.fillStyle='#ffd54f';g.fillRect(200,y-3,75,6);
    lettering(g,'SAMPLE',200,466,28,'#bafffa');
    lettering(g,'Tap here with the yellow probe in the band',200,505,15);
  }
} satisfies Production;
