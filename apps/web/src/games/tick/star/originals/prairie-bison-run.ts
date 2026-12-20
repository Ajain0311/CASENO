import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('triangle',[140,91,68],.135,.067,980),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#9d481311','#30140588',1.25,.85);
    lettering(g,'LEAD THE HERD',200,47,26,'#ffedc0',302,'Georgia');
    lettering(g,'Tap a clear trail • avoid thorns',200,89,16);
    const p=Math.min(1,s.age/s.eventMs);
    for(let i=0;i<3;i++){
     const x=81+117*i,y=152+p*p*243;
     g.fillStyle='#f3c96744';g.fillRect(x-47,137,94,381);
     for(let n=0;n<7;n++){
      g.fillStyle='#522b1577';g.fillRect(x-40,137+(n*60+t*145)%360,6,13);
     }
     if(i===s.obstacleLane)sprite(g,f.prop,x,y,70+p*53,70+p*53,t*.17);
     if(i===s.bonusLane)lettering(g,'+20',x,y,24,'#ffea83');
     lettering(g,String(i+1),x,491,17);
    }
    const x=81+117*(s.lane<0?1:s.lane);
    for(let i=-1;i<=1;i++)sprite(g,f.hero,x+i*31,383+35*Math.abs(i)+5*Math.sin(i*3+12*t),i?62:106,95);
  }
} satisfies Production;
