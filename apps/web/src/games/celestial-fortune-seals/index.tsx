import { useMemo } from 'react';
import { CELESTIAL_FORTUNE_SEALS, type CelestialFortuneSealsSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadCelestialAssets, type CelestialAssets } from './assets';
import { CelestialPhaserBridge } from './scene';

export default function CelestialFortuneSealsGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, CelestialFortuneSealsSim, CelestialAssets>>(
    () => ({
      def: CELESTIAL_FORTUNE_SEALS,
      theme: {
        accent: '#facc15',
        accentSecondary: '#a855f7',
        bgGradient: 'radial-gradient(circle at 50% 30%, #312e81, #070918 82%)',
        backdrop: 'linear-gradient(180deg, #312e81, #070918)',
        tagline: '360° Astral Shrine • Starlight Cone & Supernova Pulse',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Sweep Your Starlight Cone', caption: 'Void Wisps & Meteor Golems solidify inside your golden beam taking 2x Starbolt damage!' },
        { title: 'Shatter Sealed Zodiac Urns', caption: 'Clear floating Urns to drop Star Relics upgrading into Lv.3 Triple Starbolts.' },
        { title: 'Cast Supernova Pulse', caption: 'Press Space / Shift when surrounded to blast every raider within 225px!' },
      ],
      loadAssets: loadCelestialAssets,
      createSceneBridge: () => new CelestialPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(49,46,129,0.52)', 'rgba(7,9,24,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(250,204,21,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Lamps', value: `${'🏮'.repeat(sim.lamps)}${'·'.repeat(Math.max(0, 3 - sim.lamps))}`, tone: sim.lamps === 1 ? 'bad' : 'good' },
        { label: 'Starbolt', value: `Lv.${sim.starLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Wisps & Zodiac Urns Cleared',
        statValue: `${sim.slain} slain • ${sim.urnsLit} urns`,
        tip:
          sim.lamps <= 0
            ? 'Sweep beams over approaching Void Wisps so every shot hits for 2x Starbolt damage!'
            : sim.score >= target
              ? 'Grand Astral Keeper! Lv.3 Triple Starbolts plus Supernova Pulses melt entire waves.'
              : 'Collect dropped Zodiac Relics immediately to unlock Triple Starbolt spreads.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
