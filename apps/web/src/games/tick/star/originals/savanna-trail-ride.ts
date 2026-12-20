import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('triangle',[110,146,220],.132,.05,1600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#60390411','#361a0877',1.42,.8);
    lettering(g,'SAVANNA CROSSING',200,46,22);
    lettering(g,'Steer around the herd',200,94,16);
    const p=s.age/s.eventMs;
    for(let i=0;i<3;i++){
     const x=81+117*i,y=142+217*p;
     g.fillStyle='#9e602a66';g.fillRect(x-53,137,106,382);
     for(const side of [-1,1]){
      for(let k=0;k<9;k++){
       g.fillStyle='#562c1288';g.fillRect(x+34*side,139+(k*43+t*180)%367,9,17);
      }
     }
     if(i===s.obstacleLane){
      for(let j=0;j<2;j++)sprite(g,f.prop,x-20+j*37,y+28*j+4*Math.sin(t*13+j),68+20*p,94);
     }else if(i===s.bonusLane)lettering(g,'+20',x,y,24,'#fffeb1');
     lettering(g,'TRACK '+(i+1),x,488,16);
    }
    sprite(g,f.hero,s.lane<0?200:81+s.lane*117,408+2*Math.sin(t*18),121,116);
    flecks(f,'#ffdc8877',49,27);
  }
} satisfies Production;
