import { useEffect, useState } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  getAudioPreferences,
  resetAudioPreferences,
  setAudioPreferences,
  subscribeAudioPreferences,
  type AudioPreferences,
} from '@/games/audio/AudioPreferences';
import { playSound } from '@/games/audio/SoundLibrary';

interface AudioSettingsPanelProps {
  compact?: boolean;
  onClose?: () => void;
}

export function AudioSettingsPanel({ compact = false, onClose }: AudioSettingsPanelProps) {
  const [prefs, setPrefs] = useState<AudioPreferences>(() => getAudioPreferences());

  useEffect(() => subscribeAudioPreferences(setPrefs), []);

  const sliders: {
    key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'ambientVolume' | 'uiVolume';
    label: string;
    disabled?: boolean;
  }[] = [
    { key: 'masterVolume', label: 'Master Volume', disabled: prefs.masterMuted },
    { key: 'musicVolume', label: 'Music', disabled: prefs.masterMuted || !prefs.musicEnabled },
    { key: 'sfxVolume', label: 'Gameplay SFX', disabled: prefs.masterMuted || !prefs.sfxEnabled },
    { key: 'ambientVolume', label: 'Ambient', disabled: prefs.masterMuted || !prefs.sfxEnabled },
    { key: 'uiVolume', label: 'UI Sounds', disabled: prefs.masterMuted },
  ];

  return (
    <div
      data-testid="audio-settings-panel"
      className={`rounded-2xl border border-white/15 bg-[#0c1222]/95 text-white shadow-2xl backdrop-blur-md ${
        compact ? 'w-72 p-4' : 'w-full max-w-md p-5'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {prefs.masterMuted ? (
            <VolumeX className="h-4 w-4 text-rose-400" />
          ) : (
            <Volume2 className="h-4 w-4 text-cyan-400" />
          )}
          <h3 className="text-sm font-bold tracking-wide">Audio Settings</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              resetAudioPreferences();
              playSound('ui.toggle');
            }}
            aria-label="Reset audio settings to default"
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/75 transition hover:bg-white/15 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/75 hover:bg-white/15"
            >
              Done
            </button>
          )}
        </div>
      </div>

      {/* Quick toggles */}
      <div className="mb-3.5 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          data-testid="audio-master-mute"
          aria-pressed={prefs.masterMuted}
          aria-label={prefs.masterMuted ? 'Unmute all audio' : 'Mute all audio'}
          onClick={() => {
            const next = setAudioPreferences({ masterMuted: !prefs.masterMuted });
            if (!next.masterMuted) playSound('ui.toggle');
          }}
          className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
            prefs.masterMuted
              ? 'border-rose-500/40 bg-rose-500/20 text-rose-200'
              : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {prefs.masterMuted ? 'Muted' : 'Sound On'}
        </button>
        <button
          type="button"
          data-testid="audio-music-toggle"
          aria-pressed={prefs.musicEnabled}
          onClick={() => {
            setAudioPreferences({ musicEnabled: !prefs.musicEnabled });
            playSound('ui.toggle');
          }}
          className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
            prefs.musicEnabled
              ? 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200'
              : 'border-white/10 bg-white/5 text-white/50'
          }`}
        >
          Music {prefs.musicEnabled ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          data-testid="audio-sfx-toggle"
          aria-pressed={prefs.sfxEnabled}
          onClick={() => {
            setAudioPreferences({ sfxEnabled: !prefs.sfxEnabled });
            playSound('ui.toggle');
          }}
          className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
            prefs.sfxEnabled
              ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
              : 'border-white/10 bg-white/5 text-white/50'
          }`}
        >
          SFX {prefs.sfxEnabled ? 'On' : 'Off'}
        </button>
      </div>

      {/* Sliders */}
      <div className="space-y-2.5">
        {sliders.map((s) => {
          const pct = Math.round(prefs[s.key] * 100);
          return (
            <label key={s.key} className="block">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className={s.disabled ? 'text-white/40' : 'text-white/80'}>{s.label}</span>
                <span className="font-mono text-[11px] text-white/60">{pct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={pct}
                disabled={s.disabled}
                onChange={(e) => setAudioPreferences({ [s.key]: Number(e.target.value) / 100 })}
                className="h-1.5 w-full cursor-pointer accent-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}
