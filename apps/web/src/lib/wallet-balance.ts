export interface WalletBalanceFields {
  availableBalance?: string | number | null;
  balance?: string | number | null;
  reservedBalance?: string | number | null;
}

export interface AffordabilityCheckResult {
  canProceed: boolean;
  isChecking: boolean;
  availableBalance: number | null;
  requiredAmount: number;
  shortfall: number;
  message: string | null;
}

function parseNumericBalance(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Resolves available virtual coin balance from wallet DTO fields.
 * Uses `availableBalance` directly when returned by the API, otherwise
 * computes `balance - reservedBalance` once.
 */
export function resolveAvailableBalance(
  wallet: WalletBalanceFields | null | undefined,
): number | null {
  if (!wallet) return null;
  const direct = parseNumericBalance(wallet.availableBalance);
  if (direct !== null) {
    return Math.max(0, direct);
  }
  const total = parseNumericBalance(wallet.balance);
  if (total === null) return null;
  const reserved = parseNumericBalance(wallet.reservedBalance) ?? 0;
  return Math.max(0, total - reserved);
}

/**
 * Evaluates whether the available balance covers `requiredAmount` (exact match allowed).
 */
export function checkCoinAffordability(params: {
  wallet: WalletBalanceFields | null | undefined;
  isLoading: boolean;
  requiredAmount: number;
  actionLabel?: string;
}): AffordabilityCheckResult {
  const { wallet, isLoading, requiredAmount, actionLabel = 'This action' } = params;
  const availableBalance = resolveAvailableBalance(wallet);

  if (isLoading || availableBalance === null) {
    return {
      canProceed: false,
      isChecking: true,
      availableBalance,
      requiredAmount,
      shortfall: 0,
      message: 'Checking balance…',
    };
  }

  if (requiredAmount <= 0 || availableBalance >= requiredAmount) {
    return {
      canProceed: true,
      isChecking: false,
      availableBalance,
      requiredAmount,
      shortfall: 0,
      message: null,
    };
  }

  const shortfall = requiredAmount - availableBalance;
  return {
    canProceed: false,
    isChecking: false,
    availableBalance,
    requiredAmount,
    shortfall,
    message: `You have ${availableBalance} coins available. ${actionLabel} requires ${requiredAmount}. You need ${shortfall} more.`,
  };
}

export function isInsufficientBalanceError(err: { code?: string; message?: string }): boolean {
  const code = (err.code ?? '').toUpperCase();
  const msg = (err.message ?? '').toLowerCase();
  return (
    code.includes('INSUFFICIENT') ||
    msg.includes('insufficient') ||
    msg.includes('available balance') ||
    msg.includes('not enough')
  );
}
