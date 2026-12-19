import { caption, glow } from '../../kit/stage';
import type { SfxName } from '../fx';
import { gridHit, keys, scene } from './scene';

type Habitat=[sky:string,ground:string,light:string,face:string,cover:string,sound:SfxName];
const gift='M-22 20V-6H-25V-13H-9Q-24 -27 -8 -23L0 -16Q17 -34 16 -18L10 -13H25V-6H22V20H4V-11H-4V20Z';
const snow='M-38 18Q-23 -11 1 7Q23 -15 38 15V29H-38Z';
const brush='M-38 27V-5L-19 11 -13 -5 0 13 24 -8 20 11 38 -2V27Z';
const rocks='M-38 27 -34 4 -18 -6 -6 11 12 -7 29 -1 38 27Z';
const skins:Record<string,Habitat>={
 'snowfall-parcel-hunt':['#0c214c','#acdeff','#fc5a7b',gift,snow,'coin'],
 'last-light-outpost':['#121633','#585aa2','#5dfffc','M-3 -23H19L6 -5H19L-13 25 -6 4H-21Z',rocks,'select'],
 'bengal-tiger-trail':['#102c2d','#308b63','#ffab3e','M-23 -22 -6 -13 0 -4 6 -13 23 -22 19 10 0 20 -19 10Z',brush,'hit'],
 'wyrm-sentinel-trial':['#311333','#ae3833','#ffde52','M-25 -20 -9 -8 1 -26 9 -8 25 -20 15 7 0 22 -15 7Z',rocks,'great'],
 'winter-surprise-search':['#351c54','#cb93ea','#85ffed',gift,rocks,'pop'],
 'feather-frenzy':['#470f35','#ea5560','#ffe84b','M-28 -12 -10 -4Q-1 -26 11 -4L28 -12 18 9 0 21 -18 9Z',brush,'bounce'],
 'haunted-relic-search':['#1e123b','#754994','#8bffbd','M-21 18V-2Q-19 -37 11 -20Q21 -15 21 0V18L8 10 0 20 -9 10Z',snow,'level'],
 'wildlife-tracker-challenge':['#1b3022','#70913c','#ffcb83','M-19 13Q0 -17 19 13Q18 23 0 17Q-23 24 -19 13M-18 -4a6 7 0 1 0 0 -1M-5 -14a6 7 0 1 0 0 -1M8 -4a6 7 0 1 0 0 -1',brush,'good'],
};

export function hunt(id:string){
  const [sky,ground,light,face,cover,sound]=skins[id]!;
  return scene(id,gridHit,light,sound,(g,s,texture,t)=>{
    g.fillStyle=sky;
    g.fillRect(0,0,400,540);
    glow(g,200,130,210,ground+'88');
    const den=texture('den',80,80,b=>{
      b.translate(40,40);
      b.beginPath();
      b.ellipse(0,1,36,26,0,0,Math.PI*2);
      b.fillStyle='#090c1c';
      b.fill();
      b.lineWidth=3;
      b.strokeStyle=ground;
      b.stroke();
      b.fillStyle=ground;
      b.fill(new Path2D(cover));
      b.fillStyle='#ffffff55';
      for(let j=0;j<12;j++)b.fillRect((j*23%64)-32,10+j%4*4,3,2);
    });
    const sprite=texture('sprite',70,70,b=>{
      b.translate(35,35);
      b.fillStyle=light;
      b.fill(new Path2D(face));
      if(!id.includes('parcel')&&!id.includes('surprise')&&!id.includes('tracker')&&!id.includes('outpost')){
        for(const x of [-8,8]){
          b.fillStyle=sky;
          b.beginPath();
          b.arc(x,0,4,0,Math.PI*2);
          b.fill();
          b.fillStyle='#fff';
          b.fillRect(x-2,-2,2,2);
        }
      }
    });
    for(let i=0;i<30;i++){
      g.fillStyle=ground+'88';
      g.fillRect((i*113+10*Math.sin(t+i))%400,(i*49+t*14)%540,3,3);
    }
    caption(g,s.entry.name,200,31,24);
    g.drawImage(sprite,58,56,60,60);
    caption(g,'Tap the glowing target',221,86,16);
    caption(g,'Find '+(s.cleared+1)+'   /   '+s.reward+' pts',200,137,14,'#fff');
    for(let i=0;i<16;i++){
      const x=66+i%4*89,y=215+Math.floor(i/4)*89;
      g.drawImage(den,x-40,y-40,80,80);
      if(i===s.huntIndex){
        glow(g,x,y-6,50+Math.sin(6*t)*5,light);
        g.drawImage(sprite,x-35,y-46+Math.sin(t*6)*3,70,70);
        g.strokeStyle='#fff';
        g.lineWidth=2;
        g.beginPath();
        g.arc(x,y-6,36,0,Math.PI*2);
        g.stroke();
      }
      caption(g,keys[i]!.toUpperCase(),x,y+34,11);
    }
  });
}
