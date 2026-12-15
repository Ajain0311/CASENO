import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Play } from 'lucide-react';
import { cn } from '@/lib/utils';

export function VirtualCoinIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id="casenoCoinRim" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE28A" />
          <stop offset="50%" stopColor="#FFC857" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="casenoCoinFace" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill="url(#casenoCoinRim)" />
      <circle cx="16" cy="16" r="11.5" fill="url(#casenoCoinFace)" stroke="#FEF3C7" strokeOpacity="0.45" strokeWidth="1" />
      <path
        d="M19.5 11.75A5.25 5.25 0 1 0 19.5 20.25"
        stroke="#451A03"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="13" stroke="#FFFBEB" strokeOpacity="0.22" strokeWidth="0.75" />
    </svg>
  );
}

export function CoinBalance({
  amount,
  label = 'Coins',
  size = 'md',
  className,
}: {
  amount: number | string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const formatted = typeof amount === 'number' ? amount.toLocaleString() : amount;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-mono font-bold tabular-nums text-[var(--status-gold)]',
        size === 'sm' && 'text-xs',
        size === 'md' && 'text-sm',
        size === 'lg' && 'text-lg',
        className,
      )}
    >
      <VirtualCoinIcon className={size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'} />
      <span>{formatted}</span>
      {label && <span className="font-sans text-[0.8em] font-medium opacity-85">{label}</span>}
    </span>
  );
}

export function CoinAmount({
  amount,
  signed = false,
  className,
}: {
  amount: number;
  signed?: boolean;
  className?: string;
}) {
  const prefix = signed ? (amount > 0 ? '+' : amount < 0 ? '-' : '') : '';
  return (
    <span className={cn('font-mono font-semibold tabular-nums', className)}>
      {prefix}
      {Math.abs(amount).toLocaleString()} Coins
    </span>
  );
}

export function GameStatusBadge({
  status,
  className,
}: {
  status: 'PLAYABLE' | 'COMPETITIVE' | 'COMING_SOON' | 'MAINTENANCE';
  className?: string;
}) {
  const styles: Record<typeof status, string> = {
    PLAYABLE: 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)]',
    COMPETITIVE: 'bg-[var(--accent-info-bg)] text-[var(--accent-info)]',
    COMING_SOON: 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]',
    MAINTENANCE: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]',
  };
  const labels: Record<typeof status, string> = {
    PLAYABLE: 'Playable',
    COMPETITIVE: 'Competitive',
    COMING_SOON: 'Coming Soon',
    MAINTENANCE: 'Maintenance',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-semibold tracking-wide',
        styles[status],
        className,
      )}
    >
      {labels[status]}
    </span>
  );
}

export function PlayButton({
  children = 'Play Now',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--player-accent-electric)] px-5 py-2.5 text-sm font-bold text-[var(--player-accent-electric-foreground)] shadow-[var(--shadow-md)] transition-transform duration-[var(--motion-fast)] hover:bg-[var(--player-accent-electric-hover)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4', className)}>
      <div>
        <h2
          className="text-lg font-bold tracking-tight text-[var(--text-primary)] sm:text-xl"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PlayerAvatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'P';
  return (
    <div
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--player-accent-electric)]/20 font-bold text-[var(--player-accent-electric)]',
        size === 'sm' && 'h-8 w-8 text-xs',
        size === 'md' && 'h-10 w-10 text-sm',
        size === 'lg' && 'h-12 w-12 text-base',
        className,
      )}
    >
      {initials}
    </div>
  );
}
