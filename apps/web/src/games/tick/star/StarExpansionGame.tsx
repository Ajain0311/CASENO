import {
  STAR_EXPANSION_GAMES, EXP_W, EXP_H,
  type StarExpansionSim, type TickConfigBase, type TickGameDefinition,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

type Theme = { base:string; panel:string; accent:string; text:string };
const THEMES: Record<string,Theme> = {
  desert:{base:'#3d221b',panel:'#754a26',accent:'#ffd38b',text:'#fff3d8'},
  ember:{base:'#34151e',panel:'#792c33',accent:'#ffab64',text:'#fff0dd'},
  rose:{base:'#381d38',panel:'#703a63',accent:'#ffb7da',text:'#fff0f6'},
  neon:{base:'#101e35',panel:'#25385e',accent:'#5ff7d5',text:'#edf7ff'},
  ocean:{base:'#092c3e',panel:'#13516a',accent:'#82ecf4',text:'#e8fbff'},
  royal:{base:'#241a42',panel:'#463366',accent:'#e5c486',text:'#fbf1ff'},
  forest:{base:'#172f25',panel:'#315c43',accent:'#b3ed8b',text:'#f1ffde'},
  jade:{base:'#12342f',panel:'#356451',accent:'#ffdc80',text:'#e2fff3'},
  gold:{base:'#382918',panel:'#77532c',accent:'#ffdf7f',text:'#fff4db'},
  winter:{base:'#182e4b',panel:'#365e85',accent:'#d7f4ff',text:'#f2fbff'},
  fiesta:{base:'#452034',panel:'#874454',accent:'#ffe18d',text:'#fff1dd'},
  violet:{base:'#2b1c41',panel:'#543675',accent:'#d8b2ff',text:'#faf0ff'},
  retro:{base:'#30271c',panel:'#5b4e35',accent:'#f4ce72',text:'#fff1d2'},
};
const KEYS='123456789qwertyu';
const GEMS=['#66d9dc','#ffc96c','#f89cb9','#a4e493','#b9a2ff'];
const GLYPHS=['◆','●','✦','▲','■','✚'];
const grid={x:26,y:175,w:80,gap:9};
const cardGrid={x:28,y:190,w:108,gap:10};
function fit(g:CanvasRenderingContext2D,text:string,x:number,y:number,size:number,color:string,bold=false,max=350) {
  let px=size;
  do {g.font=(bold?'700 ':'500 ')+px+'px system-ui, sans-serif';if(g.measureText(text).width<=max)break;px--;} while(px>10);
  g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,y);
}
function rect(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string,stroke?:string) {
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=fill;g.fill();
  if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke();}
}
function line(g:CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,color:string,w=2){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();
}
function tileAt(x:number,y:number,layout:typeof grid,cols:number,rows:number){
  const dx=x-layout.x,dy=y-layout.y,p=layout.w+layout.gap;
  if(dx<0||dy<0)return null;
  const c=Math.floor(dx/p),r=Math.floor(dy/p);
  return c<cols&&r<rows&&dx%p<layout.w&&dy%p<layout.w?r*cols+c:null;
}
function button(g:CanvasRenderingContext2D,t:Theme,label:string,x:number,y:number,w:number,active=false){
  rect(g,x,y,w,57,14,active?t.accent:t.panel,t.accent);
  fit(g,label,x+w/2,y+28,18,active?t.base:t.text,true,w-10);
}
function header(g:CanvasRenderingContext2D,sim:StarExpansionSim,t:Theme) {
  const grad=g.createLinearGradient(0,0,EXP_W,EXP_H);grad.addColorStop(0,t.base);grad.addColorStop(1,'#0c1422');
  g.fillStyle=grad;g.fillRect(0,0,EXP_W,EXP_H);
  g.globalAlpha=.10;g.fillStyle=t.accent;
  for(let i=0;i<36;i++){g.beginPath();const x=(i*79+sim.entry.order*11)%EXP_W,y=(i*53+sim.entry.order*17)%EXP_H;g.arc(x,y,2+(i%3)*2,0,Math.PI*2);g.fill();}
  g.globalAlpha=1;
  fit(g,sim.entry.name,200,27,25,t.text,true);
  fit(g,'★  STAR COLLECTION',200,52,11,t.accent,true);
  rect(g,26,70,348,78,18,t.panel,t.accent);
}
function prompt(g:CanvasRenderingContext2D,t:Theme,top:string,main:string) {
  fit(g,top,200,90,13,t.text);fit(g,main,200,119,29,t.accent,true,327);
}
function footer(g:CanvasRenderingContext2D,t:Theme,s:StarExpansionSim,label:string) {
  fit(g,label,200,523,12,t.text,false,370);
  fit(g,'Round reward: '+s.reward+' points',200,507,12,t.accent,true);
}
function drawGrid(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme) {
  const kind=s.kind;
  const headerText:Record<string,[string,string]> = {
    hunt:['Tap the highlighted relic','Relic search'],
    match:['Reveal matching pairs',s.marked.length/2+' / 8 pairs'],
    board:['Reach the flag through open cells','Maze route'],
    gem:['Link three adjacent gems',s.selected.length+' / 3 linked'],
    bingo:['Mark the called number',String(s.board[s.goal[s.marked.length]!]??'—')],
    keno:[s.age<s.previewMs?'Memorize highlighted numbers':'Recall the highlighted numbers',s.age<s.previewMs?Math.ceil((s.previewMs-s.age)/1000)+'s preview':s.selected.length+' / '+s.goal.length],
  };
  const labels=headerText[kind]??['Select tiles',''];
  prompt(g,t,labels[0],labels[1]);
  fit(g,'Round reward: '+s.reward+' pts',200,161,12,t.accent,true);
  for(let i=0;i<16;i++){
    const x=grid.x+(i%4)*(grid.w+grid.gap),y=grid.y+Math.floor(i/4)*(grid.w+grid.gap);
    const selected=s.selected.includes(i),marked=s.marked.includes(i);
    let value=String(s.board[i]??''),active=selected||marked,fill=t.panel,stroke=t.accent;
    if(kind==='hunt'){active=i===s.huntIndex;value=active?'✦':'·';}
    if(kind==='match'){value=selected||marked?GLYPHS[(s.board[i]!-1)%6]!+String(s.board[i]):'?';}
    if(kind==='board'){active=i===s.player||i===s.routeGoal;value=s.blocked.includes(i)?'×':i===s.player?'●':i===s.routeGoal?'⚑':'·';if(s.blocked.includes(i))fill='#19202d';}
    if(kind==='keno'&&s.age<s.previewMs)active=s.goal.includes(i);
    if(kind==='gem'){fill=GEMS[(s.board[i]!-1)%GEMS.length]!;stroke=selected?'#ffffff':t.base;}
    if(active&&kind!=='gem')fill=t.accent;
    rect(g,x,y,grid.w,grid.w,12,fill,stroke);
    const text=active||kind==='gem'?t.base:t.text;
    fit(g,value,x+grid.w/2,y+33,kind==='match'?25:29,text,true,72);
    fit(g,KEYS[i]!.toUpperCase(),x+grid.w/2,y+63,11,text);
  }
  // The grid occupies the lower area; compact instruction is supplied by the pre-play shell.
}
function drawCards(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme){
  prompt(g,t,s.kind==='cards'?'Choose '+s.count+' cards totaling':'Choose 3 cards for a',s.kind==='cards'?String(s.goal[0]):s.goal[0]===1?'Triple':'Straight');
  for(let i=0;i<s.board.length;i++){
    const x=cardGrid.x+(i%3)*(cardGrid.w+cardGrid.gap),y=cardGrid.y+Math.floor(i/3)*(cardGrid.w+cardGrid.gap);
    const selected=s.selected.includes(i);
    rect(g,x,y,cardGrid.w,cardGrid.w,13,selected?t.accent:'#f1e9d9',t.accent);
    fit(g,GLYPHS[i%6]!,x+19,y+19,16,t.base,true);
    fit(g,String(s.board[i]),x+54,y+58,40,t.base,true);
    fit(g,KEYS[i]!,x+88,y+89,13,t.base);
  }
  fit(g,'Selected '+s.selected.length+' / '+(s.kind==='cards'?s.count:3),200,457,17,t.text,true);
  footer(g,t,s,'Tap cards or use keys 1–6');
}
function drawReels(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme){
  prompt(g,t,'Match these target seals',s.goal.map(v=>GLYPHS[v-1]).join('   ')+'  ');
  for(let i=0;i<3;i++){
    const x=25+i*118,locked=s.selected.includes(i),value=locked?s.goal[i]!:s.reelValues[i]!;
    rect(g,x,182,112,215,17,t.panel,t.accent);
    fit(g,GLYPHS[s.goal[i]!-1]!,x+56,206,24,t.accent,true);
    rect(g,x+12,229,88,116,12,locked?t.accent:t.base,t.accent);
    fit(g,GLYPHS[value-1]!,x+56,274,42,locked?t.base:t.accent,true);
    fit(g,String(value),x+56,319,19,locked?t.base:t.text);
    fit(g,locked?'LOCKED':'MATCH '+s.goal[i],x+56,373,13,t.text,true);
    button(g,t,locked?'✓':'STOP '+(i+1),x,414,112,locked);
  }
  footer(g,t,s,'Stop each reel when it matches');
}
function drawWheel(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme){
  prompt(g,t,'Stop inside the highlighted sector','Orbit '+(s.cycle+1)+' / '+s.orbitCount);
  const cx=200,cy=307,r=130;
  for(let i=0;i<12;i++){
    const start=i*Math.PI/6;
    g.beginPath();g.moveTo(cx,cy);g.arc(cx,cy,r,start,start+Math.PI/6);g.closePath();g.fillStyle=i%2?t.panel:t.base;g.fill();g.strokeStyle=t.accent;g.globalAlpha=.38;g.stroke();g.globalAlpha=1;
  }
  const goal=s.goal[s.cycle]??0,begin=(goal-s.tolerance)*Math.PI*2/1000-Math.PI/2,end=(goal+s.tolerance)*Math.PI*2/1000-Math.PI/2;
  g.beginPath();g.arc(cx,cy,r-10,begin,end);g.strokeStyle=t.accent;g.lineWidth=24;g.stroke();
  const a=s.phase*Math.PI*2/1000-Math.PI/2;line(g,cx,cy,cx+Math.cos(a)*(r-5),cy+Math.sin(a)*(r-5),'#ffffff',5);
  g.beginPath();g.arc(cx,cy,17,0,Math.PI*2);g.fillStyle=t.accent;g.fill();
  button(g,t,'STOP  •  SPACE',75,442,250);footer(g,t,s,'The white pointer must be in the gold band');
}
function drawFish(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme){
  prompt(g,t,'Cast when the float is in the catch zone','Catch timing');
  rect(g,25,178,350,253,18,t.panel,t.accent);
  for(let i=0;i<5;i++){
    g.strokeStyle=t.accent;g.globalAlpha=.18;g.beginPath();g.moveTo(33,200+i*43);
    for(let x=33;x<367;x+=6)g.lineTo(x,200+i*43+Math.sin(x*.045+i)*7);g.stroke();g.globalAlpha=1;
  }
  const x=42+s.floatPosition*316/1000,goal=42+s.goal[0]!*316/1000,w=s.tolerance*316/1000;
  rect(g,goal-w,285,w*2,83,11,t.base,t.accent);fit(g,'ZONE',goal,302,12,t.accent,true);
  line(g,x,214,x,335,'#fff',2);g.beginPath();g.ellipse(x,339,13,18,0,0,Math.PI*2);g.fillStyle=t.accent;g.fill();g.strokeStyle='#fff';g.stroke();
  button(g,t,'CAST  •  SPACE',75,442,250);footer(g,t,s,'Catch the moving float at the marked zone');
}
function drawLanes(g:CanvasRenderingContext2D,s:StarExpansionSim,t:Theme){
  const rhythm=s.kind==='rhythm';
  prompt(g,t,rhythm?'Tap the indicated lane in the timing band':'Select a safe lane before the gate',rhythm?'Beat '+(s.cleared+1):'Gate '+(s.cleared+1));
  const progress=rhythm?s.beatPhase/1000:Math.min(1,s.age/s.eventMs);
  rect(g,26,176,348,21,10,t.panel,t.accent);
  if(rhythm){const x=26+348*(650-s.tolerance)/1000,w=348*2*s.tolerance/1000;rect(g,x,178,w,17,7,t.accent);}
  line(g,26+348*progress,176,26+348*progress,196,'#fff',4);
  for(let i=0;i<3;i++){
    const x=26+i*117,active=rhythm?s.goal[0]===i:s.lane===i,obstacle=!rhythm&&s.obstacleLane===i;
    rect(g,x,220,110,199,14,t.panel,active?t.accent:t.text);
    for(let j=0;j<3;j++)line(g,x+55,237+j*44,x+55,256+j*44,t.base,4);
    const y=232+progress*130;
    if(obstacle)rect(g,x+12,y,86,38,8,'#a43b46','#ffb6a9');
    if(!rhythm&&s.bonusLane===i)fit(g,'✦',x+55,y+19,34,t.accent,true);
    if(rhythm&&active)fit(g,'♪',x+55,290,52,t.accent,true);
    if(!rhythm&&active)rect(g,x+33,373,44,33,8,t.accent,'#fff');
    button(g,t,'LANE '+(i+1),x,434,110,active);
  }
  footer(g,t,s,rhythm?'Match the lane AND timing':'Avoid the red barrier; collect the star');
}

