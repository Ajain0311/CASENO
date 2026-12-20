import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('triangle',[220,261,329],.23,.135,1870),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#4f0b0a66','#160825dd');
    sprite(g,f.hero,95,86,179,171);
    lettering(g,'LANTERN PAIRS',285,51,20,'#ffcd88',208,'Georgia');
    lettering(g,'Match the carvings',286,99,16);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,done=s.marked.includes(i);
     if(done||s.selected.includes(i)){
      glow(g,x,y,44+4*Math.sin(t*8+i),'#ff7112');
      lettering(g,['☂','☾','☀','✶','♣','♥','♠','♦'][s.board[i]!-1]!,x,y,39,done?'#edbb79':'white');
     }else sprite(g,f.prop,x,y,86,86);
    }
  }
} satisfies Production;
