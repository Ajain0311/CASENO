import { path as artPath, wash as artWash, horizon as artHorizon, constellation as artConstellation } from '../../kit/scenery';
import {
  CRICKET_BAT_Y,
  CRICKET_H,
  CRICKET_HIT,
  CRICKET_RELEASE_Y,
  CRICKET_W,
  type CricketHitConfig,
  type CricketHitSim,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { circle, gloss, label, rrect } from '../fx';
import { TickCanvasGame } from '../TickCanvasGame';

interface Ui {
  swingAt: number;
  swingSide: number;
  hit: { at: number; side: number; runs: number } | null;
  history: string[];
  feedback: { text: string; at: number; color: string } | null;
  scene: HTMLCanvasElement | null;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const BOUNCE_H: Record<string, number> = { yorker: 4, full: 26, good: 52, short: 96 };

function renderScene(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const s = 2;
  c.width = CRICKET_W * s;
  c.height = CRICKET_H * s;
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(s, s);

  artWash(g,CRICKET_W,110,'#292550','#dc6960');
  artHorizon(g,CRICKET_W,100,'M0 0V-40H16V-62H34V-21H49V-38H81V-27H101V0Z','#151d39',74,4);
  artConstellation(g,CRICKET_W,63,48,'#ffe7c7aa');
  // Floodlight towers and warm stadium light cones.
  for (const tx of [38, 128, 292, 382]) {
    g.fillStyle = '#475569';
    g.fillRect(tx - 2, 18, 4, 42);
    rrect(g, tx - 14, 10, 28, 10, 2, '#94a3b8');
    g.fillStyle = '#fef9c3';
    for (let lx = tx - 10; lx <= tx + 10; lx += 5) g.fillRect(lx - 1, 12, 3, 6);
    const beam = g.createRadialGradient(tx, 16, 4, tx, 16, 115);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    g.fillStyle = beam;
    g.fillRect(tx - 115, 0, 230, 130);
  }

  // Layered stadium stands + decorative banners.
  g.fillStyle = '#1e293b';
  g.fillRect(0, 52, CRICKET_W, 52);
  rrect(g, 0, 92, CRICKET_W, 12, 0, '#0f766e');
  label(g, 'CASENO STADIUM   ·   FLOODLIT CUP', CRICKET_W / 2, 98, 7, '#fef08a', 'center', 800);
  for (let y = 56; y < 90; y += 5) {
    for (let x = (y % 10) / 2; x < CRICKET_W; x += 6) {
      g.fillStyle = ['#f8fafc', '#f59e0b', '#38bdf8', '#ef4444', '#4ade80'][(x * 3 + y) % 5]!;
      g.globalAlpha = 0.55;
      g.fillRect(x, y, 3, 3);
    }
  }
  g.globalAlpha = 1;
  // sight screen
  rrect(g, 170, 62, 80, 32, 3, '#f8fafc', '#cbd5e1', 1);
  // outfield
  const field = g.createLinearGradient(0, 104, 0, CRICKET_H);
  field.addColorStop(0, '#3f8f3a');
  field.addColorStop(1, '#2d6e2a');
  g.fillStyle = field;
  g.fillRect(0, 104, CRICKET_W, CRICKET_H - 104);
  for (let i = 0; i < 10; i += 2) {
    const y0 = 104 + Math.pow(i / 10, 1.5) * (CRICKET_H - 104);
    const y1 = 104 + Math.pow((i + 1) / 10, 1.5) * (CRICKET_H - 104);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, y0, CRICKET_W, y1 - y0);
  }
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(210, 120, 260, 22, 0, 0, Math.PI);
  g.stroke();
  // pitch strip
  const pitch = g.createLinearGradient(0, 130, 0, CRICKET_H);
  pitch.addColorStop(0, '#d6c08f');
  pitch.addColorStop(1, '#c4a66a');
  g.fillStyle = pitch;
  g.beginPath();
  g.moveTo(186, 130);
  g.lineTo(234, 130);
  g.lineTo(310, CRICKET_H);
  g.lineTo(110, CRICKET_H);
  g.closePath();
  g.fill();
  // creases
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(176, CRICKET_RELEASE_Y);
  g.lineTo(244, CRICKET_RELEASE_Y);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(110, CRICKET_BAT_Y);
  g.lineTo(310, CRICKET_BAT_Y);
  g.moveTo(140, CRICKET_BAT_Y + 50);
  g.lineTo(280, CRICKET_BAT_Y + 50);
  g.stroke();
  // far stumps
  g.fillStyle = '#fef3c7';
  for (const dx of [-5, 0, 5]) g.fillRect(210 + dx - 1, CRICKET_RELEASE_Y - 18, 2, 18);
  return c;
}

function laneX(sim: CricketHitSim, k: number): number {
  const d = sim.delivery;
  const sc = 0.3 + 0.7 * Math.min(1, k);
  return 210 + (d.line * 62 - d.drift * (1 - k) * 0.6) * sc * 1.4;
}

const client: TickClientGame<CricketHitConfig, CricketHitSim, Ui> = {
  def: CRICKET_HIT,
  backdrop: '#2d6e2a',
  initUi: () => ({ swingAt: -1e9, swingSide: 0, hit: null, history: [], feedback: null, scene: renderScene() }),
  pointerDown: (sim, p) => (sim.phase === 'flight' && sim.swingAtMs < 0 ? [p.x < CRICKET_W / 2 ? 1 : 2] : null),
  keyDown: (sim, key) => {
    if (sim.phase !== 'flight' || sim.swingAtMs >= 0) return null;
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [1];
    if (key === 'ArrowRight' || key === 'd' || key === 'D') return [2];
    return null;
  },
  captureKeys: ['ArrowLeft', 'ArrowRight', ' '],
  hud: (sim) => [
    { label: 'Runs', value: `${sim.runs}/${sim.wicketsLost}`, tone: 'accent' },
    { label: 'Overs', value: `${Math.floor(sim.ball / 6)}.${sim.ball % 6}` },
    { label: '6s', value: sim.sixes, tone: 'good' },
  ],
  onFx: (fx, api, sim, ui) => {
    switch (fx.kind) {
      case 'bowl':
        api.gameSfx?.('ballBowl');
        break;
      case 'swing': {
        ui.swingAt = now();
        ui.swingSide = fx.x ?? 1;
        const dt = fx.v ?? 0;
        const ad = Math.abs(dt);
        const text = ad <= 32 ? 'PERFECT' : dt < 0 ? `EARLY ${Math.round(ad)}ms` : `LATE ${Math.round(ad)}ms`;
        ui.feedback = { text, at: now(), color: ad <= 32 ? '#4ade80' : ad <= 64 ? '#facc15' : '#f87171' };
        api.gameSfx?.('batSweet', { volumeScale: 0.7 });
        break;
      }
      case 'runs': {
        const r = fx.v ?? 0;
        ui.hit = { at: now(), side: fx.x ?? 1, runs: r };
        ui.history.push(String(r));
        api.gameSfx?.('batSweet');
        if (r === 6) api.gameSfx?.('boundarySix');
        else if (r === 4) api.gameSfx?.('boundaryFour');
        if (r >= 4) {
          api.shake(r === 6 ? 7 : 4);
          api.burst(210, CRICKET_BAT_Y - 30, r === 6 ? '#fde047' : '#38bdf8', r === 6 ? 32 : 20, 230);
        }
        api.pop(210, 300, fx.text ?? '', r === 6 ? '#fde047' : r === 4 ? '#7dd3fc' : '#f8fafc', r >= 4 ? 34 : 22);
        if (sim.streak >= 2 && r >= 4) api.pop(210, 336, `BOUNDARY STREAK x${sim.streak}`, '#f0abfc', 15);
        break;
      }
      case 'wicket':
        ui.history.push('W');
        api.gameSfx?.('wicketMiss');
        api.shake(6);
        api.burst(210, CRICKET_BAT_Y + 20, '#fef3c7', 20, 200);
        api.pop(210, 300, fx.text ?? 'OUT!', '#f87171', 34);
        break;
      case 'ready':
        ui.hit = null;
        if (ui.history.length >= 6 && sim.ball % 6 === 0) ui.history = [];
        break;
      case 'overDone':
        api.gameSfx?.('boundaryFour', { volumeScale: 0.8 });
        api.pop(210, 260, `END OF OVER ${fx.x}`, '#f8fafc', 18);
        break;
      default:
        break;
    }
  },
  draw: (g, sim, ui, t) => {
    if (!ui.scene) ui.scene = renderScene();
    if (ui.scene) g.drawImage(ui.scene, 0, 0, CRICKET_W, CRICKET_H);
    const d = sim.delivery;

    // bowler
    const run = sim.phase === 'runup' ? sim.phaseMs / 1100 : 1;
    const bwY = CRICKET_RELEASE_Y - 16 - (1 - run) * 30;
    const bwX = 214 + (1 - run) * 8;
    const bob = sim.phase === 'runup' ? Math.abs(Math.sin(sim.phaseMs / 70)) * 3 : 0;
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(bwX, bwY - bob);
    g.lineTo(bwX, bwY + 14 - bob);
    g.moveTo(bwX, bwY + 14 - bob);
    g.lineTo(bwX - 4, bwY + 24);
    g.moveTo(bwX, bwY + 14 - bob);
    g.lineTo(bwX + 4, bwY + 24);
    const arm = sim.phase === 'runup' && run > 0.8 ? (run - 0.8) * 5 : sim.phase === 'flight' ? 1 : 0;
    g.moveTo(bwX, bwY + 2 - bob);
    g.lineTo(bwX + 6 * Math.cos(-Math.PI / 2 + arm * Math.PI), bwY + 2 - bob + 10 * Math.sin(-Math.PI / 2 + arm * Math.PI));
    g.stroke();
    circle(g, bwX, bwY - 6 - bob, 4, '#c68642');

    // ball (perspective + bounce)
    const k = sim.progress();
    if (sim.phase === 'flight' || (sim.phase === 'result' && !ui.hit)) {
      const kk = sim.phase === 'result' ? Math.min(1.25, 1 + sim.phaseMs / 1500) : k;
      const sc = 0.3 + 0.7 * Math.min(1.2, kk);
      const gy = CRICKET_RELEASE_Y + (CRICKET_BAT_Y - CRICKET_RELEASE_Y) * kk;
      const x = laneX(sim, kk);
      const kb = d.bounceAt;
      const h = kk < kb ? 70 * (1 - kk / kb) : (BOUNCE_H[d.length] ?? 40) * Math.min(1, (kk - kb) / Math.max(0.05, 1 - kb));
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.ellipse(x, gy, 6 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
      g.fill();
      if (kk >= kb && kk < kb + 0.04) circle(g, laneX(sim, kb), CRICKET_RELEASE_Y + (CRICKET_BAT_Y - CRICKET_RELEASE_Y) * kb, 8 * sc, 'rgba(255,255,255,0.25)');
      circle(g, x, gy - h * sc, 7 * sc, gloss(g, x, gy - h * sc, 7 * sc, '#fca5a5', '#991b1b'));
      // Rotating stitched seam on the cricket ball.
      const seamAng = kk * 14;
      g.save();
      g.translate(x, gy - h * sc);
      g.rotate(seamAng);
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = Math.max(1, 1.3 * sc);
      g.beginPath();
      g.arc(0, 0, 5.5 * sc, -0.7, 0.7);
      g.stroke();
      g.restore();
    }
    // struck ball flying away with flight trail
    if (ui.hit) {
      const e = Math.min(1, (now() - ui.hit.at) / 1100);
      const dir = ui.hit.side === 1 ? -1 : 1;
      const reach = ui.hit.runs === 6 ? 1.4 : ui.hit.runs === 4 ? 1.1 : 0.6;
      for (let ti = 3; ti >= 1; ti -= 1) {
        const te = Math.max(0, e - ti * 0.045);
        const tx = 210 + dir * te * 260 * reach;
        const ty = CRICKET_BAT_Y - 30 - te * 330 * reach + (ui.hit.runs === 6 ? 0 : te * te * 200 * reach);
        circle(g, tx, ty, Math.max(1.5, (7 - ti * 1.4) * (1 - te * 0.5)), `rgba(254, 202, 202, ${0.35 - ti * 0.08})`);
      }
      const x = 210 + dir * e * 260 * reach;
      const y = CRICKET_BAT_Y - 30 - e * 330 * reach + (ui.hit.runs === 6 ? 0 : e * e * 200 * reach);
      circle(g, x, y, 7 * (1 - e * 0.6), gloss(g, x, y, 7, '#fca5a5', '#991b1b'));
    }

    // stumps at the batting end
    const wicketFall = sim.phase === 'result' && sim.lastCall === 'BOWLED!' ? Math.min(1, sim.phaseMs / 250) : 0;
    for (const [i, dx] of [-12, 0, 12].entries()) {
      g.save();
      g.translate(210 + dx, CRICKET_BAT_Y + 46);
      g.rotate((i - 1) * 0.5 * wicketFall);
      rrect(g, -3, -60, 6, 60, 2, '#fef3c7', '#a16207', 1);
      g.restore();
    }
    if (!wicketFall) rrect(g, 194, CRICKET_BAT_Y - 16, 32, 4, 2, '#fbbf24');

    // batsman (from behind) with contact shadow, pads, gloves, helmet & bat
    const bx = 196;
    const by = CRICKET_BAT_Y + 70;
    g.fillStyle = 'rgba(0,0,0,0.32)';
    g.beginPath();
    g.ellipse(bx, by + 27, 20, 6, 0, 0, Math.PI * 2);
    g.fill();

    artPath(g,'M-12 -13 -14 -40 -20 -48 -11 -58H11L20 -48 14 -40 12 -13Z','#ffbd38',bx,by);
    artPath(g,'M-16 -51 -10 -58 0 -52 10 -58 16 -51 0 -42Z','#12285a',bx,by);
    label(g,'17',bx,by-31,15,'#152348','center',900);
    // Leg pads with knee rolls.
    rrect(g, bx - 13, by - 14, 11, 40, 4, '#f8fafc', '#94a3b8', 1);
    rrect(g, bx + 2, by - 14, 11, 40, 4, '#f8fafc', '#94a3b8', 1);
    // Batting gloves.
    circle(g, bx + 11, by - 34, 5, '#e2e8f0', '#64748b', 1);
    circle(g, bx, by - 70, 12, '#1e3a8a', '#0f172a', 1);
    rrect(g, bx - 12, by - 72, 24, 8, 3, '#1e40af');
    const since = now() - ui.swingAt;
    const sw = since < 380 ? Math.sin((since / 380) * Math.PI) : 0;
    const swingDir = ui.swingSide === 1 ? -1 : 1;
    const ang = sim.phase === 'flight' || since < 380 ? -0.4 + sw * 2.2 * swingDir : -0.4;
    g.save();
    g.translate(bx + 10, by - 40);
    g.rotate(ang);
    rrect(g, -4, -6, 8, 18, 3, '#1f2937');
    rrect(g, -7, 10, 14, 52, 4, '#e8c27a', '#a16207', 1.2);
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(-2, 12, 4, 46);
    g.restore();

    // timing feedback
    if (ui.feedback && now() - ui.feedback.at < 1200) label(g, ui.feedback.text, 210, 210, 16, ui.feedback.color, 'center', 900);

    // tap hints
    if (sim.phase === 'flight' && sim.swingAtMs < 0) {
      const pulse = 0.65 + 0.35 * Math.sin(t / 120);
      label(g, '◀ LEFT', 50, 618, 14, `rgba(255,255,255,${pulse})`, 'center', 900);
      label(g, 'RIGHT ▶', 370, 618, 14, `rgba(255,255,255,${pulse})`, 'center', 900);
    } else if (sim.ball === 0 && sim.phase === 'runup') {
      label(g, 'Tap the side the ball is on as it reaches you', 210, 618, 13, '#f8fafc', 'center', 800);
    }

    // scoreboard
    rrect(g, 8, 6, CRICKET_W - 16, 42, 10, 'rgba(15,23,42,0.85)', 'rgba(255,255,255,0.25)');
    label(g, `${sim.runs}/${sim.wicketsLost}`, 22, 27, 22, '#fde047', 'left', 900);
    label(g, `OVERS ${Math.floor(sim.ball / 6)}.${sim.ball % 6}/${sim.totalBalls / 6}`, 120, 21, 10, '#cbd5e1', 'left', 700);
    label(g, `WICKETS LEFT ${sim.maxWickets - sim.wicketsLost}`, 120, 36, 10, '#cbd5e1', 'left', 700);
    ui.history.slice(-6).forEach((h, i) => {
      const cx = 268 + i * 22;
      const col = h === 'W' ? '#ef4444' : h === '6' ? '#eab308' : h === '4' ? '#0ea5e9' : 'rgba(148,163,184,0.4)';
      circle(g, cx, 27, 9, col);
      label(g, h, cx, 27, 10, '#0f172a', 'center', 900);
    });
    g.lineCap = 'butt';
  },
};

export default function CricketHitGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={client} />;
}
