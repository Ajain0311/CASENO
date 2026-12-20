import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('square',[277,415,554],.063,.066,6200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#0c093888','#160530dd');
    sprite(g,f.hero,306,100,183,187);
    lettering(g,'SPLICE DECK',113,53,21,'#55ffdb');
    lettering(g,'Tap the tape when',113,101,16);
    lettering(g,'the counters match',113,127,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,locked=s.selected.includes(i);
     g.fillStyle='#110f26';g.fillRect(x-54,203,109,300);
     lettering(g,'CUE 0'+s.goal[i],x,241,17,'#ff86bd');
     for(let j=0;j<11;j++){
      g.fillStyle=locked?'#3cfdac':'#f671c2';
      g.fillRect(x-42+j*8,303,4,locked?-8:-14-12*Math.sin(t*13+i+j));
     }
     sprite(g,f.prop,x,363,106,106);
     lettering(g,locked?'SYNC':'0'+values[i],x,450,locked?19:31,locked?'#75ffbf':'white');
    }
  }
} satisfies Production;
