import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sine',[415,830,1660],.122,.043,260),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#061d4988','#040d24ee');
    sprite(g,f.hero,303,93,183,178);
    lettering(g,'PHOTON BENCH',109,48,21,'#7ffaff',204);
    lettering(g,'Match each rotor',109,98,16);
    lettering(g,'to its pulse code',109,124,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,on=s.selected.includes(i),target=s.goal[i]!,v=on?target:values[i]!;
     sprite(g,f.prop,x,284,114,114);
     g.fillStyle=on?'#9fff93':'#6fffff';g.fillRect(x-1,321,3,112);
     g.fillStyle='#08223f';g.fillRect(x-32,337,64,57);
     lettering(g,'0'+v,x,366,24);
     g.strokeStyle='#00ddff';g.beginPath();
     for(let j=0;j<104;j++)g.lineTo(x-52+j,430+8*Math.sin(j*target*.07+t*7));
     g.stroke();lettering(g,'SET 0'+target,x,482,16);
    }
  }
} satisfies Production;
