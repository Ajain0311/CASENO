import { cardHit } from '../cardHit';
import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';
import { glow } from '../../../kit/stage';
export default {
  hit: cardHit,
  cue: note('triangle', [349, 440, 523, 698], 0.162, 0.055, 2500),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#1c042666', '#17051fee');
    sprite(g, f.hero, 104, 92, 191, 178);
    lettering(g, 'SLEIGHT', 289, 51, 26, '#ffe89c', 172, 'Georgia');
    lettering(g, 'Bridge a gap of 2 with ★', 289, 98, 18);
    s.board.forEach((v, i) => {
      const x = 82 + (i % 3) * 118,
        on = s.selected.includes(i),
        y = 244 + Math.floor(i / 3) * 118;
      if (on) glow(g, x, y, 75, '#9e52ff');
      sprite(g, f.prop, x, y, 122, 120, on ? 0 : 0.047 * Math.sin(i + t * 3));
      g.fillStyle = '#1b0a2fee';
      g.beginPath();
      g.arc(x, y, 24, 0, Math.PI * 2);
      g.fill();
      lettering(g, v ? String(v) : '★', x, y, 28, on ? '#d396ff' : '#fff5cb');
    });
    lettering(g, s.selected.map((i) => s.board[i]).join('   /   ') || 'Reveal your hand', 200, 476, 21);
  },
} satisfies Production;
