import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sine',[370,554,740],.32,.118,720),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#43061466','#0b0314cc');
    sprite(g,f.hero,88,87,173,164);
    lettering(g,'LIGHT A LINE',275,51,20);
    lettering(g,String(s.board[s.goal[s.marked.length]!]??''),275,112,42,'#ffcd67');
    for(let row=0;row<4;row++){
     const y=215+89*row;
     g.fillStyle='#ba8244';g.fillRect(0,y-39,400,2);
     for(let col=0;col<4;col++){
      const i=row*4+col,x=66+col*89,on=s.marked.includes(i);
      if(on)glow(g,x,y,55,'#ffb239');
      sprite(g,f.prop,x,y,89,89,Math.sin(t*2+col)*.065,on?1:.74);
      lettering(g,on?'✓':String(s.board[i]),x,y-6,23);
     }
    }
  }
} satisfies Production;
