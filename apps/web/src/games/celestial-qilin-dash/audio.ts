import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'celestial-qilin-dash';
const BELL_FREQS = [523.25, 659.25, 783.99];

const HARMONY_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 120,
  tones: [
    { f0: 523.25, dur: 0.14, type: 'sine', gain: 0.14, attack: 0.005 },
    { f0: 659.25, dur: 0.16, type: 'sine', delay: 0.06, gain: 0.14, attack: 0.005 },
    { f0: 783.99, dur: 0.22, type: 'triangle', delay: 0.12, gain: 0.14, attack: 0.005 },
    { f0: 1046.5, dur: 0.26, type: 'sine', delay: 0.18, gain: 0.12, attack: 0.005 },
  ],
};

export function playQilinSound(
  kind: 'vault' | 'bell' | 'chime' | 'ribbon' | 'power' | 'save' | 'clear' | 'bad',
  volume: number,
  bellStep = 1,
): void {
  if (volume <= 0) return;
  if (kind === 'vault') playSound('game.jump', volume);
  else if (kind === 'bell') {
    const f0 = BELL_FREQS[(bellStep - 1) % 3] ?? 523.25;
    playRecipe(
      ID,
      { channel: 'sfx', cooldownMs: 60, tones: [{ f0, dur: 0.22, type: 'sine', gain: 0.16, attack: 0.004 }] },
      volume,
    );
  } else if (kind === 'chime') playRecipe(ID, HARMONY_RECIPE, volume);
  else if (kind === 'ribbon' || kind === 'power') playSound('game.levelUp', volume);
  else if (kind === 'save') playSound('game.bounce', volume);
  else if (kind === 'clear') playSound('game.tileMove', volume * 0.55);
  else playSound('game.incorrect', volume);
}
