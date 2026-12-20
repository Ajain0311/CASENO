import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[1190,1640,1320],.08,.046,4100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#22621833','#143506aa');
    sprite(g,f.hero,308,86,169,164);
    lettering(g,'SCARLET WINGS',115,50,22,'#fff8ad',218);
    lettering(g,'Tap the red macaw',115,97,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#11260777';g.fillRect(x-39,y-39,78,78);
     g.fillStyle='#c49d4b';g.fillRect(x-44,y+23,88,9);
     g.fillStyle='#795021';g.fillRect(x-41,y+29,82,3);
     if(s.huntIndex===i)sprite(g,f.prop,x,y-9+3*Math.sin(t*8),99,96,.05*Math.sin(t*6));
    }
    flecks(f,'#fffca999',55,17);
  }
} satisfies Production;
