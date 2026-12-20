import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit:laneHit, cue:note('sine',[163,82,246],.41,.07,460),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#76371266','#140d0be8');
    sprite(g,f.hero,101,103,207,214);
    glow(g,31,38,55+8*Math.sin(t*13),'#ffad35aa');
    lettering(g,'THE INNER SEAL',294,66,21,'#ffe083',186,'Georgia');
    lettering(g,'Match each scarab',293,99,16);
    lettering(g,'to the carving below',293,121,15);
    flecks(f,'#efa454aa',-18,11);
    const v=s.reelValues;
    for(let i=0;i<3;i++){
      const x=81+117*i,locked=s.selected.includes(i),target=s.goal[i]!;
      const n=locked?target:v[i]!;
      const gold=g.createLinearGradient(x-53,0,x+53,0);
      ['#281b12','#987144','#34261c','#170d09'].forEach((c,k)=>gold.addColorStop(k/3,c));
      g.fillStyle=gold;
      g.fillRect(x-53,200,106,297);
      for(let j=0;j<12;j++){
        g.fillStyle='#f7cd8038';
        g.fillRect(x-51,208+j*25,102,1);
      }
      if(n===target)glow(g,x,271,66,'#ffe084');
      sprite(g,f.prop,x,265,100,100,locked?0:t*(i+1)*.18);
      lettering(g,String(n),x,271,37);
      lettering(g,'TARGET',x,354,12,'#f1d09c');
      lettering(g,String(target),x,395,40, '#ffd779',68,'Georgia');
      lettering(g,locked?'SEALED':'LOCK  '+(i+1),x,464,15,locked?'#75ffdc':'#fff4c3');
    }
  }
} satisfies Production;
