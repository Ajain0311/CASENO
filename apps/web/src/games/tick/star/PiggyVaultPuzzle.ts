import { PIGGY_VAULT_PUZZLE } from '@caseno/shared/gaming';
import { type Art, lettering, sprite, vista, note } from '../../kit/materials';
import { glow } from '../../kit/stage';
import { puzzle } from './puzzle';

export const create=(art:Art)=>puzzle(PIGGY_VAULT_PUZZLE,art,{
  cue:note('triangle',[1174,1567,2349],.17,.042,4200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#3b130d80','#120d0bef');
    sprite(g,f.hero,94,79+Math.sin(t*3)*2,177,141);
    lettering(g,'BALANCE TWO COINS',264,41,14);
    const first=s.selected[0];
    lettering(g,(first==null?'?':s.board[first])+' + ? = '+s.goal,262,91,28,'#ffdf93',174);
    for(let i=0;i<9;i++){
      const x=73+i%3*107,y=201+Math.floor(i/3)*107;
      const picked=first===i;
      if(picked)glow(g,x,y,66,'#63fff4');
      sprite(g,f.prop,x,y+(picked?-6:0),picked?103:95,102,t*.2+i);
      g.font='900 38px Georgia';g.textAlign='center';g.textBaseline='middle';
      g.fillStyle='#fff2af';g.fillText(String(s.board[i]),x,y+(picked?-4:2));
      g.fillStyle='#5a2708';g.fillText(String(s.board[i]),x,y+(picked?-6:0));
      lettering(g,String(i+1),x,y+34,11);
    }
  }
});
