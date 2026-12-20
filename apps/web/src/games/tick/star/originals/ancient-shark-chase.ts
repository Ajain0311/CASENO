import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('sawtooth',[70,42],.16,.085,520),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#00638c99','#001628dd');
    lettering(g,'Time the ambush',200,48,25);
    flecks(f,'#91e5ff77',-44,-52);
    const y=111+.25*s.goal[0]!,r=.25*s.tolerance,school=111+.25*s.floatPosition;
    sprite(g,f.hero,97,y+3*Math.sin(t*5),192,176,.05*Math.sin(t*4));
    g.fillStyle='#33f7ff55';g.fillRect(180,y-r,220,2*r);
    g.strokeStyle='#9bf8f9';g.lineWidth=2;g.strokeRect(180,y-r,224,2*r);
    sprite(g,f.prop,296,school,146,136);
    g.fillStyle='#fff';g.fillRect(212,school-1,163,2);
    lettering(g,'BURST',200,465,28,'#99fffe');
    lettering(g,'Tap here when the shoal line enters blue',200,501,15);
  }
} satisfies Production;
