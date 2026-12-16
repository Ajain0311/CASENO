/**
 * Automated verification for every tick-framework game (no database needed):
 *  1. strict per-game config schema (unknown keys rejected, defaults accepted, settlement off);
 *  2. reference-bot rounds replay to VERIFIED and are deterministic;
 *  3. random-input fuzz rounds replay to VERIFIED (sim never throws on any in-bounds input);
 *  4. tampered payloads are REJECTED (score, clock, out-of-bounds input, input after end, wrong seed);
 *  5. calibration report: bot win rate against each fee tier's target.
 * Usage: pnpm verify:games [gameId ...]
 */
import assert from 'node:assert/strict';
import {
  createSeededRng,
  getRegisteredGameEngine,
  resolveDefaultTargetScore,
  TICK_ENGINES,
  TICK_STEP_MS,
  type TickEngine,
  type TickInput,
  type TickSim,
  type TickSubmissionPayload,
} from '@caseno/shared/gaming';
import { buildTickConfigSchema, completeTickPayloadSchema } from '@caseno/validation';

type Bot = (sim: TickSim, rng: () => number) => [number, number?, number?] | null;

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
    if (++guard > 200_000) throw new Error('round never ended');
  }
  return {
    reportedScore: sim.score,
    durationSeconds: Math.round(sim.elapsedMs / 1000),
    elapsedMs: sim.elapsedMs,
    inputs,
  };
}

function fuzzBot(eng: TickEngine): Bot {
  const { aMax, xMax, yMax } = eng.meta.inputBounds;
  // Stay under the per-second input cap (default 12) like any honest client must.
  const cap = Math.max(1, Math.min(eng.meta.maxInputsPerSecond ?? 12, 8));
  const recent: number[] = [];
  return (sim, rng) => {
    while (recent.length && recent[0]! <= sim.elapsedMs - 1000) recent.shift();
    if (recent.length >= cap || rng() >= 0.08) return null;
    recent.push(sim.elapsedMs);
    return [Math.floor(rng() * (aMax + 1)), Math.floor(rng() * (xMax + 1)), Math.floor(rng() * (yMax + 1))];
  };
}

const only = process.argv.slice(2);
const ids = Object.keys(TICK_ENGINES).filter((id) => only.length === 0 || only.includes(id));
if (ids.length === 0) {
  console.error('No tick games matched.');
  process.exit(1);
}
const BOT_ROUNDS = Number(process.env.BOT_ROUNDS ?? 16);
const failures: string[] = [];
const report: string[] = [];

