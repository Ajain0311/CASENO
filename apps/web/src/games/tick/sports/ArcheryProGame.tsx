import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  ARCH_BOW_X,
  ARCH_BOW_Y,
  ARCH_DRAW_OFFSET,
  ARCH_FACE_R,
  ARCH_GROUND,
  ARCH_H,
  ARCH_MAX_DRAW,
  ARCH_W,
  ARCHERY_PRO,
  ArcheryProSim,
  type ArcheryProConfig,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ui {
  drag: { sx: number; sy: number; cx: number; cy: number } | null;
  key: { dx: number; dy: number; active: boolean };
  scenery: HTMLCanvasElement | null;
  hitAt: number;
}

const RING_COLORS = [
  '#f8fafc',
  '#f8fafc',
  '#1f2937',
  '#1f2937',
  '#2563eb',
  '#2563eb',
  '#dc2626',
  '#dc2626',
  '#facc15',
  '#facc15',
];

function renderScenery(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = ARCH_W * s;
  c.height = ARCH_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g, ARCH_W, ARCH_H, '#37607d', '#fda875', '#ffe3b0');
  artMoon(g, ARCH_W * 0.66, 110, 52, '#fffcdc', '#ffbe7e');
  for (let j = 0; j < 6; j++) {
    artPath(
      g,
      'M-12 0Q-5 -5 0 1Q7 -6 14 -2Q6 -2 0 4Z',
      '#3e3950',
      ARCH_W * 0.42 + 31 * j,
      74 + Math.sin(j) * 23,
      0.78,
    );
  }
  // clouds
  g.fillStyle = 'rgba(255,255,255,0.8)';
  for (const [x, y, r] of [
    [140, 70, 18],
    [165, 62, 22],
    [190, 72, 16],
    [360, 110, 14],
    [380, 104, 18],
    [402, 112, 13],
  ] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // distant mountain range
  g.fillStyle = '#6488a8';
  g.beginPath();
  g.moveTo(0, 290);
  for (let x = 0; x <= ARCH_W; x += 24) g.lineTo(x, 224 + Math.sin(x / 85 + 1) * 28 + Math.cos(x / 31) * 10);
  g.lineTo(ARCH_W, ARCH_GROUND);
  g.lineTo(0, ARCH_GROUND);
  g.fill();

  // hills
  g.fillStyle = '#8fbf8a';
  g.beginPath();
  g.moveTo(0, 290);
  for (let x = 0; x <= ARCH_W; x += 20) g.lineTo(x, 262 + Math.sin(x / 70) * 16 + Math.sin(x / 23) * 4);
  g.lineTo(ARCH_W, ARCH_GROUND);
  g.lineTo(0, ARCH_GROUND);
  g.fill();
  // wooden sports pavilion on left ridge
  rrect(g, 18, 250, 74, 42, 3, '#78350f', '#451a03', 1.5);
  g.fillStyle = '#92400e';
  g.beginPath();
  g.moveTo(10, 252);
  g.lineTo(55, 228);
  g.lineTo(100, 252);
  g.closePath();
  g.fill();
  // decorative tournament flags along ridge
  for (const [fx, col] of [
    [155, '#ef4444'],
    [265, '#facc15'],
    [385, '#38bdf8'],
  ] as const) {
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(fx, 294);
    g.lineTo(fx, 256);
    g.stroke();
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(fx, 256);
    g.lineTo(fx + 16, 262);
    g.lineTo(fx, 268);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#5e9e62';
  for (let x = 10; x < ARCH_W; x += 34) {
    g.beginPath();
    g.ellipse(x, 284 + Math.sin(x) * 3, 16, 22, 0, 0, Math.PI * 2);
    g.fill();
  }
  // field with mowing stripes
  const fld = g.createLinearGradient(0, 290, 0, ARCH_H);
  fld.addColorStop(0, '#78b856');
  fld.addColorStop(1, '#3f7f35');
  g.fillStyle = fld;
  g.fillRect(0, 296, ARCH_W, ARCH_H - 296);
  g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < ARCH_W; x += 60) g.fillRect(x, 296, 30, ARCH_H - 296);
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.fillRect(0, ARCH_GROUND, ARCH_W, 2);
  // distance markers
  for (let d = 300; d <= 600; d += 100) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(d - 1, ARCH_GROUND - 6, 2, 10);
    label(
      g,
      `${Math.round((d - ARCH_BOW_X) / 6)}m`,
      d,
      ARCH_GROUND + 14,
      9,
      'rgba(255,255,255,0.8)',
      'center',
      700,
    );
  }
  return c;
}

