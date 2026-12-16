import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { checkCoinAffordability, type WalletBalanceFields } from '@/lib/wallet-balance';

export function GoldCoinIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('h-5 w-5 shrink-0', className)}
    >
      <defs>
        <linearGradient id="caseno-gold-coin" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#caseno-gold-coin)" stroke="#fef3c7" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="7.5" stroke="#92400e" strokeOpacity="0.45" strokeWidth="1" />
      <path
        d="M12 7.2v9.6M14.3 9.3c-.4-.6-1.2-1-2.3-1-1.4 0-2.3.7-2.3 1.7 0 1 .9 1.5 2.4 1.8 1.5.3 2.4.8 2.4 1.9 0 1.1-1 1.9-2.5 1.9-1.2 0-2.1-.4-2.6-1.1"
        stroke="#78350f"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface CoinSelectorProps {
  feeOptions: number[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  wallet: WalletBalanceFields | null;
  balanceLoading?: boolean;
  disabled?: boolean;
}

export function CoinSelector({
  feeOptions,
  selectedIndex,
  onSelect,
  wallet,
  balanceLoading = false,
  disabled = false,
}: CoinSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Choose Entry Coins" className="grid grid-cols-4 gap-2 sm:gap-2.5">
      {feeOptions.map((fee, idx) => {
        const selected = idx === selectedIndex;
        const affordability = checkCoinAffordability({
          wallet,
          isLoading: balanceLoading,
          requiredAmount: fee,
        });
        const insufficient = !balanceLoading && wallet !== null && !affordability.canProceed;

        return (
          <button
            key={fee}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled || insufficient}
            onClick={() => onSelect(idx)}
            data-testid={`coin-tier-${fee}`}
            className={cn(
              'group relative flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center',
              'transition-all duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric)]',
              selected && !insufficient
                ? 'border-amber-400/90 bg-gradient-to-b from-amber-500/20 via-amber-500/10 to-transparent shadow-[0_0_20px_-4px_rgba(245,158,11,0.45)] motion-safe:scale-[1.03]'
                : !insufficient
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/70 hover:border-amber-400/50 hover:bg-[var(--bg-surface-muted)] motion-safe:active:scale-[0.97]'
                  : 'cursor-not-allowed border-[var(--border-subtle)]/60 bg-[var(--bg-surface-muted)]/30 opacity-50',
            )}
          >
            <GoldCoinIcon
              className={cn(
                'h-6 w-6 transition-transform duration-200',
                selected && !insufficient && 'motion-safe:scale-110',
              )}
            />
            <span
              className={cn(
                'font-mono text-sm font-bold tabular-nums sm:text-base',
                selected && !insufficient ? 'text-amber-300' : 'text-[var(--text-primary)]',
              )}
            >
              {fee}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {insufficient ? (
                <span className="inline-flex items-center gap-0.5 text-[var(--status-danger)]">
                  <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                  Low
                </span>
              ) : (
                'Coins'
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
