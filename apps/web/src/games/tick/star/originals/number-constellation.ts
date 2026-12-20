import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[784,1175,1568],.34,.087,200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#00193966','#010926ee');
    const preview=s.age<s.previewMs;
    sprite(g,f.hero,89,86,158,159,.12*Math.sin(t*2));
    lettering(g,preview?'MEMORISE':'RETRACE',279,54,23,'#c6eeff');
    lettering(g,preview?'Watch the bright stars':s.selected.length+' / '+s.goal.length,276,96,16);
    flecks(f,'#90adfbcc',3,2,64);
    if(preview){
     g.fillStyle='#8feaff';g.fillRect(185,132,187*(1-s.age/s.previewMs),3);
    }
    g.beginPath();
    for(const i of preview?s.goal:s.selected)g.lineTo(66+i%4*89,215+(i>>2)*89);
    g.strokeStyle='#87f1ff';g.lineWidth=2;g.stroke();
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=preview?s.goal.includes(i):s.selected.includes(i);
     if(on)glow(g,x,y,51,'#57caff');
     sprite(g,f.prop,x,y,84,84,0,on?1:.15);
     lettering(g,String(s.board[i]),x,y,21);
    }
  }
} satisfies Production;
