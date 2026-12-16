import { useState } from 'react';
import { Bell, Check, Gamepad2, Moon, Shield, Sun, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CoinAmount,
  CoinBalance,
  GameStatusBadge,
  PlayButton,
  PlayerAvatar,
  SectionHeader,
  VirtualCoinIcon,
} from '@/components/gaming/CasenoGamingComponents';

export function DesignSystemPage() {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true,
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h1
              className="text-2xl font-extrabold tracking-tight sm:text-3xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              CASENO Design System
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Phase 6A.1 — Semantic tokens, typography, virtual coin branding, and shared primitives.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={toggleTheme} data-testid="ds-theme-toggle">
            {dark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
            {dark ? 'Light Theme' : 'Dark Theme'}
          </Button>
        </header>

        {/* Color Palette */}
        <section className="space-y-3">
          <SectionHeader title="Color Tokens" subtitle="WCAG 2.2 AA semantic palette" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { name: 'Canvas', css: 'var(--bg-canvas)' },
              { name: 'Surface', css: 'var(--bg-surface)' },
              { name: 'Elevated', css: 'var(--bg-elevated)' },
              { name: 'Primary', css: 'var(--accent-primary)' },
              { name: 'Secondary', css: 'var(--accent-secondary)' },
              { name: 'Gold', css: 'var(--status-gold)' },
              { name: 'Success', css: 'var(--status-success)' },
              { name: 'Danger', css: 'var(--status-danger)' },
            ].map((c) => (
              <div
                key={c.name}
                className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <div
                  className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: c.css }}
                />
                <p className="mt-2 text-xs font-semibold">{c.name}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Virtual Coins & Gaming Components */}
        <section className="space-y-3" data-testid="ds-gaming-section">
          <SectionHeader title="Virtual Coin & Gaming Components" subtitle="Non-monetary virtual coin identity" />
          <Card>
            <CardContent className="flex flex-wrap items-center gap-6 pt-6">
              <div className="flex items-center gap-3">
                <VirtualCoinIcon className="h-8 w-8" />
                <CoinBalance amount={12500} size="lg" />
              </div>
              <CoinAmount amount={250} signed className="text-[var(--status-success)]" />
              <CoinAmount amount={-50} signed className="text-[var(--status-danger)]" />
              <GameStatusBadge status="PLAYABLE" />
              <GameStatusBadge status="COMPETITIVE" />
              <PlayButton>Play Now</PlayButton>
              <PlayerAvatar name="Alex Mercer" />
            </CardContent>
          </Card>
        </section>

        {/* Buttons & Controls */}
        <section className="space-y-3">
          <SectionHeader title="Buttons & Feedback" />
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 pt-6">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button disabled>Disabled</Button>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(true)}>
                Open Sample Dialog
              </Button>
            </CardContent>
          </Card>
        </section>

        {/* Sample Cards */}
        <section className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-[var(--accent-primary)]" />
                Player Lobby Sample
              </CardTitle>
              <CardDescription>Artwork-focused card with tabular coin balance</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--status-gold)]" />
                <span className="text-sm font-medium">Target: 900</span>
              </div>
              <PlayButton className="px-4 py-2 text-xs">Play</PlayButton>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-[var(--accent-secondary)]" />
                Admin Surface Sample
              </CardTitle>
              <CardDescription>High-clarity operational surface</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-[var(--status-success)]">
                <Check className="h-4 w-4" /> All 60 games active
              </span>
              <Bell className="h-4 w-4 text-[var(--text-muted)]" />
            </CardContent>
          </Card>
        </section>

        {dialogOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDialogOpen(false);
            }}
          >
            <div className="w-full max-w-sm rounded-[var(--radius-2xl)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-lg)]">
              <h3 className="text-lg font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                Sample Modal
              </h3>
              <p className="mt-1.5 text-sm text-[var(--text-muted)]">
                24px modal radius with semantic surface and border tokens.
              </p>
              <div className="mt-4 flex justify-end">
                <Button type="button" onClick={() => setDialogOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
