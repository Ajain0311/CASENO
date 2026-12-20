import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit:laneHit,cue:note('triangle',[109,62,129,53],.12,.091,470),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#ab4d1222','#4c1e08bb',1.14,.42);
    lettering(g,'CHOOSE AN OPEN GATE',200,39,19);
    lettering(g,'Avoid the barricade before impact',200,74,15);
    const p=Math.min(1,s.age/s.eventMs);
    for(let i=0;i<3;i++){
      const x=81+i*117;
      g.strokeStyle='#ffdda866';g.lineWidth=2;
      g.beginPath();g.moveTo(200+(x-259)*.18,165);g.lineTo(x-59,530);g.stroke();
      if(i===s.obstacleLane)sprite(g,f.prop,x,401,126,103);
      if(i===s.bonusLane){
        glow(g,x,397,49,'#ffdf67cc');
        lettering(g,'+20',x,397,22);
      }
      lettering(g,i===s.lane?'RUN  '+(i+1):'GATE  '+(i+1),x,488,16,i===s.lane?'#ffda73':'#fff');
    }
    const x=200+((s.lane<0?1:s.lane)-1)*(74+43*p);
    const scale=98+75*p;
    const y=184+146*p*p+Math.sin(t*16)*4;
    glow(g,x,y+scale*.4,scale*.52,'#200900cf');
    sprite(g,f.hero,x,y,scale,scale,Math.sin(t*8)*.035);
    flecks(f,'#ffd39977',-43,40,40);
    g.fillStyle='#ffebbc';g.fillRect(20,520,360*(1-p),3);
  }
} satisfies Production;
