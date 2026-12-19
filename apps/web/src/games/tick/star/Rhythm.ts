import { caption, glow, plaque } from '../../kit/stage';
import type { SfxName } from '../fx';
import { laneHit, scene } from './scene';

type Stage=[night:string,beam:string,trim:string,icon:string,speakers:number,sound:SfxName];
const bird='M-24 -17 -6 -7 0 -14 7 -7 24 -17 19 4 8 8 0 21 -8 8 -19 4Z';
const bone='M-12 -6Q-26 -4 -21 -15Q-18 -26 -9 -21L-5 -13 12 4Q26 3 22 15Q18 26 9 21L5 13Z';
const star='M0 -25 6 -7 24 -7 10 5 15 23 0 12 -15 23 -10 5 -24 -7 -6 -7Z';
const stages: Record<string,Stage>={
 'global-football-cup':['#052c32','#a7ff4b','#2bbdf8','M0 -22 22 -6 14 20H-14L-22 -6Z',6,'bounce'],
 'solar-firebird-realm':['#460f24','#ffb932','#fe5344',bird,9,'great'],
 'tiger-guardian-trial':['#092622','#ff9939','#4aff9e','M-21 -20 -5 -12 0 0 5 -12 21 -20 15 9 0 21 -15 9Z',5,'hit'],
 'bone-beat-festival':['#20123e','#c0ff76','#bb67ef',bone,4,'pop'],
 'festival-beat-party':['#430e38','#ffde48','#ff519a',star,11,'coin'],
 'coral-circuit-trials':['#052651','#51fff4','#eb62c7','M-18 0Q-17 -36 10 -19Q22 -13 18 0L25 14 13 9 8 20 0 10 -8 20 -13 9 -25 14Z',7,'bounce'],
 'balance-dragon-rhythm':['#04282a','#50ffab','#fdd66c','M-24 19 -8 -4 -18 -17 4 -10 21 -21 16 4 2 8 10 16Z',8,'select'],
 'thunder-crown-trial':['#13153f','#ffe162','#995aff','M-2 -23H17L5 -5H18L-13 25 -5 4H-19Z',10,'level'],
 'skeleton-rock-rhythm':['#2b0c27','#ff4161','#aebfff',bone,13,'hit'],
 'neon-night-beat':['#0d124a','#5cfaff','#f134ff',star,14,'merge'],
 'tropical-parade-rhythm':['#14352e','#ff7474','#ffed82','M0 -7C-32 -32 -32 6 -9 2C-29 27 0 29 0 10C7 34 32 16 10 2C35 1 19 -30 0 -7Z',12,'pop'],
};
export function rhythm(id:string){
  const [night,beam,trim,icon,count,sound]=stages[id]!;
  return scene(id,laneHit,beam,sound,(g,s,texture,t)=>{
    const target=s.goal[0]!;
    const y=150+.32*s.beatPhase;
    const center=358,half=.32*s.tolerance;
    const stage=texture('stage',400,540,b=>{
      b.fillStyle=night;
      b.fillRect(0,0,400,540);
      glow(b,200,140,236,trim+'99');
      for(let j=0;j<count;j++){
        b.fillStyle=j%2?beam+'22':trim+'33';
        b.beginPath();
        b.moveTo((j+.5)*400/count,0);
        b.lineTo(j*400/count-70,420);
        b.lineTo(j*400/count+70,420);
        b.fill();
      }
      for(let i=0;i<3;i++){
        const x=81+117*i;
        b.fillStyle=night+'e6';
        b.fillRect(x-52,119,104,371);
        b.strokeStyle=trim;
        b.strokeRect(x-52,119,104,371);
        for(let k=0;k<16;k++){
          b.fillStyle=trim+'66';
          b.fillRect(x-44,135+k*20,7,2);
          b.fillRect(x+37,135+k*20,7,2);
        }
      }
    });
    g.drawImage(stage,0,0,400,540);
    caption(g,s.entry.name,200,34,25);
    caption(g,'Tap lane '+(target+1)+' as the disc enters the band',200,76,16);
    g.fillStyle=beam+'33';
    g.fillRect(22,center-half,356,2*half);
    g.strokeStyle=beam;
    g.lineWidth=2;
    g.strokeRect(22,center-half,356,2*half);
    for(let i=0;i<3;i++){
      const x=81+117*i;
      const active=i===target;
      if(active){
        const disc=texture('disc',90,90,b=>{
          b.translate(45,45);
          for(let r=40;r>=26;r-=2){
            b.fillStyle=r===40?beam:r%4?night:trim;
            b.beginPath();
            b.arc(0,0,r,0,Math.PI*2);
            b.fill();
          }
          b.fillStyle=beam;
          b.fill(new Path2D(icon));
        });
        g.fillStyle=beam+'33';
        g.fillRect(x-12,119,24,y-119);
        glow(g,x,y,Math.abs(y-center)<=half?90:54,beam);
        g.drawImage(disc,x-45,y-45,90,90);
      }
      plaque(g,x-54,466,108,54,active?beam:trim);
      caption(g,'LANE '+(i+1),x,493,16,active?beam:'#ffffff');
    }
    for(let i=0;i<2*count;i++){
      g.fillStyle=i%2?beam:trim;
      g.fillRect(26+i*174/count,112,128/count,-8-6*Math.sin(i*3+t*6));
    }
  });
}
