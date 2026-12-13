/**
 * Shared deterministic "tick" game framework.
 *
 * Every tick game is a pure simulation advanced in fixed 20ms steps. The client logs each
 * player input as `{tMs, a, x?, y?}` (integers only) at the simulation time it was applied.
 * The server rebuilds the simulation from the session seed and the immutable config snapshot,
 * replays the log and accepts the result only when its own score and clock match the client's.
 * Scores are never taken from the client.
 */
import {
  clampInt,
  clampNumber,
  pickBool,
  resolveDefaultTargetScore,
  sanitizeCompetitiveFields,
  type CompetitiveConfigFields,
  type FeeQuad,
} from '../competitive.js';
import {
  normalizeDifficultyLabel,
  type CanonicalDifficulty,
  type GameEngineCatalogSeed,
  type GameValidationOutcome,
} from '../types.js';
import type { TickGameId } from './ids.js';

export const TICK_STEP_MS = 20;

export interface TickInput {
  tMs: number;
  a: number;
  x?: number;
  y?: number;
}

export interface TickSubmissionPayload {
  reportedScore: number;
  durationSeconds: number;
  elapsedMs: number;
  inputs: TickInput[];
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

/** Cosmetic event emitted by a simulation for the client to animate. Never affects state. */
export interface TickFx {
  kind: string;
  x?: number;
  y?: number;
  v?: number;
  text?: string;
}

export interface TickSim {
  elapsedMs: number;
  score: number;
  over: boolean;
  fx: TickFx[];
  /** Apply one integer input. Illegal inputs must be ignored, never throw. */
  input(a: number, x: number, y: number): void;
  step(ms: number): void;
  summary(): Record<string, unknown>;
}

export type TickParamDef =
  | { kind: 'int'; min: number; max: number; def: number; label: string }
  | { kind: 'num'; min: number; max: number; def: number; label: string }
  | { kind: 'bool'; def: boolean; label: string };

export type TickCategory = 'shooting' | 'arcade' | 'puzzle' | 'racing' | 'strategy' | 'sports';

export interface TickGameMeta {
  id: TickGameId;
  name: string;
  category: TickCategory;
  description: string;
  instructions: string;
  controls: string;
  displayOrder: number;
  engineVersion: string;
  /** Logical canvas size. */
  width: number;
  height: number;
  /** Inclusive integer bounds for logged inputs. */
  inputBounds: { aMax: number; xMax: number; yMax: number };
  session: { def: number; min: number; max: number };
  targetScoreByFee: FeeQuad;
  params: Record<string, TickParamDef>;
}

export interface TickConfigBase extends CompetitiveConfigFields {
  sessionDurationSeconds: number;
  soundEffectsEnabled: boolean;
  masterVolume: number;
}

export interface TickGameDefinition<C extends TickConfigBase = TickConfigBase, S extends TickSim = TickSim> {
  meta: TickGameMeta;
  create: (seed: string, cfg: C) => S;
  /**
   * Reference bot used ONLY by automated verification (replay determinism and target
   * calibration). Called before every step; returns an input `[a, x?, y?]` or null to wait.
   * Never shipped as gameplay logic and never used to influence outcomes.
   */
  bot?: (sim: S, rng: () => number) => [number, number?, number?] | null;
}

/** Base class with the shared clock / round-end bookkeeping. */
export abstract class TickSimBase implements TickSim {
  elapsedMs = 0;
  score = 0;
  over = false;
  timeUp = false;
  fx: TickFx[] = [];
  protected readonly limitMs: number;

  constructor(sessionDurationSeconds: number) {
    this.limitMs = sessionDurationSeconds * 1000;
  }

  abstract input(a: number, x: number, y: number): void;

  /** Game-specific per-step logic; called after the clock advanced. */
  protected update(_ms: number): void {}

  /** Called once when the round clock runs out (before `over` is set). */
  protected onTimeUp(): void {}

  step(ms: number): void {
    if (this.over) return;
    this.elapsedMs += ms;
    this.update(ms);
    if (!this.over && this.elapsedMs >= this.limitMs) {
      this.timeUp = true;
      this.onTimeUp();
      this.over = true;
    }
  }

  remainingMs(): number {
    return Math.max(0, this.limitMs - this.elapsedMs);
  }

  protected end(): void {
    this.over = true;
  }

