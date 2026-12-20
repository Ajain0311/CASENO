import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: cardHit,
  cue: note('triangle', [294, 440, 587, 880], 0.21, 0.113, 1600),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#44113e88', '#190427dd');
    sprite(g, f.hero, 305, 94, 182, 181);
    lettering(g, 'SUCCESSION', 111, 54, 23, '#ffde86', 204, 'Georgia');
    lettering(g, 'Pair + double', 113, 107, 18);
    s.board.forEach((v, i) => {
      const x = 82 + (i % 3) * 118,
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      g.fillStyle = on ? '#955c14' : '#390c2ecc';
      g.fillRect(x - 53, y - 53, 106, 106);
      g.strokeStyle = '#bc8845';
      g.strokeRect(x - 49, y - 49, 98, 98);
      sprite(g, f.prop, x, y - 18 + Math.sin(t * 4 + i) * 2, 74, 73);
      lettering(g, String(v), x, y + 26, 28);
    });
    lettering(g, s.selected.map((i) => s.board[i]).join('   •   ') || 'Choose three heirs', 200, 474, 21);
  },
} satisfies Production;
