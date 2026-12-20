import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[195,260,390],.26,.084,5600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#19311899','#061a12dd');
    lettering(g,'The emerald passage',200,57,29,'#ffe689',333,'Georgia');
    lettering(g,'Step to the exit • avoid sealed gates',200,105,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#17483ecc';g.fillRect(x-40,y-40,80,80);
     g.strokeStyle='#bea96d88';g.strokeRect(x-36,y-36,72,72);
     if(i===s.player){
       glow(g,x,y,63,'#96ffb9');sprite(g,f.hero,x,y,84,84,.055*Math.sin(6*t));
     }else if(s.blocked.includes(i))sprite(g,f.prop,x,y,80,80);
     else if(i===s.routeGoal){
      glow(g,x,y,56+6*Math.sin(4*t),'#ffb324');lettering(g,'EXIT',x,y,19);
     }else lettering(g,'·',x,y,22,'#ffe5ae');
    }
  }
} satisfies Production;
