import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene } from './scene';
import { cardHit } from './cardHit';

type Theatre=[curtain:string,light:string,crest:string,lights:number,sound:SfxName];
const rooms:Record<string,Theatre>={
 'jazz-crown-cards':['#160e37','#ffcf79','M-22 13 -26 -14 -12 -4 0 -22 12 -4 26 -14 22 13Z',8,'great'],
 'carnival-wild-cards':['#510c39','#86ffea','M-25 -14Q0 -4 25 -14Q25 20 0 8Q-25 20 -25 -14Z',13,'pop'],
 'crown-combination-cards':['#062e4b','#fc8c87','M-22 -12H4V18H-22Z M8 -18H22V12H8Z',5,'level'],
};
export function poker(id:string){
  const [curtain,light,crest,lights,sound]=rooms[id]!;
  return scene(id,cardHit,light,sound,(g,s,texture,t)=>{
    g.drawImage(texture('room',400,540,b=>{
      b.fillStyle=curtain;
      b.fillRect(0,0,400,540);
      for(let i=0;i<lights;i++){
        const x=i*400/lights;
        const fold=b.createLinearGradient(x,0,x+400/lights,0);
        fold.addColorStop(0,'#00000088');
        fold.addColorStop(.6,light+'22');
        fold.addColorStop(1,'#00000088');
        b.fillStyle=fold;
        b.fillRect(x,0,400/lights,540);
      }
      glow(b,200,270,240,light+'66');
      b.translate(200,118);
      b.fillStyle=light;
      b.fill(new Path2D(crest));
    }),0,0,400,540);
    caption(g,s.entry.name,200,30,23);
    caption(g,s.goal[0]===1?'Choose three equal values':'Choose three consecutive values',200,73,16);
    for(let j=0;j<lights;j++){
      const x=36+328*j/(lights-1);
      glow(g,x,161,10+Math.sin(t*4+j)*3,light);
    }
    s.board.forEach((n,i)=>{
      const x=82+i%3*118,y=244+Math.floor(i/3)*118;
      const active=s.selected.includes(i);
      if(active)glow(g,x,y,76,light);
      plaque(g,x-52,y-53,104,106,active?'#ffffff':light);
      g.fillStyle=active?light:curtain;
      g.beginPath();
      g.arc(x,y,34,0,Math.PI*2);
      g.fill();
      g.stroke();
      caption(g,String(n),x,y,33,active?curtain:'#fff');
      caption(g,String(i+1),x-36,y-35,12);
    });
    caption(g,'YOUR HAND',200,447,13,light);
    for(let j=0;j<3;j++){
      const x=134+66*j;
      plaque(g,x-26,466,52,51,light);
      const position=s.selected[j];
      caption(g,position===undefined?'–':String(s.board[position]),x,491,20);
    }
  });
}
