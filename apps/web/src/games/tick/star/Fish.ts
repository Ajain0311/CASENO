import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene } from './scene';

const duck='M-27 -5Q-8 0 0 -6Q-4 -25 13 -24Q25 -24 23 -12L34 -8 22 -4Q20 22 -11 15Z';
type Water=[sky:string,deep:string,sun:string,actor:string,plants:number,sound:SfxName];
const waters:Record<string,Water>={
 'river-angler-challenge':['#32689b','#02243d','#ffac68','M-24 0 -38 -16 -38 16 -24 4Q3 29 28 0Q6 -25 -24 0Z',8,'pop'],
 'ducky-pond-rescue':['#7b5597','#173464','#ffcf58',duck,6,'bounce'],
 'coral-crown-expedition':['#076998','#150f40','#ffe493','M-20 15 -26 -13 -9 -4 0 -21 10 -5 26 -13 20 15Z',15,'coin'],
 'eight-armed-reef-rescue':['#0e999d','#031c41','#ff9774','M-20 0Q-19 -30 4 -25Q22 -20 20 0L28 17 10 7 4 20 -7 9 -17 20 -18 9 -30 17Z',11,'merge'],
 'ancient-shark-chase':['#49637d','#0b1333','#a4e8ff','M-25 1 -39 -19 -37 18 -25 6Q-4 18 33 1L8 -8 -5 -25 -6 -9Z',4,'hit'],
 'sunny-duck-pond':['#b5673b','#14395b','#ffe44e',duck,5,'good'],
 'clover-duck-pond':['#228270','#092e40','#baff61',duck,13,'level'],
};

export function fish(id:string){
  const [sky,deep,sun,actor,plants,sound]=waters[id]!;
  return scene(id,p=>p.y>=430?0:null,sun,sound,(g,s,texture,t)=>{
    const ocean=texture('ocean',400,540,b=>{
      b.fillStyle=sky;
      b.fillRect(0,0,400,540);
      glow(b,114,167,155,sun);
      b.fillStyle=sun;
      b.beginPath();
      b.arc(114,167,42,0,Math.PI*2);
      b.fill();
      b.fillStyle=deep;
      for(let j=0;j<6;j++){
        b.beginPath();
        b.ellipse(j*93,218,61,30+(j*plants)%63,0,0,Math.PI*2);
        b.fill();
      }
      const water=b.createLinearGradient(0,197,0,510);
      water.addColorStop(0,sky);
      water.addColorStop(1,deep);
      b.fillStyle=water;
      b.fillRect(0,197,400,343);
      for(let i=0;i<plants*4;i++){
        b.save();
        b.translate(i*109%400,546);
        b.scale(1,.5+i*17%15/10);
        b.fillStyle=i%2?deep:sky+'77';
        b.fill(new Path2D('M-14 0Q25 -49 -4 -86Q-10 -47 -22 -32Z'));
        b.restore();
      }
    });
    g.drawImage(ocean,0,0,400,540);
    g.fillStyle='#050f2899';
    g.fillRect(0,0,400,98);
    caption(g,s.entry.name,200,30,23);
    caption(g,'Cast when the white line is inside the net',200,68,15);
    for(let i=0;i<10;i++){
      g.beginPath();
      for(let x=0;x<=405;x+=5)g.lineTo(x,198+22*i+4*Math.sin(x*.05+t*2+i));
      g.strokeStyle=i===0?'#ffffff99':'#ffffff25';
      g.stroke();
    }
    const goal=42+.316*s.goal[0]!,w=.316*s.tolerance,x=42+.316*s.floatPosition;
    g.fillStyle=sun+'44';
    g.fillRect(goal-w,238,2*w,159);
    g.strokeStyle=sun;
    g.lineWidth=3;
    g.strokeRect(goal-w,238,2*w,159);
    g.save();
    g.beginPath();
    g.rect(goal-w,238,2*w,159);
    g.clip();
    g.lineWidth=1;
    g.strokeStyle=sun+'99';
    for(let i=-220;i<220;i+=15){
      g.beginPath();
      g.moveTo(goal+i,238);
      g.lineTo(goal+i+159,397);
      g.moveTo(goal+i,238);
      g.lineTo(goal+i-159,397);
      g.stroke();
    }
    g.restore();
    g.save();
    g.translate(x,320+Math.sin(t*5)*5);
    g.fillStyle=sun;
    g.strokeStyle=deep;
    g.lineWidth=4;
    const shape=new Path2D(actor);
    g.stroke(shape);
    g.fill(shape);
    g.fillStyle=deep;
    g.beginPath();
    g.arc(13,actor===duck?-15:-3,3,0,Math.PI*2);
    g.fill();
    g.restore();
    g.fillStyle='#fff';
    g.fillRect(x-2,218,4,67);
    g.fillRect(x-2,351,4,60);
    plaque(g,65,438,270,69,sun);
    caption(g,'CAST   /   SPACE',200,473,20);
  });
}
