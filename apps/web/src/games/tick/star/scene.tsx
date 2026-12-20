import { drawFrame, type Art, type Track } from '../../kit/materials';
import { STAR_GAMES, type Encounter, type TickGameDefinition, type TickConfigBase } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame, TickPointer } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

export const keys = '123456789qwertyu';
export function gridHit({ x, y }: TickPointer) {
  x -= 26;
  y -= 175;
  return x >= 0 && y >= 0 && x < 347 && y < 347 && x % 89 < 80 && y % 89 < 80
    ? Math.floor(y / 89) * 4 + Math.floor(x / 89)
    : null;
}
export const laneHit = ({ x, y }: TickPointer) =>
  y >= 215 && x >= 25 && x < 375 ? Math.min(2, Math.floor((x - 25) / 117)) : null;
type Ui = { pending: number | null };
export type Production = Track<Encounter> & { hit: (p: TickPointer) => number | null };
export const trigger = ({ y }: TickPointer) => (y >= 430 ? 0 : null);

export function production(id: string, art: Art, track: Production) {
  const color = '#ffdc84';
  const def = STAR_GAMES.find((d) => d.meta.id === id) as
    TickGameDefinition<TickConfigBase, Encounter> | undefined;
  if (!def) throw new Error('Unknown Star game ' + id);
  const game: TickClientGame<TickConfigBase, Encounter, Ui> = {
    def,
    cue: track.cue,
    environment: art.world.src,
    initUi: () => ({ pending: null }),
    pointerDown(s, p, u) {
      if (s.elapsedMs >= s.nextInputMs) u.pending = track.hit(p);
    },
    keyDown(s, key, u) {
      if (s.elapsedMs < s.nextInputMs) return;

      const i = keys.indexOf(key.toLowerCase());
      if (i >= 0) u.pending = i;
    },
    tick(s, u) {
      if (u.pending === null || s.elapsedMs < s.nextInputMs) return null;
      const i = u.pending;
      u.pending = null;
      return [i];
    },
    captureKeys: [' ', 'Enter'],
    hud: (s) => [
      { label: 'Cleared', value: s.cleared, tone: 'good' },
      { label: 'Mistakes', value: s.mistakes },
    ],
    onFx(f, api) {
      if (f.kind === 'good') {
        api.burst(200, 135, color, 16, 100);
        api.pop(200, 140, f.text ?? '', color, 20);
      } else if (f.kind === 'bad') api.pop(200, 140, '−10', '#ffaaa0', 22);
    },
    draw(g, s, ui, t, cfg, still, low) {
      drawFrame(art, track, 400, 540)(g, s, ui, t, cfg, still, low);
      g.fillStyle = '#091629';
      g.fillRect(18, 525, 364, 6);
      g.fillStyle = s.beatPhase > 800 ? '#ff8a7d' : '#68f4e8';
      g.fillRect(18, 525, 364 * (1 - s.beatPhase / 1000), 6);
    },
  };
  return function StarScene(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={game} />;
  };
}
