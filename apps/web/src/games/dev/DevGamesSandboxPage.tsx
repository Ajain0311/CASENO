import { Suspense, useState } from 'react';
import { REGISTERED_GAME_SEEDS, resolveEffectiveEngineConfig } from '@caseno/shared/gaming';
import type { CanonicalDifficulty, GameEngineId } from '@caseno/shared/gaming/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingState } from '@/components/ui/states';
import { getLazyGameComponent } from '@/games/registry/game-client-registry';

/**
 * Development-only isolated gameplay verification workbench (tree-shaken in production builds).
 * Never interacts with production auth, wallets, or backend persistence.
 */
export function DevGamesSandboxPage() {
  // Deep link for automated browser verification: /dev/games-sandbox?game=<id>&seed=<seed>
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialGame = params?.get('game');
  const [selectedSlug, setSelectedSlug] = useState<GameEngineId>(
    (REGISTERED_GAME_SEEDS.find((g) => g.engineKey === initialGame)?.engineKey ?? 'ocean-hunter') as GameEngineId,
  );
  const [finishSignal, setFinishSignal] = useState(0);
  const [difficulty, setDifficulty] = useState<CanonicalDifficulty>('medium');
  const [seed, setSeed] = useState(params?.get('seed') ?? 'dev-sandbox-seed-01');
  const [paused, setPaused] = useState(false);
  const [score, setScore] = useState(0);
  const [lastPayload, setLastPayload] = useState<Record<string, unknown> | null>(null);

  const LazyGame = getLazyGameComponent(selectedSlug);
  const configSnapshot = resolveEffectiveEngineConfig(selectedSlug, {}, difficulty);

  return (
    <main id="main-content" className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="warning">DEV-ONLY ISOLATED SANDBOX</Badge>
            <span className="font-mono text-xs text-[var(--text-muted)]">Score HUD: {score}</span>
          </div>
          <CardTitle as="h1" className="text-xl">
            Phase 8 Playable Game Engine Workbench
          </CardTitle>
          <CardDescription>
            Local isolated component verification when no PostgreSQL database is connected.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {REGISTERED_GAME_SEEDS.map((g) => (
              <Button
                key={g.engineKey}
                type="button"
                size="sm"
                variant={selectedSlug === g.engineKey ? 'primary' : 'outline'}
                onClick={() => {
                  setSelectedSlug(g.engineKey);
                  setLastPayload(null);
                  setScore(0);
                  setPaused(false);
                }}
              >
                {g.name}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['easy', 'medium', 'hard', 'expert'] as CanonicalDifficulty[]).map((d) => (
              <Button
                key={d}
                type="button"
                size="sm"
                variant={difficulty === d ? 'primary' : 'ghost'}
                onClick={() => setDifficulty(d)}
                className="capitalize"
              >
                {d}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? 'Resume' : 'Pause'}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setFinishSignal((n) => n + 1)}>
              Finish round
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSeed(`dev-sandbox-${Date.now()}`);
                setLastPayload(null);
                setScore(0);
              }}
            >
              New Seed
            </Button>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-4">
            {LazyGame && (
              <Suspense fallback={<LoadingState message="Loading lazy game module..." />}>
                <LazyGame
                  seed={seed}
                  difficulty={difficulty}
                  configSnapshot={configSnapshot}
                  paused={paused}
                  muted={true}
                  onScoreChange={setScore}
                  finishSignal={finishSignal}
                  onComplete={(payload) => {
                    (window as unknown as { __lastPayload?: unknown }).__lastPayload = { game: selectedSlug, seed, config: configSnapshot, payload };
                    setLastPayload(payload);
                  }}
                />
              </Suspense>
            )}
          </div>

          {lastPayload && (
            <pre data-testid="sandbox-payload" className="max-h-48 overflow-auto rounded-[var(--radius-md)] bg-[var(--bg-surface-muted)] p-3 font-mono text-xs">
              {JSON.stringify(lastPayload, null, 2)}
            </pre>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
