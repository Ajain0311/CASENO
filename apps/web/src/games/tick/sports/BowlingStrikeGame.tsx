import { type Art, note, sprite, vista } from '../../kit/materials';
import { path as artPath, wash as artWash, moon as artMoon } from '../../kit/scenery';
import {
  BOWL_BALL_R,
  BOWL_H,
  BOWL_HEAD_Y,
  BOWL_LANE_L,
  BOWL_LANE_R,
  BOWL_LANE_TOP,
  BOWL_PIN_R,
  BOWL_POS_MAX,
  BOWL_POS_MIN,
  BOWL_SPIN_MID,
  BOWL_START_Y,
  BOWL_W,
  BOWLING_STRIKE,
  bowlingFrames,
  type BowlingStrikeConfig,
  type BowlingStrikeSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface ImpactRing {
  x: number;
  y: number;
  start: number;
  until: number;
}

interface Ui {
  pos: number;
  aim: number;
  spinIdx: number;
  swipe: { sx: number; sy: number; cx: number; cy: number; mode: 'pos' | 'swipe' | 'none' } | null;
  keyAim: boolean;
  pinAngle: number[];
  roll: number;
  lane: HTMLCanvasElement | null;
  impacts: ImpactRing[];
}

const SPINS = [-1, -0.5, 0, 0.5, 1];
const SPIN_LABELS = ['⟲⟲', '⟲', '•', '⟳', '⟳⟳'];
const BTN = { x: 330, y: 440, w: 78, h: 34, gap: 6 };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function renderLane(oilLine: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = BOWL_W * s;
  c.height = BOWL_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g, BOWL_W, BOWL_H, '#241038', '#100d26', '#361329');
  for (let y = 40; y < BOWL_H; y += 85)
    for (const x of [28, BOWL_W - 28]) {
      artPath(g, 'M0 -31 6 -6 22 0 5 6 0 31 -5 6 -22 0 -6 -6Z', '#cf568855', x, y);
      artMoon(g, x, y, 5, '#fff6c3', '#cd518e');
    }
  // neon side strips
  for (const x of [96, 324]) {
    const ng = g.createLinearGradient(x - 8, 0, x + 8, 0);
    ng.addColorStop(0, 'rgba(236,72,153,0)');
    ng.addColorStop(0.5, 'rgba(236,72,153,0.55)');
    ng.addColorStop(1, 'rgba(236,72,153,0)');
    g.fillStyle = ng;
    g.fillRect(x - 8, BOWL_LANE_TOP, 16, BOWL_H);
  }
  // gutters with metallic rail highlights
  for (const x of [BOWL_LANE_L - 22, BOWL_LANE_R]) {
    const gg = g.createLinearGradient(x, 0, x + 22, 0);
    gg.addColorStop(0, '#1e1b2e');
    gg.addColorStop(0.5, '#475569');
    gg.addColorStop(1, '#1e1b2e');
    g.fillStyle = gg;
    g.fillRect(x, BOWL_LANE_TOP, 22, BOWL_H - BOWL_LANE_TOP);
    g.fillStyle = 'rgba(203,213,225,0.35)';
    g.fillRect(x, BOWL_LANE_TOP, 1.5, BOWL_H - BOWL_LANE_TOP);
    g.fillRect(x + 20.5, BOWL_LANE_TOP, 1.5, BOWL_H - BOWL_LANE_TOP);
  }
  // lane wood
  const wood = g.createLinearGradient(BOWL_LANE_L, 0, BOWL_LANE_R, 0);
  wood.addColorStop(0, '#d9a066');
  wood.addColorStop(0.5, '#eabf86');
  wood.addColorStop(1, '#d9a066');
  g.fillStyle = wood;
  g.fillRect(BOWL_LANE_L, BOWL_LANE_TOP, BOWL_LANE_R - BOWL_LANE_L, BOWL_H - BOWL_LANE_TOP);
  g.strokeStyle = 'rgba(120,70,30,0.22)';
  g.lineWidth = 1;
  for (let x = BOWL_LANE_L; x <= BOWL_LANE_R; x += 160 / 39) {
    g.beginPath();
    g.moveTo(x, BOWL_LANE_TOP);
    g.lineTo(x, BOWL_H);
    g.stroke();
  }
  // oil sheen (the ball only hooks above the oil line)
  const oil = g.createLinearGradient(0, oilLine, 0, BOWL_H);
  oil.addColorStop(0, 'rgba(255,255,255,0.0)');
  oil.addColorStop(0.08, 'rgba(255,255,255,0.16)');
  oil.addColorStop(1, 'rgba(255,255,255,0.22)');
  g.fillStyle = oil;
  g.fillRect(BOWL_LANE_L, oilLine, BOWL_LANE_R - BOWL_LANE_L, BOWL_H - oilLine);
  g.setLineDash([3, 5]);
  g.strokeStyle = 'rgba(56,189,248,0.6)';
  g.beginPath();
  g.moveTo(BOWL_LANE_L, oilLine);
  g.lineTo(BOWL_LANE_R, oilLine);
  g.stroke();
  g.setLineDash([]);
  label(g, 'OIL', BOWL_LANE_R + 34, oilLine, 9, 'rgba(125,211,252,0.85)', 'center', 800);
  // target arrows + dots
  g.fillStyle = 'rgba(120,53,15,0.7)';
  for (let i = 1; i <= 7; i += 1) {
    const x = BOWL_LANE_L + (i * (BOWL_LANE_R - BOWL_LANE_L)) / 8;
    const y = 430 - Math.abs(4 - i) * 10;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y + 12);
    g.lineTo(x + 4, y + 12);
    g.closePath();
    g.fill();
    circle(g, x, 530, 2, 'rgba(120,53,15,0.6)');
  }
  // foul line
  g.fillStyle = '#7f1d1d';
  g.fillRect(BOWL_LANE_L - 22, 560, BOWL_LANE_R - BOWL_LANE_L + 44, 3);
  // pin deck
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(BOWL_LANE_L, BOWL_LANE_TOP, BOWL_LANE_R - BOWL_LANE_L, BOWL_HEAD_Y + 26 - BOWL_LANE_TOP);
  // pit
  g.fillStyle = '#05040d';
  g.fillRect(BOWL_LANE_L - 22, BOWL_LANE_TOP - 4, BOWL_LANE_R - BOWL_LANE_L + 44, 8);
  return c;
}

