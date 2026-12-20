import type { GameCategoryDto, PlayerGameCardDto } from '@caseno/shared';
import { getGameReleaseTimestamp, isNewGame } from '@caseno/shared/gaming';
import type { ListPlayerGamesQuery } from '@caseno/validation';

/**
 * Single catalog query shared by the Lobby, Games and Favourites pages. The identical key means
 * TanStack Query issues one request and every page filters the cached list client-side, so
 * search and filters are instant and no card triggers its own network call.
 *
 * 100 is `APP_CONFIG.pagination.maxPageSize`; the catalog target is 60 titles.
 */
export const LOBBY_CATALOG_QUERY: Partial<ListPlayerGamesQuery> = {
  page: 1,
  pageSize: 100,
  availability: 'all',
  sortBy: 'displayOrder',
};

export type LobbySort = 'featured' | 'new' | 'name' | 'newest';

export const LOBBY_SORT_OPTIONS: ReadonlyArray<{ value: LobbySort; label: string }> = [
  { value: 'featured', label: 'Featured' },
  { value: 'new', label: 'New first' },
  { value: 'name', label: 'A–Z' },
  { value: 'newest', label: 'Recently added' },
];

export function isLobbySort(value: string | null): value is LobbySort {
  return value === 'featured' || value === 'new' || value === 'name' || value === 'newest';
}

export interface LobbyFilterState {
  search: string;
  category: string | null;
  favoritesOnly: boolean;
  featuredOnly: boolean;
  newOnly?: boolean;
  sort: LobbySort;
}

export interface LobbyCategoryOption {
  slug: string;
  name: string;
  count: number;
}

export function filterAndSortGames(
  games: readonly PlayerGameCardDto[],
  filters: LobbyFilterState,
): PlayerGameCardDto[] {
  const term = filters.search.trim().toLowerCase();
  const category = filters.category ? filters.category.trim().toLowerCase() : null;
  const nowMs = Date.now();

  const result = games.filter((game) => {
    if (category && game.category.toLowerCase() !== category) return false;
    if (filters.favoritesOnly && !game.isFavorite) return false;
    if (filters.featuredOnly && !game.isFeatured) return false;
    if (filters.newOnly && !isNewGame(game.engineKey ?? game.slug, nowMs)) return false;
    if (term) {
      const haystack = `${game.name} ${game.description ?? ''} ${game.categoryName ?? game.category}`;
      if (!haystack.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  switch (filters.sort) {
    case 'new':
      return result.sort((a, b) => {
        const aKey = a.engineKey ?? a.slug;
        const bKey = b.engineKey ?? b.slug;
        const aNew = Number(isNewGame(aKey, nowMs));
        const bNew = Number(isNewGame(bKey, nowMs));
        if (bNew !== aNew) return bNew - aNew;
        if (aNew && bNew) {
          const diff = (getGameReleaseTimestamp(bKey) ?? 0) - (getGameReleaseTimestamp(aKey) ?? 0);
          if (diff !== 0) return diff;
        }
        return a.displayOrder - b.displayOrder || a.name.localeCompare(b.name);
      });
    case 'name':
      return result.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      );
    case 'newest':
      return result.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    case 'featured':
    default:
      return result.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          a.displayOrder - b.displayOrder ||
          a.name.localeCompare(b.name),
      );
  }
}

function titleCase(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Category chips: the API category list (order + names) with counts taken from the loaded catalog
 * when available, falling back to the API `gameCount`. Categories that exist only on games (no
 * registered category row) are appended so no game is unreachable from the chips.
 */
export function buildCategoryOptions(
  categories: readonly GameCategoryDto[] | undefined,
  games: readonly PlayerGameCardDto[] | undefined,
): LobbyCategoryOption[] {
  const counts = new Map<string, number>();
  const names = new Map<string, string>();
  for (const game of games ?? []) {
    const key = game.category.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (game.categoryName && !names.has(key)) names.set(key, game.categoryName);
  }

  const options: LobbyCategoryOption[] = [];
  const seen = new Set<string>();
  for (const cat of categories ?? []) {
    const key = cat.slug.toLowerCase();
    seen.add(key);
    const count = games ? (counts.get(key) ?? 0) : (cat.gameCount ?? 0);
    if (count === 0) continue;
    options.push({ slug: cat.slug, name: cat.name, count });
  }
  for (const [key, count] of counts) {
    if (seen.has(key)) continue;
    options.push({ slug: key, name: names.get(key) ?? titleCase(key), count });
  }
  return options;
}

const relativeFormatter =
  typeof Intl !== 'undefined' && 'RelativeTimeFormat' in Intl
    ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
    : null;

const RELATIVE_UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

export function formatRelativeTime(iso: string, now = Date.now()): string {
  const diffSeconds = Math.round((Date.parse(iso) - now) / 1000);
  if (!Number.isFinite(diffSeconds)) return '';
  const abs = Math.abs(diffSeconds);
  for (const [unit, seconds] of RELATIVE_UNITS) {
    if (abs >= seconds) {
      const value = Math.round(diffSeconds / seconds);
      return relativeFormatter
        ? relativeFormatter.format(value, unit)
        : `${Math.abs(value)} ${unit}${Math.abs(value) === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}
