import { useId } from 'react';
import { ArrowUpDown, Heart, Sparkles, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LobbySearchInput } from './LobbySearchInput';
import { LOBBY_SORT_OPTIONS, isLobbySort, type LobbySort } from './lobby-utils';

interface GameFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  favoritesOnly: boolean;
  onFavoritesOnlyChange: (value: boolean) => void;
  featuredOnly: boolean;
  onFeaturedOnlyChange: (value: boolean) => void;
  newOnly: boolean;
  onNewOnlyChange: (value: boolean) => void;
  sort: LobbySort;
  onSortChange: (value: LobbySort) => void;
  searchPlaceholder?: string;
}

const toggleClass = (pressed: boolean) =>
  cn(
    'inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border px-3.5 text-sm font-medium whitespace-nowrap',
    'transition-colors duration-[var(--motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]',
    pressed
      ? 'border-[var(--player-accent-electric-hover)] bg-[var(--player-surface-interactive)] text-[var(--text-primary)]'
      : 'border-[var(--border-subtle)] bg-[var(--player-surface-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]',
  );

export function GameFilterBar({
  searchValue,
  onSearchChange,
  favoritesOnly,
  onFavoritesOnlyChange,
  featuredOnly,
  onFeaturedOnlyChange,
  newOnly,
  onNewOnlyChange,
  sort,
  onSortChange,
  searchPlaceholder = 'Search games by name or description',
}: GameFilterBarProps) {
  const sortId = useId();

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <LobbySearchInput
        value={searchValue}
        onChange={onSearchChange}
        placeholder={searchPlaceholder}
        className="flex-1"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={favoritesOnly}
          onClick={() => onFavoritesOnlyChange(!favoritesOnly)}
          className={toggleClass(favoritesOnly)}
        >
          <Heart
            className={cn('h-4 w-4', favoritesOnly && 'fill-current text-[var(--status-danger)]')}
            aria-hidden="true"
          />
          <span className="max-[379px]:sr-only">Favourites</span>
        </button>
        <button
          type="button"
          aria-pressed={featuredOnly}
          onClick={() => onFeaturedOnlyChange(!featuredOnly)}
          className={toggleClass(featuredOnly)}
        >
          <Star
            className={cn('h-4 w-4', featuredOnly && 'fill-current text-[var(--status-gold)]')}
            aria-hidden="true"
          />
          <span className="max-[379px]:sr-only">Featured</span>
        </button>
        <button
          type="button"
          aria-pressed={newOnly}
          onClick={() => onNewOnlyChange(!newOnly)}
          className={toggleClass(newOnly)}
        >
          <Sparkles
            className={cn('h-4 w-4', newOnly && 'text-emerald-400')}
            aria-hidden="true"
          />
          <span>New</span>
        </button>

        <div className="relative min-w-0 flex-1 sm:w-44 sm:flex-none">
          <label htmlFor={sortId} className="sr-only">
            Sort games
          </label>
          <ArrowUpDown
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <select
            id={sortId}
            value={sort}
            onChange={(e) => {
              if (isLobbySort(e.target.value)) onSortChange(e.target.value);
            }}
            className={cn(
              'h-11 w-full min-w-0 cursor-pointer appearance-none rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--player-surface-card)] pl-9 pr-8 text-sm font-medium text-[var(--text-primary)]',
              'hover:border-[var(--border-strong)] focus-visible:border-[var(--player-accent-electric-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--player-accent-electric-hover)]',
            )}
          >
            {LOBBY_SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 h-0 w-0 -translate-y-1/4 border-x-4 border-t-[5px] border-x-transparent border-t-[var(--text-muted)]"
          />
        </div>
      </div>
    </div>
  );
}
