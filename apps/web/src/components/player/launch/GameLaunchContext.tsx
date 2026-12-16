import { createContext, lazy, Suspense, useCallback, useContext, useState, type ReactNode } from 'react';
import type { PlayerGameCardDto } from '@caseno/shared';

const GameLaunchOverlay = lazy(() =>
  import('./GameLaunchOverlay').then((m) => ({ default: m.GameLaunchOverlay })),
);

interface GameLaunchContextValue {
  openGameLaunch: (game: PlayerGameCardDto) => void;
  closeGameLaunch: () => void;
}

const GameLaunchContext = createContext<GameLaunchContextValue | null>(null);

export function GameLaunchProvider({ children }: { children: ReactNode }) {
  const [activeGame, setActiveGame] = useState<PlayerGameCardDto | null>(null);

  const openGameLaunch = useCallback((game: PlayerGameCardDto) => {
    setActiveGame(game);
  }, []);

  const closeGameLaunch = useCallback(() => {
    setActiveGame(null);
  }, []);

  return (
    <GameLaunchContext.Provider value={{ openGameLaunch, closeGameLaunch }}>
      {children}
      {activeGame && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-[90] grid place-items-center bg-black/50 backdrop-blur-sm">
          <span className="rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white">Opening {activeGame.name}…</span>
        </div>}>
          <GameLaunchOverlay key={activeGame.id} game={activeGame} onClose={closeGameLaunch} />
        </Suspense>
      )}
    </GameLaunchContext.Provider>
  );
}

export function useGameLaunch(): GameLaunchContextValue | null {
  return useContext(GameLaunchContext);
}
