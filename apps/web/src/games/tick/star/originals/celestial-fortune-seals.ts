import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: laneHit,
  cue: note('sine',[494,622,740,988],.32,.12,340),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#19104299','#100420ee');
    flecks(f,'#ffeaceaa',-7,8);
    sprite(g,f.hero,113,113,214,212);
    lettering(g,'MERIDIAN',301,63,20,'#ffd476',174,'Georgia');
    lettering(g,'Tap a ring when',300,111,16);
    lettering(g,'its numbers agree',300,136,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
     const x=81+117*i,locked=s.selected.includes(i),goal=s.goal[i]!;
     const n=locked?goal:values[i]!;
     if(goal===n)glow(g,x,337,85,'#ffce63');
     sprite(g,f.prop,x,347,125,125,locked?0:t*.4*(i+1));
     g.fillStyle='#150c26dd';g.beginPath();g.arc(x,347,24,0,Math.PI*2);g.fill();
     lettering(g,String(n),x,347,29);
     lettering(g,'★ '+goal,x,250,24,'#ffdf89');
     lettering(g,locked?'SET':['MARS','EARTH','VENUS'][i]!,x,461,16);
    }
  }
} satisfies Production;