function drawArrow(g: CanvasRenderingContext2D, x: number, y: number, dirx: number, diry: number, len = 46) {
  const l = Math.sqrt(dirx * dirx + diry * diry) || 1;
  const ux = dirx / l;
  const uy = diry / l;
  const tx = x - ux * len;
  const ty = y - uy * len;
  g.strokeStyle = '#7c4a1e';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(tx, ty);
  g.lineTo(x, y);
  g.stroke();
  g.fillStyle = '#94a3b8';
  g.beginPath();
  g.moveTo(x + ux * 6, y + uy * 6);
  g.lineTo(x - uy * 3, y + ux * 3);
  g.lineTo(x + uy * 3, y - ux * 3);
  g.closePath();
  g.fill();
  g.fillStyle = '#ef4444';
  for (const side of [1, -1]) {
    g.beginPath();
    g.moveTo(tx + ux * 10, ty + uy * 10);
    g.lineTo(tx - uy * 5 * side, ty + ux * 5 * side);
    g.lineTo(tx + ux * 1, ty + uy * 1);
    g.closePath();
    g.fill();
  }
}

function drawTarget(g: CanvasRenderingContext2D, x: number, y: number) {
  // stand
  g.strokeStyle = '#6b4423';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x + 4, y + 20);
  g.lineTo(x + 26, ARCH_GROUND);
  g.moveTo(x + 4, y + 20);
  g.lineTo(x - 16, ARCH_GROUND);
  g.stroke();
  // straw boss
  rrect(g, x - 2, y - ARCH_FACE_R - 6, 16, ARCH_FACE_R * 2 + 12, 6, '#d6b46a', '#a8843c', 1.5);
  for (let i = 0; i < 10; i += 1) {
    const ry = ARCH_FACE_R - i * 6;
    g.beginPath();
    g.ellipse(x, y, Math.max(2, ry * 0.16), ry, 0, 0, Math.PI * 2);
    g.fillStyle = RING_COLORS[i]!;
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 0.6;
    g.stroke();
  }
}

function drawFaceInset(g: CanvasRenderingContext2D, sim: ArcheryProSim) {
  const cx = 584;
  const cy = 70;
  const r = 46;
  circle(g, cx, cy, r + 6, 'rgba(15,23,42,0.75)');
  for (let i = 0; i < 10; i += 1) circle(g, cx, cy, r - (i * r) / 10, RING_COLORS[i]!, 'rgba(0,0,0,0.25)', 0.6);
  sim.arrows.forEach((a, i) => {
    if (a.dy === null) return;
    const jx = (((i * 37 + sim.endNo * 11) % 13) - 6) * (r / 60);
    const yy = cy + (a.dy * r) / ARCH_FACE_R;
    circle(g, cx + jx, yy, 3.2, '#0f172a', '#f8fafc', 1.2);
  });
  label(g, 'TARGET', cx, cy + r + 14, 10, '#0f172a', 'center', 800);
}

function aimVector(sim: ArcheryProSim, ui: Ui): { dx: number; dy: number } | null {
  if (sim.phase !== 'aim') return null;
  if (ui.drag) return { dx: Math.round(ui.drag.sx - ui.drag.cx), dy: Math.round(ui.drag.sy - ui.drag.cy) };
  if (ui.key.active) return { dx: ui.key.dx, dy: ui.key.dy };
  return null;
}

