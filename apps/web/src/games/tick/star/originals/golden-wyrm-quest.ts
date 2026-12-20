import { gridHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: gridHit,
  cue: note('sawtooth',[82,164,329],.065,.035,3440),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#1d0e04aa','#2b120988');
    sprite(g,f.hero,105,89,182,179,Math.sin(t*2)*.033);
    lettering(g,'LINK 3 SCALES',290,54,19,'#ffde76',202,'Georgia');
    lettering(g,'Same value • side by side',284,93,14,'white',203);
    lettering(g,s.selected.length+' / 3',285,134,21);
    for(let i=0;i<16;i++){
     const x=66+i%4*89,y=215+(i>>2)*89,on=s.selected.includes(i);
     if(on)glow(g,x,y,63,'#00ffdd');
     sprite(g,f.prop,x,y,89,89,-.62+.06*Math.sin(i+t*2),on?.66:1);
     g.lineWidth=4;g.strokeStyle='#241608';g.font='bold 30px serif';g.textAlign='center';g.textBaseline='middle';
     g.strokeText(String(s.board[i]),x,y);
     g.fillStyle=on?'#81ffe9':'white';g.fillText(String(s.board[i]),x,y);
    }
  }
} satisfies Production;
