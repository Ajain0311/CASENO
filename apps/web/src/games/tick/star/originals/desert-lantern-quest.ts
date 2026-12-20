import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[196,294,392],.36,.102,1200),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#1e103844','#100820aa');
    sprite(g,f.hero,312,91,160,160);
    lettering(g,'CROSS THE COURT',118,54,18,'#ffc56b',215,'Georgia');
    lettering(g,'Carry the light to camp',116,98,16);
    for(let i=0;i<16;i++){
     const x=66+89*(i%4),y=215+89*Math.floor(i/4);
     const d=Math.abs(i%4-s.player%4)+Math.abs((i>>2)-(s.player>>2));
     const wall=s.blocked.includes(i);
     g.fillStyle=wall?'#150d27':d<2?'#deb46799':'#60423faa';
     g.fillRect(x-39,y-39,78,78);
     if(wall){
      for(let k=0;k<5;k++){
       g.fillStyle='#422c36';g.fillRect(x-38,y-38+16*k,76,13);
       g.fillStyle='#1d1820';g.fillRect(x-18+33*(k%2),y-38+16*k,3,13);
      }
     }else if(!d){
      glow(g,x,y,91+8*Math.sin(t*8),'#ffb23d');
      sprite(g,f.prop,x,y,85,85,Math.sin(t*3)*.09);
     }else if(i===s.routeGoal)lettering(g,'CAMP',x,y,17,'#ffdc77');
     else if(d===1)lettering(g,'•',x,y,29);
    }
  }
} satisfies Production;
