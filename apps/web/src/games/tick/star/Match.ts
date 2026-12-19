import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { gridHit, keys, scene } from './scene';

type Deck=[sky:string,foil:string,mask:string,spokes:number,sound:SfxName];
const decks:Record<string,Deck>={
 'cat-relic-quest':['#210e49','#f4bb60','M-20 -22 -6 -14H6L20 -22V6Q0 31 -20 6Z',6,'pop'],
 'winter-gift-workshop':['#09294f','#87e3ff','M-20 19V-6H-23V-13H-5Q-18 -27 -6 -21L0 -15Q23 -34 10 -13H23V-6H20V19H3V-12H-3V19Z',8,'coin'],
 'spring-rabbit-match':['#411f3c','#ffc9d4','M-11 -5Q-23 -33 -10 -25L0 -8Q15 -42 16 -20L11 -5Q30 20 0 21Q-29 18 -11 -5Z',5,'bounce'],
 'emerald-clover-cache':['#082f2c','#98ef7f','M0 -7C-25 -39 -34 -2 -9 0C-35 8 -10 33 0 10C15 34 36 2 9 0C34 -6 18 -34 0 -7Z',4,'good'],
 'pumpkin-light-match':['#281032','#ff8e38','M-3 -16 -6 -24H3V-16Q27 -22 21 8Q15 24 0 18Q-20 24 -22 2Q-24 -19 -3 -16Z',9,'hit'],
 'piglet-savings-match':['#411333','#ff9db6','M-20 -7 -22 -21 -7 -15Q0 -19 7 -15L22 -21 20 -7Q29 19 0 21Q-28 19 -20 -7Z',7,'merge'],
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
