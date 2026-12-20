import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('sine',[1180,1520,1210],.07,.066,4800),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#14472233','#042e38bb');
    lettering(g,'Through the lilies',200,43,27,'#fffcd1',350,'Georgia');
    const gap=50+.30*s.goal[0]!,r=.30*s.tolerance,x=50+.30*s.floatPosition;
    sprite(g,f.hero,gap,135,118,118,.05*Math.sin(4*t));
    for(let i=-9;i<=9;i++){
     if(!i)continue;
     sprite(g,f.prop,gap+Math.sign(i)*(r-26+Math.abs(i)*52),226+4*Math.sin(i+t),64,68,.4*i);
    }
    for(let i=0;i<3;i++){
     g.strokeStyle='#b7fddd99';g.lineWidth=2;
     g.beginPath();g.ellipse(x,358,45+i*17+5*Math.sin(t*3),12+i*7,0,0,Math.PI*2);g.stroke();
    }
    sprite(g,f.hero,x,308+4*Math.sin(t*5),128,128);
    g.fillStyle='#fff6be';g.fillRect(x-2,207,4,63);
    lettering(g,'SWIM',200,464,31,'#fff198');
    lettering(g,'Tap here when the line clears the pads',200,501,15);
  }
} satisfies Production;
