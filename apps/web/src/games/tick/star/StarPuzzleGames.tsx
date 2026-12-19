import {
  LEOPARD_RELIC_HUNT, MOONWOLF_TRAIL, PIGGY_VAULT_PUZZLE,
  STAR_W, STAR_H, type StarPuzzleSim, type TickConfigBase, type TickGameDefinition,
} from '@caseno/shared/gaming';
import type { GameEngineProps } from '../../core/types';
import type { TickClientGame } from '../client-types';
import { TickCanvasGame } from '../TickCanvasGame';

type Ui = { pending: number | null };
type Theme = { bg: string; panel: string; text: string; accent: string; symbol: string; prompt: string; texture: 'spots' | 'stars' | 'coins' };
const THEMES: Record<string, Theme> = {
  'leopard-relic-hunt': { bg: '#172c1c', panel: '#285239', text: '#fff3c1', accent: '#ffbd55', symbol: '◆', prompt: 'Find relic', texture: 'spots' },
  'moonwolf-trail': { bg: '#11182d', panel: '#263653', text: '#e2e8ff', accent: '#9be8ff', symbol: '✧', prompt: 'Follow three tracks', texture: 'stars' },
  'piggy-vault-puzzle': { bg: '#41243a', panel: '#743852', text: '#fff0f3', accent: '#ffd270', symbol: '●', prompt: 'Make this sum', texture: 'coins' },
};

const grid = { x: 25, y: 153, cell: 96, gap: 11 };
function tileIndex(x: number, y: number): number | null {
  const dx = x - grid.x;
  const dy = y - grid.y;
  if (dx < 0 || dy < 0) return null;
  const pitch = grid.cell + grid.gap;
  const col = Math.floor(dx / pitch);
  const row = Math.floor(dy / pitch);
  return col < 3 && row < 3 && dx % pitch < grid.cell && dy % pitch < grid.cell ? row * 3 + col : null;
}

function drawText(g: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color: string, bold = false) {
  g.fillStyle = color;
  g.font = (bold ? '700 ' : '500 ') + size + 'px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(value, x, y);
}
function shape(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (stroke) { g.lineWidth = 2; g.strokeStyle = stroke; g.stroke(); }
}

function makeClient(def: TickGameDefinition<TickConfigBase, StarPuzzleSim>): TickClientGame<TickConfigBase, StarPuzzleSim, Ui> {
  const theme = THEMES[def.meta.id]!;
  return {
    def, backdrop: theme.bg, initUi: () => ({ pending: null }),
    pointerDown: (sim, p, ui) => {
      if (sim.elapsedMs >= sim.nextInputMs) ui.pending = tileIndex(p.x, p.y);
    },
    keyDown: (sim, key, ui) => {
      if (/^[1-9]$/.test(key) && sim.elapsedMs >= sim.nextInputMs) ui.pending = Number(key) - 1;
    },
    tick: (sim, ui) => {
      if (ui.pending === null || sim.elapsedMs < sim.nextInputMs) return null;
      const next = ui.pending;
      ui.pending = null;
      return [next];
    },
    hud: (sim) => [
      { label: 'Cleared', value: sim.cleared, tone: 'good' },
      { label: 'Mistakes', value: sim.mistakes },
    ],
    onFx: (fx, api) => {
      if (fx.kind === 'good') {
        api.burst(STAR_W / 2, 112, theme.accent, 15, 100);
        api.pop(STAR_W / 2, 130, fx.text ?? '', theme.accent, 22);
      }
      if (fx.kind === 'bad') api.pop(STAR_W / 2, 130, '−10', '#ffb4ad', 20);
    },
    draw: (g, sim) => {
      const bg = g.createLinearGradient(0, 0, STAR_W, STAR_H);
      bg.addColorStop(0, theme.bg);
      bg.addColorStop(1, '#10151e');
      g.fillStyle = bg;
      g.fillRect(0, 0, STAR_W, STAR_H);
      // Original thematic background using geometric patterns, not third-party artwork.
      for (let i = 0; i < 28; i++) {
        const x = (i * 79 + 13) % STAR_W;
        const y = (i * 47 + 9) % STAR_H;
        g.globalAlpha = 0.13;
        g.fillStyle = theme.accent;
        g.beginPath();
        if (theme.texture === 'spots') g.ellipse(x, y, 13, 8, i, 0, Math.PI * 2);
        else g.arc(x, y, theme.texture === 'stars' ? 2 + i % 2 : 8, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      drawText(g, def.meta.name, STAR_W / 2, 27, 21, theme.text, true);
      shape(g, 25, 51, 310, 86, 18, theme.panel, theme.accent);
      drawText(g, theme.prompt, STAR_W / 2, 72, 13, theme.text);
      const goal = sim.kind === 'moonwolf-trail'
        ? [0, 1, 2].map((n) => (n < sim.selected.length ? '✓' : String(sim.goal + n))).join('   →   ')
        : String(sim.goal);
      drawText(g, goal, STAR_W / 2, 107, 30, theme.accent, true);
      for (let i = 0; i < 9; i++) {
        const x = grid.x + (i % 3) * (grid.cell + grid.gap);
        const y = grid.y + Math.floor(i / 3) * (grid.cell + grid.gap);
        const selected = sim.selected.includes(i);
        shape(g, x, y, grid.cell, grid.cell, 15, selected ? theme.accent : theme.panel, theme.accent);
        const text = selected ? theme.bg : theme.text;
        drawText(g, theme.symbol, x + 48, y + 17, 13, text);
        drawText(g, String(sim.board[i]), x + 48, y + 50, 38, text, true);
        drawText(g, 'Key ' + (i + 1), x + 48, y + 80, 11, text);
      }
      drawText(g, 'Tap a tile or use keys 1–9', STAR_W / 2, 469, 13, theme.text);
    },
  };
}

const leopard = makeClient(LEOPARD_RELIC_HUNT);
const wolf = makeClient(MOONWOLF_TRAIL);
const piggy = makeClient(PIGGY_VAULT_PUZZLE);

export function LeopardRelicHuntGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={leopard} />;
}
export function MoonwolfTrailGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={wolf} />;
}
export function PiggyVaultPuzzleGame(props: GameEngineProps) {
  return <TickCanvasGame {...props} game={piggy} />;
}
