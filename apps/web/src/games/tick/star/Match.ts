import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { gridHit, keys, scene } from './scene';

type Deck=[sky:string,foil:string,mask:string,spokes:number,sound:SfxName];
const decks:Record<string,Deck>={
};
const inks=['#ff8fa3','#ffd970','#8fffe2','#a2caff','#cf95ff','#91ff73','#ff9f61','#ffffff'];

export function match(id:string){
  const [sky,foil,mask,spokes,sound]=decks[id]!;
  return scene(id,gridHit,foil,sound,(g,s,texture,t)=>{
    g.fillStyle=sky;
    g.fillRect(0,0,400,540);
    glow(g,200,74,214,foil+'55');
    caption(g,s.entry.name,200,35,24);
    caption(g,'Reveal matching pairs',200,75,16);
    for(let i=0;i<8;i++){
      g.fillStyle=i<s.marked.length/2?foil:sky;
      g.beginPath();
      g.arc(77+35*i,117,10,0,Math.PI*2);
      g.fill();
      g.strokeStyle=foil;
      g.stroke();
    }
    for(let i=0;i<16;i++){
      const x=66+89*(i%4),y=215+89*Math.floor(i/4);
      const done=s.marked.includes(i);
      const value=done||s.selected.includes(i)?s.board[i]!:0;
      const card=texture('card'+value,80,80,b=>{
        const color=inks[value-1]??foil;
        plaque(b,2,2,76,76,color);
        b.translate(40,35);
        b.strokeStyle=color+'66';
        for(let j=0;j<spokes;j++){
          b.rotate(Math.PI*2/spokes);
          b.beginPath();
          b.ellipse(0,13,8,16,0,0,Math.PI*2);
          b.stroke();
        }
        b.fillStyle=color;
        b.fill(new Path2D(mask));
        if(value){
          b.fillStyle=sky;
          b.beginPath();
          b.arc(0,1,15,0,Math.PI*2);
          b.fill();
          caption(b,String(value),0,1,21,color);
        }
      });
      if(done)g.globalAlpha=.55;
      if(value&&!done)glow(g,x,y,54+Math.sin(t*6)*4,foil);
      g.drawImage(card,x-40,y-40,80,80);
      caption(g,keys[i]!.toUpperCase(),x,y+26,11);
      g.globalAlpha=1;
    }
  });
}
