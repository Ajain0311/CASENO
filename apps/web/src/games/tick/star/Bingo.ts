import { caption, glow } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene, gridHit, keys } from './scene';

type Festival=[sky:string,lantern:string,pendant:string,bulbs:number,sound:SfxName];
const festivals:Record<string,Festival>={
 'fiesta-tile-parade':['#460939','#ffaf51','M0 -6Q-23 -28 -8 0Q-27 22 0 9Q26 25 9 0Q23 -25 0 -6Z',12,'pop'],
 'yuletide-tile-lights':['#062e36','#87f7d3','M0 -21 -10 -5H-5L-16 11H-3V17H3V11H16L5 -5H10Z',8,'coin'],
 'lantern-festival-tiles':['#023137','#ff8565','M-8 -14H8Q24 0 8 14H-8Q-24 0 -8 -14Z',6,'good'],
 'moonlight-bingo-grid':['#201447','#efbeff','M0 -18 5 -4 18 0 5 4 0 18 -5 4 -18 0 -5 -4Z',15,'level'],
};

export function bingo(id:string){
  const [sky,light,pendant,bulbs,sound]=festivals[id]!;
  return scene(id,gridHit,light,sound,(g,s,texture,t)=>{
    g.fillStyle=sky;
    g.fillRect(0,0,400,540);
    glow(g,200,119,177,light+'77');
    for(let j=0;j<bulbs;j++){
      g.save();
      g.translate((j+.5)*400/bulbs,115-55*Math.cos(j*2*Math.PI/(bulbs-1)));
      g.rotate(.2*Math.sin(t+j));
      g.fillStyle=light+'88';
      g.fillRect(-1,-180,2,180);
      glow(g,0,0,26,light);
      g.fill(new Path2D(pendant));
      g.restore();
    }
    caption(g,s.entry.name,200,27,23);
    caption(g,'Mark the called number',200,66,15);
    g.fillStyle=sky;
    g.beginPath();
    g.arc(200,122,41,0,Math.PI*2);
    g.fill();
    g.strokeStyle=light;
    g.lineWidth=3;
    g.stroke();
    caption(g,String(s.board[s.goal[s.marked.length]!]??'–'),200,122,33,light);
    for(let i=0;i<16;i++){
      const x=66+i%4*89,y=215+Math.floor(i/4)*89;
      const on=s.marked.includes(i);
      const ball=texture(String(on),80,80,b=>{
        const enamel=b.createRadialGradient(26,19,2,40,40,40);
        enamel.addColorStop(0,on?'#ffffff':light+'77');
        enamel.addColorStop(.72,on?light:sky);
        enamel.addColorStop(1,on?light:'#090920');
        b.fillStyle=enamel;
        b.beginPath();
        b.arc(40,40,37,0,Math.PI*2);
        b.fill();
        b.strokeStyle=light;
        b.stroke();
        b.fillStyle='#ffffff88';
        b.beginPath();
        b.ellipse(23,17,9,3,-.6,0,Math.PI*2);
        b.fill();
      });
      g.drawImage(ball,x-40,y-40,80,80);
      caption(g,String(s.board[i]),x,y-3,27,on?sky:'#fff');
      caption(g,on?'MARK':keys[i]!.toUpperCase(),x,y+20,10,on?sky:light);
    }
  });
}
