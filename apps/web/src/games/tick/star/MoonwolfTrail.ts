import { MOONWOLF_TRAIL } from '@caseno/shared/gaming';
import { caption, glow } from '../../kit/stage';
import { puzzle } from './puzzle';

const bg='#0b1333',accent='#96ebff';
export const MoonwolfTrailGame=puzzle(MOONWOLF_TRAIL,{
  bg,accent,
  landscape(b){
    glow(b,62,92,130,'#5d82e7');
    b.fillStyle='#e5faff';
    b.beginPath();
    b.arc(62,92,42,0,Math.PI*2);
    b.fill();
    b.fillStyle=bg;
    b.fill(new Path2D('M15 143 48 88 54 60 68 82 86 71 77 92 95 105 73 112 84 141Z'));
    b.fillStyle=accent;
    b.fill(new Path2D('M60 91 70 95 64 96Z'));
    for(let j=0;j<65;j++)b.fillRect(j*77%360,j*j*29%480,2,2);
    b.fillStyle='#172b50';
    for(let i=0;i<14;i++){
      b.save();
      b.translate(28*i,238);
      b.scale(.6,.3+i%3*.28);
      b.fill(new Path2D('M0 -124 -29 -63 -17 -63 -42 -7 42 -7 17 -63 29 -63Z'));
      b.restore();
    }
  },
  prompt(g,s){
    caption(g,'Follow the tracks in order',229,62,15);
    for(let i=0;i<3;i++){
      const x=161+i*68;
      if(i===s.selected.length)glow(g,x,108,39,'#4387d9');
      caption(g,String(s.goal+i),x,108,27,i<s.selected.length?'#7fffb4':accent);
      if(i<s.selected.length){
        g.fillStyle='#7fffb4';
        g.fillRect(x-18,127,36,3);
      }
    }
  },
  piece(b,active){
    b.translate(48,48);
    const ice=new Path2D('M-44 -15 -18 -44 25 -39 45 -7 33 34 0 45 -37 31Z');
    b.fillStyle=active?accent:'#223961';
    b.fill(ice);
    b.strokeStyle=accent;
    b.lineWidth=2;
    b.stroke(ice);
    b.fillStyle='#ffffff55';
    b.fill(new Path2D('M-44 -15 -18 -44 25 -39 -12 -31Z M33 34 0 45 19 31 45 -7Z'));
  },
});
