import { glow, type Brush } from './stage';

export type Paint = (g:Brush,w:number,h:number)=>void;
const cache=new WeakMap<HTMLCanvasElement,Map<Paint,HTMLCanvasElement>>();

/** Draw a scene plate at logical coordinates. Its lifetime follows the host canvas. */
export function plate(g:Brush,w:number,h:number,paint:Paint){
  const images=cache.get(g.canvas)??new Map<Paint,HTMLCanvasElement>();
  let image=images.get(paint);
  if(!image){
    image=document.createElement('canvas');
    image.width=Math.ceil(w*1.5);
    image.height=Math.ceil(h*1.5);
    const b=image.getContext('2d')!;
    b.scale(image.width/w,image.height/h);
    paint(b,w,h);
    images.set(paint,image);
    cache.set(g.canvas,images);
  }
  g.drawImage(image,0,0,w,h);
}

export function path(g:Brush,d:string,color:string,x=0,y=0,sx=1,sy=sx){
  g.save();
  g.translate(x,y);
  g.scale(sx,sy);
  g.fillStyle=color;
  g.fill(new Path2D(d),'evenodd');
  g.restore();
}

export function wash(g:Brush,w:number,h:number,...colors:string[]){
  const grad=g.createLinearGradient(0,0,0,h);
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
  g.fillStyle=grad;
  g.fillRect(0,0,w,h);
}

export function moon(g:Brush,x:number,y:number,r:number,day:string,night:string){
  glow(g,x,y,r*1.9,day+'55');
  const orb=g.createRadialGradient(x-r*.42,y-r*.46,0,x,y,r);
  orb.addColorStop(0,day);
  orb.addColorStop(.77,night);
  orb.addColorStop(1,day);
  g.fillStyle=orb;
  g.beginPath();
  g.arc(x,y,r,0,Math.PI*2);
  g.fill();
}

export function horizon(g:Brush,w:number,y:number,d:string,color:string,pitch:number,seed:number){
  for(let i=-1;i<=Math.ceil(w/pitch);i++){
    path(g,d,color,i*pitch,y,pitch/100,pitch/100*(1+.34*Math.sin(i*seed)));
  }
}

export function constellation(g:Brush,w:number,h:number,count:number,color:string){
  g.fillStyle=color;
  for(let i=1;i<=count;i++){
    const n=1+(i%4)*.36;
    g.fillRect((i*113.71)%w,(i*i*7.37)%h,n,n);
  }
}
