import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[987,1480,1975],.27,.084,3850),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#69081a33','#240915cc');
    sprite(g,f.hero,89,88,174,169);
    lettering(g,'CROWN SETTING',282,49,20,'#ffdf96',205,'Georgia');
    lettering(g,'Link 3 adjacent rubies',281,91,15);
    lettering(g,'of the same grade',281,116,15);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle=s.selected.includes(i)?'#fff2a5':'#754e16';g.beginPath();g.arc(x,y,40,0,2*Math.PI);g.fill();
     sprite(g,f.prop,x,y,82,82,.2*Math.sin(i+t*2));
     lettering(g,String(s.board[i]),x,y,24);
    }
  }
} satisfies Production;
