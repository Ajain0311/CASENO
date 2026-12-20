import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('triangle',[262,330,392,523],.14,.081,980),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#41251944','#142130dd');
    sprite(g,f.hero,88,86,167,168);
    lettering(g,'BOARD THE SHIP',282,51,21,'#fff5c5',210,'Georgia');
    lettering(g,'Avoid the reefs',282,101,18);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle=s.blocked.includes(i)?'#783224ee':'#00608399';g.fillRect(x-41,y-41,82,82);
     if(s.blocked.includes(i))lettering(g,'REEF',x,y,18,'#ffbf8b');
     else if(s.player===i)sprite(g,f.hero,x,y,79,79);
     else if(s.routeGoal===i)sprite(g,f.prop,x,y,87,86,.06*Math.sin(t*3));
     else lettering(g,'≈',x,y+2*Math.sin(t*4+i),26,'#ffffff66');
    }
  }
} satisfies Production;
