import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[174,261,348,523],.36,.076,550),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#7f491144','#210b03cd');
    glow(g,90,86,137,'#ffcd56');
    sprite(g,f.hero,95,99,189,185);
    lettering(g,'ECLIPSE',285,63,26,'#ffdf8c',185,'Georgia');
    lettering(g,'Lock matching discs',284,113,17);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,done=s.selected.includes(i),goal=s.goal[i]!;
     g.fillStyle='#ebc57988';g.fillRect(x-1,225,2,253);
     lettering(g,String(goal),x,242,32);
     if(done)glow(g,x,357,81,'#ffd767');
     sprite(g,f.prop,x,357,120,121,done?0:.17*Math.sin(t*3+i));
     g.fillStyle='#261307';g.beginPath();g.arc(x,357,21,0,Math.PI*2);g.fill();
     lettering(g,String(done?goal:values[i]),x,357,26);
     lettering(g,done?'SEALED':'LOCK '+(i+1),x,477,16);
    }
  }
} satisfies Production;
