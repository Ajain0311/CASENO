import { LayoutGrid, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getCategoryIcon } from './category-icons';
import type { LobbyCategoryOption } from './lobby-utils';

interface CategoryChipsProps {
  options: readonly LobbyCategoryOption[];
  active: string | null;
  totalCount: number;
  onChange: (slug: string | null) => void;
}

function Chip({
  label,
  count,
  pressed,
  onClick,
  icon: Icon,
}: {
  label: string;
  count: number;
  pressed: boolean;
  onClick: () => void;
  icon: LucideIcon;
}) {
  return (
    <li className="shrink-0 snap-start">
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className={cn(
          'relative inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap',
          'transition-colors duration-[var(--motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]',
          pressed
            ? 'border-transparent bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)] shadow-[var(--shadow-sm)]'
            : 'border-[var(--border-subtle)] bg-[var(--player-surface-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {label}
        <span
          className={cn(
            'min-w-6 rounded-full px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums',
            pressed
              ? 'bg-[var(--player-accent-electric-foreground)]/20'
              : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]',
          )}
        >
          <span className="sr-only">, </span>
          {count}
          <span className="sr-only"> games</span>
        </span>
      </button>
    </li>
  );
}

/** Horizontally scrollable category chips (swipe on touch, wraps into a scroller on desktop). */
export function CategoryChips({ options, active, totalCount, onChange }: CategoryChipsProps) {
  const activeKey = active?.toLowerCase() ?? null;

  return (
    <nav aria-label="Game categories" className="-mx-3 sm:mx-0">
      <ul
        role="list"
        className="flex snap-x gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <Chip
          label="All games"
          count={totalCount}
          pressed={activeKey === null}
          onClick={() => onChange(null)}
          icon={LayoutGrid}
        />
        {options.map((option) => (
          <Chip
            key={option.slug}
            label={option.name}
            count={option.count}
            pressed={activeKey === option.slug.toLowerCase()}
            onClick={() => onChange(option.slug)}
            icon={getCategoryIcon(option.slug)}
          />
        ))}
      </ul>
    </nav>
  );
}
