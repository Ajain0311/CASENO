import { STAR_EXPANSION_GAMES, type StarExpansionSim, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import { caption, glow, plaque, textures, type Brush } from '../../kit/stage';
import type { TickClientGame } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';
import { skins, type ReelSkin } from './reelSkins';

function landscape(g:Brush,[sky,light,gold,,,rays]:ReelSkin) {
  g.fillStyle=sky;
  g.fillRect(0,0,400,540);
  glow(g,200,174,260,light);
  g.save();
  g.translate(200,174);
  g.fillStyle=gold+'20';
  for(let i=0;i<rays;i++){
    g.rotate(2*Math.PI/rays);
    g.beginPath();
    g.moveTo(0,0);
    g.arc(0,0,320,0,2/rays);
    g.fill();
  }
  g.restore();
  for(let i=0;i<95;i++){
    g.fillStyle=gold;
    g.fillRect(i*137%400,i*i*79%540,1+i%2,1);
  }
}

function seal(g:Brush,[sky,light,gold,,crest]:ReelSkin,value:number){
  g.translate(48,48);
  const face=g.createLinearGradient(0,-42,0,42);
  face.addColorStop(0,'#fffde0');
  face.addColorStop(.32,gold);
  face.addColorStop(.68,light);
  face.addColorStop(1,gold);
  for(const radius of [44,39,36,33]){
    g.beginPath();
    g.arc(0,0,radius,0,Math.PI*2);
    g.fillStyle=radius===44 || radius===36 ? face : sky;
    g.fill();
  }
  g.fillStyle=face;
  g.save();
  g.translate(0,-9);
  g.scale(.68,.68);
  g.fill(new Path2D(crest),'evenodd');
  g.restore();
  caption(g,String(value),0,17,23);
  for(let n=0;n<value;n++){
    const a=(n-(value-1)/2)*.26;
    g.beginPath();
    g.arc(39*Math.sin(a),-39*Math.cos(a),3,0,Math.PI*2);
    g.fillStyle='#ffffff';
    g.fill();
  }
}

export function reels(id:string){
  const def=STAR_EXPANSION_GAMES.find(d=>d.meta.id===id);
  const skin=skins[id];
  if(!def || !skin) throw new Error('Missing reel scene '+id);
  const [sky,light,gold,horizon,,,sound]=skin;
  type Ui={pending:number|null; texture:ReturnType<typeof textures>};
  const game:TickClientGame<TickConfigBase,StarExpansionSim,Ui>={
    def,backdrop:sky,
    initUi:()=>({pending:null,texture:textures()}),
    pointerDown(s,p,u){
      if(s.elapsedMs>=s.nextInputMs && p.y>=215 && p.x>=25 && p.x<375)
        u.pending=Math.min(2,Math.floor((p.x-25)/117));
    },
    keyDown(s,key,u){
      const i='123456789qwertyu'.indexOf(key.toLowerCase());
      if(s.elapsedMs>=s.nextInputMs && i>=0) u.pending=i;
    },
    tick(s,u){
      if(u.pending===null || s.elapsedMs<s.nextInputMs)return null;
      const i=u.pending;
      u.pending=null;
      return [i];
    },
    hud:s=>[{label:'Cleared',value:s.cleared,tone:'good'},{label:'Mistakes',value:s.mistakes}],
    onFx(f,api){
      if(f.kind==='good'){
        api.sfx(sound);
        api.burst(200,108,gold,16,100);
        api.pop(200,114,f.text??'',gold,20);
      }else if(f.kind==='bad')api.pop(200,114,'−10','#ffaaa0',22);
    },
    draw(g,s,{texture}){
      g.save();
      const t=s.elapsedMs/1000;
      g.drawImage(texture('sky',400,540,b=>landscape(b,skin)),0,0,400,540);
      for(let layer=0;layer<2;layer++){
        const ridge=texture('ridge'+layer,600,140,b=>{
          const path=new Path2D(horizon);
          b.fillStyle=layer?sky:sky+'99';
          for(let i=0;i<10;i++){
            b.save();
            b.translate(i*68,136);
            b.scale(1,.65+((i*17+skin[5]+layer)%9)/10);
            b.fill(path);
            b.restore();
          }
        });
        g.drawImage(ridge,-80+Math.sin(t/5)*(layer+1)*8,65+layer*34,600,140);
      }
      for(let i=0;i<skin[5];i++){
        const y=540-(i*83+t*(9+i%5))%540;
        glow(g,(i*137+23)%400,y,4+i%4,gold+'aa');
      }
      caption(g,s.entry.name,200,32,25);
      plaque(g,88,60,224,36,gold);
      caption(g,'MATCH THE THREE SEALS',200,78,14,gold);
      const values=s.reelValues;
      for(let i=0;i<3;i++){
        const x=81+117*i,locked=s.selected.includes(i),goal=s.goal[i]!;
        const value=locked?goal:values[i]!;
        const edge=locked?'#79ffcb':gold;
        plaque(g,x-53,147,106,255,edge);
        glow(g,x,160,64,light);
        const coin=(n:number)=>texture('seal'+n,96,96,b=>seal(b,skin,n));
        g.drawImage(coin(goal),x-35,114,70,70);
        caption(g,'TARGET  '+goal,x,199,14,edge);
        g.save();
        g.beginPath();
        g.roundRect(x-48,218,96,158,12);
        g.clip();
        g.fillStyle='#090919';
        g.fillRect(x-48,218,96,158);
        if(!locked){
          g.globalAlpha=.34;
          g.drawImage(coin((value+4)%6+1),x-48,150,96,96);
          g.drawImage(coin(value%6+1),x-48,348,96,96);
          g.globalAlpha=1;
        }
        if(value===goal)glow(g,x,297,78,edge);
        g.drawImage(coin(value),x-48,249,96,96);
        g.restore();
        plaque(g,x-53,415,106,56,edge);
        caption(g,locked?'LOCKED':'STOP  '+(i+1),x,443,17,edge);
      }
      caption(g,'Tap a reel when its number matches',200,506,15);
      g.restore();
    },
  };
  return function ReelGame(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}
