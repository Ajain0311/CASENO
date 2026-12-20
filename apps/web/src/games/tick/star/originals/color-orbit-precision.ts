import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('sine',[440,554,659,880],.136,.061,460),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#090421aa','#050217ee');
    lettering(g,'PRISM CALIBRATION',200,41,21);
    g.translate(200,243);
    sprite(g,f.prop,0,0,317,317,-t*.15);
    const unit=Math.PI/500;
    for(let i=0;i<100;i++){
     g.rotate(unit*10);g.fillStyle='hsl('+i*3.6+' 98% 66%)';g.fillRect(146,-3,24,6);
    }
    g.rotate(s.goal[0]!*unit);
    for(let i=-s.tolerance;i<=s.tolerance;i+=8){
     g.rotate(i*unit);g.fillStyle='#fff';g.fillRect(144,-2,35,4);g.rotate(-i*unit);
    }
    g.rotate((s.phase-s.goal[0]!)*unit);
    g.fillStyle='#0e0724';g.fillRect(91,-8,96,16);
    g.fillStyle='#fff';g.fillRect(91,-2,96,4);
    g.rotate(-s.phase*unit);
    sprite(g,f.hero,0,0,167,166);
    g.translate(-200,-243);
    lettering(g,'CALIBRATE',200,466,26,'#77f5ef');
    lettering(g,'Tap here inside the striped sector',200,506,16);
  }
} satisfies Production;
