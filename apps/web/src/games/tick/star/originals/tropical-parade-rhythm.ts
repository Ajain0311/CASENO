import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, flecks, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('triangle',[392,523,659],.125,.059,4800),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#4b102344','#530632cc');
    sprite(g,f.hero,200,93,181,179,.05*Math.sin(t*6));
    lettering(g,'Tap the lane on the parade stripe',200,204,17);
    flecks(f,'#ffde85cc',63,40);
    for(let i=0;i<3;i++){
     const x=81+i*117;
     g.fillStyle=['#ee1b7288','#ffe03077','#30bb7888'][i]!;g.fillRect(x-54,231,108,283);
     g.fillStyle='#fff9db99';g.fillRect(x-54,359-.2*s.tolerance,108,.4*s.tolerance);
     lettering(g,['ROSE','SUN','PALM'][i]!,x,478,16);
    }
    sprite(g,f.prop,81+s.goal[0]!*117,229+.2*s.beatPhase,87,87,.1*Math.sin(t*7));
  }
} satisfies Production;
