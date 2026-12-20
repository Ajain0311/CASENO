import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[659,880,1318],.17,.068,760),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#270b1f77','#190b1eee');
    sprite(g,f.hero,86,89,163,165,.025*Math.sin(t*3));
    lettering(g,'PAIR THE RELICS',276,60,20,'#ffe6a0',210,'Georgia');
    lettering(g,(s.marked.length/2)+' of 8 pairs',278,102,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+89*Math.floor(i/4),done=s.marked.includes(i);
     g.fillStyle=done?'#663e27':'#190822bb';g.fillRect(x-40,y-40,80,80);
     if(done||s.selected.includes(i)){
       const value=s.board[i]!;
       glow(g,x,y,48,done?'#ec9a37bb':'#f7cbff99');
       lettering(g,['♞','☾','♛','♜','☀','♠','⚓','✦'][value-1]!,x,y,39);
     }else sprite(g,f.prop,x,y,83,83,.025*Math.sin(t*2+i));
    }
  }
} satisfies Production;
