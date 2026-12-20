import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit:laneHit,cue:note('sine',[1240,690,880],.07,.072,7100),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#7c411b44','#270704ce');
    sprite(g,f.hero,299,100,212,192);
    lettering(g,'GRILL ORDER',99,49,20,'#ffe9b9');
    lettering(g,'Tap the skewer',99,90,16);
    lettering(g,'at its heat level',99,114,16);
    const values=s.reelValues;
    for(let i=0;i<3;i++){
      const x=81+117*i,on=s.selected.includes(i),goal=s.goal[i]!,n=on?goal:values[i]!;
      lettering(g,'HEAT  '+goal,x,224,19,'#fff2bc');
      glow(g,x,370,84,'#ff4b00aa');
      sprite(g,f.prop,x-9,338,100,201,on?-.16:Math.cos(t*3+i)*.045);
      for(let j=0;j<6;j++){
        g.fillStyle=j<n?['#fbe595','#ffe468','#f9a638','#ff7d32','#ef4b28','#ff2816'][j]!:'#170e0b';
        g.fillRect(x+23,409-j*25,20,20);
        if(j+1===goal){g.lineWidth=2;g.strokeStyle='#fff';g.strokeRect(x+21,407-j*25,24,24);}
      }
      lettering(g,on?'SERVED':String(n),x,465,on?18:29,n===goal?'#baff98':'#fff');
      lettering(g,'Skewer '+(i+1),x,503,13);
    }
    flecks(f,'#ffd789aa',-70,7);
  }
} satisfies Production;
