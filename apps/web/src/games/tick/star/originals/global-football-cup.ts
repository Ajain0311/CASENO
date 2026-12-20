import { laneHit, type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: laneHit,
  cue: note('sine',[120,66,1630],.09,.044,950),
  paint(f,s){
    const {g,time:t}=f;
    vista(f,'#03231733','#043519ee');
    sprite(g,f.hero,80,92,152,161);
    lettering(g,'FIRST TOUCH',266,55,25,'white',222);
    lettering(g,'Tap the lane as the ball',268,100,16);
    lettering(g,'crosses the stripe',269,123,16);
    const lane=s.goal[0]!,x=81+117*lane,y=150+.32*s.beatPhase;
    for(let i=0;i<3;i++){
     g.fillStyle=i===lane?'#66c56a66':'#07522188';g.fillRect(25+i*117,178,115,344);
     lettering(g,['LEFT','CENTRE','RIGHT'][i]!,81+i*117,499,16);
    }
    g.fillStyle='#e7ff9766';g.fillRect(25,358-.32*s.tolerance,349,.64*s.tolerance);
    g.fillStyle='white';g.fillRect(25,356,349,4);
    sprite(g,f.prop,x,y,56+y*.055,56+y*.055,t*8);
  }
} satisfies Production;
