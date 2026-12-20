import {drawFrame, type Art, type Track} from '../../kit/materials';
import { STAR_EXPANSION_GAMES, type StarExpansionSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickPointer } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

export const keys='123456789qwertyu';
export function gridHit({x,y}:TickPointer){
  x-=26;
  y-=175;
  return x>=0 && y>=0 && x<347 && y<347 && x%89<80 && y%89<80
    ? Math.floor(y/89)*4+Math.floor(x/89) : null;
}
export const laneHit=({x,y}:TickPointer)=>y>=215 && x>=25 && x<375 ? Math.min(2,Math.floor((x-25)/117)) : null;
type Ui={pending:number|null};
export type Production = Track<StarExpansionSim> & { hit:(p:TickPointer)=>number|null };
export const trigger=({y}:TickPointer)=>y>=430?0:null;

export function production(id:string,art:Art,track:Production){
  const color='#ffdc84';
  const def=STAR_EXPANSION_GAMES.find(d=>d.meta.id===id);
  if(!def)throw new Error('Unknown Star game '+id);
  const game:TickClientGame<TickConfigBase,StarExpansionSim,Ui>={
    def,
    cue:track.cue,
    environment:art.world.src,
    initUi:()=>({pending:null}),
    pointerDown(s,p,u){
      if(s.elapsedMs>=s.nextInputMs)u.pending=track.hit(p);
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
        api.burst(200,135,color,16,100);
        api.pop(200,140,f.text??'',color,20);
      }else if(f.kind==='bad')api.pop(200,140,'−10','#ffaaa0',22);
    },
    draw:drawFrame(art,track,400,540),
  };
  return function StarScene(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}
