import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase } from '../../tick-core.js';

export const PIGGY_W = 360;
export const PIGGY_H = 480;
const SLOT_COUNT = 9;
const INPUT_COOLDOWN_MS = 140;

export type VaultSlotKind = 'coin' | 'double' | 'lead' | 'bullion';

export interface VaultSlot {
  kind: VaultSlotKind;
  value: number;
  used: boolean;
}

export class PiggyVaultPuzzleSim extends TickSimBase {
  private readonly rng: () => number;
  slots: VaultSlot[] = [];
  targetWeight = 0;
  currentWeight = 0;
  pickedIndices: number[] = [];

  vaultsCracked = 0;
  streak = 1;
  bestStreak = 1;
  keyReady = false;
  bullionRushMs = 0;
  mistakes = 0;
  nextInputMs = 0;

  constructor(seed: string, cfg: TickConfigBase) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(`${seed}:piggy-vault-puzzle`);
    this.setupVault();
  }

  private rand(n: number): number {
    return Math.floor(this.rng() * n);
  }

  private setupVault(): void {
    this.currentWeight = 0;
    this.pickedIndices = [];

    const wave = this.vaultsCracked;
    const coinPool = [2, 3, 4, 5, 6, 7, 8, 9, 10];
    const picked = seededShuffle(coinPool, this.rng);
    this.slots = picked.slice(0, SLOT_COUNT).map((v) => ({
      kind: 'coin',
      value: v,
      used: false,
    }));

    // Introduce modifier gears from vault 2+
    if (wave >= 1) {
      const dblIdx = this.rand(SLOT_COUNT);
      this.slots[dblIdx] = { kind: 'double', value: 2, used: false };
    }
    if (wave >= 2) {
      const leadIdx = (this.slots.findIndex((s) => s.kind === 'coin') + 4) % SLOT_COUNT;
      if (this.slots[leadIdx]?.kind === 'coin') {
        this.slots[leadIdx] = { kind: 'lead', value: -2, used: false };
      }
    }

    // Construct a guaranteed reachable target from 2 or 3 slots
    const usable = seededShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], this.rng);
    const coinsOnly = usable.filter((i) => this.slots[i]!.kind === 'coin');
    const a = coinsOnly[0]!;
    const b = coinsOnly[1]!;
    const useDouble = wave >= 1 && this.rng() > 0.45;
    const dblSlot = this.slots.findIndex((s) => s.kind === 'double');
    if (useDouble && dblSlot >= 0) {
      const sum = this.slots[a]!.value * 2 + (wave >= 3 && coinsOnly[2] !== undefined ? this.slots[coinsOnly[2]!]!.value : 0);
      this.targetWeight = Math.max(6, sum);
    } else {
      const c = wave >= 3 && coinsOnly[2] !== undefined ? this.slots[coinsOnly[2]!]!.value : 0;
      this.targetWeight = this.slots[a]!.value + this.slots[b]!.value + c;
    }
  }

  private setupBullionRush(): void {
    this.bullionRushMs = 4600;
    this.currentWeight = 0;
    this.pickedIndices = [];
    this.slots = Array.from({ length: SLOT_COUNT }, () => ({
      kind: 'bullion',
      value: 25 + this.rand(16),
      used: false,
    }));
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a > 9 || this.elapsedMs < this.nextInputMs) return;
    this.nextInputMs = this.elapsedMs + INPUT_COOLDOWN_MS;

    // Master Key Gear auto-cracks when charged
    if (a === 9) {
      if (this.keyReady && this.bullionRushMs <= 0) {
        this.keyReady = false;
        this.crackVault(true);
      }
      return;
    }

    const slot = this.slots[a];
    if (!slot || slot.used) return;

    if (this.bullionRushMs > 0) {
      slot.used = true;
      const pts = slot.value * Math.min(3, this.streak);
      this.score += pts;
      this.emit('bullion', a, undefined, pts, `+${pts}`);
      if (this.slots.every((s) => s.used)) {
        this.setupBullionRush();
      }
      return;
    }

    slot.used = true;
    this.pickedIndices.push(a);

    if (slot.kind === 'double') {
      this.currentWeight = this.currentWeight === 0 ? 4 : this.currentWeight * 2;
    } else {
      this.currentWeight = Math.max(0, this.currentWeight + slot.value);
    }
    this.emit('drop', a, undefined, this.currentWeight);

    if (this.currentWeight === this.targetWeight) {
      this.crackVault(false);
      return;
    }

    if (this.currentWeight > this.targetWeight || this.pickedIndices.length >= 4) {
      this.score = Math.max(0, this.score - 10);
      this.mistakes += 1;
      this.streak = 1;
      this.emit('bad', a, undefined, 10, 'JAMMED!');
      this.setupVault();
    }
  }

  private crackVault(viaKey: boolean): void {
    this.vaultsCracked += 1;
    this.streak = Math.min(5, this.streak + 1);
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (this.streak >= 3) this.keyReady = true;

    const multiBonus = this.pickedIndices.length >= 3 ? 28 : 0;
    const pts = Math.round((36 + this.targetWeight * 2 + multiBonus) * (1 + (this.streak - 1) * 0.25));
    this.score += pts;
    this.emit('clear', 180, 120, pts, viaKey ? `KEY +${pts}` : `CRACK +${pts}`);

    if (this.vaultsCracked % 4 === 0) {
      this.setupBullionRush();
    } else {
      this.setupVault();
    }
  }

  protected override update(ms: number): void {
    if (this.bullionRushMs > 0) {
      this.bullionRushMs = Math.max(0, this.bullionRushMs - ms);
      if (this.bullionRushMs === 0) {
        this.setupVault();
      }
    }
  }

  botNextAction(rng: () => number): number | null {
    if (this.elapsedMs < this.nextInputMs) return null;
    if (this.bullionRushMs > 0) {
      const idx = this.slots.findIndex((s) => !s.used);
      return idx >= 0 ? idx : null;
    }
    if (this.keyReady && rng() > 0.4) return 9;

    // DFS up to depth 3 to hit targetWeight
    const search = (curW: number, picked: number[]): number[] | null => {
      if (curW === this.targetWeight && picked.length > 0) return picked;
      if (picked.length >= 3 || curW > this.targetWeight) return null;
      for (let i = 0; i < SLOT_COUNT; i += 1) {
        const s = this.slots[i]!;
        if (s.used || picked.includes(i)) continue;
        const nextW = s.kind === 'double' ? (curW === 0 ? 4 : curW * 2) : Math.max(0, curW + s.value);
        if (nextW <= this.targetWeight + 2) {
          const res = search(nextW, [...picked, i]);
          if (res) return res;
        }
      }
      return null;
    };

    const plan = search(this.currentWeight, [...this.pickedIndices]);
    const nextIdx = plan?.[this.pickedIndices.length];
    if (nextIdx !== undefined) {
      return rng() > 0.06 ? nextIdx : Math.floor(rng() * SLOT_COUNT);
    }
    const fallback = this.slots.findIndex((s) => !s.used);
    return fallback >= 0 ? fallback : null;
  }

  summary(): Record<string, unknown> {
    return {
      vaultsCracked: this.vaultsCracked,
      bestStreak: this.bestStreak,
      mistakes: this.mistakes,
    };
  }
}

export const PIGGY_VAULT_PUZZLE = defineTickGame<TickConfigBase, PiggyVaultPuzzleSim>({
  meta: {
    id: 'piggy-vault-puzzle',
    name: 'Piggy Vault Puzzle',
    category: 'puzzle',
    engineVersion: '1.0.0',
    description: 'Balance brass bullion weights and x2 gears on the vault scale to crack rotating safe tumblers.',
    instructions: 'Drop coins, x2 gears, and -2 counterweights onto the pan to match the target dial weight without overshooting.',
    controls: 'Tap tray slots (or keys 1–9); press Space/0 for Master Key Gear when ready.',
    displayOrder: 103,
    width: PIGGY_W,
    height: PIGGY_H,
    inputBounds: { aMax: 9, xMax: 0, yMax: 0 },
    session: { def: 45, min: 30, max: 60 },
    maxInputsPerSecond: 8,
    targetScoreByFee: [7400, 7800, 8150, 8500],
    params: {},
  },
  create: (seed, cfg) => new PiggyVaultPuzzleSim(seed, cfg),
  bot: (sim, rng) => {
    if (sim.elapsedMs % 520 !== 0) return null;
    const act = sim.botNextAction(rng);
    return act === null ? null : [act];
  },
});
