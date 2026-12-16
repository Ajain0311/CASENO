# GAME_AUDIO_TRACKER.md — Centralized Game Audio Tracker

**Phase 5B.1**: Centralized Web Audio Engine (`AudioEngine`, `AudioMixer`, `AudioPreferences`, `SoundLibrary`, `MusicManager`, `useGameAudio`) — **Complete**.
**Phase 5B.2**: Individual Game Sound Effects, Continuous Ambience & Music Variations (`20/60` games) — **Complete**.

## Phase 5B.2 Architecture Additions

- `apps/web/src/games/audio/AmbientManager.ts`: Single-graph continuous ambience & speed/tension-modulated engine/water/space/wind beds routed to `audioMixer.getChannelNode('ambient')` with zero per-frame oscillator allocation (`setTargetAtTime` updates only).
- `apps/web/src/games/audio/GameSoundBank.ts`: 80+ layered per-game SFX recipes with ADSR envelopes, filtered noise, FM modulation, stereo panning, subtle pitch jitter, and per-event cooldowns (`45ms–300ms`).
- `apps/web/src/games/audio/GameAudioProfiles.ts` & `MusicManager.ts`: Per-game `PHASE_5B2_AUDIO_SPECS` with distinct chord progressions, basslines, tempos, waveforms, and transpositions per game.
- `apps/web/src/components/player/launch/GameResultOverlay.tsx`: Guarded against `PENDING`/`RESERVED` settlements, separates practice vs. verified competitive coin reward cues, and deduplicates via `playedResultKeyRef`.
- `apps/web/src/components/player/AudioSettingsPanel.tsx`: Added stable `data-testid="audio-master-mute"`, `audio-music-toggle`, and `audio-sfx-toggle` selectors.
- `apps/web/src/games/dev/DevAudioSandboxPage.tsx`: Extended `/dev/audio-sandbox` with 20-game selector, per-game SFX preview buttons, per-game music preview, ambient channel preview, and speed/modulation slider.

## Phase 5B.2 Individual Audio Verification Table (20/60 Customized)

| Game | Individual SFX | Ambience | Music Variation | Events Tested | Verification Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `ocean-hunter` | `cannonFire`, `fishHit`, `fishCapture`, `rareReward`, `comboStep`, `bossAlert` | `underwater-deep` | Underwater 740ms sine/sine | Sandbox SFX + Music + Ambience + Canvas | Verified (Automated Headless) |
| `deep-sea-dive` | `diveMove`, `treasureChime`, `depthMilestone`, `hazardHit` | `underwater-dive` | Underwater 690ms (-2st) | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `shark-hunter` | `harpoonShot`, `sharkHit`, `sharkCapture`, `comboChain` | `underwater-tension` | Underwater 420ms triangle | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `submarine-battle` | `torpedoLaunch`, `sonarPing`, `hullImpact`, `targetSunk` | `underwater-arcade` | Underwater 360ms tri/sine | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `bubble-burst` | `bubblePop` (color-pitched), `chainAscend`, `largeClear`, `aimSnap` | `underwater-bubbles` | Underwater 330ms playful | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `nova-raid` | `laserFire`, `energyPickup`, `shieldActivate`, `enemyExplode`, `bossAlert` | `space-cinematic` | Space 280ms tri/saw | Canvas + Phaser `novaAudio` | Verified (Automated Headless) |
| `galaxy-defender` | `plasmaShot`, `crystalPickup`, `enemyHit`, `waveTransition` | `space-cosmic` | Space 250ms triangle | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `alien-attack` | `alienVocal` (FM), `ufoSweep`, `blasterFire`, `alienHit` | `space-alien` | Space 295ms sine/tri | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `asteroid-blast` | `laserBurst`, `rockBreak`, `mineralChime`, `comboStep` | `space-drone` | Space 270ms tri/saw | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `target-master` | `shotFire`, `zoneHit`, `bullseyeChime`, `streakNote`, `countdownTick` | `arcade-arena` | Arcade 255ms triangle | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `highway-racer` | `laneShift`, `nearMiss`, `boostPickup`, `crashImpact` | `road-highway` (speed-mod) | Racing 205ms tri/saw | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `bike-rush` | `bikeLean`, `nearPass`, `milestoneChime`, `bikeCrash` | `road-moto` (speed-mod) | Racing 195ms tri/saw | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `drift-master` | `tireScreech`, `driftCombo`, `apexBoost`, `barrierScrape` | `road-night` (speed-mod) | Racing 215ms sine/saw | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `boat-racing` | `waterSpray`, `gateClear`, `wakeBoost`, `buoyHit` | `water-racing` (speed-mod) | Racing 225ms triangle | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `hill-rider` | `suspensionLand`, `coinPickup`, `throttleRev`, `flipCrash` | `wind-mountain` (speed-mod) | Racing 245ms triangle | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `rocket-dash` | `thrusterPulse`, `energyCell`, `speedMilestone`, `hullDamage` | `propulsion-space` (speed-mod) | Space/Racing 210ms tri/saw | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `tank-battle` | `cannonBoom`, `shellImpact`, `treadMove`, `teamScore` | `tank-mechanical` (mod) | Action 260ms tri/saw | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `traffic-escape` | `vehicleStart`, `hornHonk`, `blockedBump`, `escapeSuccess` | `urban-traffic` | Puzzle/Action 420ms sine/tri | Canvas + Tick `onFx` | Verified (Automated Headless) |
| `ninja-run` | `footstep`, `ninjaJump`, `ninjaLand`, `scrollCollect` | `night-wind` (speed-mod) | Arcade 240ms triangle | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |
| `zombie-escape` | `runnerStep`, `runnerJump`, `zombieGroan` (FM), `escapeMilestone` | `suspense-fog` (tension-mod) | Action 265ms tri/sine | Canvas + Tick `onFx` + `audioParams` | Verified (Automated Headless) |

