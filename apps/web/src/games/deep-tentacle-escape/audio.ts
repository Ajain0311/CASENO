import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'deep-tentacle-escape';

const INK_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 90,
  noise: [{ dur: 0.14, filterFreq: 540, filterType: 'lowpass', gain: 0.18 }],
  tones: [{ f0: 240, f1: 95, dur: 0.15, type: 'sine', gain: 0.14 }],
};

export function playTentacleSound(
  kind: 'ink' | 'razor' | 'bubble' | 'power' | 'repel' | 'clear' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'ink') playRecipe(ID, INK_RECIPE, volume);
  else if (kind === 'razor') playSound('game.combo', volume);
  else if (kind === 'bubble') playSound('game.pickup', volume * 0.8);
  else if (kind === 'power') playSound('game.levelUp', volume);
  else if (kind === 'repel') playSound('game.bounce', volume);
  else if (kind === 'clear') playSound('game.tileMove', volume * 0.55);
  else playSound('game.incorrect', volume);
}
