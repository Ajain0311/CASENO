import {
  sanitizeOceanHunterConfig,
  type OceanHunterConfig,
  type OceanHunterFishSpeciesConfig,
  type OceanHunterGraphicsQuality,
} from '@caseno/shared/gaming';
import { Input, Label } from '@/components/ui/primitives';

interface TypedGameConfigFormProps {
  value: OceanHunterConfig;
  onChange: (next: OceanHunterConfig) => void;
}

export function TypedGameConfigForm({ value, onChange }: TypedGameConfigFormProps) {
  const updateField = <K extends keyof OceanHunterConfig>(
    key: K,
    nextVal: OceanHunterConfig[K],
  ) => {
    onChange({ ...value, [key]: nextVal });
  };

  const updateSpecies = (
    idx: number,
    patch: Partial<OceanHunterFishSpeciesConfig>,
  ) => {
    const nextList = value.fishSpecies.map((item, i) =>
      i === idx ? { ...item, ...patch } : item,
    );
    onChange({ ...value, fishSpecies: nextList });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Credit & Free Practice Settings */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-semibold text-[var(--text-primary)]">
            Credit &amp; Free Practice Allowance
          </p>
          <span className="rounded bg-[var(--status-info-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--status-info)]">
            Wallet Settlement Locked OFF
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="oh-allowance">Free Practice Allowance</Label>
            <Input
              id="oh-allowance"
              type="number"
              min={0}
              max={100000}
              value={value.freePracticeAllowance}
              onChange={(e) =>
                updateField('freePracticeAllowance', Number(e.target.value) || 0)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-credits">Practice Credits / Session</Label>
            <Input
              id="oh-credits"
              type="number"
              min={100}
              max={50000}
              value={value.practiceCreditsPerSession}
              onChange={(e) =>
                updateField('practiceCreditsPerSession', Number(e.target.value) || 100)
              }
            />
          </div>
        </div>
      </div>

      {/* Session Duration & Rate Limits */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <p className="mb-2 font-semibold text-[var(--text-primary)]">
          Session Duration &amp; Limits
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="oh-dur">Session Duration (sec)</Label>
            <Input
              id="oh-dur"
              type="number"
              min={30}
              max={900}
              value={value.sessionDurationSeconds}
              onChange={(e) =>
                updateField('sessionDurationSeconds', Number(e.target.value) || 60)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-max-shots">Max Shots / Minute</Label>
            <Input
              id="oh-max-shots"
              type="number"
              min={30}
              max={600}
              value={value.maxShotsPerMinute}
              onChange={(e) =>
                updateField('maxShotsPerMinute', Number(e.target.value) || 120)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-cooldown">Cooldown (sec)</Label>
            <Input
              id="oh-cooldown"
              type="number"
              min={0}
              max={120}
              value={value.cooldownSeconds}
              onChange={(e) =>
                updateField('cooldownSeconds', Number(e.target.value) || 0)
              }
            />
          </div>
        </div>
      </div>

      {/* Cannon & Projectile Mechanics */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <p className="mb-2 font-semibold text-[var(--text-primary)]">
          Cannon Power &amp; Projectile Behavior
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="oh-power">Default Power (1–5)</Label>
            <Input
              id="oh-power"
              type="number"
              min={1}
              max={5}
              value={value.cannonPower}
              onChange={(e) =>
                updateField('cannonPower', Math.min(5, Math.max(1, Number(e.target.value) || 1)))
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-proj-speed">Projectile Speed</Label>
            <Input
              id="oh-proj-speed"
              type="number"
              min={250}
              max={1400}
              value={value.projectileSpeed}
              onChange={(e) =>
                updateField('projectileSpeed', Number(e.target.value) || 680)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-fire-rate">Fire Rate (ms)</Label>
            <Input
              id="oh-fire-rate"
              type="number"
              min={100}
              max={1000}
              value={value.fireRateMs}
              onChange={(e) =>
                updateField('fireRateMs', Number(e.target.value) || 220)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-proj-cost">Shot Cost (Credits)</Label>
            <Input
              id="oh-proj-cost"
              type="number"
              min={1}
              max={100}
              value={value.projectileCost}
              onChange={(e) =>
                updateField('projectileCost', Number(e.target.value) || 5)
              }
            />
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.multiShotEnabled}
              onChange={(e) => updateField('multiShotEnabled', e.target.checked)}
            />
            Multi-Shot Spread Enabled
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.autoAimAssistEnabled}
              onChange={(e) => updateField('autoAimAssistEnabled', e.target.checked)}
            />
            Aim Assist Reticle
          </label>
        </div>
      </div>

      {/* Boss Battles & Level Progression */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-semibold text-[var(--text-primary)]">
            Boss Battles &amp; Level Progression
          </p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.bossEnabled}
              onChange={(e) => updateField('bossEnabled', e.target.checked)}
            />
            Boss Battles Enabled
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="oh-boss-name">Boss Name</Label>
            <Input
              id="oh-boss-name"
              value={value.bossName}
              onChange={(e) => updateField('bossName', e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-boss-hp">Boss HP</Label>
            <Input
              id="oh-boss-hp"
              type="number"
              min={10}
              max={500}
              value={value.bossHp}
              onChange={(e) => updateField('bossHp', Number(e.target.value) || 45)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-boss-score">Boss Score Bonus</Label>
            <Input
              id="oh-boss-score"
              type="number"
              min={200}
              max={25000}
              value={value.bossScoreValue}
              onChange={(e) =>
                updateField('bossScoreValue', Number(e.target.value) || 2000)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-boss-int">Boss Interval (sec)</Label>
            <Input
              id="oh-boss-int"
              type="number"
              min={20}
              max={300}
              value={value.bossSpawnIntervalSeconds}
              onChange={(e) =>
                updateField('bossSpawnIntervalSeconds', Number(e.target.value) || 55)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-max-levels">Max Levels</Label>
            <Input
              id="oh-max-levels"
              type="number"
              min={1}
              max={20}
              value={value.maxLevels}
              onChange={(e) => updateField('maxLevels', Number(e.target.value) || 5)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-combo-cap">Combo Cap (x)</Label>
            <Input
              id="oh-combo-cap"
              type="number"
              min={1}
              max={10}
              value={value.comboMultiplierCap}
              onChange={(e) =>
                updateField('comboMultiplierCap', Number(e.target.value) || 3)
              }
            />
          </div>
        </div>
      </div>

      {/* Graphics, Animations & Sound */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <p className="mb-2 font-semibold text-[var(--text-primary)]">
          Graphics, Animations &amp; Sound
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="oh-gfx">Graphics Quality</Label>
            <select
              id="oh-gfx"
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
              value={value.graphicsQuality}
              onChange={(e) =>
                updateField('graphicsQuality', e.target.value as OceanHunterGraphicsQuality)
              }
            >
              <option value="low">Low (Low-End Android / Canvas)</option>
              <option value="medium">Medium (Balanced)</option>
              <option value="high">High (Full Rays &amp; Particles)</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-vol">Master Volume (0.0 – 1.0)</Label>
            <Input
              id="oh-vol"
              type="number"
              step={0.1}
              min={0}
              max={1}
              value={value.masterVolume}
              onChange={(e) =>
                updateField('masterVolume', Math.min(1, Math.max(0, Number(e.target.value) || 0)))
              }
            />
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.particlesEnabled}
              onChange={(e) => updateField('particlesEnabled', e.target.checked)}
            />
            Capture Particles
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.screenShakeEnabled}
              onChange={(e) => updateField('screenShakeEnabled', e.target.checked)}
            />
            Boss Screen Shake
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.soundEffectsEnabled}
              onChange={(e) => updateField('soundEffectsEnabled', e.target.checked)}
            />
            Sound Effects
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={value.backgroundMusicEnabled}
              onChange={(e) => updateField('backgroundMusicEnabled', e.target.checked)}
            />
            Ambient Music
          </label>
        </div>
      </div>

      {/* Fish Species Speed, Durability & Score Table */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <p className="mb-2 font-semibold text-[var(--text-primary)]">
          Fish Species, Speed, Durability &amp; Score Values
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-1 pr-2">Species</th>
                <th className="py-1 pr-2">Speed</th>
                <th className="py-1 pr-2">HP</th>
                <th className="py-1 pr-2">Score</th>
                <th className="py-1">Weight</th>
              </tr>
            </thead>
            <tbody>
              {value.fishSpecies.map((species, idx) => (
                <tr key={species.id} className="border-b border-[var(--border-subtle)]/50">
                  <td className="py-1.5 pr-2 font-medium text-[var(--text-primary)]">
                    {species.name}
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      type="number"
                      className="h-7 w-16 px-1.5 text-[11px]"
                      min={30}
                      max={400}
                      value={species.speed}
                      onChange={(e) =>
                        updateSpecies(idx, { speed: Number(e.target.value) || 30 })
                      }
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      type="number"
                      className="h-7 w-14 px-1.5 text-[11px]"
                      min={1}
                      max={100}
                      value={species.durabilityHp}
                      onChange={(e) =>
                        updateSpecies(idx, { durabilityHp: Number(e.target.value) || 1 })
                      }
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      type="number"
                      className="h-7 w-16 px-1.5 text-[11px]"
                      min={5}
                      max={5000}
                      value={species.scoreValue}
                      onChange={(e) =>
                        updateSpecies(idx, { scoreValue: Number(e.target.value) || 10 })
                      }
                    />
                  </td>
                  <td className="py-1">
                    <Input
                      type="number"
                      className="h-7 w-14 px-1.5 text-[11px]"
                      min={1}
                      max={100}
                      value={species.spawnWeight}
                      onChange={(e) =>
                        updateSpecies(idx, { spawnWeight: Number(e.target.value) || 1 })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        className="text-[11px] text-[var(--text-link)] underline"
        onClick={() => onChange(sanitizeOceanHunterConfig({}, 'medium'))}
      >
        Reset parameters to Medium defaults
      </button>
    </div>
  );
}