## OfflineAudioContext Preview Artifacts (`docs/audio-review/phase-5b-2/`)

- `ocean-hunter.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `bubble-burst.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `nova-raid.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `highway-racer.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `drift-master.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `boat-racing.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)
- `ninja-run.wav` (10s, 22050 Hz 16-bit mono PCM, 441,044 bytes)


## Phase 5B.3 — Puzzle, Board & Strategy Audio (40/60 Cumulative)

| Game | Individual SFX | Ambient Profile | Music | Actual Events Verified | Pending Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `merge-tiles` | `tileSlide`, `tileMerge` (pitch-scaled), `doubleMerge`, `milestone` | `ceramic-study` | Puzzle 610ms sine/sine | Sandbox + Canvas + `ArrowRight` | Speaker listening review |
| `sudoku-sprint` | `cellSelect`, `pencilWrite`, `cellErase`, `wrongEntry`, `houseClear` | `quiet-concentration` | Puzzle 720ms sine/sine | Canvas + click + `Enter` | Speaker listening review |
| `pair-flip` | `cardFlip`, `pairMatch`, `pairMismatch`, `streakMatch` | `tabletop-felt` | Puzzle 480ms sine/tri | Canvas + click + `Enter` | Speaker listening review |
| `block-fit` | `blockPick`, `blockPlace`, `invalidPlace`, `lineClear` | `wooden-workshop` | Puzzle 520ms tri/sine | Canvas + click | Speaker listening review |
| `gem-swap` | `gemSelect`, `gemSwap`, `gemMatch`, `cascadeCombo` | `crystal-sanctum` | Puzzle 540ms sine/tri | Canvas + click | Speaker listening review |
| `liquid-sort` | `tubeSelect`, `liquidPour`, `tubeComplete`, `invalidPour` | `aquatic-glass` | Puzzle 650ms sine/sine | Canvas + click | Speaker listening review |
| `maze-escape` | `stoneStep`, `wallBump`, `relicPickup`, `portalEscape` | `labyrinth-portal` | Puzzle 590ms tri/sine | Canvas + `ArrowRight` | Speaker listening review |
| `word-hunt` | `letterSelect`, `wordAccept`, `wordReject`, `longWord` | `wooden-workshop` | Puzzle 560ms sine/tri | Canvas + click | Speaker listening review |
| `slide-tiles` | `ceramicSlide`, `lockedPlace`, `invalidSlide`, `boardSolve` | `ceramic-study` | Puzzle 640ms sine/sine | Canvas + `ArrowRight` | Speaker listening review |
| `number-drop` | `blockDrop`, `numberMerge`, `chainMerge`, `laneShift` | `melodic-synth` | Puzzle 420ms tri/sine | Canvas + click | Speaker listening review |
| `chess-duel` | `pieceLift`, `piecePlace`, `pieceCapture`, `checkAlert`, `checkmate` | `tournament-room` | Board 760ms sine/tri | Canvas + click | Speaker listening review |
| `checkers-duel` | `discSelect`, `discSlide`, `jumpCapture`, `kingCrown` | `strategy-parlor` | Board 660ms sine/tri | Canvas + click | Speaker listening review |
| `disc-duel` | `discPlace`, `discFlip`, `multiFlip`, `turnNotice` | `tournament-room` | Board 680ms sine/sine | DOM `[role="grid"]` legal click | Speaker listening review |
| `tic-tac-toe-plus` | `markX`, `markO`, `miniWin`, `lineSweep` | `melodic-synth` | Board 500ms sine/tri | Canvas + click | Speaker listening review |
| `mahjong-tiles` | `tileClick`, `tileMatch`, `tileBlocked`, `boardClear` | `strategy-parlor` | Board 700ms tri/sine | Canvas + click | Speaker listening review |
| `four-in-a-row` | `discRelease`, `discClack`, `turnShift`, `connectFour` | `strategy-parlor` | Board 470ms tri/tri | Canvas + click | Speaker listening review |
| `mine-sweep` | `cellPress`, `flagToggle`, `cascadeReveal`, `boardSolved` | `quiet-concentration` | Board 620ms sine/sine | Canvas + click | Speaker listening review |
| `klondike-solitaire` | `cardDeal`, `cardFlip`, `cardPlace`, `foundationPlace`, `invalidReturn` | `tabletop-felt` | Board 680ms sine/tri | Canvas + click | Speaker listening review |
| `sea-battle` | `gridSelect`, `waterSplash`, `fleetScore`, `turnChange` | `maritime-breeze` | Board 580ms tri/sine | Canvas + click | Speaker listening review |
| `ludo-race` | `diceRoll`, `tokenStep`, `safeZone`, `tokenCapture`, `homeEntry` | `strategy-parlor` | Board 430ms tri/tri | Canvas + click | Speaker listening review |

