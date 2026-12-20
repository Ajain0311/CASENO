import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[285,190,126],.075,.052,2300),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#17401455','#062c24c0');
    lettering(g,'JUMP TO A BLOOM',200,52,22);
    lettering(g,'Choose a lane before the pads sink',200,92,16);
    const p=Math.min(1,s.age/s.eventMs);
    for(let i=0;i<3;i++){
     const x=81+117*i,y=292+55*p;
     g.strokeStyle='#d6ffedaa';g.lineWidth=2;
     for(let n=0;n<3;n++){
      g.beginPath();g.ellipse(x,y+28,32+9*n+5*Math.sin(t*4+i),13+n*4,0,0,2*Math.PI);g.stroke();
     }
     if(i!==s.obstacleLane){
      if(i===s.bonusLane)glow(g,x,y,71,'#fff780');
      sprite(g,f.prop,x,y,115,114,.03*Math.cos(t*3+i));
     }
     lettering(g,i===s.bonusLane?'+20':String(i+1),x,462,21);
    }
    sprite(g,f.hero,s.lane<0?200:81+117*s.lane,s.lane<0?168:263+55*p-57*Math.sin(Math.PI*p),121,112,.06*Math.sin(t*7));
  }
} satisfies Production;
