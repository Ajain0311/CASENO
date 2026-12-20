import { type Art, note, sprite, vista } from '../../kit/materials';

import { MAHJONG_LAYOUT, MAHJONG_TILES, type MahjongTilesConfig, type MahjongTilesSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';
import { banner, button, clamp01, easeOutCubic, hit, type Btn } from './board-kit';

const W = 480;
const H = 680;
const TW = 54;
const TH = 70;
const LIFT = 6;
const SIDE = 5;
const X0 = (W - TW * 8) / 2 + 8;
const Y0 = 118;
const BTN_HINT: Btn = { x: 40, y: 606, w: 190, h: 50 };
const BTN_SHUFFLE: Btn = { x: 250, y: 606, w: 190, h: 50 };
const ORDER = MAHJONG_LAYOUT.map((_, i) => i).sort((a, b) => {
  const A = MAHJONG_LAYOUT[a]!;
  const B = MAHJONG_LAYOUT[b]!;
  return A.z - B.z || A.r - B.r || A.c - B.c;
});

interface Ghost {
  i: number;
  face: number;
  at: number;
}

interface Ui {
  sel: number;
  shake: { i: number; at: number } | null;
  ghosts: Ghost[];
  seenPairs: number;
  faceCopy: number[];
  dealKey: number;
  dealAt: number;
  phaseAt: number;
  lastPhase: string;
}

const tileXY = (i: number) => {
  const s = MAHJONG_LAYOUT[i]!;
  return { x: X0 + s.c * TW - s.z * LIFT, y: Y0 + s.r * TH - s.z * LIFT };
};

// ---------- original tile faces ----------
const faceCache = new Map<number, HTMLCanvasElement>();
const DOT_COLORS = ['#dc2626', '#2563eb', '#059669'];
const DOT_POS: [number, number][][] = [
  [[0.5, 0.5]],
  [
    [0.5, 0.3],
    [0.5, 0.7],
  ],
  [
    [0.3, 0.25],
    [0.5, 0.5],
    [0.7, 0.75],
  ],
  [
    [0.32, 0.3],
    [0.68, 0.3],
    [0.32, 0.7],
    [0.68, 0.7],
  ],
  [
    [0.3, 0.26],
    [0.7, 0.26],
    [0.5, 0.5],
    [0.3, 0.74],
    [0.7, 0.74],
  ],
  [
    [0.32, 0.24],
    [0.68, 0.24],
    [0.32, 0.5],
    [0.68, 0.5],
    [0.32, 0.76],
    [0.68, 0.76],
  ],
];

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, points: number, inner: number): void {
  g.beginPath();
  for (let k = 0; k < points * 2; k += 1) {
    const rr = k % 2 === 0 ? r : r * inner;
    const a = (k * Math.PI) / points - Math.PI / 2;
    if (k === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}

function paintFace(g: CanvasRenderingContext2D, kind: number, w: number, h: number): void {
  if (kind < 6) {
    const n = kind + 1;
    DOT_POS[kind]!.forEach(([px, py], k) => {
      const col = DOT_COLORS[(k + kind) % 3]!;
      g.beginPath();
      g.arc(px * w, py * h, n <= 2 ? 9 : 7, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
      g.beginPath();
      g.arc(px * w, py * h, n <= 2 ? 4.5 : 3.2, 0, Math.PI * 2);
      g.fillStyle = '#fef3c7';
      g.fill();
    });
  } else if (kind < 12) {
    const n = kind - 5;
    const cols = n <= 3 ? n : Math.ceil(n / 2);
    const rows = n <= 3 ? 1 : 2;
    let k = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols && k < n; c += 1, k += 1) {
        const bx = w * ((c + 1) / (cols + 1)) - 4;
        const by = rows === 1 ? h * 0.2 : h * (0.12 + r * 0.42);
        const bh = rows === 1 ? h * 0.6 : h * 0.34;
        const grd = g.createLinearGradient(bx, 0, bx + 8, 0);
        grd.addColorStop(0, '#15803d');
        grd.addColorStop(0.5, '#4ade80');
        grd.addColorStop(1, '#166534');
        g.fillStyle = grd;
        g.beginPath();
        g.roundRect(bx, by, 8, bh, 3);
        g.fill();
        g.fillStyle = '#14532d';
        g.fillRect(bx, by + bh / 2 - 1, 8, 2);
      }
    }
  } else {
    const cx = w / 2;
    const cy = h / 2;
    switch (kind) {
      case 12: // sun
        g.fillStyle = '#f59e0b';
        star(g, cx, cy, 17, 12, 0.72);
        g.fill();
        g.beginPath();
        g.arc(cx, cy, 10, 0, Math.PI * 2);
        g.fillStyle = '#fbbf24';
        g.fill();
        break;
      case 13: // moon
        g.beginPath();
        g.arc(cx, cy, 15, 0, Math.PI * 2);
        g.fillStyle = '#6366f1';
        g.fill();
        g.beginPath();
        g.arc(cx + 7, cy - 5, 13, 0, Math.PI * 2);
        g.fillStyle = '#fbf6e9';
        g.fill();
        break;
      case 14: // leaf
        g.beginPath();
        g.moveTo(cx, cy - 18);
        g.quadraticCurveTo(cx + 17, cy, cx, cy + 18);
        g.quadraticCurveTo(cx - 17, cy, cx, cy - 18);
        g.fillStyle = '#16a34a';
        g.fill();
        g.strokeStyle = '#dcfce7';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(cx, cy - 14);
        g.lineTo(cx, cy + 16);
        g.stroke();
        break;
      case 15: // wave
        g.strokeStyle = '#0284c7';
        g.lineWidth = 4;
        g.lineCap = 'round';
        for (let k = 0; k < 3; k += 1) {
          const yy = cy - 10 + k * 10;
          g.beginPath();
          g.moveTo(cx - 16, yy);
          g.quadraticCurveTo(cx - 8, yy - 7, cx, yy);
          g.quadraticCurveTo(cx + 8, yy + 7, cx + 16, yy);
          g.stroke();
        }
        break;
      case 16: // flame
        g.beginPath();
        g.moveTo(cx, cy - 19);
        g.bezierCurveTo(cx + 16, cy - 4, cx + 12, cy + 17, cx, cy + 17);
        g.bezierCurveTo(cx - 12, cy + 17, cx - 16, cy - 2, cx, cy - 19);
        g.fillStyle = '#ea580c';
        g.fill();
        g.beginPath();
        g.moveTo(cx, cy - 4);
        g.bezierCurveTo(cx + 7, cy + 4, cx + 5, cy + 13, cx, cy + 13);
        g.bezierCurveTo(cx - 5, cy + 13, cx - 7, cy + 4, cx, cy - 4);
        g.fillStyle = '#fde047';
        g.fill();
        break;
      default: // gem
        g.beginPath();
        g.moveTo(cx, cy - 17);
        g.lineTo(cx + 14, cy - 4);
        g.lineTo(cx, cy + 18);
        g.lineTo(cx - 14, cy - 4);
        g.closePath();
        g.fillStyle = '#db2777';
        g.fill();
        g.beginPath();
        g.moveTo(cx - 14, cy - 4);
        g.lineTo(cx + 14, cy - 4);
        g.moveTo(cx, cy - 17);
        g.lineTo(cx, cy + 18);
        g.strokeStyle = 'rgba(255,255,255,0.6)';
        g.lineWidth = 1.2;
        g.stroke();
    }
  }
}

function faceImage(kind: number): HTMLCanvasElement {
  let c = faceCache.get(kind);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = TW * 2;
  c.height = TH * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const grd = g.createLinearGradient(0, 0, TW, TH);
  grd.addColorStop(0, '#fffef7');
  grd.addColorStop(0.55, '#f9f2e1');
  grd.addColorStop(1, '#e8dcc0');
  g.beginPath();
  g.roundRect(1, 1, TW - 2, TH - 2, 7);
  g.fillStyle = grd;
  g.fill();
  g.strokeStyle = 'rgba(120,90,40,0.42)';
  g.lineWidth = 1;
  g.stroke();
  // Carved inner ivory bezel & corner pips.
  g.strokeStyle = 'rgba(158,122,68,0.22)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.roundRect(4.5, 4.5, TW - 9, TH - 9, 4.5);
  g.stroke();
  // Top-left ceramic specular highlight.
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(7, 3);
  g.lineTo(TW - 10, 3);
  g.stroke();
  g.save();
  g.translate(3, 4);
  paintFace(g, kind, TW - 6, TH - 8);
  g.restore();
  faceCache.set(kind, c);
  return c;
}

function drawTile(g: CanvasRenderingContext2D, x: number, y: number, kind: number, opts: { dim?: boolean; glow?: string; scale?: number; alpha?: number } = {}): void {
  const { dim = false, glow, scale = 1, alpha = 1 } = opts;
  g.save();
  g.globalAlpha = alpha;
  if (scale !== 1) {
    g.translate(x + TW / 2, y + TH / 2);
    g.scale(scale, scale);
    g.translate(-(x + TW / 2), -(y + TH / 2));
  }

  rrect(g,x+SIDE+1,y+SIDE+2,TW,TH,5,'#08151499');
  for(let i=SIDE;i>0;i--){
    const jade=i===2?'#e7b350':i>2?'#076655':'#71d4ae';
    rrect(g,x+i,y+i,TW-1,TH-1,6,jade);
  }
  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = 16;
  }
  g.drawImage(faceImage(kind), x, y, TW, TH);
  g.shadowBlur = 0;
  if (dim) rrect(g, x + 1, y + 1, TW - 2, TH - 2, 7, 'rgba(18,12,8,0.32)');
  if (glow) rrect(g, x + 1, y + 1, TW - 2, TH - 2, 7, undefined, glow, 3);
  g.restore();
}

