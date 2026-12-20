import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[247,233,123],.42,.15,410),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#2a132566','#110617ee');
    sprite(g,f.hero,92,84,167,165);
    lettering(g,'THE SÉANCE',275,51,22,'#e4caff',210,'Georgia');
    lettering(g,'Tap the apparition',275,103,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     if(i===s.huntIndex){
      glow(g,x,y,62+6*Math.sin(t*7),'#77ffd7');
      sprite(g,f.prop,x,y,88,88);
     }else{
      sprite(g,f.prop,x,y,83,83,0,.62);
      g.fillStyle='#170f16';g.fillRect(x-19,y-24,38,49);
     }
    }
  }
} satisfies Production;
