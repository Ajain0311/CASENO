import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[658,784,988],.116,.069,5400),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#45651222','#112809aa');
    sprite(g,f.hero,94,87,168,168,Math.sin(2*t)*.03);
    lettering(g,'PAIR THE SEEDS',277,49,20,'#fff8b5',214,'Georgia');
    lettering(g,(8-s.marked.length/2)+' pairs left',277,94,17);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89;
     g.fillStyle='#54381c';g.fillRect(x-45,y+34,90,10);
     const open=s.selected.includes(i)||s.marked.includes(i);
     sprite(g,f.prop,x,y,88,88,0,open?.49:1);
     if(open){
      g.fillStyle=s.marked.includes(i)?'#254923':'#6d3112';g.fillRect(x-38,y-15,76,30);
      lettering(g,['Pea','Mint','Basil','Rose','Corn','Dill','Bean','Kale'][s.board[i]!-1]!,x,y,16);
     }
    }
  }
} satisfies Production;