export function create(art: Art) {
  function drawArcher(g: CanvasRenderingContext2D, aim: { dx: number; dy: number } | null, draw: number) {
    const bx = ARCH_BOW_X;
    const by = ARCH_BOW_Y;
    let ux = 1;
    let uy = -0.15;
    if (aim) {
      const l = Math.sqrt(aim.dx * aim.dx + aim.dy * aim.dy) || 1;
      ux = aim.dx / l;
      uy = aim.dy / l;
    }
    g.save();
    g.translate(bx - 30, ARCH_GROUND - 56);
    g.scale(-1, 1);
    sprite(g, art.hero, 0, 0, 117, 122, -uy * 0.1);
    g.restore();
    // bow (perpendicular to the aim)
    const px = -uy;
    const py = ux;
    const gripX = bx + ux * 18;
    const gripY = by + uy * 18;
    const topX = gripX + px * -42;
    const topY = gripY + py * -42;
    const botX = gripX + px * 42;
    const botY = gripY + py * 42;
    g.strokeStyle = '#7c2d12';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(topX, topY);
    g.quadraticCurveTo(gripX + ux * 22, gripY + uy * 22, botX, botY);
    g.stroke();
    const pull = (draw / ARCH_MAX_DRAW) * 34;
    const nockX = gripX - ux * (6 + pull);
    const nockY = gripY - uy * (6 + pull);
    g.strokeStyle = 'rgba(241,245,249,0.9)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(topX, topY);
    g.lineTo(nockX, nockY);
    g.lineTo(botX, botY);
    g.stroke();
    return { nockX, nockY, ux, uy };
  }

  const client: TickClientGame<ArcheryProConfig, ArcheryProSim, Ui> = {
    environment: art.world.src,
    cue: note('sine', [784, 396, 198], 0.086, 0.043, 3300),
    def: ARCHERY_PRO,
    backdrop: '#7cc4f2',
    initUi: () => ({
      drag: null,
      key: { dx: 130, dy: -40, active: false },
      scenery: renderScenery(),
      hitAt: -1e9,
    }),
    pointerDown: (sim, p, ui) => {
      if (sim.phase !== 'aim') return null;
      ui.drag = { sx: p.x, sy: p.y, cx: p.x, cy: p.y };
      ui.key.active = false;
      return null;
    },
    pointerMove: (_s, p, ui) => {
      if (ui.drag) {
        ui.drag.cx = p.x;
        ui.drag.cy = p.y;
      }
      return null;
    },
    pointerUp: (sim, p, ui) => {
      const d = ui.drag;
      ui.drag = null;
      if (!d || sim.phase !== 'aim') return null;
      const dx = Math.round(d.sx - p.x);
      const dy = Math.round(d.sy - p.y);
      if (!ArcheryProSim.validDraw(dx, dy)) return null;
      return [
        1,
        Math.max(0, Math.min(600, dx + ARCH_DRAW_OFFSET)),
        Math.max(0, Math.min(600, dy + ARCH_DRAW_OFFSET)),
      ];
    },
    tick: (_s, ui, keys) => {
      const h = (a: string, b: string) => keys.has(a) || keys.has(b);
      const ddx = (h('ArrowRight', 'd') ? 1 : 0) - (h('ArrowLeft', 'a') ? 1 : 0);
      const ddy = (h('ArrowDown', 's') ? 1 : 0) - (h('ArrowUp', 'w') ? 1 : 0);
      if (ddx !== 0 || ddy !== 0) {
        ui.key.dx = Math.max(25, Math.min(ARCH_MAX_DRAW, ui.key.dx + ddx));
        ui.key.dy = Math.max(-140, Math.min(80, ui.key.dy + ddy * 0.5));
        ui.key.active = true;
      }
      return null;
    },
    keyDown: (sim, key, ui) => {
      if ((key === ' ' || key === 'Enter') && sim.phase === 'aim') {
        ui.key.active = true;
        const dx = Math.round(ui.key.dx);
        const dy = Math.round(ui.key.dy);
        if (!ArcheryProSim.validDraw(dx, dy)) return null;
        return [1, dx + ARCH_DRAW_OFFSET, dy + ARCH_DRAW_OFFSET];
      }
      return null;
    },
    captureKeys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'End', value: `${sim.endNo}/${sim.totalEnds}`, tone: 'accent' },
      { label: 'Tens', value: sim.tens, tone: 'good' },
      { label: 'Hits', value: `${sim.hits}/${sim.shots}` },
    ],
    onFx: (fx, api, sim, ui) => {
      switch (fx.kind) {
        case 'loose':
          api.gameSfx?.('bowRelease');
          break;
        case 'hit': {
          ui.hitAt = performance.now();
          const big = fx.text === 'X' || fx.text === '10';
          const pan = ((fx.x ?? 400) / ARCH_W) * 2 - 1;
          api.gameSfx?.('targetImpact', { pan });
          if (big) api.gameSfx?.('goldRing', { pan });
          api.burst(fx.x ?? 400, fx.y ?? 200, big ? '#facc15' : '#e2e8f0', big ? 18 : 8, big ? 180 : 100);
          api.pop(
            (fx.x ?? 400) - 30,
            (fx.y ?? 200) - 34,
            `${fx.text === 'X' ? 'X!' : fx.text} +${fx.v}`,
            big ? '#fde047' : '#ffffff',
            big ? 22 : 17,
          );
          api.shake(big ? 4 : 2);
          break;
        }
        case 'miss':
          api.gameSfx?.('targetImpact', { volumeScale: 0.6, pitchShift: 0.75 });
          api.burst(fx.x ?? 300, ARCH_GROUND, '#a16207', 8, 80);
          api.pop(fx.x ?? 300, ARCH_GROUND - 30, 'MISS', '#fecaca', 16);
          break;
        case 'perfect':
          api.gameSfx?.('goldRing', { pitchShift: 1.15 });
          api.pop(ARCH_W / 2, 150, `PERFECT END +${fx.v}`, '#fde047', 24);
          api.burst(fx.x ?? 400, fx.y ?? 200, '#fde047', 30, 220);
          break;
        case 'endDone':
          api.gameSfx?.('endRound');
          break;
        case 'end':
          if ((fx.x ?? 1) > 1) api.gameSfx?.('endRound');
          api.pop(ARCH_W / 2, 120, `END ${fx.x}${sim.isMoving() ? ' · MOVING TARGET' : ''}`, '#0f172a', 20);
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#37492111',
        '#22150688',
      );
      if (!ui.scenery) ui.scenery = renderScenery();
      g.globalAlpha = 0.81;
      if (ui.scenery) g.drawImage(ui.scenery, 0, 0, ARCH_W, ARCH_H);
      g.globalAlpha = 1;
      // Drifting sky clouds.
      g.fillStyle = 'rgba(255,255,255,0.45)';
      for (const [cx0, cy0, sc] of [
        [90, 58, 1],
        [290, 86, 0.85],
        [470, 48, 1.1],
      ] as const) {
        const cx = ((cx0 + t * 0.008 * sc) % (ARCH_W + 120)) - 60;
        circle(g, cx, cy0, 14 * sc, 'rgba(255,255,255,0.45)');
        circle(g, cx + 16 * sc, cy0 - 5 * sc, 18 * sc, 'rgba(255,255,255,0.45)');
        circle(g, cx + 32 * sc, cy0, 13 * sc, 'rgba(255,255,255,0.45)');
      }
      // Soft ground contact shadow under archer.
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath();
      g.ellipse(63, ARCH_GROUND + 1, 24, 5, 0, 0, Math.PI * 2);
      g.fill();
      const ty = sim.targetY();
      drawTarget(g, sim.targetX, ty);
      sprite(g, art.prop, sim.targetX, ty, 19, ARCH_FACE_R * 2);
      // wind flag on the target stand
      const wl = Math.max(-1, Math.min(1, sim.windX / 120));
      const fx0 = sim.targetX + 26;
      g.strokeStyle = '#475569';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(fx0, ARCH_GROUND);
      g.lineTo(fx0, ARCH_GROUND - 70);
      g.stroke();
      const flut = Math.sin(t / 90) * 3;
      g.fillStyle = '#f97316';
      g.beginPath();
      g.moveTo(fx0, ARCH_GROUND - 70);
      g.lineTo(fx0 + (6 + 22 * Math.abs(wl)) * (wl >= 0 ? 1 : -1), ARCH_GROUND - 64 + flut + sim.windY / 20);
      g.lineTo(fx0, ARCH_GROUND - 58);
      g.closePath();
      g.fill();

      // arrows in this end
      sim.arrows.forEach((a) => {
        if (a.dy !== null) drawArrow(g, sim.targetX + 4, ty + a.dy, 1, 0.08);
        else drawArrow(g, a.gx, ARCH_GROUND + 4, 1, 0.9, 30);
      });

      const aim = aimVector(sim, ui);
      const draw = aim ? Math.min(ARCH_MAX_DRAW, Math.sqrt(aim.dx * aim.dx + aim.dy * aim.dy)) : 0;
      const bow = drawArcher(g, aim, draw);
      if (sim.phase === 'aim') {
        drawArrow(g, bow.nockX + bow.ux * 50, bow.nockY + bow.uy * 50, bow.ux, bow.uy, 50);
      } else if (sim.phase === 'flight') {
        drawArrow(g, sim.arrow.x, sim.arrow.y, sim.arrow.vx, sim.arrow.vy);
      }

      if (aim) {
        const valid = ArcheryProSim.validDraw(aim.dx, aim.dy);
        const pts = sim.previewPath(aim.dx, aim.dy, 200);
        pts.forEach((p, i) => {
          if (i % 2 === 1)
            circle(g, p.x, p.y, 2.6, valid ? `rgba(255,255,255,${0.95 - i * 0.07})` : 'rgba(239,68,68,0.6)');
        });
        // draw meter
        rrect(g, 20, 372, 150, 12, 6, 'rgba(15,23,42,0.6)');
        const mg = g.createLinearGradient(20, 0, 170, 0);
        mg.addColorStop(0, '#22c55e');
        mg.addColorStop(1, '#ef4444');
        rrect(g, 20, 372, (150 * draw) / ARCH_MAX_DRAW, 12, 6, mg);
        label(g, 'DRAW', 180, 378, 10, '#f8fafc', 'left', 800);
        if (ui.drag) {
          g.setLineDash([4, 4]);
          g.strokeStyle = 'rgba(15,23,42,0.45)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(ui.drag.sx, ui.drag.sy);
          g.lineTo(ui.drag.cx, ui.drag.cy);
          g.stroke();
          g.setLineDash([]);
        }
      } else if (sim.phase === 'aim' && sim.shots === 0) {
        label(g, 'Drag back (away from the target) and release', ARCH_W / 2, 378, 14, '#ffffff', 'center', 800);
      }

      // wind gauge
      rrect(g, ARCH_W / 2 - 70, 10, 140, 44, 12, 'rgba(15,23,42,0.6)', 'rgba(255,255,255,0.3)');
      const wmag = Math.round(Math.sqrt(sim.windX * sim.windX + sim.windY * sim.windY));
      if (wmag === 0) label(g, 'CALM', ARCH_W / 2, 32, 14, '#e2e8f0', 'center', 900);
      else {
        const cx = ARCH_W / 2 - 34;
        const cy = 32;
        const ux = sim.windX / wmag;
        const uy = sim.windY / wmag;
        const L = 8 + Math.min(1, wmag / 140) * 12;
        g.strokeStyle = '#7dd3fc';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx - ux * L, cy - uy * L);
        g.lineTo(cx + ux * L, cy + uy * L);
        g.stroke();
        g.fillStyle = '#7dd3fc';
        g.beginPath();
        g.moveTo(cx + ux * (L + 6), cy + uy * (L + 6));
        g.lineTo(cx + ux * L - uy * 5, cy + uy * L + ux * 5);
        g.lineTo(cx + ux * L + uy * 5, cy + uy * L - ux * 5);
        g.closePath();
        g.fill();
        label(g, 'WIND', ARCH_W / 2 + 22, 24, 10, '#bae6fd', 'center', 800);
        label(g, String(wmag), ARCH_W / 2 + 22, 41, 15, '#f8fafc', 'center', 900);
      }

      // end panel
      rrect(g, 10, 10, 168, 44, 12, 'rgba(15,23,42,0.6)', 'rgba(255,255,255,0.3)');
      label(g, `END ${sim.endNo}/${sim.totalEnds}`, 22, 24, 12, '#f8fafc', 'left', 900);
      label(g, `+${sim.endScore}`, 22, 42, 14, '#fde68a', 'left', 900);
      for (let i = 0; i < 3; i += 1) {
        const used = i < sim.arrows.length;
        g.globalAlpha = used ? 0.3 : 1;
        drawArrow(g, 120 + i * 18, 22, 0.05, 1, 24);
        g.globalAlpha = 1;
      }
      if (sim.isMoving())
        label(g, 'MOVING ×1.5', sim.targetX, ty - ARCH_FACE_R - 18, 11, '#7c2d12', 'center', 900);
      drawFaceInset(g, sim);
      const hitAge = t - ui.hitAt;
      if (hitAge >= 0 && hitAge < 420) {
        const hp = hitAge / 420;
        circle(g, 584, 70, 12 + hp * 36, undefined, `rgba(253,224,71,${(1 - hp) * 0.85})`, 2.5);
      }
      if (sim.phase === 'between') {
        rrect(g, ARCH_W / 2 - 110, 150, 220, 64, 16, 'rgba(15,23,42,0.85)', '#facc15', 2);
        label(g, `END ${sim.endNo} COMPLETE`, ARCH_W / 2, 170, 13, '#cbd5e1', 'center', 800);
        label(g, `${sim.endScore} pts`, ARCH_W / 2, 196, 24, '#fde68a', 'center', 900);
      }
    },
  };

  return function ArcheryProGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
