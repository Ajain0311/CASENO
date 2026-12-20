import { type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: ({y})=>y<199?null:Math.min(2,Math.floor((y-199)/107)),
  cue: note('triangle',[440,660,880,1320],.09,.04,5200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#34175744','#390640aa');
    sprite(g,f.hero,110,100,201,198,.045*Math.sin(t*6));
    lettering(g,'PARADE STEP',295,68,20,'#ffdd78',180);
    lettering(g,'Tap a row on gold',295,113,16);
    flecks(f,'#ffbc56cc',92,-35);
    for(let i=0;i<3;i++){
     const y=247+i*107,on=i===s.goal[0]!;
     g.fillStyle=on?'#902972aa':'#14032299';g.fillRect(15,y-45,370,91);
     g.fillStyle='#ffdd5599';g.fillRect(248-.32*s.tolerance,y-45,.64*s.tolerance,91);
     g.fillStyle='#fff496';g.fillRect(247,y-45,2,91);
     if(on)sprite(g,f.prop,40+.32*s.beatPhase,y,86,86,.085*Math.sin(t*10));
     lettering(g,String(i+1),363,y,17);
    }
  }
} satisfies Production;
