import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[330,415,494],.18,.092,650),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#00547166','#003341bb');
    lettering(g,'REACH THE LIGHT',200,48,26);
    lettering(g,'Sail one channel at a time',200,92,17);
    lettering(g,'Avoid the shallow sandbars',200,119,15,'#fff6be');
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.strokeStyle='#ffffff77';g.lineWidth=1;g.strokeRect(x-40,y-40,80,80);
     if(s.blocked.includes(i)){
      for(let j=0;j<3;j++){
       g.fillStyle=['#5fffc188','#d9da87','#e4cf8e'][j]!;
       g.beginPath();g.ellipse(x,y,40-j*6+Math.cos(t*3),22-j*6,(i%4-2)*.37,0,Math.PI*2);g.fill();
      }
     }else if(i===s.routeGoal){
      glow(g,x,y-24,40,'#fff5a7');sprite(g,f.prop,x,y,81,81);
     }else if(i===s.player)sprite(g,f.hero,x,y+3*Math.sin(t*3),90,89,.067*Math.sin(t*2));
    }
  }
} satisfies Production;
