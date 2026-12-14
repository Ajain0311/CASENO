import { useEffect, useState } from 'react';
import { AudioSettingsPanel } from '@/components/player/AudioSettingsPanel';
import { ambientManager, type AmbienceId } from '@/games/audio/AmbientManager';
import { audioEngine, type AudioDiagnostics } from '@/games/audio/AudioEngine';
import {
  ALL_CUSTOM_AUDIO_SPECS,
  ALL_MUSIC_PROFILE_IDS,
  MUSIC_PROFILES,
  type GameAudioSpec,
} from '@/games/audio/GameAudioProfiles';
import { playGameSound } from '@/games/audio/GameSoundBank';
import { musicManager } from '@/games/audio/MusicManager';
import { ALL_SOUND_IDS, playSound, type SoundId } from '@/games/audio/SoundLibrary';

const GAME_SPEC_LIST = Object.values(ALL_CUSTOM_AUDIO_SPECS);
const CATEGORIES: Array<'All' | GameAudioSpec['category']> = [
  'All',
  'Underwater',
  'Space & Arcade',
  'Racing & Action',
  'Puzzle',
  'Board & Strategy',
  'Arcade',
  'Sports',
];

export default function DevAudioSandboxPage() {
  const [diag, setDiag] = useState<AudioDiagnostics>(() => audioEngine.getDiagnostics());
  const [activeMusic, setActiveMusic] = useState<string | null>(() => musicManager.getActiveKey());
  const [activeAmbience, setActiveAmbience] = useState<AmbienceId | null>(() => ambientManager.getActiveAmbience());
  const [selectedGameKey, setSelectedGameKey] = useState<string>(GAME_SPEC_LIST[0]!.engineKey);
  const [categoryFilter, setCategoryFilter] = useState<'All' | GameAudioSpec['category']>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [ambienceSpeed, setAmbienceSpeed] = useState<number>(50);
  const [musicPaused, setMusicPaused] = useState(false);

  const filteredGames = GAME_SPEC_LIST.filter((g) => {
    const catMatch = categoryFilter === 'All' || g.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const textMatch = !q || g.name.toLowerCase().includes(q) || g.engineKey.toLowerCase().includes(q);
    return catMatch && textMatch;
  });

  const selectedSpec = ALL_CUSTOM_AUDIO_SPECS[selectedGameKey] ?? filteredGames[0] ?? GAME_SPEC_LIST[0]!;

  useEffect(() => {
    const unsub = audioEngine.subscribeDiagnostics(() => {
      setDiag(audioEngine.getDiagnostics());
    });
    return unsub;
  }, []);

  const uiSounds = ALL_SOUND_IDS.filter((id) => id.startsWith('ui.'));
  const gameSounds = ALL_SOUND_IDS.filter((id) => id.startsWith('game.'));
  const resultSounds = ALL_SOUND_IDS.filter((id) => id.startsWith('result.'));

  const renderGroup = (title: string, items: SoundId[]) => (
    <div className="rounded-xl border border-white/10 bg-slate-900/80 p-4">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-cyan-300">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {items.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => playSound(id)}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition hover:border-cyan-400/50 hover:bg-cyan-500/20"
          >
            {id}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070b14] p-6 text-white">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-cyan-500/30 bg-slate-900/90 p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Dev Audio Sandbox</p>
            <h1 className="text-xl font-extrabold">CASENO Centralized Audio Engine</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span data-testid="audio-ctx-state" className="rounded-md bg-white/10 px-2.5 py-1 font-mono">
              Context: {diag.state}
            </span>
            <span data-testid="audio-active-sources" className="rounded-md bg-white/10 px-2.5 py-1 font-mono">
              Active Sources: {diag.activeSources}/{diag.maxSources}
            </span>
            <button
              type="button"
              onClick={() => {
                musicManager.stop(0);
                ambientManager.stop(0);
                audioEngine.stopAllSources();
                setActiveMusic(null);
                setActiveAmbience(null);
              }}
              className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500"
            >
              Stop All Sounds
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {/* Individual Game Audio Explorer (40/60 Customized) */}
            <div className="rounded-xl border border-emerald-500/30 bg-slate-900/90 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
                    Individual Game Audio ({GAME_SPEC_LIST.length}/60 Games)
                  </h2>
                  <p className="text-xs text-white/60">
                    Category: {selectedSpec.category} · Ambience: <span className="font-mono">{selectedSpec.ambience}</span> · Tempo: {selectedSpec.music.tempoMs}ms
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    data-testid="sandbox-game-search"
                    placeholder="Search games..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-36 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40"
                  />
                  <select
                    data-testid="sandbox-game-selector"
                    aria-label="Select game audio profile"
                    value={selectedSpec.engineKey}
                    onChange={(e) => setSelectedGameKey(e.target.value)}
                    className="rounded-lg border border-white/15 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {filteredGames.map((g) => (
                      <option key={g.engineKey} value={g.engineKey}>
                        {g.name} ({g.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`sandbox-cat-${cat}`}
                    onClick={() => {
                      setCategoryFilter(cat);
                      const first = GAME_SPEC_LIST.find((g) => cat === 'All' || g.category === cat);
                      if (first) setSelectedGameKey(first.engineKey);
                    }}
                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === cat
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="sandbox-game-music-btn"
                  onClick={() => {
                    musicManager.start(selectedSpec.engineKey, 250);
                    setActiveMusic(selectedSpec.engineKey);
                    setMusicPaused(false);
                  }}
                  className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
                >
                  Play Game Music ({selectedSpec.name})
                </button>
                <button
                  type="button"
                  data-testid="sandbox-game-ambience-btn"
                  onClick={() => {
                    ambientManager.start(selectedSpec.ambience, 250);
                    ambientManager.updateParams({ speed: ambienceSpeed / 100, intensity: 0.7 });
                    setActiveAmbience(selectedSpec.ambience);
                  }}
                  className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
                >
                  {activeAmbience === selectedSpec.ambience ? 'Ambience Active' : `Play Ambience (${selectedSpec.ambience})`}
                </button>
                <label className="flex items-center gap-2 text-xs text-white/75">
                  <span>Speed/Mod</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={ambienceSpeed}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setAmbienceSpeed(v);
                      ambientManager.updateParams({ speed: v / 100, intensity: 0.7 });
                    }}
                    className="h-1.5 w-24 accent-cyan-400"
                  />
                </label>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {selectedSpec.soundEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    data-testid={`sandbox-game-sfx-${ev.id}`}
                    onClick={() => playGameSound(selectedSpec.engineKey, ev.id)}
                    className="rounded-lg border border-white/15 bg-white/5 p-2.5 text-left transition hover:border-emerald-400/50 hover:bg-emerald-500/15"
                  >
                    <div className="text-xs font-bold text-white">{ev.label} <span className="font-mono text-[10px] text-emerald-300">({ev.id})</span></div>
                    <div className="mt-0.5 text-[11px] text-white/60">{ev.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {renderGroup(`UI Sounds (${uiSounds.length})`, uiSounds)}
            {renderGroup(`Gameplay Sounds (${gameSounds.length})`, gameSounds)}
            {renderGroup(`Result Sounds (${resultSounds.length})`, resultSounds)}

            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
                  Music Profiles ({ALL_MUSIC_PROFILE_IDS.length})
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (musicPaused) {
                        musicManager.resume();
                        setMusicPaused(false);
                      } else {
                        musicManager.pause();
                        setMusicPaused(true);
                      }
                    }}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold hover:bg-white/15"
                  >
                    {musicPaused ? 'Resume Music' : 'Pause Music'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      musicManager.stop(200);
                      setActiveMusic(null);
                    }}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                  >
                    Stop Music
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {ALL_MUSIC_PROFILE_IDS.map((pid) => {
                  const prof = MUSIC_PROFILES[pid];
                  const active = activeMusic === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        musicManager.start(pid, 250);
                        setActiveMusic(pid);
                        setMusicPaused(false);
                      }}
                      className={`rounded-lg border p-2.5 text-left transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/20'
                          : 'border-white/10 bg-white/5 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{prof.label}</div>
                      <div className="mt-0.5 text-[11px] text-white/60">{prof.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <AudioSettingsPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
