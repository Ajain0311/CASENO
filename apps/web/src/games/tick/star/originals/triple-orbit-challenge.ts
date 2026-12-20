import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: trigger,
  cue: note('square',[72,144,216],.076,.095,2300),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#230e0d99','#100909ee');
    flecks(f,'#ffbe68',148,-37,48);
    lettering(g,'COUPLER   0'+(s.cycle+1)+'   /   03',200,35,19);
    const r=164-s.cycle*24;
    sprite(g,f.prop,200,242,363,363,t*.27);
    g.translate(200,242);
    const unit=Math.PI/500,dir=s.cycle===1?-1:1;
    const angle=(s.phase-s.goal[s.cycle]!)*dir*unit;
    g.rotate(-Math.PI/2);
    for(let i=0;i<3;i++){
     g.strokeStyle=i<s.cycle?'#7bffd7':'#231f1c';g.lineWidth=12;
     g.beginPath();g.arc(0,0,164-24*i,0,Math.PI*2);g.stroke();
    }
    g.strokeStyle='#ff9412';g.lineWidth=21;
    g.beginPath();g.arc(0,0,r,-s.tolerance*unit,s.tolerance*unit);g.stroke();
    g.rotate(angle);g.fillStyle='white';g.fillRect(r-19,-3,38,6);
    g.rotate(Math.PI/2-angle);
    sprite(g,f.hero,0,3*Math.sin(t*4),164,164,.07*Math.sin(t*3));
    g.translate(-200,-242);
    g.fillStyle='#9f3010';g.fillRect(0,430,400,110);
    lettering(g,'WELD',200,465,29);
    lettering(g,'Press here on orange • middle ring reverses',200,506,15);
  }
} satisfies Production;
