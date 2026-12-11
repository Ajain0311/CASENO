import type { GameValidationOutcome } from '../types.js';

/** Shared replay plumbing for the portrait "paddle" games (Fruit Catch, Brick Blitz). */
export const PADDLE_STEP_MS = 20;
export const PADDLE_WIDTH = 480;
export const PADDLE_HEIGHT = 640;

export interface PaddleMove {
  tMs: number;
  x: number;
}

export interface PaddleSubmissionPayload {
  reportedScore: number;
  durationSeconds: number;
  elapsedMs: number;
  moves: PaddleMove[];
  clientOutcome?: 'WIN' | 'LOSS' | 'COMPLETED';
}

export interface PaddleSimLike {
  elapsedMs: number;
  over: boolean;
  score: number;
  setTargetX(x: number): void;
  step(ms: number): unknown;
}

function reject(reportedScore: number, moves: number, notes: string): GameValidationOutcome {
  return {
    valid: false,
    validationStatus: 'REJECTED',
    outcome: 'LOSS',
    validatedScore: 0,
    reportedScore,
    movesCount: moves,
    notes,
    payloadSummary: {},
  };
}

/**
 * Validates structure/timing of a paddle-game payload, replays it on the supplied sim and
 * compares the server score with the reported one. Never trusts client-reported results.
 */
export function validatePaddleReplay(params: {
  payload: PaddleSubmissionPayload;
  sessionDurationSeconds: number;
  authoritativeElapsedSeconds: number;
  target: number;
  makeSim: () => PaddleSimLike;
  summarize: (sim: PaddleSimLike) => Record<string, unknown>;
}): GameValidationOutcome {
  const { payload, sessionDurationSeconds, authoritativeElapsedSeconds } = params;
  const reportedScore = Number.isFinite(payload.reportedScore)
    ? Math.max(0, Math.round(payload.reportedScore))
    : -1;
  const durationSeconds = Number.isFinite(payload.durationSeconds)
    ? Math.round(payload.durationSeconds)
    : -1;
  const elapsedMs = Number.isFinite(payload.elapsedMs) ? Math.round(payload.elapsedMs) : -1;
  if (reportedScore < 0 || durationSeconds < 0 || elapsedMs < 0) {
    return reject(0, 0, 'REJECTED: invalid negative score or duration.');
  }
  if (
    elapsedMs % PADDLE_STEP_MS !== 0 ||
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
  const moves = Array.isArray(payload.moves) ? payload.moves : [];
  if (moves.length > Math.ceil(elapsedMs / PADDLE_STEP_MS) + 5) {
    return reject(reportedScore, moves.length, 'REJECTED: too many input events.');
  }
  let prev = -1;
  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i]!;
    if (
      !Number.isFinite(m.tMs) ||
      !Number.isFinite(m.x) ||
      m.tMs < prev ||
      m.tMs > elapsedMs ||
      m.x < 0 ||
      m.x > PADDLE_WIDTH
    ) {
      return reject(reportedScore, moves.length, `REJECTED: invalid move input at index ${i}.`);
    }
    prev = m.tMs;
  }

  const sim = params.makeSim();
  let mi = 0;
  while (sim.elapsedMs < elapsedMs && !sim.over) {
    while (mi < moves.length && moves[mi]!.tMs <= sim.elapsedMs) {
      sim.setTargetX(moves[mi]!.x);
      mi += 1;
    }
    sim.step(PADDLE_STEP_MS);
  }
  const summary = { ...params.summarize(sim), moves: moves.length };
  if (sim.elapsedMs !== elapsedMs || sim.score !== reportedScore) {
    return {
      valid: false,
      validationStatus: 'REJECTED',
      outcome: 'LOSS',
      validatedScore: 0,
      reportedScore,
      movesCount: moves.length,
      notes: `REJECTED: server replay (score ${sim.score}, ${sim.elapsedMs}ms) does not match client (score ${reportedScore}, ${elapsedMs}ms).`,
      payloadSummary: summary,
    };
  }
  return {
    valid: true,
    validationStatus: 'VERIFIED',
    outcome: sim.score >= params.target ? 'WIN' : 'LOSS',
    validatedScore: sim.score,
    reportedScore,
    movesCount: moves.length,
    notes: 'SERVER_VERIFIED: deterministic replay matched client input log.',
    payloadSummary: summary,
  };
}
