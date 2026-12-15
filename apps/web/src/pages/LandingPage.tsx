import { ArrowRight, Compass, Gamepad2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import {
  PlayButton,
  SectionHeader,
  VirtualCoinIcon,
} from '@/components/gaming/CasenoGamingComponents';
import { Button } from '@/components/ui/button';
import { webConfig } from '@/config/env';
import { getRoleHomePath, useCurrentUser } from '@/hooks/useAuth';
import { usePublicPlatformOverviewQuery } from '@/hooks/usePlayer';

const FEATURED_SHOWCASE = [
  { slug: 'ocean-hunter', name: 'Ocean Hunter', category: 'Ocean & Action' },
  { slug: 'nova-raid', name: 'Nova Raid', category: 'Space Arcade' },
  { slug: 'cricket-hit', name: 'Cricket Hit', category: 'Sports' },
  { slug: 'highway-racer', name: 'Highway Racer', category: 'Racing' },
  { slug: 'chess-duel', name: 'Chess Duel', category: 'Strategy' },
  { slug: 'gem-swap', name: 'Gem Swap', category: 'Puzzle' },
];

const CATEGORY_CARDS = [
  { name: 'Arcade', slug: 'fruit-catch', desc: 'Fast reflexes and combo streaks' },
  { name: 'Racing', slug: 'bike-rush', desc: 'High-speed tracks and tight turns' },
  { name: 'Puzzle', slug: 'merge-tiles', desc: 'Logic, matching, and brain teasers' },
  { name: 'Sports', slug: 'penalty-kick', desc: 'Stadium classics and precision shots' },
  { name: 'Strategy', slug: 'klondike-solitaire', desc: 'Board duels and tactical depth' },
  { name: 'Ocean & Action', slug: 'deep-sea-dive', desc: 'Underwater adventures and targets' },
];

export function LandingPage() {
  const publicQuery = usePublicPlatformOverviewQuery();
  const currentUserQuery = useCurrentUser();
  const authenticatedUser = currentUserQuery.data?.user;

  const platformName = publicQuery.data?.platformName ?? webConfig.appName;
  const brandingNotice =
    publicQuery.data?.brandingNotice ??
    'Virtual coins are non-purchasable, non-redeemable, and have no monetary value.';
  const ctaHref = authenticatedUser ? getRoleHomePath(authenticatedUser.role) : '/login';
  const ctaLabel = authenticatedUser ? 'Open Lobby' : 'Sign In';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Refined Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <VirtualCoinIcon className="h-8 w-8" />
            <span
              className="text-xl font-extrabold tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {platformName}
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium text-[var(--text-secondary)] md:flex">
            <a href="#featured-games" className="transition-colors hover:text-[var(--text-primary)]">
              Games
            </a>
            <a href="#game-categories" className="transition-colors hover:text-[var(--text-primary)]">
              Categories
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link to={ctaHref}>
              <Button size="sm" className="min-h-10 rounded-[var(--radius-md)] px-4 font-semibold">
                {ctaLabel}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-14 px-4 py-8 sm:px-6 sm:py-12">
        {/* Cinematic Hero */}
        <section className="relative overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[#0b101f] p-6 text-white shadow-[var(--shadow-lg)] sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#8b5cf6]/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#22d3ee]/15 blur-3xl"
          />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
                <Sparkles className="h-3.5 w-3.5 text-[#ffc857]" aria-hidden="true" />
                Virtual-Coin Entertainment Platform
              </span>
              <h1
                className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                One Place. Endless Play.
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
                Discover arcade challenges, racing adventures, sports, puzzles and strategy games.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to={ctaHref}>
                  <PlayButton className="px-6 py-3 text-sm">{ctaLabel}</PlayButton>
                </Link>
                <a
                  href="#featured-games"
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Explore Games
                </a>
              </div>
            </div>

            {/* Layered Game Artwork Composition */}
            <div className="grid grid-cols-2 gap-3 lg:col-span-6">
              <img
                src="/artwork/ocean-hunter-banner.svg"
                alt="Ocean Hunter"
                className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-xl sm:h-44"
              />
              <img
                src="/artwork/nova-raid-banner.svg"
                alt="Nova Raid"
                className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-xl sm:h-44"
              />
              <img
                src="/artwork/highway-racer-banner.svg"
                alt="Highway Racer"
                className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-xl sm:h-44"
              />
              <img
                src="/artwork/cricket-hit-banner.svg"
                alt="Cricket Hit"
                className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-xl sm:h-44"
              />
            </div>
          </div>
        </section>

        {/* Featured Games Showcase */}
        <section id="featured-games" className="space-y-4">
          <SectionHeader
            title="Featured Games"
            subtitle="Sign in to launch any title from the 60-game catalog"
            action={
              <Link
                to={ctaHref}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                {ctaLabel} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            }
          />
          <div className="flex gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
            {FEATURED_SHOWCASE.map((g) => (
              <Link
                key={g.slug}
                to={ctaHref}
                className="group min-w-[260px] shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-transform duration-[var(--motion-base)] hover:-translate-y-0.5 sm:min-w-0"
              >
                <div className="relative h-40 overflow-hidden">
                  <img
                    src={`/artwork/${g.slug}-banner.svg`}
                    alt={g.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-[var(--motion-base)] group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between p-4">
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)]">{g.name}</h3>
                    <p className="text-xs text-[var(--text-muted)]">{g.category}</p>
                  </div>
                  <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Game Categories */}
        <section id="game-categories" className="space-y-4">
          <SectionHeader title="Game Categories" subtitle="Six distinct genres across the CASENO arcade" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_CARDS.map((cat) => (
              <Link
                key={cat.name}
                to={ctaHref}
                className="group flex items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition-colors hover:border-[var(--border-strong)]"
              >
                <img
                  src={`/artwork/${cat.slug}-banner.svg`}
                  alt={cat.name}
                  loading="lazy"
                  className="h-16 w-24 shrink-0 rounded-[var(--radius-md)] object-cover"
                />
                <div className="min-w-0">
                  <h3 className="font-semibold text-[var(--text-primary)]">{cat.name}</h3>
                  <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">{cat.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Footer with Virtual-Only Disclosure */}
      <footer className="mt-12 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:px-6">
          <span className="font-semibold text-[var(--text-primary)]">{platformName}</span>
          <span>{brandingNotice}</span>
        </div>
      </footer>
    </div>
  );
}
