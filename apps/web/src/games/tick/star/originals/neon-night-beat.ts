import { type Production } from '../scene';
import { lettering, sprite, vista, note } from '../../../kit/materials';

export default {
  hit: ({ y }) => (y >= 180 && y < 520 ? Math.floor((y - 180) / 114) : null),
  cue: note('sawtooth', [110, 220, 440], 0.065, 0.042, 1440),
  paint(f, s) {
    const { g, time: t } = f;
    vista(f, '#030822aa', '#070022ee', 1.62, 1.4);
    lettering(g, 'NIGHT EXPRESS', 200, 52, 25, '#75ffff');
    lettering(g, 'Tap the track as the pulse hits the wheel', 200, 108, 16);
    const y = 231 + 113 * s.goal[0]!;
    for (let i = 0; i < 3; i++) {
      const cy = 231 + i * 113;
      g.fillStyle = '#0b0b2acc';
      g.fillRect(0, cy - 51, 400, 104);
      g.fillStyle = '#1caccf';
      g.fillRect(0, cy + 38, 400, 3);
      for (let k = 0; k < 9; k++) g.fillRect(k * 56 - ((t * 160) % 56), cy + 43, 31, 3);
    }
    g.fillStyle = '#41f6ff44';
    g.fillRect(128 - s.tolerance * 0.36, y - 51, 0.72 * s.tolerance, 103);
    sprite(g, f.hero, 87, y - 10, 145, 141);
    sprite(g, f.prop, 362 - 0.36 * s.beatPhase, y + 13, 55, 55, t * 3);
  },
} satisfies Production;
