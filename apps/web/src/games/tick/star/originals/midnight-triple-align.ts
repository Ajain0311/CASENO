import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('square',[97,145,194],.062,.078,1200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#09172777','#040918ec');
    sprite(g,f.hero,102,96,186,182);
    lettering(g,'ROUTE ORDER',294,60,21,'#ffc760',195);
    lettering(g,'Tap matching drums',291,112,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+i*117,on=s.selected.includes(i);
     g.fillStyle='#14171d';g.fillRect(x-53,226,106,270);
     lettering(g,'LINE '+(i+1),x,252,16);
     lettering(g,String(s.goal[i]),x,307,32,'#ffc760');
     sprite(g,f.prop,x,394,121,120);
     g.fillStyle='#0e1014';g.fillRect(x-41,372,82,46);
     lettering(g,'0'+(on?s.goal[i]:values[i]),x,394,29);
     glow(g,x,466,14+2*Math.sin(t*3),on?'#23ff85':'#ff3531');
    }
  }
} satisfies Production;
