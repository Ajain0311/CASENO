import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene } from './scene';

type Suit=[felt:string,foil:string,stamp:string,corners:number,sound:SfxName];
const ballot='M-15 -2 -5 7 14 -14 18 -8 -5 16 -20 3Z';
const suits:Record<string,Suit>={
 'lucky-hog-savings':['#541331','#ff9fba','M-16 -8 -17 -17 -6 -11H6L17 -17 16 -8Q24 17 0 17Q-24 17 -16 -8Z',5,'coin'],
 'capital-debate-duel':['#172350','#9ebaff',ballot,6,'select'],
 'twenty-one-studio':['#0e3730','#ff6759','M0 -18 13 0 0 18 -13 0Z',4,'good'],
 'prosperity-puzzle-vault':['#3c221f','#ffce4a','M-16 -6 -6 -16H6L16 -6V6L6 16H-6L-16 6Z',8,'merge'],
 'capitol-strategy-cards':['#320e36','#eeb780',ballot,12,'level'],
};
export const cardHit=({x,y}:{x:number;y:number})=>{
  x-=28;
  y-=190;
  return x>=0 && y>=0 && x<344 && y<226 && x%118<108 && y%118<108?Math.floor(y/118)*3+Math.floor(x/118):null;
};
export function cards(id:string){
  const [felt,foil,stamp,corners,sound]=suits[id]!;
  return scene(id,cardHit,foil,sound,(g,s,texture,t)=>{
    g.drawImage(texture('felt',400,540,b=>{
      b.fillStyle=felt;
      b.fillRect(0,0,400,540);
      glow(b,200,270,281,foil+'66');
      b.translate(200,273);
      b.strokeStyle=foil+'44';
      for(let i=0;i<corners;i++){
        b.rotate(Math.PI*2/corners);
        b.beginPath();
        b.ellipse(0,0,116,246,0,0,Math.PI*2);
        b.stroke();
      }
    }),0,0,400,540);
    caption(g,s.entry.name,200,30,25);
    caption(g,'Choose '+s.count+' cards totaling',200,72,16);
    plaque(g,133,94,134,62,foil);
    caption(g,String(s.goal[0]),200,125,34,foil);
    s.board.forEach((value,i)=>{
      const x=82+i%3*118,y=244+Math.floor(i/3)*118;
      const active=s.selected.includes(i);
      const card=texture(String(active),108,108,b=>{
        b.beginPath();
        b.roundRect(3,3,102,102,12);
        b.fillStyle=active?foil:'#fff2d8';
        b.fill();
        b.strokeStyle=felt;
        b.stroke();
        b.strokeRect(10,10,88,88);
        b.translate(24,24);
        b.scale(.58,.58);
        b.fillStyle=felt;
        b.fill(new Path2D(stamp));
      });
      if(active)glow(g,x,y,80+Math.sin(t*5)*3,foil);
      g.drawImage(card,x-54,y-54,108,108);
      caption(g,String(value),x,y,44,felt);
      caption(g,String(i+1),x+31,y+31,13,felt);
    });
    caption(g,'Selected '+s.selected.length+' / '+s.count,200,461,18);
    caption(g,'Tap a card or press 1–6',200,500,14,foil);
  });
}
