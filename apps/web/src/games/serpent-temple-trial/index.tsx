import { useMemo, useRef } from 'react';
import { SERPENT_TEMPLE_TRIAL, type SerpentTempleTrialSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSerpentAssets, type SerpentAssets } from './assets';
import { handleSerpentFx } from './fx';
import { drawSerpentScene } from './scene';

export default function SerpentTempleTrialGame(props: GameEngineProps) {
  const degRef = useRef(0);

  const game = useMemo<StarClientGame<never, SerpentTempleTrialSim, Record<string, never>, SerpentAssets>>(
    () => ({
      def: SERPENT_TEMPLE_TRIAL,
      theme: {
        accent: '#34d399',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #064e3b, #02120d 82%)',
        backdrop: 'linear-gradient(180deg, #064e3b, #02120d)',
        tagline: '360° Kinetic Jade Serpent • Lotus Combos & Venom Dash',
        badgeText: 'Kinetic Serpent',
      },
      howToSteps: [
        { title: 'Steer the Jade Serpent 360°', caption: 'Move pointer / drag (or turn with A/D) smoothly across the sacred Temple Mosaic.' },
        { title: 'Swallow Lotus Gems', caption: 'Collect Emerald & Gold Lotus Gems to lengthen your Jade Serpent and chain x6 combos!' },
        { title: 'Venom Dash Stone Idols', caption: 'Click or press Space to surge forward and smash right through deadly Stone Trap Idols!' },
      ],
      loadAssets: loadSerpentAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawSerpentScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(6,78,59,0.5)', 'rgba(2,18,13,0.9)', 0, 0);
        for (let s = 7; s >= 0; s--) {
          g.fillStyle = s === 0 ? '#facc15' : '#10b981';
          g.beginPath(); g.arc(w * 0.25 + (7 - s) * 24, h * 0.54 + Math.sin(tSec * 4 - s * 0.5) * 18, 16 - s * 0.6, 0, Math.PI * 2); g.fill();
        }
      },
      pointerDown: (_sim, p) => [[0, Math.round(p.x), Math.round(p.y)], [1, 0, 0]],
      pointerMove: (_sim, p) => [0, Math.round(p.x), Math.round(p.y)],
      keyDown: (_sim, key) => (key === ' ' || key === 'Shift' ? [1, 0, 0] : null),
      tick: (sim, _ui, keys) => {
        let turn = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) turn -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) turn += 1;
        if (turn !== 0) {
          degRef.current = (((Math.round((sim.targetAngle * 180) / Math.PI) + turn * 18) % 360) + 360) % 360;
          return [2, degRef.current, 0];
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleSerpentFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Hearts', value: `${'💚'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Idols', value: `${sim.idolsSmashed}`, tone: 'accent' },
        { label: 'Length', value: `${sim.tailLen}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Lotus Gems & Idols Cleared',
        statValue: `${sim.gemsEaten} gems • ${sim.idolsSmashed} idols shattered`,
        tip:
          sim.hearts <= 0
            ? 'Steer wide around Stone Trap Idols unless Venom Dash gold aura is active!'
            : sim.score >= target
              ? 'Grand Temple Serpent! Turning continuous Lotus streaks into Idol shatters maximizes x6 chains.'
              : 'Aim Venom Dash directly into crowded Stone Idols once your cooldown refreshes.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.tailLen / 55, intensity: sim.dashMs > 0 ? 0.92 : 0.48 }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
