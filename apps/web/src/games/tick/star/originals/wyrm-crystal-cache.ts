import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[830,1245,1661],.24,.065,860),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#08293377','#001a1cbb');
    sprite(g,f.hero,302,86,168,165);
    lettering(g,'FEED ZIN',114,48,26,'#caffde');
    lettering(g,'Link three adjacent',111,97,16);
    lettering(g,'matching crystals',111,124,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,n=s.board[i]!,on=s.selected.includes(i);
     g.fillStyle='#001518aa';g.beginPath();g.ellipse(x,y+17,39,22,0,0,2*Math.PI);g.fill();
     if(on)glow(g,x,y,55,'#ddff96');
     sprite(g,f.prop,x,y-6+4*Math.sin(t*3+i),90,89,.12*Math.cos(t+i));
     lettering(g,on?'✓':String(n),x,y+6,26);
    }
  }
} satisfies Production;
