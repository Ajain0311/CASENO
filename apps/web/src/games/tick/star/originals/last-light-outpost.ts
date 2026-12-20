import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('square',[392,523,392],.064,.078,1200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#07253766','#061020cf');
    sprite(g,f.hero,90,87,174,169);
    lettering(g,'RELAY FAILURE',282,46,21,'#fff',220);
    lettering(g,'Tap the flashing beacon',279,85,15);
    lettering(g,'RESTORED   '+s.cleared,282,129,16,'#8cfad1');
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=i===s.huntIndex;
     g.fillStyle=on?'#744022':'#122035';g.fillRect(x-40,y-40,80,80);
     g.fillStyle='#588296';g.fillRect(x-39,y-40,78,3);
     if(on)glow(g,x,y,58+8*Math.sin(10*t),'#ff8b0e');
     sprite(g,f.prop,x,y-5,62,62,0,on?1:.16);
     lettering(g,String.fromCharCode(65+(i>>2))+'–'+(i%4+1),x,y+28,11);
    }
  }
} satisfies Production;
