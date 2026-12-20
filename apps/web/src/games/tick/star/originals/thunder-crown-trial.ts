import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sawtooth',[91,273,182],.104,.032,2900),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#07173877','#030d21dd');
    sprite(g,f.hero,91,91,178,170);
    lettering(g,'STORM SMITH',281,64,22,'#c9f4ff',209);
    lettering(g,'Tap the charged anvil',281,102,16);
    lettering(g,'when the bolt lands',281,128,16);
    const x=81+s.goal[0]!*117,y=172+.31*s.beatPhase;
    for(let i=0;i<3;i++){
     const cx=81+117*i;
     if(i===s.goal[0])glow(g,cx,399,89,'#4ebeff');
     sprite(g,f.prop,cx,409,117,119);
     lettering(g,String(i+1),cx,491,19);
    }
    g.fillStyle='#a5f7ff66';g.fillRect(x-53,373.5-s.tolerance*.31,106,.62*s.tolerance);
    g.strokeStyle='#e5fcff';g.lineWidth=4;g.beginPath();g.moveTo(x,176);
    for(let i=1;i<=10;i++)g.lineTo(x+12*Math.sin(i*3+t*20),176+(y-176)*i/10);
    g.stroke();glow(g,x,y,33,'#7effff');
  }
} satisfies Production;
