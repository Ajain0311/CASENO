import { useMemo } from 'react';
import { MOLTEN_TRIPLE_ALIGN, type MoltenTripleAlignSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadMoltenAssets, type MoltenAssets } from './assets';
import { MoltenPhaserBridge } from './scene';

export default function MoltenTripleAlignGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, MoltenTripleAlignSim, MoltenAssets>>(
    () => ({
      def: MOLTEN_TRIPLE_ALIGN,
      theme: {
        accent: '#f97316',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #9a3412, #140402 82%)',
        backdrop: 'linear-gradient(180deg, #9a3412, #140402)',
        tagline: '360° Forge Anvil Arena • Crucible Magnet & Quench Blast',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Surf the Foundry Floor', caption: 'Steer 360° with WASD / pointer drag scooping glowing Forge Ingots cleanly!' },
        { title: 'Trigger Gold Crucible Magnets', caption: 'Grab Gold Crucibles to ignite a 245px Vortex pulling nearby Ingots straight to you.' },
        { title: 'Cast Molten Quench Blast', caption: 'Press Space / Shift when Slag Blades close in to knock back every hazard within 190px!' },
      ],
      loadAssets: loadMoltenAssets,
      createSceneBridge: () => new MoltenPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(154,52,18,0.5)', 'rgba(20,4,2,0.9)', 0, 0);
        const hx = w * 0.42 + Math.cos(tSec * 2.4) * 32, hy = h * 0.54 + Math.sin(tSec * 2.4) * 18;
        g.strokeStyle = 'rgba(253,224,71,0.55)'; g.lineWidth = 2;
        g.beginPath(); g.arc(hx, hy, 54, 0, Math.PI * 2); g.stroke();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.46, 48, 48);
      },
      hud: (sim) => [
        { label: 'Gloves', value: `${'🧤'.repeat(sim.gloves)}${'·'.repeat(Math.max(0, 3 - sim.gloves))}`, tone: sim.gloves === 1 ? 'bad' : 'good' },
        { label: 'Magnet', value: sim.magnetMs > 0 ? `${(sim.magnetMs / 1000).toFixed(1)}s` : 'Ready', tone: 'accent' },
        { label: 'Ingots', value: `${sim.collected}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Forge Ingots Smelted',
        statValue: `${sim.collected} ingots • Best x${sim.bestStreak}`,
        tip:
          sim.gloves <= 0
            ? 'Hit Space / Shift right before spinning Slag Blades clip your forge to deflect them!'
            : sim.score >= target
              ? 'Grand Forgemaster! Chaining Gold Crucibles sustains effortless x6 multiplier sweeps.'
              : 'Prioritize Gold Crucibles whenever active so clustered Ingots vacuum straight into your cart.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.blades.length * 0.06, intensity: Math.min(1, 0.45 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
