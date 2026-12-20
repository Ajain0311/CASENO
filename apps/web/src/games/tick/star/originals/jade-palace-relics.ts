import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sine',[880,1320,1760],.27,.05,3200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#102f2777','#061f1eee');
    sprite(g,f.hero,103,119,207,210);
    lettering(g,'JADE EAVES',296,76,23,'#fff2ab',185,'Georgia');
    lettering(g,'Fit each numbered tile',296,116,15,'white',180);
    lettering(g,'to its matching bay',296,143,15);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,locked=s.selected.includes(i),target=s.goal[i]!;
     const y=locked?296:434+Math.sin(t*3+i)*5;
     g.fillStyle='#361e14';g.fillRect(x-56,231,112,269);
     g.strokeStyle='#e9bf83';g.lineWidth=2;g.strokeRect(x-52,235,104,124);
     if(!locked)lettering(g,String(target),x,297,47,'#ffde97');
     sprite(g,f.prop,x,y,111,111);
     g.fillStyle='#062721aa';g.fillRect(x-24,y-24,48,48);
     lettering(g,String(locked?target:values[i]),x,y,36);
     if(locked)lettering(g,'FITTED',x,442,19,'#91fabb');
    }
  }
} satisfies Production;
