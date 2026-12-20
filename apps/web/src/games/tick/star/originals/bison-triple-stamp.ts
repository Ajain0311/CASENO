import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: ({y})=>y<199?null:Math.min(2,Math.floor((y-199)/107)),
  cue: note('triangle',[108,81,54],.086,.062,1800),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#64311433','#280f03cc');
    sprite(g,f.hero,296,102,191,190);
    lettering(g,'HERD DOCKET',103,57,22,'#fff3c6',190,'Georgia');
    lettering(g,'Stamp matching',103,104,16);
    lettering(g,'brand numbers',103,128,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const y=247+i*107,locked=s.selected.includes(i);
     g.fillStyle=locked?'#677435':'#dbb078';g.fillRect(22,y-47,356,95);
     sprite(g,f.prop,80,y,92,92,locked?0:t*.6);
     lettering(g,'LOT '+s.goal[i],190,y,24,'#fff3db',128,'Georgia');
     lettering(g,locked?'SENT':String(values[i]),312,y,locked?18:36);
    }
  }
} satisfies Production;
