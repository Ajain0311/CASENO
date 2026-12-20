import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('triangle',[988,1480,1976],.19,.04,4700),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#33190755','#1c0c05ee');
    sprite(g,f.hero,99,103,190,190);
    lettering(g,'GILDING DIES',293,60,21,'#fdd794',185,'Georgia');
    lettering(g,'Tap each plate on',293,107,16);
    lettering(g,'its requested grade',293,130,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,done=s.selected.includes(i),goal=s.goal[i]!;
     lettering(g,'DIE '+(i+1),x,233,15);
     lettering(g,String(goal),x,286,32);
     if(done)glow(g,x,387,69,'#ffcf52');
     sprite(g,f.prop,x,387,131,131,done?0:t*(i+1));
     g.fillStyle='#40230c';g.beginPath();g.arc(x,387,22,0,Math.PI*2);g.fill();
     lettering(g,String(done?goal:values[i]),x,387,28);
     lettering(g,done?'SET':'PRESS',x,482,16);
    }
  }
} satisfies Production;
