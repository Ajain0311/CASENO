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
      {/* Competitive Settlement & Win Goal Settings (Section 4A) */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-[var(--text-primary)]">
            Competitive Mode, Entry Fee &amp; Win Goal
          </p>
          <span
            className={`rounded px-2 py-0.5 text-[10px] font-medium ${
              value.walletSettlementEnabled
                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]'
            }`}
          >
            {value.walletSettlementEnabled
              ? 'Wallet Settlement ENABLED'
              : 'Wallet Settlement Gated OFF (Section 4A)'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="oh-mode">Game Mode</Label>
            <select
              id="oh-mode"
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
              value={value.gameMode}
              onChange={(e) =>
                updateField('gameMode', e.target.value as 'FREE_PRACTICE' | 'COMPETITIVE')
              }
            >
              <option value="COMPETITIVE">COMPETITIVE (Entry + Win Goal)</option>
              <option value="FREE_PRACTICE">FREE_PRACTICE</option>
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-default-fee">Default Entry Fee</Label>
            <select
              id="oh-default-fee"
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
              value={value.defaultEntryFee}
              onChange={(e) => updateField('defaultEntryFee', Number(e.target.value) || value.entryFeeOptions[0])}
            >
              {value.entryFeeOptions.map((fee, idx) => (
                <option key={idx} value={fee}>
                  Option {idx + 1}: {fee} Coins
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-win-mult">Win Multiplier (Fixed)</Label>
            <Input
              id="oh-win-mult"
              type="number"
              readOnly
              value={value.winMultiplier}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-max-payout">
              Max Payout / Session (&ge; {Math.max(...value.entryFeeOptions) * value.winMultiplier})
            </Label>
            <Input
              id="oh-max-payout"
              type="number"
              min={Math.max(...value.entryFeeOptions) * value.winMultiplier}
              max={100000}
              value={value.maxPayoutPerSession}
              onChange={(e) =>
                updateField('maxPayoutPerSession', Number(e.target.value) || 0)
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="oh-daily-limit">Daily Entry Limit</Label>
            <Input
              id="oh-daily-limit"
              type="number"
              min={1}
              max={200}
              value={value.dailyEntryLimit}
              onChange={(e) =>
                updateField('dailyEntryLimit', Number(e.target.value) || 1)
              }
            />
          </div>
        </div>

        {/* 4 Entry Fee Options */}
        <div className="mt-3 space-y-2">
          <Label>4 Entry Fee Options (Ascending Unique Positive Integers)</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([0, 1, 2, 3] as const).map((idx) => (
              <div key={idx} className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Option {idx + 1}</span>
                <Input
                  aria-label={`Entry fee option ${idx + 1}`}
                  type="number"
                  min={1}
                  max={10000}
                  value={value.entryFeeOptions[idx]}
                  onChange={(e) => {
                    const nextVal = Math.max(1, Math.round(Number(e.target.value) || 1));
                    const nextOpts: [number, number, number, number] = [...value.entryFeeOptions] as [
                      number,
                      number,
                      number,
                      number,
                    ];
                    nextOpts[idx] = nextVal;
                    const nextDefault = nextOpts.includes(value.defaultEntryFee)
                      ? value.defaultEntryFee
                      : nextOpts[0];
                    const minPayout = Math.max(...nextOpts) * value.winMultiplier;
                    onChange({
                      ...value,
                      entryFeeOptions: nextOpts,
                      defaultEntryFee: nextDefault,
                      maxPayoutPerSession: Math.max(value.maxPayoutPerSession, minPayout),
                    });
                  }}
                />
              </div>
            ))}
          </div>
        </div>
        {/* 4 Target Scores (one per Entry Fee Option; UNCALIBRATED placeholders) */}
        <div className="mt-3 space-y-2">
          <Label>4 Win Goals by Fee Tier (UNCALIBRATED Placeholders)</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([0, 1, 2, 3] as const).map((idx) => (
              <div key={idx} className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">
                  Target for {value.entryFeeOptions[idx]} Coins
                </span>
                <Input
                  aria-label={`Target score for option ${idx + 1}`}
                  type="number"
                  min={100}
                  max={100000}
                  value={value.targetScoreByFee[idx]}
                  onChange={(e) => {
                    const nextTarget = Math.max(100, Math.round(Number(e.target.value) || 100));
                    const nextTargets: [number, number, number, number] = [
                      ...value.targetScoreByFee,
                    ] as [number, number, number, number];
                    nextTargets[idx] = nextTarget;
                    onChange({
                      ...value,
                      targetScoreByFee: nextTargets,
                    });
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3">
          {(() => {
            const opts = value.entryFeeOptions;
            const targets = value.targetScoreByFee;
            const ascendingOk = opts[0] < opts[1] && opts[1] < opts[2] && opts[2] < opts[3];
            const targetsOk =
              targets[0] <= targets[1] && targets[1] <= targets[2] && targets[2] <= targets[3];
            const minPayout = Math.max(...opts) * value.winMultiplier;
            const payoutOk = value.maxPayoutPerSession >= minPayout;
            if (!ascendingOk) {
              return (
                <p className="text-[11px] font-medium text-[var(--status-danger)]">
                  Options must be 4 unique positive integers in strictly ascending order.
                </p>
              );
            }
            if (!targetsOk) {
              return (
                <p className="text-[11px] font-medium text-[var(--status-danger)]">
                  targetScoreByFee must be non-decreasing across tiers.
                </p>
              );
            }
            if (!payoutOk) {
              return (
                <p className="text-[11px] font-medium text-[var(--status-danger)]">
                  maxPayoutPerSession must be at least {minPayout}.
                </p>
              );
            }
            return (
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[11px] text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  Live Fee &amp; Outcome Preview (UNCALIBRATED):
                </p>
                <div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {opts.map((fee, idx) => (
                    <span key={fee} className="font-mono">
                      Fee {fee}: Win {targets[idx]}+ pts &rarr; +{fee * 2} (2x) | Lose: -{fee}
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-[var(--text-muted)]">
            <input
              type="checkbox"
              disabled
              checked={false}
              readOnly
            />
            Wallet Settlement Locked OFF (Section 4A compliance gate active)
          </label>
        </div>
      </div>

      {/* Credit & Free Practice Settings */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-semibold text-[var(--text-primary)]">
            In-Game Shot Credits &amp; Allowance
          </p>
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
