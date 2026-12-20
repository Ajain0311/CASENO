import { type Production } from '../scene';
import { cardHit } from '../cardHit';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: cardHit,
  cue: note('triangle', [770, 960, 1230], 0.11, 0.068, 1700),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#71381544', '#291b0ade');
    sprite(g, f.hero, 91, 88, 189, 183, Math.sin(t * 2) * 0.02);
    lettering(g, 'MARKET ORDER', 283, 44, 18);
    lettering(g, s.count + ' baskets for ' + s.goal[0], 283, 94, 23, '#ffeb97', 206);
    lettering(g, 'One expense required', 283, 137, 15);
    for (let i = 0; i < 6; i++) {
      const x = 82 + 118 * (i % 3),
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      const rise = on ? 9 : 0;
      if (on) glow(g, x, y, 65, '#9fff8d');
      sprite(g, f.prop, x, y - rise, 110, 97, Math.sin(t * 1.8 + i) * 0.024);
      lettering(g, String(s.board[i]), x, y + 17 - rise, 32, on ? '#9dff98' : '#fff');
      lettering(g, String(i + 1), x - 44, y - 30, 12);
    }
    const sum = s.selected.reduce((n, i) => n + s.board[i]!, 0);
    lettering(g, 'Your basket   ' + sum + ' / ' + s.goal[0], 200, 466, 25);
    lettering(g, s.count - s.selected.length + ' picks remaining', 200, 500, 15, '#ffe6ac');
  },
} satisfies Production;
