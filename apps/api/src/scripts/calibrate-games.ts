/**
 * Offline deterministic game calibration tool (no database or wallet dependency).
 * Usage:
 *   pnpm calibrate:games [gameId ...] [--rounds=100] [--profile=skilled|casual|novice] [--json=path]
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  createSeededRng,
  getRegisteredGameEngine,
  TICK_ENGINES,
  TICK_STEP_MS,
  type TickEngine,
  type TickInput,
  type TickSim,
  type TickSubmissionPayload,
} from '@caseno/shared/gaming';

type Bot = (sim: TickSim, rng: () => number) => [number, number?, number?] | null;
type SkillProfile = 'skilled' | 'casual' | 'novice';

const args = process.argv.slice(2);
const roundsArg = args.find((a) => a.startsWith('--rounds='));
const profileArg = args.find((a) => a.startsWith('--profile='));
const jsonArg = args.find((a) => a.startsWith('--json='));
const gameArgs = args.filter((a) => !a.startsWith('--'));

const ROUNDS = Math.max(1, Number(roundsArg?.split('=')[1] ?? 100) || 100);
const PROFILE: SkillProfile =
  profileArg?.split('=')[1] === 'novice'
    ? 'novice'
    : profileArg?.split('=')[1] === 'casual'
      ? 'casual'
      : 'skilled';
const JSON_OUT = jsonArg?.split('=')[1] ?? null;

function wrapBot(bot: Bot, profile: SkillProfile): Bot {
  if (profile === 'skilled') return bot;
  const dropRate = profile === 'casual' ? 0.18 : 0.4;
  return (sim, rng) => {
    const move = bot(sim, rng);
    if (!move) return null;
    if (rng() < dropRate) return null;
    return move;
  };
}

function play(eng: TickEngine, seed: string, cfg: Record<string, unknown>, bot: Bot, botSeed: string): TickSubmissionPayload {
  const sim = eng.create(seed, cfg as never) as TickSim;
  const rng = createSeededRng(botSeed);
  const inputs: TickInput[] = [];
  const { aMax, xMax, yMax } = eng.meta.inputBounds;
  const clamp = (v: number, m: number) => Math.min(m, Math.max(0, Math.round(v)));
  let guard = 0;
  while (!sim.over) {
    const t = bot(sim, rng);
    if (t) {
      const a = clamp(t[0], aMax);
      const x = t[1] === undefined ? undefined : clamp(t[1], xMax);
      const y = t[2] === undefined ? undefined : clamp(t[2], yMax);
      sim.input(a, x ?? 0, y ?? 0);
      const rec: TickInput = { tMs: sim.elapsedMs, a };
      if (x !== undefined) rec.x = x;
      if (y !== undefined) rec.y = y;
      inputs.push(rec);
      sim.fx.length = 0;
      if (sim.over) break;
    }
    sim.step(TICK_STEP_MS);
    sim.fx.length = 0;
    if (++guard > 200_000) break;
  }
  return {
    reportedScore: sim.score,
    durationSeconds: Math.round(sim.elapsedMs / 1000),
    elapsedMs: sim.elapsedMs,
    inputs,
  };
}

function pct(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
  return sorted[idx]!;
}

const ids = Object.keys(TICK_ENGINES).filter((id) => gameArgs.length === 0 || gameArgs.includes(id));
if (ids.length === 0) {
  console.error('No tick games matched.');
  process.exit(1);
}

interface GameCalibrationRow {
  id: string;
  name: string;
  category: string;
  rounds: number;
  profile: SkillProfile;
  targets: number[];
  min: number;
  max: number;
  mean: number;
  median: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  avgDurationSec: number;
  winRatesPct: number[];
  replaySuccessRatePct: number;
  avgReplayMs: number;
  maxPayloadKb: number;
}

const results: GameCalibrationRow[] = [];

for (const id of ids) {
  const eng = TICK_ENGINES[id]!;
  const spec = getRegisteredGameEngine(id)!;
  const cfg = spec.sanitizeConfig({}, 'medium');
  const bot = wrapBot(eng.bot as Bot, PROFILE);
  const targets = cfg.targetScoreByFee as number[];

  const scores: number[] = [];
  const durations: number[] = [];
  let verifiedCount = 0;
  let replayMsTotal = 0;
  let maxBytes = 0;

  for (let r = 0; r < ROUNDS; r += 1) {
    const seed = `cal-${id}-${PROFILE}-${r}`;
    const p = play(eng, seed, cfg, bot, `cal-bot-${r}`);
    const bytes = Buffer.byteLength(JSON.stringify({ configVersion: 1, engineVersion: '1.0.0', payload: p }));
    maxBytes = Math.max(maxBytes, bytes);
    const t0 = Date.now();
    const v = spec.validate({ seed, config: cfg, payload: p as never, authoritativeElapsedSeconds: 10_000 });
    replayMsTotal += Date.now() - t0;
    if (v.validationStatus === 'VERIFIED') verifiedCount += 1;
    scores.push(p.reportedScore);
    durations.push(p.durationSeconds);
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const mean = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  const avgDurationSec = Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10;
  const winRatesPct = targets.map((t) => Math.round((scores.filter((s) => s >= t).length / scores.length) * 100));

  const row: GameCalibrationRow = {
    id,
    name: eng.meta.name,
    category: eng.meta.category,
    rounds: ROUNDS,
    profile: PROFILE,
    targets,
    min: sorted[0] ?? 0,
    max: sorted[sorted.length - 1] ?? 0,
    mean,
    median: pct(sorted, 50),
    p10: pct(sorted, 10),
    p25: pct(sorted, 25),
    p50: pct(sorted, 50),
    p75: pct(sorted, 75),
    p90: pct(sorted, 90),
    p95: pct(sorted, 95),
    avgDurationSec,
    winRatesPct,
    replaySuccessRatePct: Math.round((verifiedCount / ROUNDS) * 100),
    avgReplayMs: Math.round((replayMsTotal / ROUNDS) * 10) / 10,
    maxPayloadKb: Math.round((maxBytes / 1024) * 10) / 10,
  };
  results.push(row);
  console.log(
    `${id.padEnd(19)} p25=${String(row.p25).padStart(5)} p50=${String(row.p50).padStart(5)} p75=${String(row.p75).padStart(5)} p90=${String(row.p90).padStart(5)} targets=[${targets.join(',')}] win%=[${winRatesPct.join('/')}] replay=${row.avgReplayMs}ms maxKB=${row.maxPayloadKb}`,
  );
}

if (JSON_OUT) {
  const abs = path.resolve(JSON_OUT);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify({ generatedAt: new Date().toISOString(), profile: PROFILE, rounds: ROUNDS, results }, null, 2));
  console.log(`\nWrote calibration JSON to ${abs}`);
}
