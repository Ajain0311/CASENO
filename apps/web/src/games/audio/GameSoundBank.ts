import { audioEngine } from './AudioEngine';
import { audioMixer } from './AudioMixer';

export interface GameSoundOptions {
  volumeScale?: number;
  pitchShift?: number;
  pan?: number;
  step?: number;
}

interface ToneSpec {
  freq: number;
  endFreq?: number;
  dur: number;
  wave?: OscillatorType;
  gain?: number;
  delay?: number;
  attack?: number;
  fmFreq?: number;
  fmDepth?: number;
}

interface NoiseSpec {
  dur: number;
  filterType: BiquadFilterType;
  freq: number;
  endFreq?: number;
  q?: number;
  gain?: number;
  delay?: number;
}

interface GameSoundRecipe {
  cooldownMs?: number;
  jitter?: number;
  tones?: ToneSpec[];
  noise?: NoiseSpec;
}

const lastPlayedAt = new Map<string, number>();

const RECIPES: Record<string, Record<string, GameSoundRecipe>> = {
  'ocean-hunter': {
    cannonFire: {
      cooldownMs: 70, jitter: 0.05,
      tones: [
        { freq: 240, endFreq: 95, dur: 0.14, wave: 'triangle', gain: 0.2 },
        { freq: 520, endFreq: 190, dur: 0.09, wave: 'sine', gain: 0.12 },
      ],
      noise: { dur: 0.08, filterType: 'bandpass', freq: 520, endFreq: 240, q: 2.2, gain: 0.1 },
    },
    fishHit: {
      cooldownMs: 55, jitter: 0.06,
      tones: [{ freq: 340, endFreq: 210, dur: 0.08, wave: 'sine', gain: 0.15 }],
      noise: { dur: 0.05, filterType: 'lowpass', freq: 600, q: 1.5, gain: 0.07 },
    },
    fishCapture: {
      cooldownMs: 65, jitter: 0.04,
      tones: [
        { freq: 440, dur: 0.11, wave: 'sine', gain: 0.16 },
        { freq: 659.25, dur: 0.16, wave: 'triangle', gain: 0.15, delay: 0.05 },
      ],
    },
    rareReward: {
      cooldownMs: 140,
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'sine', gain: 0.17 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.16, delay: 0.06 },
        { freq: 783.99, dur: 0.18, wave: 'triangle', gain: 0.16, delay: 0.12 },
        { freq: 1046.5, dur: 0.26, wave: 'sine', gain: 0.14, delay: 0.18 },
      ],
    },
    comboStep: {
      cooldownMs: 80,
      tones: [
        { freq: 493.88, dur: 0.12, wave: 'triangle', gain: 0.15 },
        { freq: 739.99, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    bossAlert: {
      cooldownMs: 300,
      tones: [
        { freq: 165, endFreq: 120, dur: 0.35, wave: 'triangle', gain: 0.22 },
        { freq: 330, endFreq: 240, dur: 0.28, wave: 'sine', gain: 0.14, delay: 0.16 },
      ],
    },
  },
  'deep-sea-dive': {
    diveMove: {
      cooldownMs: 90, jitter: 0.05,
      tones: [{ freq: 140, endFreq: 185, dur: 0.12, wave: 'sine', gain: 0.11 }],
      noise: { dur: 0.12, filterType: 'bandpass', freq: 440, endFreq: 680, q: 2.5, gain: 0.08 },
    },
    treasureChime: {
      cooldownMs: 80, jitter: 0.03,
      tones: [
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.16 },
        { freq: 880, dur: 0.22, wave: 'sine', gain: 0.15, delay: 0.06 },
        { freq: 1174.66, dur: 0.25, wave: 'triangle', gain: 0.1, delay: 0.11 },
      ],
    },
    depthMilestone: {
      cooldownMs: 200,
      tones: [
        { freq: 293.66, dur: 0.25, wave: 'sine', gain: 0.17 },
        { freq: 440, dur: 0.32, wave: 'triangle', gain: 0.14, delay: 0.08 },
      ],
    },
    hazardHit: {
      cooldownMs: 120,
      tones: [{ freq: 135, endFreq: 65, dur: 0.2, wave: 'triangle', gain: 0.22 }],
      noise: { dur: 0.14, filterType: 'lowpass', freq: 320, q: 1.2, gain: 0.14 },
    },
  },
  'shark-hunter': {
    harpoonShot: {
      cooldownMs: 75, jitter: 0.04,
      tones: [{ freq: 320, endFreq: 110, dur: 0.13, wave: 'triangle', gain: 0.18 }],
      noise: { dur: 0.09, filterType: 'bandpass', freq: 900, endFreq: 350, q: 2.0, gain: 0.1 },
    },
    sharkHit: {
      cooldownMs: 65, jitter: 0.05,
      tones: [
        { freq: 180, endFreq: 90, dur: 0.14, wave: 'sawtooth', gain: 0.13 },
        { freq: 280, endFreq: 140, dur: 0.11, wave: 'sine', gain: 0.15 },
      ],
    },
    sharkCapture: {
      cooldownMs: 100,
      tones: [
        { freq: 392, dur: 0.12, wave: 'triangle', gain: 0.17 },
        { freq: 587.33, dur: 0.2, wave: 'sine', gain: 0.16, delay: 0.06 },
      ],
    },
    comboChain: {
      cooldownMs: 110,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'triangle', gain: 0.15 },
        { freq: 659.25, dur: 0.13, wave: 'sine', gain: 0.15, delay: 0.05 },
        { freq: 987.77, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.1 },
      ],
    },
  },
  'submarine-battle': {
    torpedoLaunch: {
      cooldownMs: 80, jitter: 0.04,
      tones: [
        { freq: 260, endFreq: 130, dur: 0.16, wave: 'triangle', gain: 0.18 },
        { freq: 540, endFreq: 760, dur: 0.09, wave: 'sine', gain: 0.1, delay: 0.02 },
      ],
      noise: { dur: 0.11, filterType: 'bandpass', freq: 500, endFreq: 850, q: 2.4, gain: 0.09 },
    },
    sonarPing: {
      cooldownMs: 180,
      tones: [
        { freq: 1120, dur: 0.28, wave: 'sine', gain: 0.14 },
        { freq: 1124, dur: 0.3, wave: 'sine', gain: 0.08, delay: 0.01 },
      ],
    },
    hullImpact: {
      cooldownMs: 90,
      tones: [{ freq: 110, endFreq: 52, dur: 0.22, wave: 'sawtooth', gain: 0.17 }],
      noise: { dur: 0.16, filterType: 'lowpass', freq: 380, q: 1.4, gain: 0.15 },
    },
    targetSunk: {
      cooldownMs: 110,
      tones: [
        { freq: 220, endFreq: 75, dur: 0.24, wave: 'triangle', gain: 0.2 },
        { freq: 659.25, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.08 },
      ],
      noise: { dur: 0.18, filterType: 'lowpass', freq: 560, endFreq: 160, q: 1.2, gain: 0.14 },
    },
  },
  'bubble-burst': {
    bubblePop: {
      cooldownMs: 45, jitter: 0.05,
      tones: [{ freq: 480, endFreq: 960, dur: 0.075, wave: 'sine', gain: 0.18 }],
    },
    chainAscend: {
      cooldownMs: 65,
      tones: [
        { freq: 587.33, dur: 0.1, wave: 'sine', gain: 0.16 },
        { freq: 783.99, dur: 0.14, wave: 'sine', gain: 0.15, delay: 0.045 },
      ],
    },
    largeClear: {
      cooldownMs: 140,
      tones: [
        { freq: 523.25, dur: 0.1, wave: 'sine', gain: 0.15 },
        { freq: 659.25, dur: 0.11, wave: 'sine', gain: 0.15, delay: 0.04 },
        { freq: 783.99, dur: 0.12, wave: 'sine', gain: 0.15, delay: 0.08 },
        { freq: 1046.5, dur: 0.2, wave: 'triangle', gain: 0.13, delay: 0.12 },
      ],
    },
    aimSnap: {
      cooldownMs: 60, jitter: 0.04,
      tones: [{ freq: 340, endFreq: 420, dur: 0.05, wave: 'sine', gain: 0.11 }],
    },
  },
  'nova-raid': {
    laserFire: {
      cooldownMs: 55, jitter: 0.04,
      tones: [
        { freq: 760, endFreq: 210, dur: 0.095, wave: 'sawtooth', gain: 0.11 },
        { freq: 1080, endFreq: 380, dur: 0.07, wave: 'sine', gain: 0.11 },
      ],
    },
    energyPickup: {
      cooldownMs: 70, jitter: 0.03,
      tones: [
        { freq: 587.33, dur: 0.1, wave: 'sine', gain: 0.15 },
        { freq: 880, dur: 0.16, wave: 'triangle', gain: 0.14, delay: 0.045 },
      ],
    },
    shieldActivate: {
      cooldownMs: 150,
      tones: [
        { freq: 280, endFreq: 680, dur: 0.24, wave: 'sine', gain: 0.16, fmFreq: 24, fmDepth: 35 },
        { freq: 560, endFreq: 840, dur: 0.22, wave: 'triangle', gain: 0.1, delay: 0.04 },
      ],
    },
    enemyExplode: {
      cooldownMs: 65, jitter: 0.06,
      tones: [{ freq: 175, endFreq: 48, dur: 0.2, wave: 'sawtooth', gain: 0.16 }],
      noise: { dur: 0.18, filterType: 'lowpass', freq: 920, endFreq: 180, q: 1.0, gain: 0.15 },
    },
    bossAlert: {
      cooldownMs: 300,
      tones: [
        { freq: 220, endFreq: 165, dur: 0.25, wave: 'sawtooth', gain: 0.14 },
        { freq: 440, endFreq: 330, dur: 0.25, wave: 'triangle', gain: 0.13, delay: 0.14 },
      ],
    },
  },
  'galaxy-defender': {
    plasmaShot: {
      cooldownMs: 55, jitter: 0.05,
      tones: [{ freq: 680, endFreq: 260, dur: 0.085, wave: 'triangle', gain: 0.14 }],
    },
    crystalPickup: {
      cooldownMs: 70,
      tones: [
        { freq: 740, dur: 0.11, wave: 'sine', gain: 0.15 },
        { freq: 1108.73, dur: 0.17, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    enemyHit: {
      cooldownMs: 60, jitter: 0.06,
      tones: [{ freq: 290, endFreq: 120, dur: 0.11, wave: 'square', gain: 0.09 }],
      noise: { dur: 0.08, filterType: 'bandpass', freq: 760, q: 1.8, gain: 0.09 },
    },
    waveTransition: {
      cooldownMs: 250,
      tones: [
        { freq: 392, dur: 0.13, wave: 'triangle', gain: 0.14 },
        { freq: 523.25, dur: 0.15, wave: 'sine', gain: 0.15, delay: 0.07 },
        { freq: 783.99, dur: 0.24, wave: 'sine', gain: 0.14, delay: 0.14 },
      ],
    },
  },
  'alien-attack': {
    alienVocal: {
      cooldownMs: 110, jitter: 0.08,
      tones: [{ freq: 420, endFreq: 690, dur: 0.14, wave: 'sine', gain: 0.15, fmFreq: 28, fmDepth: 65 }],
    },
    ufoSweep: {
      cooldownMs: 160,
      tones: [{ freq: 560, endFreq: 380, dur: 0.22, wave: 'triangle', gain: 0.12, fmFreq: 14, fmDepth: 42 }],
    },
    blasterFire: {
      cooldownMs: 60, jitter: 0.04,
      tones: [{ freq: 620, endFreq: 230, dur: 0.08, wave: 'sawtooth', gain: 0.1 }],
    },
    alienHit: {
      cooldownMs: 70, jitter: 0.06,
      tones: [
        { freq: 340, endFreq: 140, dur: 0.13, wave: 'triangle', gain: 0.16, fmFreq: 32, fmDepth: 40 },
      ],
    },
  },
  'asteroid-blast': {
    laserBurst: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 610, endFreq: 195, dur: 0.09, wave: 'triangle', gain: 0.14 }],
    },
    rockBreak: {
      cooldownMs: 65, jitter: 0.06,
      tones: [{ freq: 140, endFreq: 55, dur: 0.16, wave: 'triangle', gain: 0.19 }],
      noise: { dur: 0.13, filterType: 'lowpass', freq: 580, endFreq: 180, q: 1.3, gain: 0.15 },
    },
    mineralChime: {
      cooldownMs: 70, jitter: 0.03,
      tones: [
        { freq: 659.25, dur: 0.11, wave: 'sine', gain: 0.15 },
        { freq: 987.77, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.045 },
      ],
    },
    comboStep: {
      cooldownMs: 90,
      tones: [
        { freq: 440, dur: 0.1, wave: 'triangle', gain: 0.14 },
        { freq: 659.25, dur: 0.15, wave: 'sine', gain: 0.14, delay: 0.04 },
      ],
    },
  },
  'target-master': {
    shotFire: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 480, endFreq: 210, dur: 0.07, wave: 'triangle', gain: 0.14 }],
      noise: { dur: 0.04, filterType: 'highpass', freq: 1200, q: 1.2, gain: 0.08 },
    },
    zoneHit: {
      cooldownMs: 55, jitter: 0.03,
      tones: [{ freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.16 }],
    },
    bullseyeChime: {
      cooldownMs: 90,
      tones: [
        { freq: 783.99, dur: 0.14, wave: 'sine', gain: 0.17 },
        { freq: 1174.66, dur: 0.22, wave: 'triangle', gain: 0.15, delay: 0.05 },
      ],
    },
    streakNote: {
      cooldownMs: 80,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'triangle', gain: 0.15 },
        { freq: 783.99, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    countdownTick: {
      cooldownMs: 250,
      tones: [{ freq: 880, dur: 0.06, wave: 'sine', gain: 0.12 }],
    },
  },
  'highway-racer': {
    laneShift: {
      cooldownMs: 65, jitter: 0.05,
      noise: { dur: 0.08, filterType: 'bandpass', freq: 720, endFreq: 420, q: 2.0, gain: 0.1 },
      tones: [{ freq: 240, endFreq: 310, dur: 0.07, wave: 'sine', gain: 0.09 }],
    },
    nearMiss: {
      cooldownMs: 120,
      tones: [
        { freq: 420, endFreq: 240, dur: 0.14, wave: 'triangle', gain: 0.12 },
        { freq: 783.99, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
      noise: { dur: 0.12, filterType: 'bandpass', freq: 1100, endFreq: 380, q: 2.2, gain: 0.1 },
    },
    boostPickup: {
      cooldownMs: 100,
      tones: [
        { freq: 330, endFreq: 660, dur: 0.18, wave: 'triangle', gain: 0.16 },
        { freq: 660, dur: 0.14, wave: 'sine', gain: 0.12, delay: 0.08 },
      ],
    },
    crashImpact: {
      cooldownMs: 150,
      tones: [{ freq: 120, endFreq: 45, dur: 0.24, wave: 'sawtooth', gain: 0.2 }],
      noise: { dur: 0.2, filterType: 'lowpass', freq: 680, endFreq: 150, q: 1.1, gain: 0.18 },
    },
  },
  'bike-rush': {
    bikeLean: {
      cooldownMs: 65, jitter: 0.05,
      tones: [{ freq: 290, endFreq: 370, dur: 0.07, wave: 'triangle', gain: 0.1 }],
      noise: { dur: 0.07, filterType: 'bandpass', freq: 880, endFreq: 540, q: 2.4, gain: 0.09 },
    },
    nearPass: {
      cooldownMs: 120,
      tones: [{ freq: 520, endFreq: 260, dur: 0.13, wave: 'sawtooth', gain: 0.09 }],
      noise: { dur: 0.11, filterType: 'bandpass', freq: 1250, endFreq: 450, q: 2.0, gain: 0.09 },
    },
    milestoneChime: {
      cooldownMs: 120,
      tones: [
        { freq: 587.33, dur: 0.12, wave: 'triangle', gain: 0.15 },
        { freq: 880, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    bikeCrash: {
      cooldownMs: 150,
      tones: [{ freq: 145, endFreq: 50, dur: 0.22, wave: 'sawtooth', gain: 0.18 }],
      noise: { dur: 0.18, filterType: 'bandpass', freq: 620, q: 1.5, gain: 0.16 },
    },
  },
  'drift-master': {
    tireScreech: {
      cooldownMs: 140, jitter: 0.06,
      noise: { dur: 0.16, filterType: 'bandpass', freq: 1350, endFreq: 1050, q: 4.5, gain: 0.1 },
      tones: [{ freq: 640, endFreq: 590, dur: 0.12, wave: 'sine', gain: 0.05 }],
    },
    driftCombo: {
      cooldownMs: 90,
      tones: [
        { freq: 493.88, dur: 0.11, wave: 'triangle', gain: 0.15 },
        { freq: 739.99, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    apexBoost: {
      cooldownMs: 100,
      tones: [{ freq: 240, endFreq: 520, dur: 0.16, wave: 'triangle', gain: 0.16 }],
      noise: { dur: 0.08, filterType: 'lowpass', freq: 720, q: 1.4, gain: 0.1 },
    },
    barrierScrape: {
      cooldownMs: 130,
      tones: [{ freq: 155, endFreq: 68, dur: 0.18, wave: 'sawtooth', gain: 0.16 }],
      noise: { dur: 0.14, filterType: 'bandpass', freq: 940, q: 1.8, gain: 0.13 },
    },
  },
  'boat-racing': {
    waterSpray: {
      cooldownMs: 90, jitter: 0.06,
      noise: { dur: 0.13, filterType: 'bandpass', freq: 920, endFreq: 480, q: 1.8, gain: 0.13 },
    },
    gateClear: {
      cooldownMs: 85,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'sine', gain: 0.16 },
        { freq: 659.25, dur: 0.15, wave: 'triangle', gain: 0.14, delay: 0.045 },
      ],
    },
    wakeBoost: {
      cooldownMs: 120,
      tones: [{ freq: 280, endFreq: 560, dur: 0.18, wave: 'triangle', gain: 0.15 }],
      noise: { dur: 0.15, filterType: 'bandpass', freq: 760, endFreq: 1280, q: 1.6, gain: 0.11 },
    },
    buoyHit: {
      cooldownMs: 120,
      tones: [{ freq: 195, endFreq: 95, dur: 0.14, wave: 'sine', gain: 0.19 }],
      noise: { dur: 0.09, filterType: 'lowpass', freq: 450, q: 1.4, gain: 0.1 },
    },
  },
  'hill-rider': {
    suspensionLand: {
      cooldownMs: 110, jitter: 0.05,
      tones: [{ freq: 155, endFreq: 78, dur: 0.14, wave: 'triangle', gain: 0.19 }],
      noise: { dur: 0.09, filterType: 'lowpass', freq: 380, q: 1.4, gain: 0.12 },
    },
    coinPickup: {
      cooldownMs: 65, jitter: 0.03,
      tones: [
        { freq: 659.25, dur: 0.09, wave: 'sine', gain: 0.15 },
        { freq: 987.77, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.04 },
      ],
    },
    throttleRev: {
      cooldownMs: 120, jitter: 0.04,
      tones: [{ freq: 120, endFreq: 210, dur: 0.16, wave: 'sawtooth', gain: 0.1 }],
    },
    flipCrash: {
      cooldownMs: 160,
      tones: [{ freq: 140, endFreq: 48, dur: 0.22, wave: 'triangle', gain: 0.2 }],
      noise: { dur: 0.16, filterType: 'lowpass', freq: 520, q: 1.2, gain: 0.14 },
    },
  },
  'rocket-dash': {
    thrusterPulse: {
      cooldownMs: 80, jitter: 0.04,
      tones: [{ freq: 210, endFreq: 390, dur: 0.12, wave: 'triangle', gain: 0.14 }],
      noise: { dur: 0.1, filterType: 'bandpass', freq: 720, endFreq: 1150, q: 1.7, gain: 0.1 },
    },
    energyCell: {
      cooldownMs: 65,
      tones: [
        { freq: 587.33, dur: 0.1, wave: 'sine', gain: 0.15 },
        { freq: 880, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.04 },
      ],
    },
    speedMilestone: {
      cooldownMs: 160,
      tones: [
        { freq: 440, dur: 0.11, wave: 'triangle', gain: 0.14 },
        { freq: 659.25, dur: 0.13, wave: 'sine', gain: 0.15, delay: 0.05 },
        { freq: 1046.5, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.1 },
      ],
    },
    hullDamage: {
      cooldownMs: 120,
      tones: [{ freq: 160, endFreq: 62, dur: 0.18, wave: 'sawtooth', gain: 0.16 }],
      noise: { dur: 0.13, filterType: 'lowpass', freq: 540, q: 1.3, gain: 0.13 },
    },
  },
  'tank-battle': {
    cannonBoom: {
      cooldownMs: 85, jitter: 0.04,
      tones: [{ freq: 145, endFreq: 48, dur: 0.2, wave: 'triangle', gain: 0.22 }],
      noise: { dur: 0.14, filterType: 'lowpass', freq: 480, endFreq: 140, q: 1.1, gain: 0.15 },
    },
    shellImpact: {
      cooldownMs: 75, jitter: 0.05,
      tones: [
        { freq: 260, endFreq: 95, dur: 0.13, wave: 'square', gain: 0.1 },
        { freq: 440, endFreq: 180, dur: 0.1, wave: 'triangle', gain: 0.13 },
      ],
    },
    treadMove: {
      cooldownMs: 110, jitter: 0.06,
      noise: { dur: 0.06, filterType: 'lowpass', freq: 340, q: 1.6, gain: 0.09 },
    },
    teamScore: {
      cooldownMs: 150,
      tones: [
        { freq: 392, dur: 0.12, wave: 'triangle', gain: 0.16 },
        { freq: 523.25, dur: 0.14, wave: 'triangle', gain: 0.16, delay: 0.06 },
        { freq: 783.99, dur: 0.22, wave: 'sine', gain: 0.15, delay: 0.12 },
      ],
    },
  },
  'traffic-escape': {
    vehicleStart: {
      cooldownMs: 65, jitter: 0.05,
      tones: [{ freq: 185, endFreq: 255, dur: 0.09, wave: 'triangle', gain: 0.14 }],
    },
    hornHonk: {
      cooldownMs: 140, jitter: 0.04,
      tones: [
        { freq: 392, dur: 0.11, wave: 'triangle', gain: 0.11 },
        { freq: 493.88, dur: 0.11, wave: 'triangle', gain: 0.09 },
      ],
    },
    blockedBump: {
      cooldownMs: 90,
      tones: [{ freq: 150, endFreq: 95, dur: 0.08, wave: 'sine', gain: 0.16 }],
    },
    escapeSuccess: {
      cooldownMs: 120,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'sine', gain: 0.15 },
        { freq: 659.25, dur: 0.13, wave: 'sine', gain: 0.15, delay: 0.05 },
        { freq: 783.99, dur: 0.2, wave: 'triangle', gain: 0.14, delay: 0.1 },
      ],
    },
  },
  'ninja-run': {
    footstep: {
      cooldownMs: 95, jitter: 0.08,
      noise: { dur: 0.04, filterType: 'bandpass', freq: 680, q: 2.0, gain: 0.09 },
      tones: [{ freq: 170, endFreq: 95, dur: 0.045, wave: 'sine', gain: 0.1 }],
    },
    ninjaJump: {
      cooldownMs: 80, jitter: 0.04,
      tones: [{ freq: 290, endFreq: 620, dur: 0.11, wave: 'sine', gain: 0.14 }],
      noise: { dur: 0.09, filterType: 'bandpass', freq: 1100, endFreq: 650, q: 2.2, gain: 0.09 },
    },
    ninjaLand: {
      cooldownMs: 90, jitter: 0.05,
      tones: [{ freq: 165, endFreq: 75, dur: 0.09, wave: 'triangle', gain: 0.16 }],
      noise: { dur: 0.06, filterType: 'lowpass', freq: 420, q: 1.5, gain: 0.09 },
    },
    scrollCollect: {
      cooldownMs: 70,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.15 },
        { freq: 880, dur: 0.17, wave: 'sine', gain: 0.14, delay: 0.045 },
      ],
    },
  },
  'zombie-escape': {
    runnerStep: {
      cooldownMs: 100, jitter: 0.07,
      noise: { dur: 0.045, filterType: 'lowpass', freq: 540, q: 1.4, gain: 0.1 },
      tones: [{ freq: 145, endFreq: 85, dur: 0.05, wave: 'triangle', gain: 0.11 }],
    },
    runnerJump: {
      cooldownMs: 85, jitter: 0.04,
      tones: [{ freq: 240, endFreq: 510, dur: 0.11, wave: 'triangle', gain: 0.14 }],
      noise: { dur: 0.08, filterType: 'bandpass', freq: 820, q: 1.8, gain: 0.08 },
    },
    zombieGroan: {
      cooldownMs: 260, jitter: 0.06,
      tones: [{ freq: 125, endFreq: 88, dur: 0.24, wave: 'sawtooth', gain: 0.11, fmFreq: 16, fmDepth: 18 }],
    },
    escapeMilestone: {
      cooldownMs: 120,
      tones: [
        { freq: 440, dur: 0.12, wave: 'triangle', gain: 0.15 },
        { freq: 659.25, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
  },
  // ==========================================================
  // PHASE 5B.3 — PUZZLE GAMES (10)
  // ==========================================================
  'merge-tiles': {
    tileSlide: {
      cooldownMs: 55, jitter: 0.05,
      noise: { dur: 0.055, filterType: 'bandpass', freq: 1100, endFreq: 780, q: 2.2, gain: 0.06 },
      tones: [{ freq: 240, endFreq: 190, dur: 0.05, wave: 'sine', gain: 0.08 }],
    },
    tileMerge: {
      cooldownMs: 55, jitter: 0.02,
      tones: [
        { freq: 392, dur: 0.12, wave: 'sine', gain: 0.15 },
        { freq: 587.33, dur: 0.16, wave: 'triangle', gain: 0.1, delay: 0.03 },
      ],
    },
    doubleMerge: {
      cooldownMs: 90,
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.04 },
        { freq: 783.99, dur: 0.22, wave: 'triangle', gain: 0.11, delay: 0.08 },
      ],
    },
    milestone: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.15, wave: 'sine', gain: 0.15 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 783.99, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.12 },
        { freq: 1046.5, dur: 0.28, wave: 'triangle', gain: 0.12, delay: 0.18 },
      ],
    },
  },
  'sudoku-sprint': {
    cellSelect: {
      cooldownMs: 45, jitter: 0.04,
      noise: { dur: 0.025, filterType: 'bandpass', freq: 1400, q: 2.8, gain: 0.045 },
      tones: [{ freq: 420, dur: 0.035, wave: 'sine', gain: 0.07 }],
    },
    pencilWrite: {
      cooldownMs: 50, jitter: 0.05,
      noise: { dur: 0.04, filterType: 'highpass', freq: 1800, q: 1.5, gain: 0.05 },
      tones: [{ freq: 580, endFreq: 660, dur: 0.055, wave: 'sine', gain: 0.09 }],
    },
    cellErase: {
      cooldownMs: 60, jitter: 0.05,
      noise: { dur: 0.06, filterType: 'lowpass', freq: 680, endFreq: 380, q: 1.2, gain: 0.06 },
    },
    wrongEntry: {
      cooldownMs: 140,
      tones: [{ freq: 185, endFreq: 145, dur: 0.11, wave: 'sine', gain: 0.1 }],
    },
    houseClear: {
      cooldownMs: 160,
      tones: [
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.13 },
        { freq: 880, dur: 0.22, wave: 'sine', gain: 0.12, delay: 0.05 },
      ],
    },
  },
  'pair-flip': {
    cardFlip: {
      cooldownMs: 45, jitter: 0.05,
      noise: { dur: 0.045, filterType: 'bandpass', freq: 1650, endFreq: 950, q: 2.0, gain: 0.08 },
      tones: [{ freq: 310, endFreq: 420, dur: 0.045, wave: 'sine', gain: 0.08 }],
    },
    pairMatch: {
      cooldownMs: 75,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.18, wave: 'triangle', gain: 0.12, delay: 0.045 },
      ],
    },
    pairMismatch: {
      cooldownMs: 110,
      noise: { dur: 0.05, filterType: 'lowpass', freq: 520, q: 1.2, gain: 0.06 },
      tones: [{ freq: 246.94, endFreq: 196, dur: 0.1, wave: 'sine', gain: 0.08 }],
    },
    streakMatch: {
      cooldownMs: 100,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 739.99, dur: 0.13, wave: 'sine', gain: 0.13, delay: 0.045 },
        { freq: 880, dur: 0.18, wave: 'triangle', gain: 0.12, delay: 0.09 },
      ],
    },
  },
  'block-fit': {
    blockPick: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 340, endFreq: 410, dur: 0.045, wave: 'triangle', gain: 0.11 }],
    },
    blockPlace: {
      cooldownMs: 55, jitter: 0.04,
      tones: [
        { freq: 195, endFreq: 115, dur: 0.08, wave: 'triangle', gain: 0.16 },
        { freq: 440, dur: 0.04, wave: 'sine', gain: 0.07 },
      ],
    },
    invalidPlace: {
      cooldownMs: 120,
      tones: [{ freq: 155, endFreq: 125, dur: 0.09, wave: 'sine', gain: 0.1 }],
    },
    lineClear: {
      cooldownMs: 100,
      tones: [
        { freq: 440, dur: 0.1, wave: 'sine', gain: 0.14 },
        { freq: 554.37, dur: 0.12, wave: 'sine', gain: 0.14, delay: 0.045 },
        { freq: 659.25, dur: 0.18, wave: 'triangle', gain: 0.13, delay: 0.09 },
      ],
    },
  },
  'gem-swap': {
    gemSelect: {
      cooldownMs: 45, jitter: 0.03,
      tones: [{ freq: 987.77, dur: 0.06, wave: 'sine', gain: 0.1 }],
    },
    gemSwap: {
      cooldownMs: 55, jitter: 0.04,
      noise: { dur: 0.06, filterType: 'bandpass', freq: 1800, endFreq: 2400, q: 2.8, gain: 0.05 },
      tones: [{ freq: 659.25, endFreq: 880, dur: 0.07, wave: 'sine', gain: 0.09 }],
    },
    gemMatch: {
      cooldownMs: 65,
      tones: [
        { freq: 659.25, dur: 0.13, wave: 'sine', gain: 0.14 },
        { freq: 987.77, dur: 0.18, wave: 'sine', gain: 0.12, delay: 0.04 },
      ],
    },
    cascadeCombo: {
      cooldownMs: 90,
      tones: [
        { freq: 783.99, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 987.77, dur: 0.14, wave: 'sine', gain: 0.13, delay: 0.045 },
        { freq: 1174.66, dur: 0.2, wave: 'triangle', gain: 0.11, delay: 0.09 },
      ],
    },
  },
  'liquid-sort': {
    tubeSelect: {
      cooldownMs: 50, jitter: 0.03,
      tones: [
        { freq: 1180, dur: 0.08, wave: 'sine', gain: 0.11 },
        { freq: 1760, dur: 0.05, wave: 'sine', gain: 0.05 },
      ],
    },
    liquidPour: {
      cooldownMs: 110, jitter: 0.05,
      noise: { dur: 0.22, filterType: 'bandpass', freq: 620, endFreq: 980, q: 3.4, gain: 0.1 },
      tones: [
        { freq: 380, endFreq: 560, dur: 0.12, wave: 'sine', gain: 0.08 },
        { freq: 540, endFreq: 720, dur: 0.11, wave: 'sine', gain: 0.08, delay: 0.09 },
      ],
    },
    tubeComplete: {
      cooldownMs: 140,
      tones: [
        { freq: 659.25, dur: 0.15, wave: 'sine', gain: 0.14 },
        { freq: 987.77, dur: 0.22, wave: 'sine', gain: 0.13, delay: 0.06 },
        { freq: 1318.51, dur: 0.24, wave: 'sine', gain: 0.09, delay: 0.12 },
      ],
    },
    invalidPour: {
      cooldownMs: 120,
      tones: [{ freq: 240, endFreq: 190, dur: 0.07, wave: 'sine', gain: 0.08 }],
    },
  },
  'maze-escape': {
    stoneStep: {
      cooldownMs: 65, jitter: 0.06,
      noise: { dur: 0.035, filterType: 'lowpass', freq: 480, q: 1.6, gain: 0.07 },
      tones: [{ freq: 145, endFreq: 95, dur: 0.04, wave: 'sine', gain: 0.09 }],
    },
    wallBump: {
      cooldownMs: 110,
      tones: [{ freq: 115, endFreq: 75, dur: 0.075, wave: 'triangle', gain: 0.11 }],
    },
    relicPickup: {
      cooldownMs: 80,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 783.99, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.05 },
      ],
    },
    portalEscape: {
      cooldownMs: 200,
      tones: [
        { freq: 392, dur: 0.16, wave: 'sine', gain: 0.14 },
        { freq: 523.25, dur: 0.18, wave: 'triangle', gain: 0.13, delay: 0.07 },
        { freq: 783.99, dur: 0.26, wave: 'sine', gain: 0.13, delay: 0.14 },
      ],
    },
  },
  'word-hunt': {
    letterSelect: {
      cooldownMs: 40, jitter: 0.02,
      tones: [{ freq: 392, dur: 0.065, wave: 'triangle', gain: 0.11 }],
    },
    wordAccept: {
      cooldownMs: 90,
      tones: [
        { freq: 440, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 554.37, dur: 0.14, wave: 'sine', gain: 0.13, delay: 0.045 },
        { freq: 659.25, dur: 0.19, wave: 'triangle', gain: 0.12, delay: 0.09 },
      ],
    },
    wordReject: {
      cooldownMs: 120,
      tones: [{ freq: 210, endFreq: 165, dur: 0.09, wave: 'sine', gain: 0.09 }],
    },
    longWord: {
      cooldownMs: 150,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 783.99, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.1 },
        { freq: 1046.5, dur: 0.24, wave: 'sine', gain: 0.12, delay: 0.15 },
      ],
    },
  },
  'slide-tiles': {
    ceramicSlide: {
      cooldownMs: 45, jitter: 0.04,
      noise: { dur: 0.04, filterType: 'bandpass', freq: 1350, endFreq: 900, q: 2.4, gain: 0.07 },
      tones: [{ freq: 310, endFreq: 250, dur: 0.045, wave: 'triangle', gain: 0.1 }],
    },
    lockedPlace: {
      cooldownMs: 70,
      tones: [{ freq: 783.99, dur: 0.1, wave: 'sine', gain: 0.11 }],
    },
    invalidSlide: {
      cooldownMs: 110,
      tones: [{ freq: 175, endFreq: 140, dur: 0.07, wave: 'sine', gain: 0.08 }],
    },
    boardSolve: {
      cooldownMs: 200,
      tones: [
        { freq: 493.88, dur: 0.14, wave: 'sine', gain: 0.14 },
        { freq: 587.33, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.06 },
        { freq: 739.99, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.12 },
        { freq: 987.77, dur: 0.28, wave: 'triangle', gain: 0.12, delay: 0.18 },
      ],
    },
  },
  'number-drop': {
    blockDrop: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 190, endFreq: 110, dur: 0.08, wave: 'triangle', gain: 0.14 }],
    },
    numberMerge: {
      cooldownMs: 65,
      tones: [
        { freq: 440, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.16, wave: 'triangle', gain: 0.12, delay: 0.045 },
      ],
    },
    chainMerge: {
      cooldownMs: 90,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 783.99, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.05 },
        { freq: 1046.5, dur: 0.2, wave: 'triangle', gain: 0.12, delay: 0.1 },
      ],
    },
    laneShift: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 340, dur: 0.035, wave: 'sine', gain: 0.07 }],
    },
  },
  // ==========================================================
  // PHASE 5B.3 — BOARD & STRATEGY GAMES (10)
  // ==========================================================
  'chess-duel': {
    pieceLift: {
      cooldownMs: 45, jitter: 0.03,
      tones: [{ freq: 320, endFreq: 380, dur: 0.045, wave: 'sine', gain: 0.09 }],
    },
    piecePlace: {
      cooldownMs: 55, jitter: 0.04,
      tones: [
        { freq: 175, endFreq: 95, dur: 0.075, wave: 'triangle', gain: 0.16 },
        { freq: 390, dur: 0.035, wave: 'sine', gain: 0.06 },
      ],
    },
    pieceCapture: {
      cooldownMs: 75,
      tones: [
        { freq: 210, endFreq: 110, dur: 0.08, wave: 'triangle', gain: 0.17 },
        { freq: 165, endFreq: 85, dur: 0.09, wave: 'triangle', gain: 0.15, delay: 0.05 },
      ],
    },
    checkAlert: {
      cooldownMs: 180,
      tones: [
        { freq: 587.33, dur: 0.14, wave: 'triangle', gain: 0.14 },
        { freq: 440, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.08 },
      ],
    },
    checkmate: {
      cooldownMs: 250,
      tones: [
        { freq: 392, dur: 0.16, wave: 'triangle', gain: 0.15 },
        { freq: 493.88, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.08 },
        { freq: 587.33, dur: 0.2, wave: 'sine', gain: 0.14, delay: 0.16 },
        { freq: 783.99, dur: 0.32, wave: 'triangle', gain: 0.14, delay: 0.24 },
      ],
    },
  },
  'checkers-duel': {
    discSelect: {
      cooldownMs: 45, jitter: 0.03,
      tones: [{ freq: 350, dur: 0.04, wave: 'triangle', gain: 0.09 }],
    },
    discSlide: {
      cooldownMs: 55, jitter: 0.04,
      noise: { dur: 0.045, filterType: 'lowpass', freq: 720, q: 1.5, gain: 0.06 },
      tones: [{ freq: 190, endFreq: 120, dur: 0.065, wave: 'triangle', gain: 0.14 }],
    },
    jumpCapture: {
      cooldownMs: 75,
      tones: [
        { freq: 260, endFreq: 150, dur: 0.07, wave: 'triangle', gain: 0.15 },
        { freq: 493.88, dur: 0.12, wave: 'sine', gain: 0.12, delay: 0.05 },
      ],
    },
    kingCrown: {
      cooldownMs: 150,
      tones: [
        { freq: 440, dur: 0.12, wave: 'triangle', gain: 0.14 },
        { freq: 554.37, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 659.25, dur: 0.22, wave: 'sine', gain: 0.14, delay: 0.12 },
      ],
    },
  },
  'disc-duel': {
    discPlace: {
      cooldownMs: 50, jitter: 0.04,
      tones: [
        { freq: 240, endFreq: 140, dur: 0.065, wave: 'triangle', gain: 0.15 },
        { freq: 620, dur: 0.03, wave: 'sine', gain: 0.07 },
      ],
    },
    discFlip: {
      cooldownMs: 45, jitter: 0.05,
      tones: [{ freq: 480, endFreq: 640, dur: 0.055, wave: 'sine', gain: 0.1 }],
    },
    multiFlip: {
      cooldownMs: 90,
      tones: [
        { freq: 440, dur: 0.1, wave: 'sine', gain: 0.13 },
        { freq: 554.37, dur: 0.12, wave: 'sine', gain: 0.12, delay: 0.045 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.11, delay: 0.09 },
      ],
    },
    turnNotice: {
      cooldownMs: 120,
      tones: [{ freq: 392, dur: 0.08, wave: 'sine', gain: 0.08 }],
    },
  },
  'tic-tac-toe-plus': {
    markX: {
      cooldownMs: 50, jitter: 0.03,
      tones: [
        { freq: 523.25, endFreq: 659.25, dur: 0.075, wave: 'triangle', gain: 0.13 },
      ],
    },
    markO: {
      cooldownMs: 50, jitter: 0.03,
      tones: [
        { freq: 392, endFreq: 493.88, dur: 0.085, wave: 'sine', gain: 0.13 },
      ],
    },
    miniWin: {
      cooldownMs: 100,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 783.99, dur: 0.18, wave: 'triangle', gain: 0.13, delay: 0.05 },
      ],
    },
    lineSweep: {
      cooldownMs: 180,
      tones: [
        { freq: 440, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 554.37, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.12 },
        { freq: 880, dur: 0.24, wave: 'triangle', gain: 0.13, delay: 0.18 },
      ],
    },
  },
  'mahjong-tiles': {
    tileClick: {
      cooldownMs: 45, jitter: 0.03,
      tones: [
        { freq: 920, dur: 0.045, wave: 'triangle', gain: 0.1 },
        { freq: 380, dur: 0.04, wave: 'sine', gain: 0.08 },
      ],
    },
    tileMatch: {
      cooldownMs: 65,
      tones: [
        { freq: 1046.5, dur: 0.05, wave: 'triangle', gain: 0.09 },
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.03 },
        { freq: 880, dur: 0.19, wave: 'sine', gain: 0.12, delay: 0.07 },
      ],
    },
    tileBlocked: {
      cooldownMs: 110,
      tones: [{ freq: 210, endFreq: 170, dur: 0.065, wave: 'sine', gain: 0.08 }],
    },
    boardClear: {
      cooldownMs: 200,
      tones: [
        { freq: 440, dur: 0.14, wave: 'triangle', gain: 0.14 },
        { freq: 587.33, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 659.25, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.12 },
        { freq: 880, dur: 0.28, wave: 'sine', gain: 0.13, delay: 0.18 },
      ],
    },
  },
  'four-in-a-row': {
    discRelease: {
      cooldownMs: 55, jitter: 0.03,
      tones: [{ freq: 420, endFreq: 310, dur: 0.055, wave: 'sine', gain: 0.1 }],
    },
    discClack: {
      cooldownMs: 65, jitter: 0.04,
      tones: [
        { freq: 220, endFreq: 130, dur: 0.07, wave: 'triangle', gain: 0.16 },
        { freq: 580, dur: 0.03, wave: 'sine', gain: 0.08 },
      ],
    },
    turnShift: {
      cooldownMs: 90,
      tones: [{ freq: 340, dur: 0.06, wave: 'sine', gain: 0.08 }],
    },
    connectFour: {
      cooldownMs: 180,
      tones: [
        { freq: 392, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 493.88, dur: 0.13, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 587.33, dur: 0.15, wave: 'sine', gain: 0.14, delay: 0.1 },
        { freq: 783.99, dur: 0.26, wave: 'triangle', gain: 0.13, delay: 0.15 },
      ],
    },
  },
  'mine-sweep': {
    cellPress: {
      cooldownMs: 45, jitter: 0.04,
      noise: { dur: 0.025, filterType: 'highpass', freq: 1500, q: 1.5, gain: 0.05 },
      tones: [{ freq: 480, endFreq: 360, dur: 0.04, wave: 'triangle', gain: 0.1 }],
    },
    flagToggle: {
      cooldownMs: 55, jitter: 0.03,
      tones: [
        { freq: 660, dur: 0.05, wave: 'triangle', gain: 0.11 },
        { freq: 990, dur: 0.06, wave: 'sine', gain: 0.08, delay: 0.025 },
      ],
    },
    cascadeReveal: {
      cooldownMs: 90,
      tones: [
        { freq: 523.25, dur: 0.1, wave: 'sine', gain: 0.11 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.1, delay: 0.04 },
      ],
    },
    boardSolved: {
      cooldownMs: 200,
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 783.99, dur: 0.24, wave: 'sine', gain: 0.13, delay: 0.12 },
      ],
    },
  },
  'klondike-solitaire': {
    cardDeal: {
      cooldownMs: 45, jitter: 0.05,
      noise: { dur: 0.04, filterType: 'bandpass', freq: 1450, endFreq: 950, q: 1.9, gain: 0.07 },
    },
    cardFlip: {
      cooldownMs: 45, jitter: 0.04,
      noise: { dur: 0.045, filterType: 'bandpass', freq: 1750, endFreq: 1100, q: 2.2, gain: 0.075 },
      tones: [{ freq: 330, endFreq: 440, dur: 0.04, wave: 'sine', gain: 0.07 }],
    },
    cardPlace: {
      cooldownMs: 50, jitter: 0.04,
      noise: { dur: 0.035, filterType: 'lowpass', freq: 780, q: 1.4, gain: 0.06 },
      tones: [{ freq: 220, endFreq: 165, dur: 0.05, wave: 'sine', gain: 0.09 }],
    },
    foundationPlace: {
      cooldownMs: 75,
      tones: [
        { freq: 587.33, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.05 },
      ],
    },
    invalidReturn: {
      cooldownMs: 120,
      tones: [{ freq: 195, endFreq: 160, dur: 0.08, wave: 'sine', gain: 0.08 }],
    },
  },
  'sea-battle': {
    gridSelect: {
      cooldownMs: 50, jitter: 0.03,
      tones: [{ freq: 620, dur: 0.045, wave: 'sine', gain: 0.09 }],
    },
    waterSplash: {
      cooldownMs: 85, jitter: 0.05,
      noise: { dur: 0.16, filterType: 'bandpass', freq: 780, endFreq: 380, q: 1.8, gain: 0.11 },
      tones: [{ freq: 260, endFreq: 150, dur: 0.09, wave: 'sine', gain: 0.09 }],
    },
    fleetScore: {
      cooldownMs: 90,
      tones: [
        { freq: 220, endFreq: 95, dur: 0.15, wave: 'triangle', gain: 0.17 },
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.13, delay: 0.05 },
      ],
    },
    turnChange: {
      cooldownMs: 120,
      tones: [{ freq: 440, dur: 0.08, wave: 'sine', gain: 0.08 }],
    },
  },
  'ludo-race': {
    diceRoll: {
      cooldownMs: 90, jitter: 0.06,
      tones: [
        { freq: 260, endFreq: 190, dur: 0.045, wave: 'triangle', gain: 0.12 },
        { freq: 310, endFreq: 210, dur: 0.045, wave: 'triangle', gain: 0.11, delay: 0.055 },
        { freq: 240, endFreq: 170, dur: 0.055, wave: 'triangle', gain: 0.12, delay: 0.11 },
      ],
    },
    tokenStep: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 360, endFreq: 420, dur: 0.045, wave: 'triangle', gain: 0.11 }],
    },
    safeZone: {
      cooldownMs: 90,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.13 },
        { freq: 783.99, dur: 0.15, wave: 'sine', gain: 0.12, delay: 0.045 },
      ],
    },
    tokenCapture: {
      cooldownMs: 110,
      tones: [
        { freq: 280, endFreq: 140, dur: 0.11, wave: 'triangle', gain: 0.15 },
        { freq: 440, dur: 0.12, wave: 'sine', gain: 0.12, delay: 0.05 },
      ],
    },
    homeEntry: {
      cooldownMs: 140,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 783.99, dur: 0.2, wave: 'triangle', gain: 0.13, delay: 0.1 },
      ],
    },
  },
  // ==========================================================
  // PHASE 5B.4 — ARCADE GAMES (10)
  // ==========================================================
  'fruit-catch': {
    basketCatch: {
      cooldownMs: 50, jitter: 0.05,
      tones: [
        { freq: 440, endFreq: 587.33, dur: 0.08, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.09, wave: 'triangle', gain: 0.09, delay: 0.03 },
      ],
    },
    specialFruit: {
      cooldownMs: 90,
      tones: [
        { freq: 587.33, dur: 0.12, wave: 'sine', gain: 0.15 },
        { freq: 783.99, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.045 },
        { freq: 1046.5, dur: 0.2, wave: 'triangle', gain: 0.13, delay: 0.09 },
      ],
    },
    comboChime: {
      cooldownMs: 75,
      tones: [{ freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 }],
    },
    hazardMiss: {
      cooldownMs: 110,
      tones: [{ freq: 175, endFreq: 110, dur: 0.12, wave: 'triangle', gain: 0.12 }],
    },
  },
  'brick-blitz': {
    paddleHit: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 380, endFreq: 490, dur: 0.06, wave: 'triangle', gain: 0.14 }],
    },
    brickBreak: {
      cooldownMs: 45, jitter: 0.05,
      tones: [
        { freq: 660, dur: 0.08, wave: 'sine', gain: 0.13 },
        { freq: 990, dur: 0.1, wave: 'triangle', gain: 0.1, delay: 0.025 },
      ],
      noise: { dur: 0.04, filterType: 'highpass', freq: 1800, q: 1.8, gain: 0.05 },
    },
    wallBounce: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 290, dur: 0.045, wave: 'sine', gain: 0.1 }],
    },
    levelClear: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'triangle', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.06 },
        { freq: 783.99, dur: 0.16, wave: 'sine', gain: 0.14, delay: 0.12 },
        { freq: 1046.5, dur: 0.26, wave: 'triangle', gain: 0.13, delay: 0.18 },
      ],
    },
  },
  'snake-rush': {
    snakeTurn: {
      cooldownMs: 55, jitter: 0.06,
      noise: { dur: 0.03, filterType: 'bandpass', freq: 1100, q: 2.0, gain: 0.045 },
      tones: [{ freq: 260, dur: 0.03, wave: 'sine', gain: 0.06 }],
    },
    fruitEat: {
      cooldownMs: 55, jitter: 0.04,
      tones: [
        { freq: 440, endFreq: 660, dur: 0.08, wave: 'sine', gain: 0.14 },
      ],
    },
    goldenFruit: {
      cooldownMs: 100,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.15 },
        { freq: 880, dur: 0.17, wave: 'triangle', gain: 0.14, delay: 0.05 },
      ],
    },
    snakeBump: {
      cooldownMs: 140,
      tones: [{ freq: 140, endFreq: 65, dur: 0.16, wave: 'triangle', gain: 0.18 }],
    },
  },
  'stack-tower': {
    blockPlace: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 210, endFreq: 120, dur: 0.085, wave: 'triangle', gain: 0.16 }],
    },
    perfectStack: {
      cooldownMs: 65,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.15 },
        { freq: 783.99, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.04 },
      ],
    },
    sliceDrop: {
      cooldownMs: 75, jitter: 0.05,
      noise: { dur: 0.06, filterType: 'bandpass', freq: 880, endFreq: 420, q: 1.6, gain: 0.07 },
      tones: [{ freq: 280, endFreq: 160, dur: 0.07, wave: 'sine', gain: 0.09 }],
    },
    heightMilestone: {
      cooldownMs: 150,
      tones: [
        { freq: 440, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 987.77, dur: 0.22, wave: 'triangle', gain: 0.13, delay: 0.1 },
      ],
    },
  },
  'ball-bounce': {
    elasticBounce: {
      cooldownMs: 45, jitter: 0.05,
      tones: [{ freq: 280, endFreq: 520, dur: 0.08, wave: 'sine', gain: 0.15 }],
    },
    springBoost: {
      cooldownMs: 85,
      tones: [{ freq: 240, endFreq: 760, dur: 0.14, wave: 'triangle', gain: 0.15 }],
    },
    comboRing: {
      cooldownMs: 75,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.15, wave: 'sine', gain: 0.13, delay: 0.04 },
      ],
    },
    platformCrack: {
      cooldownMs: 110,
      tones: [{ freq: 160, endFreq: 70, dur: 0.14, wave: 'triangle', gain: 0.16 }],
    },
  },
  'coin-collector': {
    tokenPickup: {
      cooldownMs: 45, jitter: 0.04,
      tones: [
        { freq: 783.99, dur: 0.07, wave: 'sine', gain: 0.13 },
        { freq: 1174.66, dur: 0.1, wave: 'sine', gain: 0.1, delay: 0.025 },
      ],
    },
    streakMelody: {
      cooldownMs: 80,
      tones: [
        { freq: 659.25, dur: 0.1, wave: 'sine', gain: 0.14 },
        { freq: 987.77, dur: 0.14, wave: 'triangle', gain: 0.12, delay: 0.04 },
      ],
    },
    gemBonus: {
      cooldownMs: 110,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.12, wave: 'sine', gain: 0.14, delay: 0.045 },
        { freq: 1046.5, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.09 },
      ],
    },
    trapBump: {
      cooldownMs: 120,
      tones: [{ freq: 155, endFreq: 85, dur: 0.12, wave: 'triangle', gain: 0.15 }],
    },
  },
  'endless-road': {
    roadHop: {
      cooldownMs: 55, jitter: 0.05,
      tones: [{ freq: 260, endFreq: 410, dur: 0.065, wave: 'triangle', gain: 0.12 }],
    },
    trafficPass: {
      cooldownMs: 110,
      noise: { dur: 0.11, filterType: 'bandpass', freq: 980, endFreq: 420, q: 2.0, gain: 0.09 },
    },
    waterSplash: {
      cooldownMs: 120,
      noise: { dur: 0.14, filterType: 'bandpass', freq: 760, endFreq: 380, q: 1.7, gain: 0.11 },
    },
    safeZone: {
      cooldownMs: 110,
      tones: [
        { freq: 493.88, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 739.99, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.045 },
      ],
    },
  },
  'jump-master': {
    jumpLaunch: {
      cooldownMs: 65, jitter: 0.04,
      tones: [{ freq: 290, endFreq: 620, dur: 0.1, wave: 'sine', gain: 0.14 }],
    },
    platformLand: {
      cooldownMs: 70, jitter: 0.04,
      tones: [{ freq: 185, endFreq: 95, dur: 0.075, wave: 'triangle', gain: 0.14 }],
    },
    comboJump: {
      cooldownMs: 80,
      tones: [
        { freq: 523.25, dur: 0.1, wave: 'sine', gain: 0.14 },
        { freq: 783.99, dur: 0.15, wave: 'sine', gain: 0.13, delay: 0.04 },
      ],
    },
    heightMilestone: {
      cooldownMs: 150,
      tones: [
        { freq: 440, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 880, dur: 0.2, wave: 'triangle', gain: 0.13, delay: 0.1 },
      ],
    },
  },
  'sky-hopper': {
    wingFlap: {
      cooldownMs: 65, jitter: 0.05,
      noise: { dur: 0.07, filterType: 'bandpass', freq: 860, endFreq: 520, q: 2.0, gain: 0.08 },
      tones: [{ freq: 340, endFreq: 480, dur: 0.06, wave: 'sine', gain: 0.1 }],
    },
    gatePass: {
      cooldownMs: 75,
      tones: [
        { freq: 587.33, dur: 0.1, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.14, wave: 'sine', gain: 0.12, delay: 0.04 },
      ],
    },
    perfectClear: {
      cooldownMs: 110,
      tones: [
        { freq: 523.25, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.12, wave: 'sine', gain: 0.14, delay: 0.045 },
        { freq: 1046.5, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.09 },
      ],
    },
    cloudBump: {
      cooldownMs: 130,
      tones: [{ freq: 175, endFreq: 85, dur: 0.13, wave: 'triangle', gain: 0.15 }],
    },
  },
  'neon-runner': {
    cyberJump: {
      cooldownMs: 70, jitter: 0.04,
      tones: [{ freq: 310, endFreq: 680, dur: 0.1, wave: 'triangle', gain: 0.13 }],
    },
    cyberLand: {
      cooldownMs: 75, jitter: 0.04,
      tones: [{ freq: 165, endFreq: 85, dur: 0.075, wave: 'sine', gain: 0.14 }],
    },
    energyOrb: {
      cooldownMs: 65,
      tones: [
        { freq: 659.25, dur: 0.1, wave: 'sine', gain: 0.14 },
        { freq: 987.77, dur: 0.14, wave: 'triangle', gain: 0.13, delay: 0.04 },
      ],
    },
    speedCombo: {
      cooldownMs: 120,
      tones: [
        { freq: 440, dur: 0.11, wave: 'triangle', gain: 0.14 },
        { freq: 880, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.05 },
      ],
    },
  },
  // ==========================================================
  // PHASE 5B.4 — SPORTS GAMES (10)
  // ==========================================================
  'cricket-hit': {
    ballBowl: {
      cooldownMs: 100, jitter: 0.04,
      noise: { dur: 0.09, filterType: 'bandpass', freq: 820, endFreq: 460, q: 1.8, gain: 0.09 },
      tones: [{ freq: 210, endFreq: 140, dur: 0.06, wave: 'sine', gain: 0.09 }],
    },
    batSweet: {
      cooldownMs: 70, jitter: 0.04,
      tones: [
        { freq: 310, endFreq: 150, dur: 0.08, wave: 'triangle', gain: 0.2 },
        { freq: 920, dur: 0.045, wave: 'sine', gain: 0.11 },
      ],
      noise: { dur: 0.05, filterType: 'bandpass', freq: 1400, q: 1.5, gain: 0.1 },
    },
    boundaryFour: {
      cooldownMs: 140,
      tones: [
        { freq: 523.25, dur: 0.13, wave: 'triangle', gain: 0.16 },
        { freq: 659.25, dur: 0.15, wave: 'sine', gain: 0.15, delay: 0.05 },
        { freq: 783.99, dur: 0.22, wave: 'sine', gain: 0.14, delay: 0.1 },
      ],
    },
    boundarySix: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'triangle', gain: 0.17 },
        { freq: 659.25, dur: 0.15, wave: 'triangle', gain: 0.16, delay: 0.05 },
        { freq: 783.99, dur: 0.17, wave: 'sine', gain: 0.16, delay: 0.1 },
        { freq: 1046.5, dur: 0.28, wave: 'sine', gain: 0.15, delay: 0.15 },
      ],
      noise: { dur: 0.24, filterType: 'bandpass', freq: 720, q: 1.2, gain: 0.1 },
    },
    wicketMiss: {
      cooldownMs: 140,
      tones: [{ freq: 185, endFreq: 95, dur: 0.14, wave: 'triangle', gain: 0.15 }],
    },
  },
  'penalty-kick': {
    ballKick: {
      cooldownMs: 75, jitter: 0.04,
      tones: [{ freq: 165, endFreq: 72, dur: 0.1, wave: 'triangle', gain: 0.2 }],
      noise: { dur: 0.06, filterType: 'lowpass', freq: 520, q: 1.3, gain: 0.1 },
    },
    netRipple: {
      cooldownMs: 160,
      noise: { dur: 0.22, filterType: 'bandpass', freq: 980, endFreq: 620, q: 1.5, gain: 0.12 },
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'triangle', gain: 0.16 },
        { freq: 783.99, dur: 0.22, wave: 'sine', gain: 0.15, delay: 0.06 },
      ],
    },
    keeperSave: {
      cooldownMs: 130,
      tones: [{ freq: 240, endFreq: 130, dur: 0.12, wave: 'triangle', gain: 0.16 }],
      noise: { dur: 0.08, filterType: 'lowpass', freq: 640, q: 1.4, gain: 0.1 },
    },
    postHit: {
      cooldownMs: 130,
      tones: [
        { freq: 680, dur: 0.18, wave: 'sine', gain: 0.15 },
        { freq: 1020, dur: 0.12, wave: 'sine', gain: 0.09 },
      ],
    },
  },
  'hoop-shot': {
    ballRelease: {
      cooldownMs: 70, jitter: 0.04,
      tones: [{ freq: 260, endFreq: 390, dur: 0.07, wave: 'sine', gain: 0.11 }],
    },
    netSwish: {
      cooldownMs: 90,
      noise: { dur: 0.16, filterType: 'bandpass', freq: 1650, endFreq: 950, q: 1.9, gain: 0.11 },
      tones: [
        { freq: 587.33, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.18, wave: 'sine', gain: 0.13, delay: 0.05 },
      ],
    },
    rimBounce: {
      cooldownMs: 70, jitter: 0.05,
      tones: [{ freq: 340, endFreq: 210, dur: 0.09, wave: 'triangle', gain: 0.15 }],
    },
    streakShot: {
      cooldownMs: 120,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'triangle', gain: 0.15 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.15, delay: 0.05 },
        { freq: 1046.5, dur: 0.22, wave: 'sine', gain: 0.14, delay: 0.1 },
      ],
    },
  },
  'bowling-strike': {
    ballRoll: {
      cooldownMs: 140,
      noise: { dur: 0.24, filterType: 'lowpass', freq: 360, endFreq: 260, q: 1.2, gain: 0.1 },
      tones: [{ freq: 95, dur: 0.2, wave: 'sine', gain: 0.1 }],
    },
    pinScatter: {
      cooldownMs: 85, jitter: 0.06,
      tones: [
        { freq: 520, endFreq: 290, dur: 0.09, wave: 'triangle', gain: 0.15 },
        { freq: 740, endFreq: 380, dur: 0.08, wave: 'triangle', gain: 0.13, delay: 0.035 },
        { freq: 440, endFreq: 220, dur: 0.1, wave: 'triangle', gain: 0.12, delay: 0.07 },
      ],
    },
    strikeFanfare: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.13, wave: 'triangle', gain: 0.16 },
        { freq: 659.25, dur: 0.15, wave: 'sine', gain: 0.15, delay: 0.06 },
        { freq: 783.99, dur: 0.18, wave: 'sine', gain: 0.15, delay: 0.12 },
        { freq: 1046.5, dur: 0.26, wave: 'triangle', gain: 0.14, delay: 0.18 },
      ],
    },
    spareChime: {
      cooldownMs: 140,
      tones: [
        { freq: 493.88, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 739.99, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.06 },
      ],
    },
  },
  'mini-golf': {
    puttStrike: {
      cooldownMs: 70, jitter: 0.04,
      tones: [{ freq: 460, endFreq: 280, dur: 0.055, wave: 'triangle', gain: 0.14 }],
    },
    railBounce: {
      cooldownMs: 55, jitter: 0.05,
      tones: [{ freq: 310, endFreq: 210, dur: 0.05, wave: 'sine', gain: 0.11 }],
    },
    cupDrop: {
      cooldownMs: 140,
      tones: [
        { freq: 440, dur: 0.07, wave: 'sine', gain: 0.13 },
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    holeBirdie: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.12, wave: 'sine', gain: 0.14 },
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.14, delay: 0.05 },
        { freq: 783.99, dur: 0.2, wave: 'sine', gain: 0.13, delay: 0.1 },
      ],
    },
  },
  'darts-pro': {
    dartThrow: {
      cooldownMs: 65, jitter: 0.04,
      noise: { dur: 0.06, filterType: 'bandpass', freq: 1400, endFreq: 800, q: 2.2, gain: 0.07 },
    },
    boardThud: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 165, endFreq: 95, dur: 0.06, wave: 'triangle', gain: 0.16 }],
    },
    bullseyeHit: {
      cooldownMs: 120,
      tones: [
        { freq: 783.99, dur: 0.14, wave: 'sine', gain: 0.16 },
        { freq: 1174.66, dur: 0.22, wave: 'triangle', gain: 0.14, delay: 0.05 },
      ],
    },
    tripleScore: {
      cooldownMs: 85,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.16, wave: 'sine', gain: 0.13, delay: 0.045 },
      ],
    },
  },
  'archery-pro': {
    bowRelease: {
      cooldownMs: 75, jitter: 0.04,
      tones: [{ freq: 340, endFreq: 190, dur: 0.09, wave: 'triangle', gain: 0.13 }],
      noise: { dur: 0.07, filterType: 'bandpass', freq: 1500, endFreq: 900, q: 2.0, gain: 0.08 },
    },
    targetImpact: {
      cooldownMs: 65, jitter: 0.04,
      tones: [{ freq: 185, endFreq: 105, dur: 0.075, wave: 'triangle', gain: 0.16 }],
    },
    goldRing: {
      cooldownMs: 110,
      tones: [
        { freq: 659.25, dur: 0.14, wave: 'sine', gain: 0.15 },
        { freq: 987.77, dur: 0.22, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    endRound: {
      cooldownMs: 180,
      tones: [
        { freq: 440, dur: 0.14, wave: 'sine', gain: 0.14 },
        { freq: 587.33, dur: 0.18, wave: 'sine', gain: 0.14, delay: 0.06 },
      ],
    },
  },
  'air-hockey': {
    puckHit: {
      cooldownMs: 45, jitter: 0.05,
      tones: [{ freq: 480, endFreq: 260, dur: 0.055, wave: 'triangle', gain: 0.16 }],
    },
    railClick: {
      cooldownMs: 45, jitter: 0.05,
      tones: [{ freq: 360, endFreq: 220, dur: 0.045, wave: 'sine', gain: 0.12 }],
    },
    goalHorn: {
      cooldownMs: 180,
      tones: [
        { freq: 523.25, dur: 0.14, wave: 'triangle', gain: 0.16 },
        { freq: 659.25, dur: 0.16, wave: 'triangle', gain: 0.15, delay: 0.06 },
        { freq: 783.99, dur: 0.24, wave: 'sine', gain: 0.15, delay: 0.12 },
      ],
    },
    goalConcede: {
      cooldownMs: 160,
      tones: [{ freq: 195, endFreq: 120, dur: 0.18, wave: 'triangle', gain: 0.15 }],
    },
  },
  'table-tennis': {
    paddlePing: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 760, endFreq: 540, dur: 0.045, wave: 'sine', gain: 0.14 }],
    },
    tablePong: {
      cooldownMs: 45, jitter: 0.04,
      tones: [{ freq: 980, endFreq: 760, dur: 0.04, wave: 'sine', gain: 0.11 }],
    },
    rallyPoint: {
      cooldownMs: 120,
      tones: [
        { freq: 587.33, dur: 0.11, wave: 'sine', gain: 0.14 },
        { freq: 880, dur: 0.17, wave: 'sine', gain: 0.14, delay: 0.05 },
      ],
    },
    pointLost: {
      cooldownMs: 130,
      tones: [{ freq: 240, endFreq: 165, dur: 0.12, wave: 'sine', gain: 0.12 }],
    },
  },
  'pool-shot': {
    cueStrike: {
      cooldownMs: 65, jitter: 0.03,
      tones: [{ freq: 520, endFreq: 310, dur: 0.05, wave: 'triangle', gain: 0.15 }],
    },
    ballClack: {
      cooldownMs: 45, jitter: 0.05,
      tones: [
        { freq: 1240, endFreq: 860, dur: 0.04, wave: 'sine', gain: 0.14 },
        { freq: 2100, dur: 0.025, wave: 'sine', gain: 0.07 },
      ],
    },
    cushionThud: {
      cooldownMs: 55, jitter: 0.04,
      tones: [{ freq: 185, endFreq: 120, dur: 0.06, wave: 'sine', gain: 0.11 }],
    },
    pocketDrop: {
      cooldownMs: 100,
      tones: [
        { freq: 240, endFreq: 140, dur: 0.09, wave: 'triangle', gain: 0.14 },
        { freq: 587.33, dur: 0.14, wave: 'sine', gain: 0.13, delay: 0.05 },
        { freq: 880, dur: 0.18, wave: 'sine', gain: 0.12, delay: 0.1 },
      ],
    },
  },
};

