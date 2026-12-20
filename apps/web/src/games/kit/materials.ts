import type { Brush } from './stage';
import { glow } from './stage';
import type { SoundRecipe } from '../audio/SoundLibrary';

export type Art = {hero: HTMLImageElement; prop: HTMLImageElement; world: HTMLImageElement};
export type Frame = Art & {g:Brush; time:number; low:boolean; still:boolean; width:number; height:number};
export type Track<S> = {
  cue:SoundRecipe;
  paint:(frame:Frame,state:S)=>void;
};

export async function loadArt(id:string): Promise<Art>{
  async function layer(key:string) {
    const image=new Image();
    image.src='/scenes/'+id+'/'+key+'.webp';
    await image.decode();
    return image;
  }
  const [hero,prop,world]=await Promise.all(['hero','prop','world'].map(layer));
  return {hero:hero!,prop:prop!,world:world!};
}

export function drawFrame<S>(art:Art, track:Track<S>, width:number,height:number){
  return (g:Brush,s:S & {elapsedMs:number},_ui:unknown,_now:number,_cfg:unknown,still:boolean,low:boolean)=>{
    g.save();
    const time=still?0:s.elapsedMs/1000;
    track.paint({...art,g,width,height,time,still,low},s);
    g.restore();
  };
}

export function vista(f:Frame,tint:string,bottom:string,zoom=1.1,pace=.3){
  const {g,world,width:w,height:h,time:t}=f;
  const scale=Math.max(w/world.width,h/world.height)*zoom;
  const dx=(w-world.width*scale)/2;
  g.drawImage(world,dx*(1+.64*Math.sin(t*pace)),(h-world.height*scale)/2,world.width*scale,world.height*scale);
  const filter=g.createLinearGradient(0,0,0,h);
  filter.addColorStop(0,tint);
  filter.addColorStop(1,bottom);
  g.fillStyle=filter;
  g.fillRect(0,0,w,h);
}

export function sprite(g:Brush,image:HTMLImageElement,x:number,y:number,w:number,h:number,angle=0,alpha=1){
  g.save();
  g.globalAlpha*=alpha;
  g.translate(x,y);
  g.rotate(angle);
  const scale=Math.min(w/image.width,h/image.height);
  const sw=image.width*scale,sh=image.height*scale;
  g.drawImage(image,-sw/2,-sh/2,sw,sh);
  g.restore();
}

export function lettering(g:Brush,text:string,x:number,y:number,size:number,fill='#fff7db',max=340,face='system-ui'){
  g.save();
  g.font='800 '+size+'px '+face;
  g.textAlign='center';
  g.textBaseline='middle';
  g.lineJoin='round';
  g.strokeStyle='#08111acf';
  g.lineWidth=Math.max(2,size*.11);
  g.strokeText(text,x,y,max);
  g.fillStyle=fill;
  g.fillText(text,x,y,max);
  g.restore();
}

export function flecks(f:Frame,color:string,speed:number,drift:number,count=28){
  if(f.still || f.low)return;
  const {g,time:t,width:w,height:h}=f;
  for(let i=0;i<count;i++){
    const y=((i*79+t*speed*(1+i%4*.3))%h+h)%h;
    const x=i*163%w+Math.sin(i+t)*drift;
    glow(g,x,y,2+i%5,color);
  }
}

export function note(type:OscillatorType,notes:number[],duration:number,step:number,noise:number):SoundRecipe{
  return {channel:'sfx',cooldownMs:90,
    tones:notes.map((f0,i)=>({type,f0,f1:notes[i+1]??f0*.98,dur:duration,delay:i*step,gain:.067,attack:.009})),
    noise:[{dur:duration*.4,gain:.045,filterFreq:noise,filterType:'bandpass'}]};
}
