import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: cardHit,
  cue: note('triangle', [261, 311, 392, 466], 0.19, 0.061, 1260),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#42132466', '#15030eee');
    sprite(g, f.hero, 88, 89, 163, 172, 0.035 * Math.sin(t * 4));
    lettering(g, 'THE SET LIST', 276, 53, 22, '#ffde82', 204, 'Georgia');
    lettering(g, s.goal[0] ? 'Rise by 2 twice' : 'Fall by 2 twice', 276, 104, 17, 'white', 214);
    s.board.forEach((n, i) => {
      const x = 82 + (i % 3) * 118,
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      g.fillStyle = on ? '#732142' : '#2c1314';
      g.fillRect(x - 53, y - 53, 106, 106);
      for (let k = 0; k < 5; k++) {
        g.fillStyle = '#ffd58755';
        g.fillRect(x - 48, y + k * 10 - 20, 96, 1);
      }
      sprite(g, f.prop, x, y - 21, 96, 85, -0.2);
      lettering(g, '♪ ' + n, x, y + 24, 24, on ? '#ffa4be' : '#fff1ac');
    });
    lettering(g, s.selected.map((i) => s.board[i]).join('   •   ') || 'Choose the first note', 200, 470, 22);
  },
} satisfies Production;
