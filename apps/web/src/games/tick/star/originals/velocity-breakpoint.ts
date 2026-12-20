import { trigger, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';

export default {
  hit:trigger,
  cue:note('triangle',[155,311,622,1244],.14,.045,4200),
  paint(f,s){
    const {g,time}=f;
    vista(f,'#11263e77','#030c1ddd');
    lettering(g,'ORBIT   '+(s.cycle+1)+' / '+s.orbitCount,200,41,20);
    g.translate(200,246);
    const angle=(v:number)=>Math.PI*(v/500-.5);
    const arc=(r:number,start:number,end:number,color:string,width:number)=>{
      g.beginPath();g.arc(0,0,r,angle(start),angle(end));
      g.lineWidth=width;g.strokeStyle=color;g.stroke();
    };
    arc(139,0,1000,'#071522cc',46);
    for(let i=0;i<1000;i+=10)arc(168,i,i+1,'#aedefb',i%50?5:14);
    const target=s.goal[s.cycle]!;
    arc(139,target-s.tolerance,target+s.tolerance,'#76ffd1',42);
    glow(g,0,0,114,'#18ceff80');
    sprite(g,f.prop,0,0,190,190,-time*.85);
    g.rotate(angle(s.phase));
    glow(g,139,0,42,'#ff7700cc');
    sprite(g,f.hero,139,0,84,96,Math.PI);
    g.fillStyle='white';g.fillRect(96,-1,84,2);
    g.rotate(-angle(s.phase));g.translate(-200,-246);
    g.fillStyle='#005570';g.fillRect(0,430,400,110);
    lettering(g,'TAP TO LOCK',200,469,25);
    lettering(g,'Align the white line with the green arc',200,505,15);
  }
} satisfies Production;
