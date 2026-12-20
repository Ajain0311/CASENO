import { type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: ({y})=>y<106?null:Math.min(2,Math.floor((y-106)/143)),
  cue: note('triangle',[380,570,1140],.12,.045,7100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#64110033','#1e070c99',1.55,1.1);
    flecks(f,'#ff8045aa',-105,-65,40);
    lettering(g,'FLY THROUGH THE GAP',200,42,21);
    lettering(g,'Tap a flight height to dodge exhaust',200,78,15);
    const p=s.age/s.eventMs;
    for(let i=0;i<3;i++){
     const y=175+i*143,x=386-p*308;
     g.fillStyle=s.lane===i?'#ffc76155':'#290e1144';g.fillRect(0,y-68,400,139);
     if(i===s.obstacleLane)sprite(g,f.prop,x,y,123,130,.025*Math.sin(7*t));
     if(i===s.bonusLane){
      glow(g,x,y,53,'#89eeff');lettering(g,'+20',x,y,18);
     }
     lettering(g,String(i+1),22,y+48,14);
    }
    sprite(g,f.hero,78,175+(s.lane<0?1:s.lane)*143+7*Math.sin(t*5),145,135,.09*Math.sin(t*9));
  }
} satisfies Production;
