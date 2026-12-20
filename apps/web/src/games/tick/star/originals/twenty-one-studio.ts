import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: cardHit,
  cue: note('triangle', [523, 659, 784, 1046], 0.097, 0.09, 2400),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#1a225288', '#0c062ddd');
    sprite(g, f.hero, 304, 88, 172, 172);
    lettering(g, 'STUDIO TOTAL', 113, 45, 21);
    lettering(g, String(s.goal[0]), 112, 97, 45, '#ffde68');
    lettering(g, '3 cards · A = 1 or 11', 112, 147, 16);
    s.board.forEach((n, i) => {
      const x = 82 + (i % 3) * 118,
        y = 244 + 118 * Math.floor(i / 3),
        on = s.selected.includes(i);
      if (on) glow(g, x, y, 73, '#fcdb3a');
      sprite(g, f.prop, x, y, 123, 113, 0.035 * Math.sin(t * 3 + i));
      g.fillStyle = '#031b3fcc';
      g.fillRect(x - 24, y - 23, 48, 46);
      lettering(g, on ? '✓' : n === 1 ? 'A' : String(n), x, y, 30);
    });
    const sum = s.selected.reduce((v, i) => v + s.board[i]!, 0);
    lettering(g, 'YOUR TOTAL    ' + sum, 200, 477, 24, '#ffe792');
  },
} satisfies Production;
