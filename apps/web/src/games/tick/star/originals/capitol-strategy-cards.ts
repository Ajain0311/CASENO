import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: cardHit,
  cue: note('triangle', [261, 349, 523], 0.26, 0.093, 730),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#32190733', '#231323dd');
    sprite(g, f.hero, 302, 86, 167, 163);
    lettering(g, 'COALITION', 115, 47, 23, '#ffdf9a', 205, 'Georgia');
    lettering(g, 'One per column', 115, 91, 16);
    lettering(g, 'Target ' + s.goal[0] + ' votes', 115, 127, 19);
    s.board.forEach((v, i) => {
      const x = 82 + 118 * (i % 3),
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      if (on) glow(g, x, y, 74, '#fcce49');
      sprite(g, f.prop, x, y - 7, 112, 111, on ? 0.24 : 0.04 * Math.sin(t * 3 + i));
      g.fillStyle = '#4d120c';
      g.beginPath();
      g.arc(x, y - 8, 19, 0, 2 * Math.PI);
      g.fill();
      lettering(g, String(v), x, y - 8, 23);
      lettering(g, on ? 'PLEDGED' : 'BLOC ' + (i + 1), x, y + 41, 13);
    });
    lettering(g, 'Votes   ' + s.selected.reduce((v, i) => v + s.board[i]!, 0) + ' / ' + s.goal[0], 200, 477, 24);
  },
} satisfies Production;
