import { useMemo, useRef } from 'react';
import { JPR_W, JADE_PALACE_RELICS, type JadePalaceRelicsSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadJadePalaceAssets, type JadePalaceAssets } from './assets';
import { handleJadePalaceFx } from './fx';
import { drawJadePalaceScene } from './scene';

export default function JadePalaceRelicsGame(props: GameEngineProps) {
  const paddleTargetRef = useRef(JPR_W / 2);

  const game = useMemo<StarClientGame<never, JadePalaceRelicsSim, Record<string, never>, JadePalaceAssets>>(
    () => ({
      def: JADE_PALACE_RELICS,
      theme: {
        accent: '#10b981',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #03120e 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #03120e)',
        tagline: 'Imperial Ming Relic Breaker • Jade Dragon Orbs & Dynasty Magnet',
        badgeText: 'Jade Breaker',
      },
      howToSteps: [
        { title: 'Glide the Imperial Tray', caption: 'Slide smoothly across the temple rail with pointer drag or A/D to rebound the Jade Orb!' },
        { title: 'Bank Above Ceramic Rows', caption: 'Strike near tray edges to launch angled shots carving upper Ming Relic tiers.' },
        { title: 'Activate Dynasty Magnet', caption: 'Press Space to expand your tray +45% width whenever rapid wave rebounds drop wide!' },
      ],
      loadAssets: loadJadePalaceAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawJadePalaceScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,78,59,0.48)', 'rgba(3,18,14,0.9)', 0, 0);
        g.fillStyle = '#10b981';
        g.beginPath(); g.roundRect(w * 0.4 + Math.sin(tSec * 3) * 45, h * 0.72, 92, 16, 8); g.fill();
        g.fillStyle = '#fde047';
        g.beginPath(); g.arc(w * 0.52 + Math.cos(tSec * 4) * 40, h * 0.48, 10, 0, Math.PI * 2); g.fill();
      },
      pointerDown: (_sim, p) => {
        const x = Math.max(84, Math.min(JPR_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      pointerMove: (_sim, p) => {
        const x = Math.max(84, Math.min(JPR_W - 84, Math.round(p.x)));
        paddleTargetRef.current = x;
        return [0, x, 0];
      },
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, Math.round(paddleTargetRef.current), 0] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          paddleTargetRef.current = Math.max(84, Math.min(JPR_W - 84, Math.round(paddleTargetRef.current + dir * 24)));
          return [0, paddleTargetRef.current, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleJadePalaceFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Orbs', value: `${'🟢'.repeat(sim.orbs)}${'·'.repeat(Math.max(0, 3 - sim.orbs))}`, tone: sim.orbs === 1 ? 'bad' : 'good' },
        { label: 'Wave', value: `${sim.wave}`, tone: 'accent' },
        { label: 'Crushed', value: `${sim.crushed}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Ming Relics Shattered',
        statValue: `${sim.crushed} tiles • Wave ${sim.wave}`,
        tip:
          sim.orbs <= 0
            ? 'Activate Space Dynasty Magnet early whenever angled orbs rebound near screen edges!'
            : sim.score >= target
              ? 'Grand Imperial Curator! Upper wall bank rebounds sustain rapid x6 multiplier clears.'
              : 'Break side columns first to trap the Jade Dragon Orb above the top ceramic tier.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.wave * 0.1, intensity: Math.min(1, 0.4 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
