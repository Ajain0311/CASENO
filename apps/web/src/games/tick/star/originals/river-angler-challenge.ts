import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
export default {
  hit:trigger,
  cue:note('sine',[740,554,987],.18,.07,1350),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#142a1744','#061c20aa',1.2,.09);
    lettering(g,'Watch the float',200,36,24,'#fffbd9',310,'Georgia');
    sprite(g,f.hero,146,183+2*Math.sin(t*2),258,256);
    g.fillStyle='#073c46bb';g.fillRect(0,300,400,135);
    for(let i=0;i<(f.low?12:48);i++){
      g.fillStyle='#d5ffed44';g.fillRect((i*73+t*35)%460-60,301+i*37%129,14+i%35,2);
    }
    const x=40+s.floatPosition*.32,y=350+4*Math.sin(5*t);
    const zone=40+s.goal[0]!*.32,r=.32*s.tolerance;
    g.fillStyle='#adeb5466';g.fillRect(zone-r,300,r*2,130);
    g.fillStyle='#ddff94';
    for(const edge of [zone-r,zone+r])g.fillRect(edge-1,300,2,130);
    g.strokeStyle='#fff6d6';g.beginPath();g.moveTo(385,65);g.quadraticCurveTo(334,227,x,y-39);g.stroke();
    sprite(g,f.prop,x,y,82,104,Math.sin(t*4)*.07);
    g.fillStyle='#fff';g.fillRect(x-1,y+36,2,40);
    lettering(g,'REEL IN',200,467,29,'#ffdb87',310,'Georgia');
    lettering(g,'Tap here when the float enters the shallows',200,508,15);
  }
} satisfies Production;