export function playGameSound(
  gameId: string,
  eventId: string,
  opts: GameSoundOptions = {},
): boolean {
  const recipe = RECIPES[gameId]?.[eventId];
  if (!recipe || audioMixer.isEffectivelyMuted('sfx')) return false;

  const volumeScale = opts.volumeScale ?? 1;
  if (volumeScale <= 0) return false;

  const cooldown = recipe.cooldownMs ?? 55;
  const key = `${gameId}:${eventId}`;
  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prev = lastPlayedAt.get(key) ?? 0;
  if (nowMs - prev < cooldown) return false;
  lastPlayedAt.set(key, nowMs);

  const ctx = audioEngine.ensureContext();
  const bus = audioMixer.getChannelNode('sfx');
  if (!ctx || !bus) return false;

  const now = ctx.currentTime;
  const jitter = recipe.jitter ?? 0;
  const jitterFactor = jitter > 0 ? 1 + (Math.random() * 2 - 1) * jitter : 1;
  const stepFactor = opts.step ? Math.pow(2, Math.min(12, opts.step) / 12) : 1;
  const pitchFactor = (opts.pitchShift ?? 1) * jitterFactor * stepFactor;

  let destination: AudioNode = bus;
  let panner: StereoPannerNode | null = null;
  if (typeof opts.pan === 'number' && Math.abs(opts.pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
    panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, opts.pan)), now);
    panner.connect(bus);
    destination = panner;
  }

  let spawned = false;

  if (recipe.tones) {
    for (const t of recipe.tones) {
      if (!audioEngine.canSpawnSource()) break;
      const start = now + (t.delay ?? 0);
      const dur = Math.max(0.03, t.dur);
      const attack = Math.min(dur * 0.4, t.attack ?? 0.01);
      const peak = Math.max(0.005, (t.gain ?? 0.14) * volumeScale);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = t.wave ?? 'sine';
      osc.frequency.setValueAtTime(Math.max(30, t.freq * pitchFactor), start);
      if (t.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, t.endFreq * pitchFactor), start + dur);
      }

      const cleanup: AudioNode[] = [gain];
      if (panner) cleanup.push(panner);

      if (t.fmFreq && t.fmDepth && audioEngine.canSpawnSource()) {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(t.fmFreq, start);
        lfoGain.gain.setValueAtTime(t.fmDepth, start);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(start);
        lfo.stop(start + dur + 0.02);
        cleanup.push(lfo, lfoGain);
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + dur);

      osc.connect(gain);
      gain.connect(destination);
      audioEngine.trackSource(osc, cleanup);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      spawned = true;
    }
  }

  if (recipe.noise && audioEngine.canSpawnSource()) {
    const buf = audioEngine.getNoiseBuffer();
    if (buf) {
      const n = recipe.noise;
      const start = now + (n.delay ?? 0);
      const dur = Math.max(0.03, n.dur);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = n.filterType;
      filter.frequency.setValueAtTime(Math.max(60, n.freq * pitchFactor), start);
      if (n.endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, n.endFreq * pitchFactor), start + dur);
      }
      filter.Q.setValueAtTime(n.q ?? 1.2, start);

      const gain = ctx.createGain();
      const peak = Math.max(0.005, (n.gain ?? 0.1) * volumeScale);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0004, start + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      const cleanup: AudioNode[] = [filter, gain];
      if (panner) cleanup.push(panner);
      audioEngine.trackSource(src, cleanup);
      src.start(start);
      src.stop(start + dur + 0.02);
      spawned = true;
    }
  }

  return spawned;
}
