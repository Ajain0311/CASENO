import { useMemo } from 'react';
import { JEWEL_CLUSTER_GALLERY, type JewelClusterGallerySim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarGameHost, type StarClientGame } from '../star-kit/StarGameHost';
import { drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadJewelGalleryAssets, type JewelGalleryAssets } from './assets';
import { handleJewelGalleryFx } from './fx';
import { drawJewelGalleryScene, hitJewelGalleryAction } from './scene';

export default function JewelClusterGalleryGame(props: GameEngineProps) {
  const game = useMemo<StarClientGame<never, JewelClusterGallerySim, Record<string, never>, JewelGalleryAssets>>(
    () => ({
      def: JEWEL_CLUSTER_GALLERY,
      theme: {
        accent: '#38bdf8',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #312e81, #09071a 82%)',
        backdrop: 'linear-gradient(180deg, #312e81, #09071a)',
        tagline: 'Royal 6×12 Jewel Cascade • Gravity Chains & Slams',
        badgeText: 'Jewel Matrix',
      },
      howToSteps: [
        { title: 'Steer & Rotate Jewel Pairs', caption: 'Slide A/D (or tap sides) and rotate with W/Up to line up matching Sapphires, Rubies, Emeralds & Topaz.' },
        { title: 'Link 4+ Matching Cuts', caption: 'Touch 4 or more same-colored Gems horizontally or vertically to shatter them into points!' },
        { title: 'Hard-Slam Gravity Chains', caption: 'Press Space / Down cleanly for drop points & trigger multi-level Royal Gravity Cascades!' },
      ],
      loadAssets: loadJewelGalleryAssets,
      draw: (g, sim, _ui, nowMs, _cfg, rm, low, assets) => drawJewelGalleryScene(g, sim, nowMs, rm, low, assets),
      drawHowToStep: (g, step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(49,46,129,0.5)', 'rgba(9,7,26,0.9)', 0, 0);
        for (let i = 0; i < 4; i++) {
          g.fillStyle = step >= 1 ? '#facc15' : '#0284c7';
          g.beginPath(); g.roundRect(w * 0.32 + i * 38, h * 0.56 + (i === 0 ? Math.sin(tSec * 4) * 10 : 0), 32, 32, 7); g.fill();
        }
      },
      pointerDown: (sim, p) => hitJewelGalleryAction(p.x, p.y, sim),
      keyDown: (_sim, key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return [0, 0, 0];
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return [1, 0, 0];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [2, 0, 0];
        if (key === ' ' || key === 'ArrowDown' || key === 's' || key === 'S') return [3, 0, 0];
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleJewelGalleryFx(fx, fxEngine, volume),
      hud: (sim) => [
        { label: 'Shattered', value: `${sim.clears}`, tone: 'accent' },
        { label: 'Chains', value: `${sim.chains}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Royal Gems Shattered',
        statValue: `${sim.clears} gems • ${sim.chains} chains`,
        tip:
          sim.clears === 0
            ? 'Stack matching jewel cuts together—4 touching horizontally or vertically burst immediately!'
            : sim.score >= target
              ? 'Master Royal Jeweler! Multi-step gravity cascades stack rapid x6 chain bonuses.'
              : 'Align an extra gem bridge above a 3-stack before hard-dropping for instant cascades.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + Math.min(0.6, sim.chains * 0.04), intensity: Math.min(1, 0.35 + sim.streak * 0.1) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarGameHost {...props} game={game} />;
}
