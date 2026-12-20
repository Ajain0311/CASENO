import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[294,311,440,587],.17,.09,1600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#82420b33','#330f06aa');
    sprite(g,f.hero,87,85,163,162);
    lettering(g,'THE TERRACE',274,55,22,'#ffe294',205,'Georgia');
    lettering(g,'Avoid cracked stone',275,99,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(s.blocked.includes(i)){sprite(g,f.prop,x,y,86,82);continue}
     const d=Math.abs(i%4-s.player%4)+Math.abs((i>>2)-(s.player>>2));
     g.fillStyle=d===1?'#e6c78a':'#946536';g.fillRect(x-38,y-30,76,60);
     g.strokeStyle='#492207';g.lineWidth=2;g.strokeRect(x-34,y-26,68,52);
     if(!d){
      glow(g,x,y,50+4*Math.sin(t*3),'#f5d76b');
      sprite(g,f.hero,x,y,64,64);
     }else if(i===s.routeGoal)lettering(g,'EXIT',x,y,19);
    }
  }
} satisfies Production;