function tileAt(sim: MahjongTilesSim, px: number, py: number): number {
  for (let k = ORDER.length - 1; k >= 0; k -= 1) {
    const i = ORDER[k]!;
    if (sim.faces[i]! < 0) continue;
    const { x, y } = tileXY(i);
    if (px >= x && px <= x + TW && py >= y && py <= y + TH) return i;
  }
  return -1;
}

export function create(art:Art){
  const client: TickClientGame<MahjongTilesConfig, MahjongTilesSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle',[735,980,1470],.081,.044,5200),
    def: MAHJONG_TILES,
    backdrop: '#1c0f0a',
    initUi: () => ({ sel: -1, shake: null, ghosts: [], seenPairs: 0, faceCopy: [], dealKey: -1, dealAt: 0, phaseAt: 0, lastPhase: 'play' }),
    pointerDown: (sim, p, ui) => {
      if (sim.phase !== 'play') return null;
      if (hit(BTN_HINT, p.x, p.y)) return sim.hintPair ? null : [2];
      if (hit(BTN_SHUFFLE, p.x, p.y)) {
        ui.sel = -1;
        return [3];
      }
      const i = tileAt(sim, p.x, p.y);
      if (i < 0) {
        ui.sel = -1;
        return null;
      }
      if (!sim.isFree(i)) {
        ui.shake = { i, at: performance.now() };
        return null;
      }
      if (ui.sel === i) {
        ui.sel = -1;
        return null;
      }
      if (ui.sel >= 0 && sim.isFree(ui.sel) && sim.faces[ui.sel] === sim.faces[i]) {
        const a = ui.sel;
        ui.sel = -1;
        return [1, a, i];
      }
      ui.sel = i;
      return null;
    },
    keyDown: (sim, key, ui) => {
      if (sim.phase !== 'play') return null;
      if (key === 'h' || key === 'H') return sim.hintPair ? null : [2];
      if (key === 's' || key === 'S') {
        ui.sel = -1;
        return [3];
      }
      if (key === 'Escape') ui.sel = -1;
      return null;
    },
    hud: (sim) => [
      { label: 'Tiles', value: sim.remaining(), tone: 'accent' },
      { label: 'Pairs', value: sim.pairs },
      { label: 'Cleared', value: sim.boardsCleared, tone: 'good' },
    ],
    onFx: (fx, api, sim) => {
      if (fx.kind === 'match') {
        const a = tileXY(fx.x ?? 0);
        const b = tileXY(fx.y ?? 0);
        const midX = (a.x + b.x) / 2 + TW / 2;
        api.gameSfx?.('tileMatch', { pan: (midX / W) * 2 - 1, step: Math.min(8, sim.streak) });
        api.burst(a.x + TW / 2, a.y + TH / 2, '#fde68a', 10, 140);
        api.burst(b.x + TW / 2, b.y + TH / 2, '#fde68a', 10, 140);
        api.pop(midX, Math.min(a.y, b.y) - 4, `+${fx.v}`, sim.streak > 0 ? '#fbbf24' : '#fef3c7', sim.streak > 0 ? 20 : 16);
      } else if (fx.kind === 'hint') {
        api.gameSfx?.('tileClick');
        api.pop(BTN_HINT.x + BTN_HINT.w / 2, BTN_HINT.y - 10, `-${fx.v}`, '#fca5a5', 16);
      } else if (fx.kind === 'shuffle' || fx.kind === 'autoshuffle') {
        api.gameSfx?.('tileClick', { pitchShift: 0.85 });
        api.pop(W / 2, 96, fx.kind === 'autoshuffle' ? `No pairs left · shuffled -${fx.v}` : `Shuffled -${fx.v}`, '#fca5a5', 16);
      } else if (fx.kind === 'cleared') {
        api.gameSfx?.('boardClear');
        api.burst(W / 2, 320, '#fbbf24', 40, 280);
      } else if (fx.kind === 'blocked') api.gameSfx?.('tileBlocked');
      else if (fx.kind === 'board') api.gameSfx?.('boardClear', { pitchShift: 1.05 });
    },
    draw: (g, sim, ui, now, cfg, still, low) => {
      const seconds=still?0:sim.elapsedMs/1000;
      vista({...art,g,time:seconds,width:client.def.meta.width,height:client.def.meta.height,low,still},'#481a1366','#140807aa');
      sprite(g,art.hero,286,36,78,72);
      sprite(g,art.prop,225,27,46,48,.12*Math.sin(seconds*2));

      // Lacquered table mat beneath the pyramid.
      rrect(g, 16, 86, W - 32, 504, 16, 'rgba(20, 10, 6, 0.55)', 'rgba(217, 155, 82, 0.25)', 1.5);
      rrect(g, 22, 92, W - 44, 492, 12, 'rgba(13, 46, 38, 0.42)', 'rgba(16, 185, 129, 0.16)', 1);
      label(g, 'MAHJONG TILES', 20, 30, 24, '#fed7aa', 'left', 900);
      label(g, `Pyramid ${sim.boardIndex + 1} · ${sim.remaining()} tiles left · ${sim.availablePairs().length} open pairs`, 20, 56, 13, '#fdba74', 'left', 600);
      if (sim.streak > 0 && sim.phase === 'play') label(g, `Streak x${sim.streak + 1}`, W - 20, 30, 16, '#fbbf24', 'right', 900);

      if (ui.dealKey !== sim.dealVersion) {
        ui.dealKey = sim.dealVersion;
        ui.dealAt = now;
        ui.sel = -1;
        ui.faceCopy = [...sim.faces];
        ui.seenPairs = sim.pairs;
      }
      if (ui.seenPairs !== sim.pairs && sim.lastPair) {
        ui.seenPairs = sim.pairs;
        for (const i of sim.lastPair) ui.ghosts.push({ i, face: ui.faceCopy[i] ?? 0, at: now });
      }
      ui.faceCopy = [...sim.faces];
      if (ui.sel >= 0 && sim.faces[ui.sel]! < 0) ui.sel = -1;
      if (ui.lastPhase !== sim.phase) {
        ui.lastPhase = sim.phase;
        ui.phaseAt = now;
      }

      const pulse = 0.5 + 0.5 * Math.sin(now / 160);
      const hint = sim.hintPair;
      const shake = ui.shake && performance.now() - ui.shake.at < 280 ? ui.shake : null;
      ORDER.forEach((i, k) => {
        const f = sim.faces[i]!;
        if (f < 0) return;
        const { x, y } = tileXY(i);
        const t = clamp01((now - ui.dealAt - k * 6) / 260);
        if (t <= 0) return;
        const free = sim.isFree(i);
        const sel = i === ui.sel;
        const glow = sel ? '#fbbf24' : hint && (hint[0] === i || hint[1] === i) ? `rgba(56,189,248,${0.5 + 0.5 * pulse})` : undefined;
        const jig = shake && shake.i === i ? Math.sin(now / 18) * 3 : 0;
        drawTile(g, x + jig, y - (sel ? 5 : 0), f, { dim: !free, glow, scale: (sel ? 1.04 : 1) * (0.6 + 0.4 * easeOutCubic(t)), alpha: t });
      });
      // matched tiles float away with sparkle particles
      ui.ghosts = ui.ghosts.filter((gh) => now - gh.at < 420);
      for (const gh of ui.ghosts) {
        const t = (now - gh.at) / 420;
        const { x, y } = tileXY(gh.i);
        drawTile(g, x, y - t * 30, gh.face, { alpha: 1 - t, scale: 1 + t * 0.15, glow: '#fde68a' });
        g.save();
        g.globalAlpha = 1 - t;
        g.fillStyle = '#fde68a';
        for (let s = 0; s < 4; s += 1) {
          const ang = s * (Math.PI / 2) + t * 3;
          const dist = 16 + t * 26;
          g.beginPath();
          g.arc(x + TW / 2 + Math.cos(ang) * dist, y + TH / 2 - t * 30 + Math.sin(ang) * dist, 2.5 * (1 - t * 0.5), 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      const since = now - ui.phaseAt;
      if (sim.phase === 'cleared' && since > 250) banner(g, W / 2, 320, 'PYRAMID CLEARED!', `+${sim.lastGain} bonus · next pyramid…`, '#fbbf24', clamp01((since - 250) / 250), 340);
      if (sim.phase === 'blocked' && since > 150) banner(g, W / 2, 320, 'NO WAY THROUGH', 'tiles stacked · new pyramid…', '#fca5a5', clamp01((since - 150) / 250), 340);

      const pen = sim.hintPair ? 'shown' : `-${cfg.hintPenalty}`;
      button(g, BTN_HINT, `✨ Hint (${pen})`, '#38bdf8', { disabled: sim.phase !== 'play' || !!sim.hintPair, size: 15 });
      button(g, BTN_SHUFFLE, `⇄ Shuffle (-${cfg.shufflePenalty})`, '#fb923c', { disabled: sim.phase !== 'play', size: 15 });
      label(g, 'Free tile = nothing on top and an open left or right side', W / 2, 670, 11, 'rgba(254,215,170,0.7)', 'center', 600);
    },
  };

  return function MahjongTilesGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  }
}
