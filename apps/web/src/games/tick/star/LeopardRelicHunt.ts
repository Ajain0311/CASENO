import { LEOPARD_RELIC_HUNT } from '@caseno/shared/gaming';
import { caption, glow } from '../../kit/stage';
import { puzzle } from './puzzle';

const bg='#092826',accent='#ffbf56';
export const LeopardRelicHuntGame=puzzle(LEOPARD_RELIC_HUNT,{
  bg,accent,
  landscape(b){
    glow(b,180,129,193,'#67b566');
    b.fillStyle='#08231c';
    for(let j=0;j<26;j++){
      b.save();
      b.translate(j%2?354:6,j*19);
      b.rotate(j%2?2.6:.5);
      b.fill(new Path2D('M0 0Q16 -31 70 0Q29 19 0 0Z'));
      b.restore();
    }
    b.translate(73,92);
    b.fillStyle=accent;
    b.fill(new Path2D('M-35 -32 -13 -24Q0 -30 13 -24L35 -32 29 -10 24 19 0 37 -24 19 -29 -10Z'));
    b.fillStyle=bg;
    for(const side of [-1,1]){
      b.save();
      b.scale(side,1);
      b.fill(new Path2D('M6 0 22 -6 16 5 9 5Z'));
      for(const [x,y] of [[8,-16],[20,-15],[18,14],[26,-23]] as const){
        b.beginPath();
        b.arc(x,y,3,0,Math.PI*2);
        b.fill();
      }
      b.restore();
    }
    b.fill(new Path2D('M-7 12H7L0 20Z'));
  },
  prompt(g,s){
    caption(g,'Find this relic',221,65,16);
    caption(g,String(s.goal),221,109,40,accent);
  },
  piece(b){
    b.translate(48,48);
    const cut=new Path2D('M-42 -25 -24 -43 26 -43 42 -25 42 26 25 43 -25 43 -42 26Z');
    b.fillStyle='#33564a';
    b.fill(cut);
    b.strokeStyle=accent;
    b.lineWidth=3;
    b.stroke(cut);
    b.scale(.83,.83);
    b.fillStyle=bg;
    b.fill(cut);
    b.fillStyle=accent;
    b.fill(new Path2D('M0 -40 9 -31 0 -22 -9 -31Z'));
  },
});
