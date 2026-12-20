import {drawFrame, type Art, type Track} from '../../kit/materials';
import { STAR_EXPANSION_GAMES, type StarExpansionSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import { textures, type Brush } from '../../kit/stage';
import type { TickClientGame, TickPointer } from '../client-types';
import type { SfxName } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

export const keys='123456789qwertyu';
export function gridHit({x,y}:TickPointer){
  x-=26;
  y-=175;
  return x>=0 && y>=0 && x<347 && y<347 && x%89<80 && y%89<80
    ? Math.floor(y/89)*4+Math.floor(x/89) : null;
}
export const laneHit=({x,y}:TickPointer)=>y>=215 && x>=25 && x<375 ? Math.min(2,Math.floor((x-25)/117)) : null;
type Ui={pending:number|null; texture:ReturnType<typeof textures>};
type Draw=(g:Brush,s:StarExpansionSim,texture:Ui['texture'],time:number)=>void;

export function scene(id:string,hit:(p:TickPointer)=>number|null,color:string,sound:SfxName,draw:Draw | {art:Art;track:Track<StarExpansionSim>}){
  const def=STAR_EXPANSION_GAMES.find(d=>d.meta.id===id);
  if(!def)throw new Error('Unknown Star game '+id);
  const game:TickClientGame<TickConfigBase,StarExpansionSim,Ui>={
    def,
    cue:typeof draw==='function'?undefined:draw.track.cue,
    environment:typeof draw==='function'?undefined:draw.art.world.src,
    initUi:()=>({pending:null,texture:textures()}),
    pointerDown(s,p,u){
      if(s.elapsedMs>=s.nextInputMs)u.pending=hit(p);
    },
    keyDown(s,key,u){
      if(s.elapsedMs<s.nextInputMs)return;
      if((s.kind==='fish'||s.kind==='wheel') && (key===' '||key==='Enter')){u.pending=0;return;}
      const i=keys.indexOf(key.toLowerCase());
      if(i>=0)u.pending=i;
    },
    tick(s,u){
      if(u.pending===null || s.elapsedMs<s.nextInputMs)return null;
      const i=u.pending;
      u.pending=null;
      return [i];
    },
    captureKeys:[' ','Enter'],
    hud:s=>[{label:'Cleared',value:s.cleared,tone:'good'},{label:'Mistakes',value:s.mistakes}],
    onFx(f,api){
      if(f.kind==='good'){
        if(typeof draw==='function')api.sfx(sound);
        api.burst(200,135,color,16,100);
        api.pop(200,140,f.text??'',color,20);
      }else if(f.kind==='bad')api.pop(200,140,'−10','#ffaaa0',22);
    },
    draw:typeof draw!=='function'?drawFrame(draw.art,draw.track,400,540):(g,s,u,_now,_config,reducedMotion)=>{
      g.save();
      draw(g,s,u.texture,reducedMotion ? 0 : s.elapsedMs/1000);
      g.restore();
    },
  };
  return function StarScene(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}

export type Production = Track<StarExpansionSim> & { hit:(p:TickPointer)=>number|null };
export const trigger=({y}:TickPointer)=>y>=430?0:null;
export function production(id:string,art:Art,track:Production){
  return scene(id,track.hit,'#ffdc84','good',{art,track});
}
