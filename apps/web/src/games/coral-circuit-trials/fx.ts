import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playCoralCircuitSound } from './audio';

export function handleCoralCircuitPhaserFx(
  scene: Phaser.Scene,
  fx: TickFx,
  volume: number,
  reducedMotion: boolean,
): void {
  playCoralCircuitSound(fx.kind, volume);
  const x = fx.x ?? 480;
  const y = fx.y ?? 280;

  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'power')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 190 : 120, fx.kind === 'bad' ? 0.013 : 0.008);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const wave = scene.add.circle(x, y, 24, 0x22d3ee, 0.26).setStrokeStyle(4, 0xfde047, 0.95).setDepth(32);
    scene.tweens.add({ targets: wave, radius: 190, alpha: 0, duration: 320, onComplete: () => wave.destroy() });
  }
  if (fx.text) {
    const color = fx.kind === 'bad' ? '#fecaca' : fx.kind === 'power' ? '#fde047' : fx.kind === 'clear' ? '#a5f3fc' : '#ffffff';
    const txt = scene.add.text(x, y - 18, fx.text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold', color, stroke: '#090d16', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(45);
    scene.tweens.add({ targets: txt, y: y - 48, alpha: 0, duration: 480, onComplete: () => txt.destroy() });
  }
}
