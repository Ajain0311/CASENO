import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('square',[103,154,206],.045,.074,2500),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#59351433','#221407cc');
    sprite(g,f.hero,303,98,192,186);
    lettering(g,'THE PROOF',107,59,23,'#ffe6ab',188,'Georgia');
    lettering(g,'Stop each block',107,105,16);
    lettering(g,'on its proof letter',107,129,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+i*117,on=s.selected.includes(i);
     g.fillStyle='#ece1bf';g.fillRect(x-55,216,110,78);
     lettering(g,String.fromCharCode(64+s.goal[i]!),x,255,38,'#251709',90,'Georgia');
     sprite(g,f.prop,x,370,106,106,on?0:Math.sin(t*5)*.08);
     g.fillStyle='#2d251f';g.fillRect(x-31,338,62,60);
     lettering(g,String.fromCharCode(64+(on?s.goal[i]!:values[i]!)),x,368,37,'#ffefd7',80,'Georgia');
     lettering(g,on?'PRINTED':'PRESS '+(i+1),x,467,16);
    }
  }
} satisfies Production;
