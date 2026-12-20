import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('triangle',[466,370,294],.086,.046,1340),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#13451633','#042928aa');
    lettering(g,'Feed the mallard',200,63,27,'#f9ffb1',330,'Georgia');
    const x=45+.31*s.floatPosition,gap=45+.31*s.goal[0]!,r=.31*s.tolerance;
    sprite(g,f.hero,x,222+3*Math.sin(t*4),147,144);
    g.fillStyle='#fffea6';g.fillRect(x-2,273,4,92);
    for(let i=0;i<6;i++){
     for(const d of [-1,1])sprite(g,f.prop,gap+d*(r+31+i*65),334+3*Math.sin(i+t),79,82,i);
    }
    lettering(g,'TOSS FEED',200,468,26);
    lettering(g,'Tap here with the line between clovers',200,503,16);
  }
} satisfies Production;
