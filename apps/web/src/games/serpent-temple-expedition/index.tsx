import { useMemo, useRef } from 'react';
import { SERPENT_TEMPLE_EXPEDITION, type SerpentTempleExpeditionSim } from '@caseno/shared/gaming';
import type { GameEngineProps } from '../core/types';
import { Star3DHost, type Star3DGame } from '../star-kit/Star3DHost';
import { drawCutoutSprite, drawWorldBackdrop } from '../star-kit/canvas-fx';
import { loadSerpentExpAssets, type SerpentExpAssets } from './assets';
import { handleSerpentExpFx } from './fx';
import { drawSerpentExpOverlay, initSerpentExp3D, updateSerpentExp3D, type SerpentExp3DState } from './scene';

export default function SerpentTempleExpeditionGame(props: GameEngineProps) {
  const steerXRef = useRef(0.5);
  const dashRef = useRef(false);
  const lastLoggedRef = useRef(100);

  const game = useMemo<Star3DGame<never, SerpentTempleExpeditionSim, SerpentExp3DState, SerpentExpAssets>>(
    () => ({
      def: SERPENT_TEMPLE_EXPEDITION,
      theme: {
        accent: '#facc15',
        accentSecondary: '#10b981',
        bgGradient: 'radial-gradient(circle at 50% 30%, #78350f, #140802 82%)',
        backdrop: 'linear-gradient(180deg, #78350f, #140802)',
        tagline: '3D Desert Canyon Scarab • Solar Dash & Wing Vault',
        badgeText: '3D WebGL',
      },
      howToSteps: [
        { title: 'Pilot the Canyon Scarab', caption: 'Steer smoothly with pointer drag or A/D down the sandstone canyon claiming Emerald Ankhs.' },
        { title: 'Smash Sandstone Seals', caption: 'Hold Space / Shift (or touch hold) for Solar Scarab Dash shattering Seals for x6 streaks!' },
        { title: 'Vault Saw Blades & Magma', caption: 'Tap W / Up or LEAP over crimson Saw Blades and glowing Magma Trenches.' },
      ],
      loadAssets: loadSerpentExpAssets,
      init3d: initSerpentExp3D,
      update3d: updateSerpentExp3D,
      drawOverlay: (g, sim, _ui, w, h, isTouch) => drawSerpentExpOverlay(g, sim, w, h, isTouch),
      drawHowToStep: (g, _step, tSec, w, h, assets) => {
        drawWorldBackdrop(g, assets.worldImg, w, h, 'rgba(120,53,15,0.45)', 'rgba(20,8,2,0.9)', 0, 0);
        drawCutoutSprite(g, assets.heroImg, w * 0.45 + Math.sin(tSec * 3.5) * 44, h * 0.56, 108, 96);
        drawCutoutSprite(g, assets.propImg, w * 0.74, h * 0.36, 72, 72);
      },
      pointerDown: (_sim, nx, ny) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200); lastLoggedRef.current = qx;
        if (nx > 0.74 && ny > 0.72) return [1];
        dashRef.current = true;
        return [[0, qx, 0], [2]];
      },
      pointerMove: (_sim, nx) => {
        steerXRef.current = nx;
        const qx = Math.round(nx * 200);
        if (Math.abs(qx - lastLoggedRef.current) >= 3) { lastLoggedRef.current = qx; return [0, qx, 0]; }
        return null;
      },
      pointerUp: () => { if (dashRef.current) { dashRef.current = false; return [3]; } return null; },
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
      onFx: (fx, fxEngine, volume) => handleSerpentExpFx(fx, fxEngine, volume, window.innerWidth, window.innerHeight),
      hud: (sim) => [
        { label: 'Shields', value: `${'🛡'.repeat(sim.shields)}${'·'.repeat(Math.max(0, 3 - sim.shields))}`, tone: sim.shields === 1 ? 'bad' : 'good' },
        { label: 'Seals', value: `${sim.sealsSmashed}`, tone: 'accent' },
        { label: 'Ankhs', value: `${sim.ankhs}`, tone: 'good' },
      ],
      comboOf: (sim) => ({ combo: sim.streak, maxCombo: 6, bestCombo: sim.bestStreak }),
      insightOf: (sim, target) => ({
        statLabel: 'Seals & Ankhs Cleared',
        statValue: `${sim.sealsSmashed} seals • ${sim.ankhs} ankhs`,
        tip:
          sim.shields <= 0
            ? 'Vault cleanly over spinning Saw Blades and Magma Trenches with W/Up!'
            : sim.score >= target
              ? 'Master Scarab Explorer! Solar Surge bursts smash through dense Seal lines cleanly.'
              : 'Engage Solar Dash just before Sandstone Seals to save charge for big lanes.',
      }),
      audioParams: (sim) => ({ tempoMul: 1 + sim.speed / 85, intensity: sim.dashing ? 0.92 : 0.5 }),
      environmentSrc: (a) => a.worldImg.src,
    }),
    [],
  );

  return <Star3DHost {...props} game={game} />;
}
