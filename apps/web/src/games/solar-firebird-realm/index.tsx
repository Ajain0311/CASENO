import { useMemo } from 'react';
import { SOLAR_FIREBIRD_REALM, type SolarFirebirdRealmSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { StarPhaserHost, type StarPhaserGame } from '../star-kit/StarPhaserHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSolarFirebirdAssets, type SolarFirebirdAssets } from './assets';
import { SolarFirebirdPhaserBridge } from './scene';

export default function SolarFirebirdRealmGame(props: GameEngineProps) {
  const game = useMemo<StarPhaserGame<never, SolarFirebirdRealmSim, SolarFirebirdAssets>>(
    () => ({
      def: SOLAR_FIREBIRD_REALM,
      theme: {
        accent: '#f97316',
        accentSecondary: '#fde047',
        bgGradient: 'radial-gradient(circle at 50% 30%, #7f1d1d, #140504 82%)',
        backdrop: 'linear-gradient(180deg, #7f1d1d, #140504)',
        tagline: '360° Phoenix Sky Sanctum • Solar Beam & Nova',
        badgeText: 'Phaser Arena',
      },
      howToSteps: [
        { title: 'Aim Your Solar Cone', caption: 'Ash Phantoms & Obsidian Golems exposed in your amber beam take 2x Firebolt damage!' },
        { title: 'Kindle Phoenix Braziers', caption: 'Clear Braziers to drop Plume Relics upgrading into Lv.3 Triple Firebolts.' },
        { title: 'Unleash Solar Nova', caption: 'Press Space / Shift when surrounded to blast every raider within 225px!' },
      ],
      loadAssets: loadSolarFirebirdAssets,
      createSceneBridge: () => new SolarFirebirdPhaserBridge(),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.world, w, h, 'rgba(127,29,29,0.52)', 'rgba(20,5,4,0.9)', 0, 0);
        const hx = w * 0.36, hy = h * 0.56;
        g.fillStyle = 'rgba(249,115,22,0.28)';
        g.beginPath(); g.moveTo(hx, hy); g.arc(hx, hy, 120, -0.35 + Math.sin(tSec * 2) * 0.25, 0.35 + Math.sin(tSec * 2) * 0.25); g.closePath(); g.fill();
        drawCutoutSprite(g, assets.hero, hx, hy, 56, 56);
        drawCutoutSprite(g, assets.prop, w * 0.72, h * 0.48, 52, 52);
      },
      hud: (sim) => [
        { label: 'Hearts', value: `${'🔥'.repeat(sim.hearts)}${'·'.repeat(Math.max(0, 3 - sim.hearts))}`, tone: sim.hearts === 1 ? 'bad' : 'good' },
        { label: 'Plume', value: `Lv.${sim.flameLv}`, tone: 'accent' },
        { label: 'Slain', value: `${sim.slain}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Phantoms & Braziers Cleared',
        statValue: `${sim.slain} slain • ${sim.braziersLit} braziers`,
        tip:
          sim.hearts <= 0
            ? 'Sweep your Solar Cone across incoming Ash Phantoms so bolts strike for 2x Flame damage!'
            : sim.score >= target
              ? 'Lord of the Phoenix Sanctum! Lv.3 Triple Firebolts clear whole swarms cleanly.'
              : 'Collect dropped Feather Relics immediately to unlock Lv.3 Triple Firebolts.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.foes.length / 40, intensity: Math.min(1, 0.4 + sim.foes.length * 0.05) }),
      environmentSrc: (a) => a.world.src,
    }),
    [],
  );

  return <StarPhaserHost {...props} game={game} />;
}
