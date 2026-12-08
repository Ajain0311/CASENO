/**
 * Lightweight zero-dependency Web Audio synthesizer for free-play sound effects.
 * Respects browser autoplay restrictions (initializes only on user interaction)
 * and honors Player mute preferences cleanly.
 */
let audioCtx: AudioContext | null = null;

function getContext(muted: boolean): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  muted: boolean,
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.06,
): void {
  const ctx = getContext(muted);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
  } catch {
    // Gracefully ignore restricted audio environments
  }
}

export const gameSounds = {
  click(muted: boolean) {
    playTone(muted, 520, 0.05, 'triangle', 0.04);
  },
  score(muted: boolean) {
    playTone(muted, 660, 0.08, 'sine', 0.05);
  },
  match(muted: boolean) {
    playTone(muted, 740, 0.07, 'sine', 0.05);
    setTimeout(() => playTone(muted, 920, 0.1, 'sine', 0.05), 55);
  },
  win(muted: boolean) {
    playTone(muted, 523.25, 0.1, 'triangle', 0.06);
    setTimeout(() => playTone(muted, 659.25, 0.1, 'triangle', 0.06), 90);
    setTimeout(() => playTone(muted, 783.99, 0.16, 'triangle', 0.07), 180);
  },
  gameOver(muted: boolean) {
    playTone(muted, 320, 0.14, 'sawtooth', 0.045);
    setTimeout(() => playTone(muted, 220, 0.2, 'sawtooth', 0.045), 110);
  },
};
