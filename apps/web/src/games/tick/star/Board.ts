import { caption, glow, type Brush } from '../../kit/stage';
import type { SfxName } from '../fx';
import { gridHit, keys, scene } from './scene';

const fox='M-23 -23 -6 -14H6L23 -23 18 5 0 21 -18 5Z';
const lamp='M-24 -6Q-6 0 0 -9L6 -15 12 -8Q31 -14 20 5L10 8 14 15H-8L-3 8Z';
const snake='M-19 15Q-20 4 0 4Q14 4 0 -3Q-25 -15 -4 -23H10L17 -12 2 -10Q32 2 13 15Z';
const ship='M-23 6H23L13 17H-12Z M-2 2V-24L-20 2Z M2 2V-20L19 2Z';
const tower='M-19 18V-21H-11V-13H-5V-21H5V-13H11V-21H19V18H5V4H-5V18Z';
const mountain='M-31 22 -20 -3 -10 -11 0 -28 12 -6 20 -13 31 22Z';
const palm='M-7 24Q7 0 0 -12L-25 3Q-20 -16 -6 -16L-22 -23Q-7 -30 1 -20Q21 -28 25 -12L9 -15Q26 -4 22 4L5 -10 5 24Z';
type Pack=[water:string,stone:string,light:string,token:string,wall:string,sides:number,sound:SfxName];
const maps:Record<string,Pack>={
  'fox-crystal-trail':['#073032','#498467','#ffad61',fox,palm,6,'pop'],
  'desert-lantern-quest':['#432042','#ba6444','#ffdf79',lamp,palm,8,'coin'],
  'serpent-temple-trial':['#082734','#198072','#aaff98',snake,tower,4,'merge'],
  'marble-legion-route':['#203152','#927b82','#ffc569','M-18 15V-7Q-15 -27 6 -19L21 -4H8V18H1V-5H-8V12Z',tower,8,'hit'],
  'sandstone-prince-quest':['#481e24','#aa7541','#8afaff',lamp,mountain,6,'level'],
  'island-compass-quest':['#003359','#109a94','#ffffbb',ship,palm,12,'bounce'],
  'polar-compass-board':['#172962','#6f9ac5','#bbffff','M0 -25 8 -5 21 1 7 7 0 25 -8 6 -21 0 -8 -6Z',mountain,6,'select'],
  'city-block-route':['#190f36','#73478f','#99ffdc','M-20 17V-8H-9V-22H3V4H9V-12H20V17Z',tower,4,'good'],
  'buccaneer-map-quest':['#08344a','#9f794b','#ffd758',ship,mountain,8,'coin'],
  'serpent-temple-expedition':['#3c1731','#a64e3d','#ffea83',snake,palm,12,'great'],
  'night-citadel-maze':['#160f39','#454491','#eba8ff',tower,mountain,8,'hit'],
};

function island(g:Brush,[water,stone,light,,,sides]:Pack){
  g.translate(40,36);
  const face=new Path2D();
  for(let i=0;i<sides;i++){
    const angle=(i+.5)*Math.PI*2/sides;
    face.lineTo(36*Math.cos(angle)/Math.cos(Math.PI/sides),33*Math.sin(angle)/Math.cos(Math.PI/sides));
  }
  face.closePath();
  const shade=g.createLinearGradient(0,-35,0,35);
  shade.addColorStop(0,stone);
  shade.addColorStop(1,water);
  g.lineWidth=2;
  g.strokeStyle=stone;
  g.fillStyle=water;
  g.translate(0,8);
  g.fill(face);
  g.stroke(face);
  g.translate(0,-8);
  g.fillStyle=shade;
  g.strokeStyle=light+'99';
  g.fill(face);
  g.stroke(face);
  g.scale(.86,.86);
  g.strokeStyle=water;
  g.stroke(face);
}

export function board(id:string){
  const pack=maps[id]!;
  const [water,stone,light,token,wall,,sound]=pack;
  return scene(id,gridHit,light,sound,(g,s,texture,t)=>{
    const bg=texture('map',400,540,b=>{
      b.fillStyle=water;
      b.fillRect(0,0,400,540);
      glow(b,200,140,250,stone);
      b.strokeStyle=light+'25';
      for(let i=0;i<38;i++){
        b.beginPath();
        b.ellipse(200,340,i*9,i*7,.3,0,Math.PI*2);
        b.stroke();
      }
      b.fillStyle=water;
      for(let i=0;i<10;i++){
        b.save();
        b.translate(i*46,150);
        b.scale(1,1+i%3*.36);
        b.fill(new Path2D(wall));
        b.restore();
      }
    });
    g.drawImage(bg,0,0,400,540);
    caption(g,s.entry.name,200,32,25);
    caption(g,'Move one square at a time to the flag',200,68,16);
    caption(g,'Route '+(s.cleared+1)+'   /   '+s.reward+' pts',200,98,15,light);
    const tile=texture('tile',80,80,b=>island(b,pack));
    for(let i=0;i<16;i++){
      g.save();
      g.translate(66+89*(i%4),215+89*Math.floor(i/4));
      g.drawImage(tile,-40,-40,80,80);
      const blocked=s.blocked.includes(i);
      const player=i===s.player;
      const flag=i===s.routeGoal;
      if(blocked||player||flag){
        if(!blocked)glow(g,0,0,46,light+'9a');
        g.save();
        g.translate(0,-7+(player?3*Math.sin(t*3):0));
        const shape=new Path2D(blocked?wall:player?token:'M-10 20V-22L22 -12 -6 -2V20Z');
        g.lineWidth=4;
        g.strokeStyle=water;
        g.stroke(shape);
        g.fillStyle=blocked?'#26192a':player?light:'#fff';
        g.fill(shape);
        if(blocked){
          g.strokeStyle='#ff8a78';
          g.lineWidth=3;
          g.stroke(new Path2D('M-7 -6L7 8M-7 8L7 -6'));
        }
        g.restore();
      }else{
        g.fillStyle=light;
        g.beginPath();
        g.arc(0,-5,4,0,Math.PI*2);
        g.fill();
      }
      caption(g,keys[i]!.toUpperCase(),0,21,11);
      g.restore();
    }
  });
}
