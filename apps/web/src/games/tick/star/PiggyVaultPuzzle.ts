import { PIGGY_VAULT_PUZZLE } from '@caseno/shared/gaming';
import { caption, glow } from '../../kit/stage';
import { puzzle } from './puzzle';

const bg='#39152b',accent='#ffd47a';
export const PiggyVaultPuzzleGame=puzzle(PIGGY_VAULT_PUZZLE,{
  bg,accent,
  landscape(b){
    glow(b,180,298,282,'#c86465');
    b.strokeStyle='#fda66a77';
    for(let i=0;i<12;i++){
      b.beginPath();
      b.arc(180,308,135+i*8,0,Math.PI*2);
      b.stroke();
    }
    b.translate(74,87);
    b.fillStyle='#ff98ac';
    b.fill(new Path2D('M-32 -12 -38 -36 -11 -28Q0 -33 11 -28L38 -36 32 -12Q48 36 0 36Q-48 36 -32 -12Z'));
    b.fillStyle='#c4496c';
    b.beginPath();
    b.ellipse(0,12,21,15,0,0,Math.PI*2);
    b.fill();
    b.fillStyle=bg;
    for(const side of [-1,1]){
      for(const [x,y] of [[16,-9],[8,12]] as const){
        b.beginPath();
        b.arc(side*x,y,4,0,Math.PI*2);
        b.fill();
      }
    }
  },
  prompt(g,s){
    caption(g,'Pick two coins',231,62,16);
    const i=s.selected[0];
    caption(g,(i===undefined?'?':String(s.board[i]))+' + ? = '+s.goal,231,104,26,accent);
  },
  piece(b,active){
    b.translate(48,48);
    const gold=b.createLinearGradient(-40,-40,40,40);
    gold.addColorStop(0,'#fffad2');
    gold.addColorStop(.55,'#ce772e');
    gold.addColorStop(1,accent);
    for(const r of [46,41,37]){
      b.fillStyle=r===41?bg:r===37&&!active?'#753343':gold;
      b.beginPath();
      b.arc(0,0,r,0,Math.PI*2);
      b.fill();
    }
    for(let i=0;i<24;i++){
      b.rotate(Math.PI/12);
      b.fillStyle='#ffffff88';
      b.fillRect(-1,42,2,4);
    }
  },
});