type Ui={pending:number|null};
function client(def:TickGameDefinition<TickConfigBase,StarExpansionSim>):TickClientGame<TickConfigBase,StarExpansionSim,Ui>{
  return {
    def, backdrop:'#101522', initUi:()=>({pending:null}),
    pointerDown:(s,p,ui)=>{
      if(s.elapsedMs<s.nextInputMs)return;
      if(s.kind==='fish'||s.kind==='wheel')ui.pending=p.y>=430?0:null;
      else if(s.kind==='reels'||s.kind==='dash'||s.kind==='rhythm'){
        if(p.y>=215&&p.x>=25&&p.x<375)ui.pending=Math.min(2,Math.floor((p.x-25)/117));
      } else if(s.kind==='cards'||s.kind==='poker')ui.pending=tileAt(p.x,p.y,cardGrid,3,2);
      else ui.pending=tileAt(p.x,p.y,grid,4,4);
    },
    keyDown:(s,key,ui)=>{
      if(s.elapsedMs<s.nextInputMs)return;
      if((s.kind==='fish'||s.kind==='wheel')&&(key===' '||key==='Enter')){ui.pending=0;return;}
      const i=KEYS.indexOf(key.toLowerCase());if(i>=0)ui.pending=i;
    },
    tick:(s,ui)=>{if(ui.pending===null||s.elapsedMs<s.nextInputMs)return null;const a=ui.pending;ui.pending=null;return [a];},
    captureKeys:[' ','Enter'],
    hud:s=>[{label:'Cleared',value:s.cleared,tone:'good'},{label:'Mistakes',value:s.mistakes}],
    onFx:(fx,api)=>{if(fx.kind==='good'){api.burst(200,145,'#f6d58b',12,90);api.pop(200,153,fx.text??'','#f6d58b',20);}else if(fx.kind==='bad')api.pop(200,153,'−10','#ff9b9b',20);},
    draw:(g,s)=>{
      const t=THEMES[s.entry.theme]!;
      header(g,s,t);
      switch(s.kind){
        case 'reels':drawReels(g,s,t);break;
        case 'wheel':drawWheel(g,s,t);break;
        case 'fish':drawFish(g,s,t);break;
        case 'dash':case 'rhythm':drawLanes(g,s,t);break;
        case 'cards':case 'poker':drawCards(g,s,t);break;
        default:drawGrid(g,s,t);break;
      }
    },
  };
}
const clients=new Map(STAR_EXPANSION_GAMES.map(def=>[def.meta.id,client(def)]));
export function createStarExpansionComponent(id:string){
  const game=clients.get(id as (typeof STAR_EXPANSION_GAMES)[number]['meta']['id']);
  if(!game)throw new Error('Unknown Star collection game: '+id);
  return function StarExpansionGame(props:GameEngineProps){return <TickCanvasGame {...props} game={game}/>;};
}
