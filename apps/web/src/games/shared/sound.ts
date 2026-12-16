import { playSound } from '../audio/SoundLibrary';

/**
 * Centralized sound helper for legacy/shared games.
 */
export const gameSounds = {
  click(muted: boolean) {
    if (!muted) playSound('ui.tap');
  },
  score(muted: boolean) {
    if (!muted) playSound('game.pickup');
  },
  match(muted: boolean) {
    if (!muted) playSound('game.match');
  },
  win(muted: boolean) {
    if (!muted) playSound('result.victory');
  },
  gameOver(muted: boolean) {
    if (!muted) playSound('result.unsuccessful');
  },
};
