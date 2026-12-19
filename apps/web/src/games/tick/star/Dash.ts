import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { scene, laneHit } from './scene';

type Pack=[sky:string,sun:string,actor:string,landmark:string,trail:number,sound:SfxName];
const horns='M-25 -21Q-16 -9 -12 -13H12Q16 -9 25 -21Q27 -6 15 -3L10 18H-10L-15 -3Q-27 -6 -25 -21Z';
const reef='M-5 0V-32Q-26 -34 -22 -58L-13 -61Q-15 -42 -4 -45V-74H5V-26Q18 -29 14 -46H24Q28 -18 5 -15V0Z';
const spire='M-35 0 -17 -53 -7 -36 7 -94 30 0Z';
const fort='M-32 0V-70H-20V-56H-9V-70H9V-56H20V-70H32V0Z';
const tree='M-5 0V-45H-32L-10 -75H-20L0 -118 20 -75H10L32 -45H5V0Z';
const skins:Record<string,Pack>={
 'ember-imp-rush':['#3e1032','#ff7639','M-22 -26 -6 -12Q0 -31 12 -26L10 -15 24 -22 19 8 0 21 -19 8Z',spire,8,'pop'],
 'crimson-bull-charge':['#371024','#ff4955',horns,fort,4,'hit'],
 'jade-toad-jump':['#033237','#8cff80','M-21 -5Q-28 -26 -10 -17H10Q28 -26 21 -5Q29 18 0 18Q-29 18 -21 -5Z',tree,6,'bounce'],
 'celestial-qilin-dash':['#221451','#ffe67f','M-25 -17 -8 -9 0 -30 8 -9 25 -17 17 8 0 21 -17 8Z',fort,12,'great'],
 'deep-tentacle-escape':['#04214a','#4ffff5','M-20 0Q-19 -35 0 -27Q22 -26 20 0L28 16 13 7 8 21 0 8 -8 21 -13 7 -28 16Z',reef,7,'pop'],
 'emberwing-flight':['#421031','#ffd352','M-31 -20 -9 -10 0 -18 9 -10 31 -20 22 6 9 8 0 22 -9 8 -22 6Z',spire,10,'great'],
 'prairie-bison-run':['#442338','#ffbd6a',horns,reef,3,'hit'],
 'citadel-siege-run':['#141737','#899dff','M-20 -19H20V8L0 24 -20 8Z',fort,5,'merge'],
 'midnight-outbreak-escape':['#261144','#c3ff67','M-12 19V9Q-32 7 -22 -13Q0 -34 22 -13Q32 7 12 9V19Z',spire,14,'level'],
 'savanna-trail-ride':['#391d2a','#ffda93','M-22 -10 0 -26 22 -10 15 16H-15Z',reef,9,'coin'],
 'gorilla-canopy-dash':['#092936','#4fe7aa','M-18 -11Q0 -29 18 -11Q35 -12 21 5L12 19H-12L-21 5Q-35 -12 -18 -11Z',tree,11,'bounce'],
};

export function dash(id:string){
  const [sky,sun,actor,landmark,trail,sound]=skins[id]!;
  return scene(id,laneHit,sun,sound,(g,s,texture,t)=>{
    const phase=Math.min(1,s.age/s.eventMs);
    const bg=texture('canyon',400,540,b=>{
      b.fillStyle=sky;
      b.fillRect(0,0,400,540);
      glow(b,200,188,219,sun);
      b.fillStyle=sun;
      b.beginPath();
      b.arc(200,171,55,0,Math.PI*2);
      b.fill();
      for(let i=0;i<16;i++){
        b.save();
        b.translate(i*31,230);
        b.scale(.8,.6+(i*trail%7)*.17);
        b.fillStyle=i%2?sky:sky+'cc';
        b.fill(new Path2D(landmark));
        b.restore();
      }
      b.fillStyle=sky;
      b.fillRect(0,220,400,320);
      b.fillStyle='#090e22';
      b.fill(new Path2D('M84 182H316L416 445H-16Z'));
      for(let i=0;i<4;i++){
        b.strokeStyle=sun;
        b.lineWidth=i%3===0?4:1;
        b.beginPath();
        b.moveTo(84+i*232/3,182);
        b.lineTo(-16+i*144,445);
        b.stroke();
      }
    });
    g.drawImage(bg,0,0,400,540);
    caption(g,s.entry.name,200,30,25);
    caption(g,'Dodge the spikes and catch the crystal',200,62,15);
    for(let i=0;i<12;i++){
      const z=((i+t*4)%12)/12;
      g.strokeStyle=sun+'44';
      g.beginPath();
      g.moveTo(84-100*z*z,182+263*z*z);
      g.lineTo(316+100*z*z,182+263*z*z);
      g.stroke();
    }
    const hero=texture('hero',76,76,b=>{
      b.translate(38,38);
      b.lineWidth=4;
      b.strokeStyle='#0f0f25';
      const body=new Path2D(actor);
      b.stroke(body);
      b.fillStyle=sun;
      b.fill(body);
      b.fillStyle=sky;
      for(const x of [-9,9]){
        b.beginPath();
        b.arc(x,-3,5,0,Math.PI*2);
        b.fill();
        b.fillStyle='#fff';
        b.fillRect(x-2,-6,3,3);
        b.fillStyle=sky;
      }
    });
    for(let i=0;i<3;i++){
      const x=81+i*117;
      const active=i===s.lane;
      if(active){
        for(let j=0;j<trail;j++)glow(g,x+18*Math.sin(j*4+t*8),400+j*3,8,sun);
        g.drawImage(hero,x-38,345+Math.sin(t*8)*3,76,76);
      }
      g.save();
      g.translate(200+(i-1)*(79+38*phase),205+168*phase);
      g.scale(.63+.37*phase,.63+.37*phase);
      if(i===s.obstacleLane){
        g.fillStyle='#db2542';
        g.strokeStyle='#ffd4c8';
        g.lineWidth=3;
        const spikes=new Path2D('M-43 16 -30 -20 -17 6 0 -28 17 6 30 -20 43 16Z');
        g.fill(spikes);
        g.stroke(spikes);
      }else if(i===s.bonusLane){
        glow(g,0,0,45,'#faff8f');
        g.fillStyle='#fff';
        g.fill(new Path2D('M0 -24 18 -4 0 23 -18 -4Z'));
        g.fillStyle='#13ccac';
        g.fill(new Path2D('M0 -19 13 -4 0 16Z'));
      }
      g.restore();
      plaque(g,x-55,444,110,59,active?sun:'#98a4b5');
      caption(g,active?'HERE  '+(i+1):'LANE  '+(i+1),x,474,16,active?sun:'#fff');
    }
  });
}