### OfflineAudioContext Previews (`docs/audio-review/phase-5b-3/`)

- `merge-tiles.wav` (10s, 441,044 bytes, peak `0.3146`, clipped `0`)
- `gem-swap.wav` (10s, 441,044 bytes, peak `0.3095`, clipped `0`)
- `liquid-sort.wav` (10s, 441,044 bytes, peak `0.3303`, clipped `0`)
- `chess-duel.wav` (10s, 441,044 bytes, peak `0.3049`, clipped `0`)
- `mahjong-tiles.wav` (10s, 441,044 bytes, peak `0.2658`, clipped `0`)
- `klondike-solitaire.wav` (10s, 441,044 bytes, peak `0.2624`, clipped `0`)
- `ludo-race.wav` (10s, 441,044 bytes, peak `0.2917`, clipped `0`)

### Remaining 20 Games (41–60)
- **Arcade (10)**: `fruit-catch`, `brick-blitz`, `snake-rush`, `stack-tower`, `ball-bounce`, `coin-collector`, `endless-road`, `jump-master`, `sky-hopper`, `neon-runner`
- **Sports (10)**: `cricket-hit`, `penalty-kick`, `hoop-shot`, `bowling-strike`, `mini-golf`, `darts-pro`, `archery-pro`, `air-hockey`, `table-tennis`, `pool-shot`

## Phase 5B.4 — Arcade & Sports Audio (60/60 Complete)

