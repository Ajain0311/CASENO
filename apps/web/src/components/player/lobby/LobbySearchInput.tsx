import { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LobbySearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}

/** Instant-search field: labelled, Escape clears, 44px clear button. */
export function LobbySearchInput({
  value,
  onChange,
  placeholder = 'Search games by name or description',
  label = 'Search games',
  className,
}: LobbySearchInputProps) {
  const id = useId();

  return (
    <div role="search" className={cn('relative min-w-0', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        inputMode="search"
        autoComplete="off"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        maxLength={100}
        className={cn(
          'h-11 w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] pl-10 pr-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]',
          'transition-colors hover:border-[var(--border-strong)] focus-visible:border-[var(--player-accent-electric-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]',
          '[&::-webkit-search-cancel-button]:appearance-none',
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
