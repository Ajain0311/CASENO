import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: cardHit,
  cue: note('triangle', [300, 600, 450], 0.094, 0.082, 760),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#421a1299', '#0f0b0ddd');
    sprite(g, f.hero, 100, 90, 182, 177);
    lettering(g, 'ON AIR', 289, 42, 24, '#ff7767');
    lettering(g, 'LONG − SHORT', 290, 88, 18);
    lettering(g, s.goal[0] + ' s gap', 289, 131, 26);
    s.board.forEach((n, i) => {
      const x = 82 + 118 * (i % 3),
        y = 244 + 118 * Math.floor(i / 3);
      const on = s.selected.includes(i);
      g.fillStyle = on ? '#872920' : '#211c19';
      g.fillRect(x - 53, y - 53, 106, 106);
      sprite(g, f.prop, x, y - 13, 76, 76);
      lettering(g, n + ' s', x, y + 35, 21);
    });
    for (let i = 0; i < 31; i++) {
      g.fillStyle = i < 24 ? '#9ff488' : '#ff693e';
      g.fillRect(32 + 11 * i, 472, 7, -20 - 13 * Math.sin(i + t * 4));
    }
    const sum = s.selected.reduce((v, i) => v + s.board[i]!, 0);
    lettering(
      g,
      s.selected.length ? 'Find ' + (sum - s.goal[0]!) + ' seconds' : 'Pick the longer speech first',
      200,
      505,
      19,
    );
  },
} satisfies Production;
