import { type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit:p=>Math.min(2,Math.max(0,Math.floor((p.y-101)/142))),
  cue:note('sawtooth',[88,176,239],.085,.035,2600),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#57160277','#130807bb',1.4,.7);
    lettering(g,'TAP A SHELF TO SWITCH HEIGHT',200,35,16);
    lettering(g,'Dodge fire    •    Catch the gold spark',200,67,14,'#ffd48a');
    const z=Math.min(1,s.age/s.eventMs),gate=367-282*z;
    for(let i=0;i<3;i++){
      const y=172+i*142;
      g.fillStyle=i===s.lane?'#ffc06233':'#09041055';
      g.fillRect(0,y-66,400,132);
      const edge=g.createLinearGradient(0,y+49,0,y+64);
      edge.addColorStop(0,'#d7783a');edge.addColorStop(.2,'#5b2e17');edge.addColorStop(1,'#1a0f09');
      g.fillStyle=edge;g.fillRect(0,y+49,400,15);
      for(let j=0;j<8;j++){
        g.fillStyle='#150e06';g.fillRect(j*62-t*143%62,y+49,3,15);
      }
      if(i===s.obstacleLane){
        glow(g,gate,y,80,'#ff6107cc');
        sprite(g,f.prop,gate,y,120,113+Math.sin(t*21)*5);
      }else if(i===s.bonusLane){
        glow(g,gate,y,40,'#ffb100');
        lettering(g,'+20',gate,y,19);
      }
      lettering(g,String(i+1),18,y,13);
    }
    const run=t*19;
    const y=172+(s.lane<0?1:s.lane)*142;
    sprite(g,f.hero,78,y-6*Math.abs(Math.sin(run)),114,113,Math.sin(run)*.05,s.lane<0?.58:1);
    flecks(f,'#ffa52acc',-86,26,55);
  }
} satisfies Production;
