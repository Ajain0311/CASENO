import type * as Phaser from 'phaser';

function tex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const ctx = t.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  t.refresh();
}

export function registerNovaTextures(scene: Phaser.Scene): void {
  // Player ship (faces right)
  tex(scene, 'nova-ship', 64, 40, (c) => {
    c.fillStyle = '#f97316';
    c.beginPath();
    c.moveTo(4, 20); c.lineTo(20, 12); c.lineTo(10, 4); c.lineTo(26, 10); c.lineTo(26, 30); c.lineTo(10, 36); c.lineTo(20, 28); c.closePath();
    c.fill();
    const g = c.createLinearGradient(14, 0, 62, 0);
    g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#e0f2fe');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(14, 12); c.lineTo(46, 15); c.lineTo(62, 20); c.lineTo(46, 25); c.lineTo(14, 28); c.closePath();
    c.fill();
    c.fillStyle = '#0c4a6e';
    c.beginPath(); c.ellipse(40, 20, 8, 4, 0, 0, Math.PI * 2); c.fill();
  });
  // Scout (faces left)
  tex(scene, 'nova-scout', 40, 32, (c) => {
    c.fillStyle = '#a78bfa';
    c.beginPath(); c.moveTo(2, 16); c.lineTo(28, 4); c.lineTo(38, 10); c.lineTo(30, 16); c.lineTo(38, 22); c.lineTo(28, 28); c.closePath(); c.fill();
    c.fillStyle = '#fef08a'; c.beginPath(); c.arc(14, 16, 4, 0, Math.PI * 2); c.fill();
  });
  tex(scene, 'nova-fighter', 52, 44, (c) => {
    c.fillStyle = '#ef4444';
    c.beginPath(); c.moveTo(2, 22); c.lineTo(22, 6); c.lineTo(48, 2); c.lineTo(38, 22); c.lineTo(48, 42); c.lineTo(22, 38); c.closePath(); c.fill();
    c.fillStyle = '#fecaca'; c.beginPath(); c.ellipse(18, 22, 7, 5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7f1d1d'; c.fillRect(30, 18, 14, 8);
  });
  tex(scene, 'nova-bomber', 76, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 76, 0);
    g.addColorStop(0, '#fb923c'); g.addColorStop(1, '#9a3412');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(38, 32, 34, 24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#431407';
    c.fillRect(46, 8, 20, 8); c.fillRect(46, 48, 20, 8);
    c.fillStyle = '#fde047'; c.beginPath(); c.arc(16, 32, 7, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#fed7aa'; c.lineWidth = 2; c.beginPath(); c.ellipse(38, 32, 34, 24, 0, 0, Math.PI * 2); c.stroke();
  });
  tex(scene, 'nova-asteroid', 72, 72, (c) => {
    c.fillStyle = '#78716c';
    c.beginPath();
    const pts = [[36, 4], [58, 12], [68, 34], [60, 58], [38, 68], [14, 60], [4, 36], [14, 14]];
    pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x!, y!) : c.lineTo(x!, y!)));
    c.closePath(); c.fill();
    c.fillStyle = '#57534e';
    c.beginPath(); c.arc(26, 28, 9, 0, Math.PI * 2); c.arc(46, 44, 7, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#a8a29e'; c.lineWidth = 2; c.stroke();
  });
  tex(scene, 'nova-boss', 150, 130, (c) => {
    const g = c.createRadialGradient(70, 50, 10, 75, 65, 70);
    g.addColorStop(0, '#e879f9'); g.addColorStop(0.6, '#7e22ce'); g.addColorStop(1, '#3b0764');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(78, 65, 66, 52, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e1b4b';
    c.beginPath(); c.moveTo(20, 65); c.lineTo(2, 30); c.lineTo(34, 44); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(20, 65); c.lineTo(2, 100); c.lineTo(34, 86); c.closePath(); c.fill();
    c.fillStyle = '#facc15';
    c.beginPath(); c.arc(40, 52, 9, 0, Math.PI * 2); c.arc(40, 78, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0f172a';
    c.beginPath(); c.arc(38, 52, 4, 0, Math.PI * 2); c.arc(38, 78, 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#f0abfc'; c.lineWidth = 3; c.beginPath(); c.ellipse(78, 65, 66, 52, 0, 0, Math.PI * 2); c.stroke();
  });
  tex(scene, 'nova-bullet', 22, 8, (c) => {
    const g = c.createLinearGradient(0, 0, 22, 0);
    g.addColorStop(0, 'rgba(56,189,248,0)'); g.addColorStop(1, '#e0f2fe');
    c.fillStyle = g; c.beginPath(); c.roundRect(0, 1, 22, 6, 3); c.fill();
  });
  tex(scene, 'nova-enemy-bullet', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 1, 8, 8, 8);
    g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#f43f5e'); g.addColorStop(1, 'rgba(244,63,94,0)');
    c.fillStyle = g; c.beginPath(); c.arc(8, 8, 8, 0, Math.PI * 2); c.fill();
  });
  const pu = (key: string, color: string, glyph: string) =>
    tex(scene, key, 36, 36, (c) => {
      c.fillStyle = color; c.beginPath(); c.arc(18, 18, 15, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke();
      c.fillStyle = '#fff'; c.font = 'bold 18px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(glyph, 18, 19);
    });
  pu('nova-pu-power', '#f97316', 'P');
  pu('nova-pu-shield', '#0ea5e9', 'S');
  pu('nova-pu-bomb', '#a855f7', 'B');
  tex(scene, 'nova-spark', 12, 12, (c) => {
    const g = c.createRadialGradient(6, 6, 0, 6, 6, 6);
    g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(251,191,36,0)');
    c.fillStyle = g; c.beginPath(); c.arc(6, 6, 6, 0, Math.PI * 2); c.fill();
  });
}
