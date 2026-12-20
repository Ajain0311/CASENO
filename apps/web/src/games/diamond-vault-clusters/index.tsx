import { useMemo, useRef } from 'react';
import { DIAMOND_VAULT_CLUSTERS, type DiamondVaultClustersSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadDiamondAssets, type Diamond3DAssets } from './assets';
import { handleDiamondFx } from './fx';
import { drawDiamondOverlay, initDiamond3D, updateDiamond3D, type Diamond3DSceneState } from './scene';

export default function DiamondVaultClustersGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const drillRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, DiamondVaultClustersSim, Diamond3DSceneState, Diamond3DAssets>>(
    () => ({
      def: DIAMOND_VAULT_CLUSTERS,
      theme: {
        accent: '#60a5fa',
        accentSecondary: '#facc15',
        bgGradient: 'radial-gradient(circle at 50% 30%, #1e3a8a, #050a1a 82%)',
        backdrop: 'linear-gradient(180deg, #1e3a8a, #050a1a)',
        tagline: '3D Sapphire Vault Railcar • Sonic Drill & Diamonds',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Steer the Sapphire Railcar', caption: 'Carve down the subterranean crystal track with pointer or A/D scooping Star Diamonds.' },
        { title: 'Engage Sonic Drill', caption: 'Hold Space / Shift (or touch hold) to bore clean through towering Quartz Walls!' },
        { title: 'Hop Lasers & Acid Pools', caption: 'Tap W / Up or HOP cleanly over crimson Laser Tripwires and green Acid Pools.' },
      ],
      loadAssets: loadDiamondAssets,
      init3d: initDiamond3D,
      update3d: updateDiamond3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawDiamondOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(30,58,138,0.45)', 'rgba(5,10,26,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        drillRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (drillRef.current) { drillRef.current = false; return [3]; } return null; },
      keyDown: (_sim, key) => {
        if (key === ' ' || key === 'Shift') return [2];
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return [1];
        return null;
      },
      keyUp: (_sim, key) => (key === ' ' || key === 'Shift' ? [3] : null),
      tick: (_sim, _ui, keys) => {
        let dir = 0;
        if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) dir -= 1;
        if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) dir += 1;
        if (dir !== 0) {
          steerXRef.current = Math.max(0, Math.min(1, steerXRef.current + dir * 0.045));
          const qx = Math.round(steerXRef.current * 200);
          if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        }
        return null;
      },
      onFx: (fx, fxEngine, volume) => handleDiamondFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Plates', value: `${'💎'.repeat(sim.plates)}${'·'.repeat(Math.max(0, 3 - sim.plates))}`, tone: sim.plates === 1 ? 'bad' : 'good' },
        { label: 'Quartz', value: `${sim.quartzSmashed}`, tone: 'accent' },
        { label: 'Gems', value: `${sim.diamonds}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Quartz & Diamonds Cleared',
        statValue: `${sim.quartzSmashed} quartz • ${sim.diamonds} diamonds`,
        tip:
          sim.plates <= 0
            ? 'Hop cleanly over low Lasers and green Acid Pools with W/Up while carving lanes!'
            : sim.score >= target
              ? 'Master Vault Miner! Sonic Overdrive cells turn thick Quartz corridors into effortless x6 chains.'
              : 'Pulse Sonic Drill only right before smashing Quartz walls so charge recovers fast.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.drilling ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
