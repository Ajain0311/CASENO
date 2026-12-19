import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene } from './scene';

type Dial=[space:string,halo:string,target:string,rings:number,needle:string,sound:SfxName];
const dials:Record<string,Dial>={
 'velocity-breakpoint':['#100e36','#ff328a','#b1ff39',1,'M0 -21Q17 -6 10 14L0 7 -10 14Q-17 -6 0 -21Z','hit'],
 'twin-orbit-timing':['#001e36','#37dcff','#ffb336',2,'M0 -17 13 0 0 17 -13 0Z','good'],
 'triple-orbit-challenge':['#26133e','#a078ff','#ffdd67',3,'M-15 12 -18 -9 -8 -3 0 -18 8 -3 18 -9 15 12Z','level'],
 'color-orbit-precision':['#311536','#fc6c95','#62ffde',5,'M-13 -13H13V13H-13Z','pop'],
};

export function wheel(id:string){
  const [space,halo,target,rings,needle,sound]=dials[id]!;
  return scene(id,p=>p.y>=430?0:null,target,sound,(g,s,texture,t)=>{
    const tau=2*Math.PI;
    g.drawImage(texture('dial',400,540,b=>{
      b.fillStyle=space;
      b.fillRect(0,0,400,540);
      glow(b,200,265,200,halo+'aa');
      for(let i=0;i<100;i++){
        b.fillStyle=halo;
        b.fillRect(i*137%400,i*59%540,1+i%2,1);
      }
      b.translate(200,265);
      b.fillStyle=space;
      b.beginPath();
      b.arc(0,0,143,0,tau);
      b.fill();
      b.strokeStyle=halo;
      b.lineWidth=2;
      b.stroke();
      for(let i=0;i<80;i++){
        b.rotate(tau/80);
        b.fillStyle=i%5===0?'#ffffff':halo;
        b.fillRect(-1,130,2,i%5===0?10:4);
      }
      for(let i=0;i<rings;i++){
        b.rotate(Math.PI/rings);
        b.beginPath();
        b.ellipse(0,0,92,34,0,0,tau);
        b.stroke();
      }
    }),0,0,400,540);
    caption(g,s.entry.name,200,32,24);
    caption(g,'Stop in the bright arc',200,71,16);
    g.save();
    g.translate(200,265);
    g.rotate(-Math.PI/2);
    const goal=s.goal[s.cycle]??0;
    g.strokeStyle=target;
    g.lineWidth=26;
    g.beginPath();
    g.arc(0,0,116,(goal-s.tolerance)*tau/1000,(goal+s.tolerance)*tau/1000);
    g.stroke();
    g.rotate(s.phase*tau/1000);
    glow(g,116,0,33+3*Math.sin(t*8),'#ffffff');
    g.translate(116,0);
    g.rotate(Math.PI/2);
    g.fillStyle='#fff';
    g.strokeStyle=space;
    g.lineWidth=3;
    const ship=new Path2D(needle);
    g.fill(ship);
    g.stroke(ship);
    g.restore();
    glow(g,200,265,74,space);
    plaque(g,144,239,112,52,halo);
    caption(g,(s.cycle+1)+' / '+s.orbitCount,200,265,23);
    plaque(g,69,446,262,63,target);
    caption(g,'STOP   /   SPACE',200,478,18,target);
  });
}
