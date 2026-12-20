import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sawtooth',[74,111,148],.092,.065,1100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#540c0377','#140401ee');
    sprite(g,f.hero,95,103,197,198);
    lettering(g,'FLOW CONTROL',289,56,21,'#ffce8f',197);
    lettering(g,'Tap the valve when',293,103,15);
    lettering(g,'it meets its limit',293,130,15);
    flecks(f,'#ff884b99',-99,19);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,on=s.selected.includes(i),n=on?s.goal[i]!:values[i]!;
     g.fillStyle='#160b07';g.fillRect(x-33,228,66,235);
     g.fillStyle=on?'#ffa42b':'#fc4811';g.fillRect(x-26,369-21*n,52,n*21);
     g.fillStyle='#fff';g.fillRect(x-44,368-s.goal[i]!*21,88,3);
     lettering(g,'LIMIT '+s.goal[i],x,214,16);
     sprite(g,f.prop,x,427,120,120,on?0:t*1.7);
     lettering(g,String(n),x,427,31);
    }
  }
} satisfies Production;
