import { useMemo, useRef } from 'react';
import { MUMMY_RELIC_VAULT, type MummyRelicVaultSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadMummyAssets, type Mummy3DAssets } from './assets';
import { handleMummyFx } from './fx';
import { drawMummyOverlay, initMummy3D, updateMummy3D, type Mummy3DSceneState } from './scene';

export default function MummyRelicVaultGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const ramRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, MummyRelicVaultSim, Mummy3DSceneState, Mummy3DAssets>>(
    () => ({
      def: MUMMY_RELIC_VAULT,
      theme: {
        accent: '#fbbf24',
        accentSecondary: '#38bdf8',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #140802 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #140802)',
        tagline: '3D Pyramid Sepulchre • Ankh Ram & Sarcophagus Escape',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Pilot the Tomb Chariot', caption: 'Steer down golden sandstone halls with pointer drag or A/D scooping Ankhs.' },
        { title: 'Deploy Ankh Ram Charge', caption: 'Hold Space / Shift (or touch hold) to smash Sealed Sarcophagi cleanly!' },
        { title: 'Vault Braziers & Pits', caption: 'Tap W / Up or VAULT over blazing Fire Braziers and Scarab Pits.' },
      ],
      loadAssets: loadMummyAssets,
      init3d: initMummy3D,
      update3d: updateMummy3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawMummyOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(120,53,15,0.45)', 'rgba(20,8,2,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        ramRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (ramRef.current) { ramRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleMummyFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Scarabs', value: `${'🪲'.repeat(sim.scarabs)}${'·'.repeat(Math.max(0, 3 - sim.scarabs))}`, tone: sim.scarabs === 1 ? 'bad' : 'good' },
        { label: 'Tombs', value: `${sim.tombsSmashed}`, tone: 'accent' },
        { label: 'Ankhs', value: `${sim.ankhs}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Tombs & Ankhs Cleared',
        statValue: `${sim.tombsSmashed} tombs • ${sim.ankhs} ankhs`,
        tip:
          sim.scarabs <= 0
            ? 'Vault cleanly over blazing Fire Braziers & Scarab Pits with W/Up!'
            : sim.score >= target
              ? 'Pharaoh of the Sepulchre! Eye of Horus orbs keep your tomb sprint unstoppable.'
              : 'Release Ankh Ram between tomb rows so energy recovers quickly.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.ramming ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
