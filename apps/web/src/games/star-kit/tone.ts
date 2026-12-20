import { audioEngine } from '../audio/AudioEngine';

export function playTone(
  freq: number,
  dur: number,
  type: OscillatorType,
  volume: number,
  delay = 0,
): void {
  if (volume <= 0) return;
  const ctx = audioEngine.ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freq), now);
  gain.gain.setValueAtTime(Math.min(0.4, Math.max(0.001, volume)), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.03, dur));
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + Math.max(0.04, dur) + 0.01);
}
