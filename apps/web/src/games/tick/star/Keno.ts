import { caption, glow } from '../../kit/stage';
import { gridHit, keys, scene } from './scene';
import type { SfxName } from '../fx';

type Galaxy=[space:string,star:string,arms:number,planet:number,sound:SfxName];
const skies:Record<string,Galaxy>={
 'number-constellation':['#091840','#76faff',5,1,'select'],
 'number-galaxy-memory':['#260c45','#ff85fc',3,2,'merge'],
 'bright-star-constellations':['#112149','#f9e352',7,3,'great'],
 'starlight-number-memory':['#170e2c','#99ffb6',2,5,'level'],
};
export function keno(id:string){
  const [space,star,arms,planet,sound]=skies[id]!;
  return scene(id,gridHit,star,sound,(g,s,texture,t)=>{
    const preview=s.age<s.previewMs;
    g.drawImage(texture('galaxy',400,540,b=>{
      b.fillStyle=space;
      b.fillRect(0,0,400,540);
      glow(b,200,340,260,star+'44');
      b.translate(200,340);
      for(let i=0;i<arms;i++){
        b.rotate(Math.PI*2/arms);
        for(let n=0;n<290;n++){
          b.fillStyle=star+(n%4?'55':'bb');
          b.fillRect(n*Math.cos(n*.018)+n%21,n*Math.sin(n*.018),2,2);
        }
      }
    }),0,0,400,540);
    caption(g,s.entry.name,200,29,23);
    caption(g,preview?'Remember the lit planets':'Recall the lit planets',200,73,17);
    caption(g,preview?Math.ceil((s.previewMs-s.age)/1000)+' s':s.selected.length+' / '+s.goal.length,200,114,23,star);
    if(preview){
      g.fillStyle=star;
      g.fillRect(35,144,330*(1-s.age/s.previewMs),4);
    }
    for(let i=0;i<16;i++){
      const x=66+i%4*89,y=215+Math.floor(i/4)*89;
      const on=preview?s.goal.includes(i):s.selected.includes(i);
      if(on)glow(g,x,y,55+Math.sin(6*t)*4,star);
      g.save();
      g.translate(x,y);
      g.beginPath();
      g.ellipse(0,0,42,14,planet*.44,0,Math.PI*2);
      g.lineWidth=on?4:1;
      g.strokeStyle=on?'#fff':star+'77';
      g.stroke();
      const planetLight=g.createRadialGradient(-12,-17,1,0,0,33);
      planetLight.addColorStop(0,on?'#fff':star+'88');
      planetLight.addColorStop(.7,on?star:space);
      planetLight.addColorStop(1,on?'#fff':'#090917');
      g.fillStyle=planetLight;
      g.beginPath();
      g.arc(0,0,33,0,Math.PI*2);
      g.fill();
      g.stroke();
      caption(g,String(s.board[i]),0,-4,23,on?space:'#fff');
      caption(g,keys[i]!.toUpperCase(),0,17,11,on?space:star);
      g.restore();
    }
  });
}
