import { caption, glow, type Brush } from '../../kit/stage';
import type { SfxName } from '../fx';
import { gridHit, keys, scene } from './scene';

const pick='M-26 -9Q0 -32 26 -9L4 -12V25H-4V-12Z';
const dragon='M-22 20 -4 -4 -20 -16 3 -10 23 -22 16 5 2 9 10 16Z';
const leaf='M-22 18Q-22 -20 22 -20Q23 21 -22 18Z';
const crown='M-22 15 -26 -15 -10 -4 0 -22 10 -4 26 -15 22 15Z';
const jewel='M-23 -8 -12 -19H12L23 -8 0 21Z';
type Mine=[sky:string,light:string,totem:string,cut:number,sound:SfxName];
const mines:Record<string,Mine>={
 'cavern-gold-rush':['#3b1926','#ffb93b',pick,6,'coin'],
 'golden-wyrm-quest':['#3c2632','#f9df54',dragon,8,'great'],
 'orchard-cluster-party':['#213727','#cdff61',leaf,16,'pop'],
 'wyrm-crystal-cache':['#092827','#1cfab3',dragon,5,'merge'],
 'jewel-cluster-gallery':['#231c48','#da84fe',jewel,10,'select'],
 'diamond-vault-clusters':['#141e40','#83e0ff',jewel,4,'good'],
 'crystal-chain-crusher':['#190934','#ff52fb',jewel,7,'hit'],
 'tropical-fruit-clusters':['#072c40','#ff9669',leaf,12,'bounce'],
 'crown-jewel-cache':['#3b0c39','#f8b272',crown,9,'level'],
};
const colors=['#ff4d73','#4fafff','#7bf897','#ffb330','#c07cff'];
function facet(g:Brush,n:number,cut:number){
  const color=colors[n-1]!;
  const sides=cut+n%3;
  g.translate(40,39);
  for(let i=0;i<sides;i++){
    g.rotate(Math.PI*2/sides);
    const a=2*Math.PI/sides;
    g.beginPath();
    g.moveTo(0,0);
    g.lineTo(35,0);
    g.lineTo(35*Math.cos(a),35*Math.sin(a));
    g.closePath();
    g.fillStyle=color;
    g.fill();
    g.fillStyle=i<sides*.5?'#1e093677':i%2?'#ffffff88':'#ffffff22';
    g.fill();
  }
  g.fillStyle='#101126';
  g.beginPath();
  g.arc(0,0,18,0,Math.PI*2);
  g.fill();
  caption(g,String(n),0,0,21,'#fff');
}

export function gem(id:string){
  const [sky,light,totem,cut,sound]=mines[id]!;
  return scene(id,gridHit,light,sound,(g,s,texture,t)=>{
    g.drawImage(texture('vault',400,540,b=>{
      b.fillStyle=sky;
      b.fillRect(0,0,400,540);
      glow(b,200,76,220,light+'77');
      b.fillStyle=light+'24';
      for(let i=0;i<24;i++){
        b.beginPath();
        b.moveTo(i*18,0);
        b.lineTo(i*18+20,15+i*cut%82);
        b.lineTo(i*18+31,0);
        b.fill();
      }
      for(const x of [45,355]){
        b.save();
        b.translate(x,100);
        b.fillStyle=light;
        b.fill(new Path2D(totem));
        b.restore();
      }
    }),0,0,400,540);
    caption(g,s.entry.name,200,33,24);
    caption(g,'Link three adjacent gems',200,86,16);
    caption(g,s.selected.length+' / 3',200,119,22,light);
    for(let i=0;i<16;i++){
      const x=66+i%4*89,y=215+Math.floor(i/4)*89;
      const n=s.board[i]!;
      const active=s.selected.includes(i);
      if(active)glow(g,x,y,56+Math.sin(t*6)*4,light);
      g.drawImage(texture('gem'+n,80,80,b=>facet(b,n,cut)),x-40,y-45,80,80);
      caption(g,keys[i]!.toUpperCase(),x,y+32,11);
      if(active){
        g.strokeStyle='#ffffff';
        g.lineWidth=3;
        g.beginPath();
        g.arc(x,y-6,38,0,Math.PI*2);
        g.stroke();
      }
    }
    g.strokeStyle='#fff';
    g.lineWidth=5;
    for(let i=1;i<s.selected.length;i++){
      const a=s.selected[i-1]!,b=s.selected[i]!;
      const angle=Math.atan2(Math.floor(b/4)-Math.floor(a/4),b%4-a%4);
      g.beginPath();
      g.moveTo(66+a%4*89+20*Math.cos(angle),209+Math.floor(a/4)*89+20*Math.sin(angle));
      g.lineTo(66+b%4*89-20*Math.cos(angle),209+Math.floor(b/4)*89-20*Math.sin(angle));
      g.stroke();
    }
  });
}