for (const id of ids) {
  const eng = TICK_ENGINES[id]!;
  const spec = getRegisteredGameEngine(id)!;
  const cfg = spec.sanitizeConfig({}, 'medium');
  const validate = (seed: string, payload: TickSubmissionPayload, auth = 10_000) =>
    spec.validate({ seed, config: cfg, payload: payload as never, authoritativeElapsedSeconds: auth });
  const t0 = Date.now();
  try {
    // 1. schema + defaults
    const schema = buildTickConfigSchema(eng.meta);
    assert.equal(schema.safeParse({ bogusKey: 1 }).success, false, 'unknown config key must be rejected');
    assert.equal(schema.safeParse({}).success, true, 'empty config must be accepted');
    assert.equal(typeof cfg.walletSettlementEnabled, 'boolean', 'walletSettlementEnabled must be boolean');
    // Central competitive fields must be the platform defaults (a game can never override them).
    assert.deepEqual(cfg.entryFeeOptions, [10, 20, 50, 100], 'central entry fees');
    assert.equal(cfg.defaultEntryFee, 50);
    assert.equal(cfg.winMultiplier, 2, 'fixed 2x payout');
    assert.equal(cfg.maxPayoutPerSession, 500);
    assert.equal(cfg.dailyNetWinCap, 2000);
    assert.equal(cfg.dailyEntryLimit, 20);
    assert.equal(cfg.sessionCooldown, 5);
    assert.equal(cfg.gameMode, 'COMPETITIVE');
    assert.ok(!('difficultySpeedMultiplier' in cfg), 'no progression knob on tick games');
    const tiers = cfg.targetScoreByFee as number[];
    assert.ok(tiers.length === 4 && tiers.every((t, i) => i === 0 || t >= tiers[i - 1]!), 'targets must not decrease with fee');
    const adminCheck = schema.safeParse(cfg);
    assert.equal(adminCheck.success, true, `admin schema must accept the default config: ${adminCheck.success ? '' : adminCheck.error.issues[0]?.message}`);
    assert.equal(spec.seed.slug, id);
    assert.ok(eng.meta.width > 0 && eng.meta.height > 0);
    assert.ok(eng.create.length >= 1);
    const bot = (eng.bot ?? null) as Bot | null;
    assert.ok(bot, 'game must provide a reference bot');

    // 2. bot rounds + determinism
    const scores: number[] = [];
    let replayMs = 0;
    let maxBytes = 0;
    for (let r = 0; r < BOT_ROUNDS; r += 1) {
      const seed = `verify-${id}-${r}`;
      const p = play(eng, seed, cfg, bot, `bot-${r}`);
      assert.ok(completeTickPayloadSchema.safeParse(p).success, `payload must satisfy the strict completion schema (${p.inputs.length} inputs)`);
      const bytes = Buffer.byteLength(JSON.stringify({ configVersion: 1, engineVersion: '1.0.0', payload: p }));
      assert.ok(bytes < 92 * 1024, `payload ${bytes} bytes exceeds the API body budget`);
      maxBytes = Math.max(maxBytes, bytes);
      const rs = Date.now();
      const v = validate(seed, p);
      replayMs += Date.now() - rs;
      assert.equal(v.validationStatus, 'VERIFIED', `bot round ${r}: ${v.notes}`);
      assert.equal(v.validatedScore, p.reportedScore);
      if (r < 2) {
        const again = play(eng, seed, cfg, bot, `bot-${r}`);
        assert.deepEqual(again, p, 'same seed + same inputs must give an identical round');
      }
      scores.push(p.reportedScore);

      // 4. tampering (on the first rounds)
      if (r < 3) {
        assert.equal(validate(seed, { ...p, reportedScore: p.reportedScore + 1 }).validationStatus, 'REJECTED', 'score+1');
        assert.equal(
          validate(seed, { ...p, elapsedMs: p.elapsedMs + TICK_STEP_MS }).validationStatus,
          'REJECTED',
          'clock+1 step',
        );
        assert.equal(
          validate(seed, { ...p, inputs: [...p.inputs, { tMs: p.elapsedMs, a: eng.meta.inputBounds.aMax + 1 }] }).validationStatus,
          'REJECTED',
          'out-of-bounds action',
        );
        assert.equal(
          validate(seed, { ...p, elapsedMs: cfg.sessionDurationSeconds as number * 1000 + 1000, durationSeconds: (cfg.sessionDurationSeconds as number) + 1 }).validationStatus,
          'REJECTED',
          'over time limit',
        );
        if (p.durationSeconds >= 16) {
          assert.equal(validate(seed, p, Math.max(0, p.durationSeconds - 30)).validationStatus, 'REJECTED', 'timing anomaly');
        }
        if (p.inputs.length > 0) {
          const wrong = validate(`${seed}-other`, p);
          if (p.reportedScore > 0) assert.equal(wrong.validationStatus, 'REJECTED', 'wrong seed');
        }
      }
    }
    // 2b. max-session payload budget check
    const maxCfg = spec.sanitizeConfig({ sessionDurationSeconds: eng.meta.session.max }, 'medium');
    const pMax = play(eng, `verify-${id}-max`, maxCfg, bot, 'bot-max');
    assert.ok(completeTickPayloadSchema.safeParse(pMax).success, `max-session payload must satisfy the strict completion schema (${pMax.inputs.length} inputs)`);
    const maxSessionBytes = Buffer.byteLength(JSON.stringify({ configVersion: 1, engineVersion: '1.0.0', payload: pMax }));
    assert.ok(maxSessionBytes < 92 * 1024, `max-session payload ${maxSessionBytes} bytes exceeds the API body budget`);
    maxBytes = Math.max(maxBytes, maxSessionBytes);

    // 3. fuzz
    for (let r = 0; r < 6; r += 1) {
      const seed = `fuzz-${id}-${r}`;
      const p = play(eng, seed, cfg, fuzzBot(eng), `fuzz-${r}`);
      const v = validate(seed, p);
      assert.equal(v.validationStatus, 'VERIFIED', `fuzz round ${r}: ${v.notes}`);
    }
    // 5. calibration
    const sorted = [...scores].sort((a, b) => a - b);
    const tierWins = (cfg.targetScoreByFee as number[]).map((t) => `${Math.round((scores.filter((s) => s >= t).length / scores.length) * 100)}%`);
    report.push(
      `${id.padEnd(18)} ok  bot median ${String(sorted[Math.floor(sorted.length / 2)]).padStart(6)}  min ${String(sorted[0]).padStart(6)}  max ${String(sorted[sorted.length - 1]).padStart(6)}  default target ${resolveDefaultTargetScore(cfg as never)}  win@tiers ${tierWins.join('/')}  maxPayload ${(maxBytes / 1024).toFixed(1)}KB  replay ${(replayMs / BOT_ROUNDS).toFixed(1)}ms  total ${Date.now() - t0}ms`,
    );
  } catch (err) {
    failures.push(`${id}: ${err instanceof Error ? err.message : String(err)}`);
    report.push(`${id.padEnd(18)} FAIL ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log(report.join('\n'));
if (failures.length) {
  console.error(`\n${failures.length} game(s) failed verification.`);
  process.exit(1);
}
console.log(`\nAll ${ids.length} tick game(s) passed replay, tamper, fuzz and schema checks.`);
