export type Brush = CanvasRenderingContext2D;

export function fitBuffer(canvas: HTMLCanvasElement, w:number, h:number, dpr:number) {
  const width = Math.round(w*dpr), height = Math.round(h*dpr);
  if(canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

// A low-resolution light spill behind the stage keeps the input plane independent.
export function spill(target: HTMLCanvasElement | null, source: HTMLCanvasElement) {
  target?.getContext('2d')?.drawImage(source,0,0,target.width,target.height);
}

export function textures() {
  const cache = new Map<string,HTMLCanvasElement>();
  return (key:string,w:number,h:number,paint:(g:Brush)=>void) => {
    const hit=cache.get(key);
    if(hit) return hit;
    const canvas=document.createElement('canvas');
    fitBuffer(canvas,w,h,2);
    const g=canvas.getContext('2d')!;
    g.scale(2,2);
    paint(g);
    cache.set(key,canvas);
    return canvas;
  };
}

export function glow(g:Brush,x:number,y:number,r:number,color:string) {
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);
  light.addColorStop(1,color.slice(0,7)+'00');
  g.fillStyle=light;
  g.fillRect(x-r,y-r,r*2,r*2);
}

export function plaque(g:Brush,x:number,y:number,w:number,h:number,color:string) {
  const metal=g.createLinearGradient(x,y,x,y+h);
  [color,'#302135','#100f21',color].forEach((c,i)=>metal.addColorStop([0,.12,.9,1][i]!,c));
  g.fillStyle=metal;
  g.beginPath();
  g.roundRect(x,y,w,h,Math.min(14,h/2));
  g.fill();
  g.strokeStyle=color;
  g.stroke();
}

export function caption(g:Brush,text:string,x:number,y:number,size:number,color='#fff4d2',width=360){
  g.fillStyle=color;
  g.textAlign='center';
  g.textBaseline='middle';
  g.font='800 '+size+'px system-ui';
  g.fillText(text,x,y,width);
}
