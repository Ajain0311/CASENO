import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { isLobbySort, type LobbyFilterState, type LobbySort } from './lobby-utils';

/**
 * Lobby filter state kept in the URL so filters survive reloads, can be shared, and so the
 * PlayerLayout header search (`/player/games?search=…`) and category links (`?category=…`)
 * keep working. Typing updates the URL with `replace` to avoid flooding browser history.
 *
 * URL keys: `search`, `category`, `favorites=1`, `featuredOnly=true`, `sort`.
 */
export function useLobbyFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') ?? '';
  const category = searchParams.get('category') || null;
  const favoritesOnly = searchParams.get('favorites') === '1';
  const featuredOnly = searchParams.get('featuredOnly') === 'true';
  const newOnly = searchParams.get('new') === '1';
  const sortParam = searchParams.get('sort');
  const sort: LobbySort = isLobbySort(sortParam) ? sortParam : 'featured';

  // Local input state so the caret never jumps; re-sync when the URL changes from elsewhere
  // (e.g. the header search box navigating to `?search=`).
  const [searchInput, setSearchInput] = useState(urlSearch);
  const lastSynced = useRef(urlSearch);
  useEffect(() => {
    if (urlSearch !== lastSynced.current) {
      lastSynced.current = urlSearch;
      setSearchInput(urlSearch);
    }
  }, [urlSearch]);

  const updateParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '') next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setSearch = useCallback(
    (value: string) => {
      setSearchInput(value);
      const trimmed = value.trim();
      lastSynced.current = trimmed;
      updateParams({ search: trimmed || null });
    },
    [updateParams],
  );

  const setCategory = useCallback(
    (slug: string | null) => updateParams({ category: slug }),
    [updateParams],
  );
  const setFavoritesOnly = useCallback(
    (value: boolean) => updateParams({ favorites: value ? '1' : null }),
    [updateParams],
  );
  const setFeaturedOnly = useCallback(
    (value: boolean) => updateParams({ featuredOnly: value ? 'true' : null }),
    [updateParams],
  );
  const setNewOnly = useCallback(
    (value: boolean) => updateParams({ new: value ? '1' : null }),
    [updateParams],
  );
  const setSort = useCallback(
    (value: LobbySort) => updateParams({ sort: value === 'featured' ? null : value }),
    [updateParams],
  );

  const clearAll = useCallback(() => {
    setSearchInput('');
    lastSynced.current = '';
    updateParams({ search: null, category: null, favorites: null, featuredOnly: null, new: null });
  }, [updateParams]);

  // Filtering 60+ cards is cheap, but deferring keeps typing responsive on low-end phones.
  const deferredSearch = useDeferredValue(searchInput);

  const filters = useMemo<LobbyFilterState>(
    () => ({ search: deferredSearch, category, favoritesOnly, featuredOnly, newOnly, sort }),
    [deferredSearch, category, favoritesOnly, featuredOnly, newOnly, sort],
  );

  const hasActiveFilters =
    searchInput.trim().length > 0 || category !== null || favoritesOnly || featuredOnly || newOnly;

  return {
    filters,
    searchInput,
    setSearch,
    setCategory,
    setFavoritesOnly,
    setFeaturedOnly,
    setNewOnly,
    setSort,
    clearAll,
    hasActiveFilters,
  };
}

export type LobbyFiltersController = ReturnType<typeof useLobbyFilters>;
