import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sawtooth',[82,165,330],.076,.055,3600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#08042699','#0c0024ed');
    sprite(g,f.hero,300,82,163,160);
    lettering(g,'DISCHARGE',118,50,22);
    lettering(g,'Link 3 equal voltages',116,91,17);
    g.strokeStyle='#e88aff';g.lineWidth=5;g.beginPath();
    for(const i of s.selected)g.lineTo(66+i%4*89,215+(i>>2)*89);
    g.stroke();
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=s.selected.includes(i);
     if(on)glow(g,x,y,56,'#fa59ff');
     sprite(g,f.prop,x,y,86,86,.08*Math.cos(t*5+i),on?.59:1);
     lettering(g,s.board[i]+'V',x,y,20);
    }
  }
} satisfies Production;
