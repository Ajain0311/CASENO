import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[554,831,1108],.355,.069,980),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#28105388','#0c0c26de');
    sprite(g,f.hero,89,98,177,177);
    lettering(g,'LIGHT PATHS',277,53,21,'#f9ccff');
    lettering(g,'Tap the crystal when',277,97,16);
    lettering(g,'both marks match',277,123,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+i*117,on=s.selected.includes(i),goal=s.goal[i]!;
     g.fillStyle=on?'#f3bdff':'#7c2d98';g.fillRect(x-59,333,118,6);
     if(on)glow(g,x,335,70,'#df9aff');
     sprite(g,f.prop,x,335,201,185,on?0:.11*Math.sin(t*3+i));
     lettering(g,String(on?goal:values[i]),x,335,34);
     lettering(g,'MARK '+goal,x,470,17);
    }
  }
} satisfies Production;
