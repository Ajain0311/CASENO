import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: cardHit,
  cue: note('sine', [1318, 1568, 2093], 0.22, 0.045, 5300),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#34190155', '#150903dd');
    sprite(g, f.hero, 93, 86, 171, 168);
    lettering(g, 'MINT AUDIT', 276, 44, 23, '#ffd578', 210, 'Georgia');
    lettering(g, 'Multiply two stamps', 277, 92, 18);
    lettering(g, 'Code ' + s.goal[0], 277, 128, 21);
    s.board.forEach((v, i) => {
      const x = 82 + 118 * (i % 3),
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      if (on) glow(g, x, y, 67, '#ffdd55');
      sprite(g, f.prop, x, y, 114, 114, on ? 0 : 0.14 * Math.sin(t + i));
      g.fillStyle = on ? '#15684c' : '#7a380d';
      g.beginPath();
      g.arc(x, y, 26, 0, Math.PI * 2);
      g.fill();
      lettering(g, String(v), x, y, 22);
    });
    lettering(g, 'Stamp   ' + s.selected.map((i) => s.board[i]).join(' × '), 200, 475, 23);
  },
} satisfies Production;
