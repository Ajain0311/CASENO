import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sawtooth',[105,138,83],.08,.04,260),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#03071455','#040310dd');
    lettering(g,'EVACUATE',200,52,31,'#ffb797');
    lettering(g,'Choose a platform clear of walkers',200,94,16);
    const p=s.age/s.eventMs;
    for(let i=0;i<3;i++){
     const x=81+i*117,y=169+220*p*p;
     g.fillStyle=i===s.lane?'#7fe6ea44':'#16152066';g.fillRect(x-52,136,104,380);
     for(let k=0;k<2;k++){
      g.fillStyle='#847c69';g.fillRect(x-47+k*90,136,4,380);
     }
     if(i===s.obstacleLane){
      glow(g,x,y,66,'#f43c29aa');sprite(g,f.prop,x,y,88+63*p,113+60*p,.065*Math.sin(t*8));
     }else if(i===s.bonusLane)lettering(g,'+20',x,y,24,'#67ffca');
     lettering(g,'0'+(1+i),x,489,19);
    }
    sprite(g,f.hero,s.lane<0?200:81+s.lane*117,408+3*Math.sin(14*t),105,107);
  }
} satisfies Production;
