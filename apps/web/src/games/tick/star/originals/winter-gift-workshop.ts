import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: gridHit,
  cue: note('sine',[1568,1976,2349],.31,.077,6100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#20234544','#100e21bb');
    flecks(f,'#ffffffcc',42,14);
    sprite(g,f.hero,308,83,162,162,.06*Math.sin(2*t));
    lettering(g,'DELIVERY TAGS',117,53,21,'#ffebb8',216);
    lettering(g,'Match two addresses',119,90,16);
    lettering(g,(16-s.marked.length)+' parcels left',119,120,15);
    for(let row=0;row<4;row++){
     const y=215+89*row;
     g.fillStyle='#19252fee';g.fillRect(0,y-39,400,78);
     g.fillStyle='#9cccd044';
     for(let j=0;j<11;j++)g.fillRect(j*44-t*60%44,y-39,6,78);
     for(let col=0;col<4;col++){
      const x=66+89*col,i=row*4+col;
      if(s.marked.includes(i)){lettering(g,'✓',x,y,28,'#cbffca');continue}
      sprite(g,f.prop,x,y,81,81,.04*Math.sin(t*4+i));
      if(s.selected.includes(i)){
       g.fillStyle='#fff7d4';g.fillRect(x-31,y-21,62,42);
       lettering(g,'#'+(100+s.board[i]!),x,y,20,'#551015');
      }
     }
    }
  }
} satisfies Production;
