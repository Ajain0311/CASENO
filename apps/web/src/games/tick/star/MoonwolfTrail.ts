import { MOONWOLF_TRAIL } from '@caseno/shared/gaming';
import { type Art, lettering, sprite, vista, flecks, note } from '../../kit/materials';
import { glow } from '../../kit/stage';
import { puzzle } from './puzzle';

export const create=(art:Art)=>puzzle(MOONWOLF_TRAIL,art,{
  cue:note('sine',[296,440,414,393],.34,.09,5700),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#0c325596','#072348c9',1.2,.15);
    glow(g,201,72,102,'#c3faffaa');
    sprite(g,f.hero,274,78,157,156);
    if(!f.still)glow(g,211-28*(t%1),42,10+(t%1)*13,'#c9efff77');
    lettering(g,'FOLLOW THE TRACKS',112,39,15);
    for(let n=0;n<3;n++){
      if(n===s.selected.length)glow(g,48+n*64,94,40,'#7fcaff');
      lettering(g,String(s.goal+n),48+n*64,94,38,n<s.selected.length?'#82ffc3':'#fff');
    }
    g.beginPath();
    for(const i of s.selected)g.lineTo(73+i%3*107,201+Math.floor(i/3)*107);
    g.strokeStyle='#adfaff';g.lineWidth=5;g.stroke();
    for(let i=0;i<9;i++){
      const x=73+i%3*107,y=201+Math.floor(i/3)*107;
      const active=s.selected.includes(i);
      sprite(g,f.prop,x,y,100,100,(i%2?1:-1)*.23,active?.45:1);
      lettering(g,String(s.board[i]),x,y+11,29,active?'#80ffba':'#fff');
      lettering(g,String(i+1),x+34,y+30,11);
    }
    flecks(f,'#ffffffcc',33,25,64);
  }
});