  protected emit(kind: string, x?: number, y?: number, v?: number, text?: string): void {
    if (this.fx.length < 200) this.fx.push({ kind, x, y, v, text });
  }

  abstract summary(): Record<string, unknown>;
}

const DEFAULT_COMPETITIVE: Omit<CompetitiveConfigFields, 'targetScoreByFee'> = {
  gameMode: 'COMPETITIVE',
  entryFeeOptions: [10, 20, 50, 100],
  defaultEntryFee: 50,
  winMultiplier: 2,
  maxPayoutPerSession: 500,
  dailyNetWinCap: 2000,
  dailyEntryLimit: 20,
  sessionCooldown: 5,
  walletSettlementEnabled: false,
};

export function tickDefaultConfig(meta: TickGameMeta): TickConfigBase & Record<string, unknown> {
  const out: Record<string, unknown> = {
    ...DEFAULT_COMPETITIVE,
    targetScoreByFee: [...meta.targetScoreByFee],
    sessionDurationSeconds: meta.session.def,
    soundEffectsEnabled: true,
    masterVolume: 0.7,
  };
  for (const [k, p] of Object.entries(meta.params)) out[k] = p.def;
  return out as TickConfigBase & Record<string, unknown>;
}

/** Clamp every field to its declared bounds; unknown keys are dropped. Identical for all players. */
export function sanitizeTickConfig<C extends TickConfigBase>(
  meta: TickGameMeta,
  raw: Record<string, unknown> | undefined | null,
): C {
  const d = tickDefaultConfig(meta);
  const s = raw && typeof raw === 'object' ? raw : {};
  const out: Record<string, unknown> = {
    ...sanitizeCompetitiveFields(s, d),
    sessionDurationSeconds: clampInt(s.sessionDurationSeconds, meta.session.min, meta.session.max, meta.session.def),
    soundEffectsEnabled: pickBool(s.soundEffectsEnabled, true),
    masterVolume: Number(clampNumber(s.masterVolume, 0, 1, 0.7).toFixed(2)),
  };
  for (const [k, p] of Object.entries(meta.params)) {
    if (p.kind === 'bool') out[k] = pickBool(s[k], p.def);
    else if (p.kind === 'int') out[k] = clampInt(s[k], p.min, p.max, p.def);
    else out[k] = Number(clampNumber(s[k], p.min, p.max, p.def).toFixed(3));
  }
  return out as C;
}

function reject(reportedScore: number, moves: number, notes: string, summary: Record<string, unknown> = {}): GameValidationOutcome {
  return {
    valid: false,
    validationStatus: 'REJECTED',
    outcome: 'LOSS',
    validatedScore: 0,
    reportedScore,
    movesCount: moves,
    notes,
    payloadSummary: summary,
  };
}

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/**
 * Validates the structure and timing of a tick payload, then replays it on a fresh simulation.
 * Inputs are applied before each step once `tMs <= elapsedMs`, exactly as the client applied them.
 */
export function validateTickReplay(params: {
  meta: TickGameMeta;
  payload: TickSubmissionPayload;
  sessionDurationSeconds: number;
  authoritativeElapsedSeconds: number;
  target: number;
  makeSim: () => TickSim;
}): GameValidationOutcome {
  const { meta, payload, sessionDurationSeconds, authoritativeElapsedSeconds } = params;
  const reportedScore = isInt(payload.reportedScore) && payload.reportedScore >= 0 ? payload.reportedScore : -1;
  const durationSeconds = isInt(payload.durationSeconds) ? payload.durationSeconds : -1;
  const elapsedMs = isInt(payload.elapsedMs) ? payload.elapsedMs : -1;
  if (reportedScore < 0 || durationSeconds < 0 || elapsedMs < 0) {
    return reject(0, 0, 'REJECTED: invalid score or duration.');
  }
  if (
    elapsedMs % TICK_STEP_MS !== 0 ||
    elapsedMs > sessionDurationSeconds * 1000 ||
    Math.abs(Math.round(elapsedMs / 1000) - durationSeconds) > 1
  ) {
    return reject(reportedScore, 0, 'REJECTED: inconsistent round duration.');
  }
  if (durationSeconds > authoritativeElapsedSeconds + 15) {
    return reject(
      reportedScore,
      0,
      `REJECTED: timing anomaly (claimed ${durationSeconds}s vs authoritative ${authoritativeElapsedSeconds}s).`,
    );
  }
  const inputs = Array.isArray(payload.inputs) ? payload.inputs : [];
  if (inputs.length > Math.ceil(elapsedMs / TICK_STEP_MS) * 2 + 10) {
    return reject(reportedScore, inputs.length, 'REJECTED: too many input events.');
  }
  const { aMax, xMax, yMax } = meta.inputBounds;
  let prev = 0;
  for (let i = 0; i < inputs.length; i += 1) {
    const m = inputs[i]!;
    const okX = m.x === undefined || (isInt(m.x) && m.x >= 0 && m.x <= xMax);
    const okY = m.y === undefined || (isInt(m.y) && m.y >= 0 && m.y <= yMax);
    if (!isInt(m.tMs) || m.tMs < prev || m.tMs > elapsedMs || m.tMs % TICK_STEP_MS !== 0 || !isInt(m.a) || m.a < 0 || m.a > aMax || !okX || !okY) {
      return reject(reportedScore, inputs.length, `REJECTED: invalid input at index ${i}.`);
    }
    prev = m.tMs;
  }

  const sim = params.makeSim();
  let i = 0;
  for (;;) {
    while (i < inputs.length && inputs[i]!.tMs <= sim.elapsedMs && !sim.over) {
      const m = inputs[i]!;
      sim.input(m.a, m.x ?? 0, m.y ?? 0);
      i += 1;
    }
    if (sim.over || sim.elapsedMs >= elapsedMs) break;
    sim.step(TICK_STEP_MS);
    sim.fx.length = 0;
  }
  const summary = { ...sim.summary(), inputs: inputs.length };
  if (i < inputs.length) {
    return reject(reportedScore, inputs.length, 'REJECTED: inputs logged after the round ended.', summary);
  }
  if (sim.elapsedMs !== elapsedMs || sim.score !== reportedScore) {
    return reject(
      reportedScore,
      inputs.length,
      `REJECTED: server replay (score ${sim.score}, ${sim.elapsedMs}ms) does not match client (score ${reportedScore}, ${elapsedMs}ms).`,
      summary,
    );
  }
  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: sim.score >= params.target ? 'WIN' : 'LOSS',
    validatedScore: sim.score,
    reportedScore,
    movesCount: inputs.length,
    notes: 'SERVER_VERIFIED: deterministic replay matched client input log.',
    payloadSummary: summary,
  };
}

