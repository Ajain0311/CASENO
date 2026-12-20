import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sine',[349,523,698],.157,.075,1650),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#310b34aa','#1c0a14cc');
    sprite(g,f.hero,200,106,205,205,Math.sin(t*5)*.037);
    lettering(g,'Strike when the mallet reaches ivory',200,238,17);
    for(let i=0;i<3;i++){
     const x=81+117*i,on=i===s.goal[0]!;
     const wood=g.createLinearGradient(x-49,0,x+49,0);
     wood.addColorStop(0,'#492211');wood.addColorStop(.3,on?'#ffc168':'#bc6c34');wood.addColorStop(1,'#6a220c');
     g.fillStyle=wood;g.fillRect(x-49,283+i*12,98,232-i*12);
     g.fillStyle='#ffefc7';g.fillRect(x-49,412-s.tolerance*.2,98,s.tolerance*.4);
     lettering(g,['C','E','G'][i]!,x,486,22);
     if(on){
      const y=282+s.beatPhase*.2;
      sprite(g,f.prop,x-27,y+27,86,86);
      g.fillStyle='white';g.fillRect(x-47,y-1,94,2);
     }
    }
  }
} satisfies Production;
