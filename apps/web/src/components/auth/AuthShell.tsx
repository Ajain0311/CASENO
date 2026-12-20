import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { VirtualCoinIcon } from '@/components/gaming/CasenoGamingComponents';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:grid lg:grid-cols-12">
      {/* Left Desktop Showcase / Mobile Compact Header */}
      <div className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[#080b14] text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:border-b-0 lg:border-r lg:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#8b5cf6]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#22d3ee]/15 blur-3xl"
        />

        {/* Brand bar */}
        <div className="relative z-10 flex items-center justify-between px-4 py-4 lg:p-0">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <VirtualCoinIcon className="h-8 w-8" />
            <span
              className="text-xl font-extrabold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              CASENO
            </span>
          </Link>
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>

        {/* Desktop Artwork & Headline */}
        <div className="relative z-10 hidden space-y-6 lg:block">
          <div className="grid grid-cols-2 gap-3">
            <img
              src="/artwork/ocean-hunter-banner.svg"
              alt="Ocean Hunter"
              className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-lg"
            />
            <img
              src="/artwork/nova-raid-banner.svg"
              alt="Nova Raid"
              className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-lg"
            />
            <img
              src="/artwork/cricket-hit-banner.png"
              alt="Cricket Hit"
              className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-lg"
            />
            <img
              src="/artwork/highway-racer-banner.png"
              alt="Highway Racer"
              className="h-36 w-full rounded-[var(--radius-lg)] border border-white/10 object-cover shadow-lg"
            />
          </div>
          <div>
            <h2
              className="text-3xl font-extrabold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              One Place. Endless Play.
            </h2>
            <p className="mt-2 max-w-md text-sm text-white/70">
              Sign in with your administrator-issued account to access 60 arcade, racing, puzzle,
              sports, and strategy games.
            </p>
          </div>
        </div>

        <p className="relative z-10 hidden text-xs text-white/50 lg:block">
          Virtual coins only — non-purchasable, non-redeemable, no monetary value.
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-center px-4 py-8 sm:px-8 lg:col-span-6 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 hidden justify-end lg:flex">
            <ThemeToggle />
          </div>
          <div className="mb-6">
            <h1
              className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-3xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
