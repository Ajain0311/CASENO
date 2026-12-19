export type Brush = CanvasRenderingContext2D;

export function fitBuffer(canvas: HTMLCanvasElement, w:number, h:number, dpr:number) {
  const width = Math.round(w*dpr), height = Math.round(h*dpr);
  if(canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}

// Sample only scenery at the edges. Mirrored strips carry the light beyond the
// safe area without duplicating the scoreboard or showing a second game board.
export function spill(target: HTMLCanvasElement | null, source: HTMLCanvasElement) {
  const g=target?.getContext('2d');
  if(!target || !g) return;
  const {width:w,height:h}=target;
  const sw=source.width, sh=source.height;
  const band=Math.max(1,Math.round(sw*.12));
  g.save();
  g.fillStyle='#080d19';
  g.fillRect(0,0,w,h);
  g.globalAlpha=.78;
  g.translate(w,0);
  g.scale(-1,1);
  g.drawImage(source,0,0,band,sh,w/2,0,w/2,h);
  g.drawImage(source,sw-band,0,band,sh,0,0,w/2,h);
  g.restore();
  const shade=g.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#04091355');
  shade.addColorStop(.5,'#0a122500');
  shade.addColorStop(1,'#03071666');
  g.fillStyle=shade;
  g.fillRect(0,0,w,h);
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
