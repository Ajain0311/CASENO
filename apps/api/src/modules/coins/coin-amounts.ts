import { createHash, randomBytes } from 'node:crypto';
import type { CoinLedgerEntryDirection } from '@caseno/shared';
import { MAX_SAFE_COIN_BIGINT } from '@caseno/validation';
import { ValidationAppError } from '../../utils/errors.js';

export function parsePositiveBigInt(raw: string): bigint {
  if (!/^[1-9][0-9]{0,18}$/.test(raw)) {
    throw new ValidationAppError(
      'Amount must be a positive whole integer without decimals, signs, or whitespace.',
    );
  }

  let parsed: bigint;
  try {
    parsed = BigInt(raw);
  } catch {
    throw new ValidationAppError('Malformed integer amount.');
  }

  if (parsed <= 0n || parsed > MAX_SAFE_COIN_BIGINT) {
    throw new ValidationAppError(
      'Amount exceeds safe 64-bit integer accounting bounds.',
    );
  }

  return parsed;
}

export function formatBigInt(value: bigint): string {
  return value.toString(10);
}

function canonicalize(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    if (obj[key] !== undefined) {
      sorted[key] = canonicalize(obj[key]);
    }
  }
  return sorted;
}

/**
 * Computes a deterministic SHA-256 fingerprint of a normalized accounting payload
 * so idempotency key reuse with a modified payload is rejected safely.
 */
export function computeRequestFingerprint(payload: unknown): string {
  const serialized = JSON.stringify(canonicalize(payload));
  return createHash('sha256').update(serialized, 'utf8').digest('hex');
}

/**
 * Computes a SHA-256 hash chain link for tamper-evident ledger entries per wallet.
 * Note: hash chaining detects unauthorized row tampering but does not replace
 * least-privilege database controls against a privileged database owner.
 */
export function computeLedgerEntryHash(params: {
  prevEntryHash: string | null;
  transactionId: string;
  walletId: string;
  direction: CoinLedgerEntryDirection;
  amount: bigint;
  balanceAfter: bigint;
  createdAtIso: string;
}): string {
  const canonical = [
    params.prevEntryHash ?? 'GENESIS',
    params.transactionId,
    params.walletId,
    params.direction,
    params.amount.toString(10),
    params.balanceAfter.toString(10),
    params.createdAtIso,
  ].join('|');

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function generateTransactionReference(prefix = 'TXN'): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(5).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}