| Game | Individual SFX | Ambient Profile | Music | Actual Events Verified | Pending Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `fruit-catch` | `basketCatch`, `specialFruit`, `comboChime`, `hazardMiss` | `tropical-orchard` | Arcade 310ms sine/tri | Canvas + `PaddleCanvasGame` | Speaker listening review |
| `brick-blitz` | `paddleHit`, `brickBreak`, `wallBounce`, `levelClear` | `retro-arcade` | Arcade 240ms tri/saw | Canvas + `PaddleCanvasGame` | Speaker listening review |
| `snake-rush` | `snakeTurn`, `fruitEat`, `goldenFruit`, `snakeBump` | `jungle-canopy` | Arcade 290ms tri/tri | Canvas + `onFx` | Speaker listening review |
| `stack-tower` | `blockPlace`, `perfectStack`, `sliceDrop`, `heightMilestone` | `skyline-heights` | Arcade 460ms sine/sine | Canvas + `onFx` | Speaker listening review |
| `ball-bounce` | `elasticBounce`, `springBoost`, `comboRing`, `platformCrack` | `retro-arcade` | Arcade 250ms tri/tri | Canvas + `onFx` | Speaker listening review |
| `coin-collector` | `tokenPickup`, `streakMelody`, `gemBonus`, `trapBump` | `treasure-cavern` | Arcade 280ms tri/sine | Canvas + `onFx` | Speaker listening review |
| `endless-road` | `roadHop`, `trafficPass`, `waterSplash`, `safeZone` | `travel-highway` | Racing 235ms tri/tri | Canvas + `onFx` | Speaker listening review |
| `jump-master` | `jumpLaunch`, `platformLand`, `comboJump`, `heightMilestone` | `alpine-breeze` | Arcade 270ms sine/tri | Canvas + `onFx` | Speaker listening review |
| `sky-hopper` | `wingFlap`, `gatePass`, `perfectClear`, `cloudBump` | `open-sky` | Arcade 285ms sine/sine | Canvas + `onFx` | Speaker listening review |
| `neon-runner` | `cyberJump`, `cyberLand`, `energyOrb`, `speedCombo` | `synthwave-city` | Racing 205ms tri/saw | Canvas + `onFx` + `audioParams` | Speaker listening review |
| `cricket-hit` | `ballBowl`, `batSweet`, `boundaryFour`, `boundarySix`, `wicketMiss` | `cricket-stadium` | Sports 295ms tri/tri | Sandbox + Canvas + 10x restart | Speaker listening review |
| `penalty-kick` | `ballKick`, `netRipple`, `keeperSave`, `postHit` | `football-stadium` | Sports 305ms tri/tri | Canvas + `onFx` | Speaker listening review |
| `hoop-shot` | `ballRelease`, `netSwish`, `rimBounce`, `streakShot` | `basketball-arena` | Sports 280ms tri/sine | Canvas + `onFx` | Speaker listening review |
| `bowling-strike` | `ballRoll`, `pinScatter`, `strikeFanfare`, `spareChime` | `bowling-alley` | Sports 410ms sine/tri | Canvas + `onFx` | Speaker listening review |
| `mini-golf` | `puttStrike`, `railBounce`, `cupDrop`, `holeBirdie` | `golf-meadow` | Sports 580ms sine/sine | Canvas + `onFx` | Speaker listening review |
| `darts-pro` | `dartThrow`, `boardThud`, `bullseyeHit`, `tripleScore` | `darts-hall` | Sports 490ms sine/tri | Canvas + `onFx` | Speaker listening review |
| `archery-pro` | `bowRelease`, `targetImpact`, `goldRing`, `endRound` | `archery-field` | Sports 600ms sine/sine | Canvas + `onFx` | Speaker listening review |
| `air-hockey` | `puckHit`, `railClick`, `goalHorn`, `goalConcede` | `air-hockey-table` | Sports 230ms tri/saw | Canvas + `onFx` | Speaker listening review |
| `table-tennis` | `paddlePing`, `tablePong`, `rallyPoint`, `pointLost` | `table-tennis-hall` | Sports 320ms tri/sine | Canvas + `onFx` | Speaker listening review |
| `pool-shot` | `cueStrike`, `ballClack`, `cushionThud`, `pocketDrop` | `billiards-lounge` | Sports 640ms sine/tri | Canvas + `onFx` | Speaker listening review |

### Phase 5B.4 Previews & Showcase (`docs/audio-review/`)
- `docs/audio-review/CASENO_AUDIO_SHOWCASE.wav` (18s, `793,844` bytes, peak `0.2761`, clipped `0`)
- `docs/audio-review/phase-5b-4/` (9 previews, 10s each, `441,044` bytes, peak `0.2763–0.3449`, clipped `0`): `fruit-catch.wav`, `brick-blitz.wav`, `snake-rush.wav`, `cricket-hit.wav`, `penalty-kick.wav`, `hoop-shot.wav`, `bowling-strike.wav`, `air-hockey.wav`, `pool-shot.wav`.
