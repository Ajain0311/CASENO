import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('triangle',[96,58,39],.19,.043,450),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#22130822','#0e0a0ecc');
    lettering(g,'BREAK THE SIEGE',200,58,25,'#ffefbd',345,'Georgia');
    lettering(g,'Pick an arch • avoid solid stone',200,101,16);
    const p=s.age/s.eventMs;
    for(let i=0;i<3;i++){
     const x=81+i*117,y=205+128*p;
     if(i===s.obstacleLane){
      for(let row=0;row<7;row++){
       g.fillStyle=row%2?'#675b4e':'#796f64';g.fillRect(x-54,y-58+17*row,108,15);
       g.fillStyle='#282323';g.fillRect(x-22+(row%2)*39,y-58+17*row,3,16);
      }
     }else{
      sprite(g,f.prop,x,y,124,123);
      if(i===s.bonusLane)lettering(g,'+20',x,y+21,18);
     }
     lettering(g,'GATE '+(i+1),x,493,17);
    }
    sprite(g,f.hero,s.lane<0?200:81+117*s.lane,408+1.7*Math.sin(t*25),147,140);
    flecks(f,'#e5bb8188',-72,29);
  }
} satisfies Production;
