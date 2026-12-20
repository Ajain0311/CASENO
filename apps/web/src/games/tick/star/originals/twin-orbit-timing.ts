import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('sine',[392,395,784],.25,.04,170),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#031330c0','#00112cdd');
    flecks(f,'#ffffff88',6,0);
    lettering(g,s.cycle?'LYNNE   /   OUTER':'LYNX   /   INNER',200,36,20);
    sprite(g,f.prop,200,234,127,127,t*.04);
    for(let i=0;i<2;i++){
     const r=100+i*59,goal=s.goal[i]!,dir=i?-1:1;
     const theta=(v:number)=>v*Math.PI/500*dir;
     const phase=i<s.cycle?goal:Math.floor(s.age*s.speed+s.offsets[i]!)%1000;
     g.save();g.translate(200,234);
     g.strokeStyle='#9bd9ff88';g.lineWidth=2;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
     g.strokeStyle=i===s.cycle?'#ffcb55':'#6cffdc55';g.lineWidth=16;
     g.beginPath();g.arc(0,0,r,theta(goal-dir*s.tolerance),theta(goal+dir*s.tolerance));g.stroke();
     g.rotate(theta(phase));
     sprite(g,f.hero,r,0,68,68,-theta(phase),i>s.cycle?.45:1);
     g.restore();
    }
    lettering(g,'DOCK PROBE',200,466,27,'#ffcf74');
    lettering(g,'Tap here as the probe crosses gold',200,502,16);
  }
} satisfies Production;