/** Everything the registry needs for one tick game, derived from its definition. */
export function buildTickEngine<C extends TickConfigBase>(def: TickGameDefinition<C>) {
  const { meta } = def;
  const sanitize = (raw: Record<string, unknown> | undefined | null): C => sanitizeTickConfig<C>(meta, raw);
  const preset = sanitize({});
  const presets: Record<CanonicalDifficulty, C> = {
    easy: preset,
    medium: preset,
    hard: preset,
    expert: preset,
  };
  const seed: GameEngineCatalogSeed = {
    engineKey: meta.id,
    slug: meta.id,
    name: meta.name,
    categorySlug: meta.category,
    description: meta.description,
    instructions: meta.instructions,
    accessibilityInfo: meta.controls,
    displayOrder: meta.displayOrder,
    supportedDifficulties: ['medium'],
    engineVersion: meta.engineVersion,
    validationMode: 'DETERMINISTIC_REPLAY',
  };
  return {
    meta,
    seed,
    presets,
    sanitize: (raw: Record<string, unknown> | undefined | null, _difficulty?: CanonicalDifficulty | string) => {
      void normalizeDifficultyLabel(_difficulty);
      return sanitize(raw);
    },
    create: def.create,
    bot: def.bot as ((sim: TickSim, rng: () => number) => [number, number?, number?] | null) | undefined,
    validate: (p: {
      seed: string;
      config: C;
      payload: TickSubmissionPayload;
      authoritativeElapsedSeconds: number;
    }): GameValidationOutcome =>
      validateTickReplay({
        meta,
        payload: p.payload,
        sessionDurationSeconds: p.config.sessionDurationSeconds,
        authoritativeElapsedSeconds: p.authoritativeElapsedSeconds,
        target: resolveDefaultTargetScore(p.config),
        makeSim: () => def.create(p.seed, p.config),
      }),
  };
}

export type TickEngine = ReturnType<typeof buildTickEngine>;

export function defineTickGame<C extends TickConfigBase, S extends TickSim>(def: TickGameDefinition<C, S>): TickGameDefinition<C, S> {
  return def;
}