export function create(art: Art) {
  function drawPinUp(g: CanvasRenderingContext2D, x: number, y: number) {
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(x + 2, y + 3, BOWL_PIN_R, BOWL_PIN_R * 0.8, 0, 0, Math.PI * 2);
    g.fill();

    sprite(g, art.prop, x, y - BOWL_PIN_R * 0.6, BOWL_PIN_R * 4.1, BOWL_PIN_R * 4.1);
  }

  function drawPinDown(g: CanvasRenderingContext2D, x: number, y: number, a: number) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    rrect(g, -13, -6, 26, 12, 6, '#f1f5f9', '#94a3b8', 1);
    g.fillStyle = '#dc2626';
    g.fillRect(3, -6, 3, 12);
    g.restore();
  }

  function spinButtonAt(x: number, y: number): number {
    for (let i = 0; i < SPINS.length; i += 1) {
      const by = BTN.y + i * (BTN.h + BTN.gap);
      if (x >= BTN.x && x <= BTN.x + BTN.w && y >= by && y <= by + BTN.h) return i;
    }
    return -1;
  }

  function throwFor(ui: Ui): [number, number?, number?][] {
    const spin = SPINS[ui.spinIdx]!;
    return [
      [1, Math.round(ui.pos)],
      [2, clamp(Math.round(ui.aim), 0, BOWL_W), BOWL_SPIN_MID + Math.round(spin * 100)],
    ];
  }

  const client: TickClientGame<BowlingStrikeConfig, BowlingStrikeSim, Ui> = {
    environment: art.world.src,
    cue: note('triangle', [96, 65, 135], 0.121, 0.072, 3900),
    def: BOWLING_STRIKE,
    backdrop: '#0b0820',
    initUi: (sim) => ({
      pos: 222,
      aim: 221,
      spinIdx: 2,
      swipe: null,
      keyAim: false,
      pinAngle: new Array(10).fill(0),
      roll: 0,
      lane: renderLane(sim.oilLine),
      impacts: [],
    }),
    pointerDown: (sim, p, ui) => {
      const b = spinButtonAt(p.x, p.y);
      if (b >= 0) {
        ui.spinIdx = b;
        return null;
      }
      if (sim.phase !== 'position') return null;
      ui.swipe = { sx: p.x, sy: p.y, cx: p.x, cy: p.y, mode: 'none' };
      return null;
    },
    pointerMove: (_sim, p, ui) => {
      const s = ui.swipe;
      if (!s) return null;
      s.cx = p.x;
      s.cy = p.y;
      const dx = p.x - s.sx;
      const dy = s.sy - p.y;
      if (s.mode !== 'swipe' && dy > 40 && dy > Math.abs(dx) * 0.6) s.mode = 'swipe';
      else if (s.mode === 'none' && Math.abs(dx) > 8) s.mode = 'pos';
      if (s.mode === 'pos') ui.pos = clamp(p.x, BOWL_POS_MIN, BOWL_POS_MAX);
      if (s.mode === 'swipe' && dy > 10) ui.aim = ui.pos + (dx * (BOWL_START_Y - BOWL_HEAD_Y)) / dy;
      return null;
    },
    pointerUp: (sim, p, ui) => {
      const s = ui.swipe;
      ui.swipe = null;
      if (!s || sim.phase !== 'position') return null;
      const dx = p.x - s.sx;
      const dy = s.sy - p.y;
      if (s.mode !== 'swipe' || dy < 50) return null;
      ui.aim = ui.pos + (dx * (BOWL_START_Y - BOWL_HEAD_Y)) / dy;
      ui.keyAim = false;
      return throwFor(ui);
    },
    tick: (_sim, ui, keys) => {
      if (keys.has('a') || keys.has('A')) ui.pos = clamp(ui.pos - 1.5, BOWL_POS_MIN, BOWL_POS_MAX);
      if (keys.has('d') || keys.has('D')) ui.pos = clamp(ui.pos + 1.5, BOWL_POS_MIN, BOWL_POS_MAX);
      if (keys.has('ArrowLeft')) {
        ui.aim = clamp(ui.aim - 1, 60, 360);
        ui.keyAim = true;
      }
      if (keys.has('ArrowRight')) {
        ui.aim = clamp(ui.aim + 1, 60, 360);
        ui.keyAim = true;
      }
      return null;
    },
    keyDown: (sim, key, ui) => {
      if (key === 'q' || key === 'Q') ui.spinIdx = Math.max(0, ui.spinIdx - 1);
      if (key === 'e' || key === 'E') ui.spinIdx = Math.min(SPINS.length - 1, ui.spinIdx + 1);
      if ((key === ' ' || key === 'Enter') && sim.phase === 'position') return throwFor(ui);
      return null;
    },
    captureKeys: ['ArrowLeft', 'ArrowRight', ' ', 'Enter'],
    hud: (sim) => [
      { label: 'Frame', value: Math.min(10, sim.frame + 1), tone: 'accent' },
      { label: 'Strikes', value: sim.strikes, tone: 'good' },
      { label: 'Spares', value: sim.spares },
    ],
    onFx: (fx, api, _sim, ui) => {
      switch (fx.kind) {
        case 'roll':
          api.gameSfx?.('ballRoll');
          ui.roll = 0;
          break;
        case 'pin': {
          const pNow = performance.now();
          ui.impacts.push({ x: fx.x ?? 210, y: fx.y ?? 150, start: pNow, until: pNow + 300 });
          api.gameSfx?.('pinScatter', { pan: ((fx.x ?? 210) / 420) * 2 - 1 });
          api.burst(fx.x ?? 210, fx.y ?? 150, '#f8fafc', 4, 90);
          if ((fx.v ?? 0) > 250) api.shake(3);
          break;
        }
        case 'gutter':
          api.sfx('bad');
          break;
        case 'result': {
          const call = fx.text ?? '';
          if (call === 'STRIKE!') {
            api.gameSfx?.('strikeFanfare');
            api.shake(7);
            api.burst(210, 130, '#facc15', 34, 260);
            api.pop(210, 260, 'STRIKE!', '#facc15', 34);
          } else if (call === 'SPARE!') {
            api.gameSfx?.('spareChime');
            api.burst(210, 130, '#38bdf8', 24, 200);
            api.pop(210, 260, 'SPARE!', '#7dd3fc', 30);
          } else {
            api.sfx(call === 'GUTTER' || call === 'MISS' ? 'lose' : 'good');
            api.pop(
              210,
              260,
              call === 'GUTTER' || call === 'MISS' ? call : `${call} PIN${call === '1' ? '' : 'S'}`,
              '#f8fafc',
              24,
            );
          }
          break;
        }
        case 'frame':
          api.sfx('select');
          break;
        case 'perfect':
          api.pop(210, 300, 'PERFECT GAME!', '#fde047', 30);
          break;
        default:
          break;
      }
    },
    draw: (g, sim, ui, t, _cfg, still, low) => {
      const seconds = still ? 0 : sim.elapsedMs / 1000;
      vista(
        { ...art, g, time: seconds, width: client.def.meta.width, height: client.def.meta.height, low, still },
        '#300a5155',
        '#190628aa',
      );
      if (!ui.lane) ui.lane = renderLane(sim.oilLine);
      g.globalAlpha = 0.81;
      if (ui.lane) g.drawImage(ui.lane, 0, 0, BOWL_W, BOWL_H);
      g.globalAlpha = 1;

      // pins
      sim.pins.forEach((p, i) => {
        if (p.gone) return;
        const moving = p.vx * p.vx + p.vy * p.vy > 16;
        if (moving) ui.pinAngle[i] = Math.atan2(p.vy, p.vx);
        if (p.down || !p.standing) drawPinDown(g, p.x, p.y, ui.pinAngle[i]!);
        else drawPinUp(g, p.x, p.y);
      });

      // pin collision ripples
      for (let i = ui.impacts.length - 1; i >= 0; i -= 1) {
        const imp = ui.impacts[i]!;
        if (t >= imp.until) {
          ui.impacts.splice(i, 1);
          continue;
        }
        const rt = (t - imp.start) / (imp.until - imp.start);
        circle(g, imp.x, imp.y, 6 + rt * 18, undefined, `rgba(253,224,71,${(1 - rt) * 0.7})`, 1.8);
      }

      // ball
      const b = sim.ball;
      const bx = sim.phase === 'position' ? ui.pos : b.x;
      const by = sim.phase === 'position' ? BOWL_START_Y : b.y;
      if (sim.phase === 'rolling') ui.roll += Math.sqrt(b.vx * b.vx + b.vy * b.vy) / 60 / BOWL_BALL_R;
      if (by > -30) {
        if (sim.phase === 'rolling') {
          const tg = g.createLinearGradient(bx, by, bx, by + 34);
          tg.addColorStop(0, 'rgba(192,132,252,0.28)');
          tg.addColorStop(1, 'rgba(192,132,252,0)');
          g.fillStyle = tg;
          g.fillRect(bx - BOWL_BALL_R * 0.65, by, BOWL_BALL_R * 1.3, 34);
        }
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath();
        g.ellipse(bx + 3, by + 4, BOWL_BALL_R, BOWL_BALL_R * 0.85, 0, 0, Math.PI * 2);
        g.fill();
        sprite(g, art.hero, bx, by, BOWL_BALL_R * 2.4, BOWL_BALL_R * 2.4, ui.roll);
      }

      // aim guide
      if (sim.phase === 'position') {
        const swiping = ui.swipe?.mode === 'swipe';
        if (swiping || ui.keyAim) {
          g.setLineDash([6, 6]);
          g.strokeStyle = 'rgba(250,204,21,0.85)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(ui.pos, BOWL_START_Y);
          g.lineTo(ui.aim, BOWL_HEAD_Y);
          g.stroke();
          g.setLineDash([]);
          circle(g, ui.aim, BOWL_HEAD_Y + 18, 4, '#facc15');
        } else {
          const pulse = 0.5 + 0.5 * Math.sin(t / 240);
          circle(g, bx, by, BOWL_BALL_R + 6 + pulse * 4, undefined, `rgba(250,204,21,${0.3 + pulse * 0.4})`, 2);
          label(g, '↔ drag to position · swipe up to roll', 210, 618, 12, 'rgba(255,255,255,0.85)', 'center', 800);
        }
      }

      // spin buttons
      label(g, 'SPIN', BTN.x + BTN.w / 2, BTN.y - 12, 11, '#f0abfc', 'center', 900);
      SPINS.forEach((sv, i) => {
        const y = BTN.y + i * (BTN.h + BTN.gap);
        const on = i === ui.spinIdx;
        rrect(
          g,
          BTN.x,
          y,
          BTN.w,
          BTN.h,
          10,
          on ? 'rgba(217,70,239,0.45)' : 'rgba(30,27,46,0.85)',
          on ? '#f0abfc' : 'rgba(240,171,252,0.3)',
          on ? 2 : 1,
        );
        label(g, SPIN_LABELS[i]!, BTN.x + 20, y + BTN.h / 2, 15, '#fdf4ff', 'center', 900);
        label(
          g,
          sv === 0 ? 'straight' : sv < 0 ? 'hook ←' : 'hook →',
          BTN.x + 52,
          y + BTN.h / 2,
          9,
          '#e9d5ff',
          'center',
          700,
        );
      });

      // scorecard
      rrect(g, 4, 4, BOWL_W - 8, 50, 8, 'rgba(15,10,40,0.92)', 'rgba(240,171,252,0.35)');
      const frames = bowlingFrames(sim.rolls);
      const fw = (BOWL_W - 16) / 10;
      frames.forEach((f, i) => {
        const x = 8 + i * fw;
        const cur = i === Math.min(9, sim.frame);
        rrect(
          g,
          x,
          8,
          fw - 2,
          42,
          4,
          cur ? 'rgba(217,70,239,0.25)' : 'rgba(255,255,255,0.05)',
          cur ? '#f0abfc' : 'rgba(255,255,255,0.15)',
        );
        label(g, String(i + 1), x + 7, 15, 8, '#a78bfa', 'center', 800);
        const marks = f.marks;
        marks.forEach((m, j) => {
          const mx = x + fw - 2 - (marks.length - j) * 11 + 5;
          label(g, m, mx, 18, 10, m === 'X' ? '#facc15' : m === '/' ? '#7dd3fc' : '#f8fafc', 'center', 900);
        });
        if (f.total !== null) label(g, String(f.total), x + (fw - 2) / 2, 38, 13, '#f8fafc', 'center', 900);
      });
    },
  };

  return function BowlingStrikeGame(props: GameEngineProps) {
    return <TickCanvasGame {...props} game={client} />;
  };
}
