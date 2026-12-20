import type * as Phaser from 'phaser';
import type { TickFx } from '@caseno/shared/gaming';
import { playColorOrbitSound } from './audio';

export function handleColorOrbitPhaserFx(scene: Phaser.Scene, fx: TickFx, volume: number, reducedMotion: boolean): void {
  playColorOrbitSound(fx.kind, volume);
  const x = fx.x ?? 480, y = fx.y ?? 280;
  if (!reducedMotion && (fx.kind === 'bad' || fx.kind === 'power')) {
    scene.cameras.main.shake(fx.kind === 'bad' ? 180 : 90, fx.kind === 'bad' ? 0.012 : 0.005);
  }
  if (!reducedMotion && fx.kind === 'power') {
    const wave = scene.add.circle(x, y, 22, 0x38bdf8, 0.2).setStrokeStyle(4, 0xfef08a, 0.9).setDepth(32);
    scene.tweens.add({ targets: wave, radius: 165, alpha: 0, duration: 280, onComplete: () => wave.destroy() });
  }
  if (fx.text) {
    const color = fx.kind === 'bad' ? '#fecaca' : fx.kind === 'power' ? '#fef08a' : '#a5f3fc';
    const txt = scene.add.text(x, y - 16, fx.text, { fontFamily: 'system-ui, sans-serif', fontSize: '14px', fontStyle: 'bold', color, stroke: '#090d16', strokeThickness: 4 }).setOrigin(0.5).setDepth(45);
    scene.tweens.add({ targets: txt, y: y - 46, alpha: 0, duration: 480, onComplete: () => txt.destroy() });
  }
}
