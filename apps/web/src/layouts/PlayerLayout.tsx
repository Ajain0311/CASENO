import { useEffect, useState, type ReactNode } from 'react';
import { GameLaunchProvider } from '@/components/player/launch/GameLaunchContext';
import {
  Activity,
  ChevronDown,
  Coins,
  Gamepad2,
  Heart,
  HelpCircle,
  Home,
  KeyRound,
  Laptop,
  LayoutGrid,
  LogOut,
  Search,
  User,
  Wallet,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { VirtualCoinIcon } from '@/components/gaming/CasenoGamingComponents';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/primitives';
import { webConfig } from '@/config/env';
import { useCurrentUser, useLogoutMutation } from '@/hooks/useAuth';
import { usePlayerWalletOverviewQuery } from '@/hooks/useCoins';
import { useBalanceVisibility } from '@/lib/balance-visibility';
import { usePlayerGameCategoriesQuery, usePlayerHomeQuery } from '@/hooks/usePlayer';
import { cn } from '@/lib/utils';
import { formatCoinAmount } from '@/services/coins.service';

const DESKTOP_NAV = [
  { to: '/player', label: 'Home', exact: true },
  { to: '/player/games', label: 'Games' },
  { to: '/player/favorites', label: 'Favorites' },
  { to: '/player/game-history', label: 'History' },
  { to: '/player/achievements', label: 'Achievements' },
  { to: '/player/wallet', label: 'Wallet' },
  { to: '/player/coin-returns', label: 'Returns' },
  { to: '/player/support', label: 'Support' },
] as const;

export function PlayerLayout({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: authData } = useCurrentUser();
  const homeQuery = usePlayerHomeQuery();
  const walletQuery = usePlayerWalletOverviewQuery();
  const categoriesQuery = usePlayerGameCategoriesQuery();
  const logoutMutation = useLogoutMutation();

  const [searchTerm, setSearchTerm] = useState('');
  const [showCategoriesBar, setShowCategoriesBar] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Sync persisted user reduced-motion preference onto root element cleanly
  useEffect(() => {
    const reduced = homeQuery.data?.player.preferences.reducedMotion ?? false;
    if (reduced) {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduced-motion');
    }
    return () => {
      document.documentElement.removeAttribute('data-reduced-motion');
    };
  }, [homeQuery.data?.player.preferences.reducedMotion]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(
      trimmed ? `/player/games?search=${encodeURIComponent(trimmed)}` : '/player/games',
    );
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  const [balanceHidden] = useBalanceVisibility();
  const symbol = walletQuery.data?.policy.coinSymbol ?? homeQuery.data?.coinSymbol ?? 'VC';
  const availableRaw =
    walletQuery.data?.wallet.availableBalance ?? homeQuery.data?.wallet.availableBalance;
  const balanceText = availableRaw ? `${formatCoinAmount(availableRaw)} ${symbol}` : `— ${symbol}`;
  const platformName = homeQuery.data?.branding.platformName ?? webConfig.appName;
  const logoRef = homeQuery.data?.branding.logoRef;

  return (
    <GameLaunchProvider>
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--player-accent-electric)] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--player-accent-electric-foreground)]"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link to="/player" className="flex shrink-0 items-center gap-2">
              {logoRef ? (
                <img
                  src={logoRef}
                  alt={platformName}
                  className="h-8 w-8 rounded-[var(--radius-md)] object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--player-accent-electric)] text-[var(--player-accent-electric-foreground)] shadow-sm">
                  <VirtualCoinIcon className="h-6 w-6" />
                </span>
              )}
              <span className="text-sm font-bold tracking-tight sm:text-base">
                {platformName}
              </span>
            </Link>

            <nav
              aria-label="Player desktop navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {DESKTOP_NAV.map((item) => {
                const active =
                  'exact' in item && item.exact
                    ? location.pathname === item.to
                    : location.pathname.startsWith(item.to);
                const isSecondary =
                  item.label === 'History' ||
                  item.label === 'Achievements' ||
                  item.label === 'Support';
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'whitespace-nowrap rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium transition-colors',
                      isSecondary && 'hidden 2xl:inline-flex',
                      active
                        ? 'bg-[var(--player-surface-interactive)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <button
                type="button"
                onClick={() => setShowCategoriesBar((v) => !v)}
                aria-expanded={showCategoriesBar}
                className="flex items-center gap-1 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Categories
              </button>
            </nav>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="hidden min-w-[160px] max-w-[210px] flex-1 items-center xl:flex"
            role="search"
          >
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search games..."
                aria-label="Search free-play games"
                className="h-8 pl-8 text-xs"
              />
            </div>
          </form>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <InstallAppButton size="sm" variant="outline" label="App" />
            <Link
              to="/player/wallet"
              className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--player-surface-interactive)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--player-accent-electric)] sm:px-3 sm:text-xs"
              title="Available virtual coin balance"
            >
              <VirtualCoinIcon className="h-4 w-4 shrink-0" />
              <span className="truncate">{balanceHidden ? '••••••' : balanceText}</span>
            </Link>

            <NotificationBell viewAllHref="/player/notifications" />
            <ThemeToggle />

            <div className="relative hidden sm:block">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="gap-1.5"
              >
                <User className="h-3.5 w-3.5" />
                <span className="max-w-[96px] truncate">
                  {authData?.user.displayName ?? authData?.user.username ?? 'Profile'}
                </span>
                <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
              </Button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-52 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 shadow-lg"
                >
                  <Link
                    to="/player/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <User className="h-3.5 w-3.5" />
                    Profile & Theme
                  </Link>
                  <Link
                    to="/player/favorites"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Favorite Games
                  </Link>
                  <Link
                    to="/player/game-history"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Gamepad2 className="h-3.5 w-3.5" />
                    Game History
                  </Link>
                  <Link
                    to="/player/achievements"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    Achievements & Activity
                  </Link>
                  <Link
                    to="/sessions"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <Laptop className="h-3.5 w-3.5" />
                    Active Sessions
                  </Link>
                  <Link
                    to="/change-password"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Change Password
                  </Link>
                  <Link
                    to="/player/support"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-xs hover:bg-[var(--bg-surface-muted)]"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    Help & Rules
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={logoutMutation.isPending}
                    className="mt-1 flex w-full items-center gap-2 rounded-[var(--radius-md)] border-t border-[var(--border-subtle)] px-2.5 py-2 text-left text-xs text-[var(--status-danger)] hover:bg-[var(--bg-surface-muted)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {showCategoriesBar && categoriesQuery.data && categoriesQuery.data.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60">
            <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              <Link
                to="/player/games"
                onClick={() => setShowCategoriesBar(false)}
                className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium hover:border-[var(--player-accent-electric)]"
              >
                All Categories
              </Link>
              {categoriesQuery.data.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/player/games?category=${encodeURIComponent(cat.slug)}`}
                  onClick={() => setShowCategoriesBar(false)}
                  className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--player-accent-electric)] hover:text-[var(--text-primary)]"
                >
                  {cat.name}
                  {typeof cat.gameCount === 'number' ? ` (${cat.gameCount})` : ''}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 pb-24 sm:px-6 sm:pb-10"
      >
        {children}
      </main>

      <footer className="hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-5 sm:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[var(--text-secondary)]">
          <div className="space-y-0.5">
            <p className="font-semibold text-[var(--text-primary)]">{platformName}</p>
            <p>
              {homeQuery.data?.branding.nonMonetaryNotice ??
                'Virtual coins are non-purchasable and non-redeemable free-play units.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/player/games" className="hover:text-[var(--text-primary)]">
              Game Lobby
            </Link>
            <Link to="/player/coin-returns" className="hover:text-[var(--text-primary)]">
              Coin Returns
            </Link>
            <Link to="/player/notifications" className="hover:text-[var(--text-primary)]">
              Notifications
            </Link>
            <Link to="/player/support" className="hover:text-[var(--text-primary)]">
              Help & Rules
            </Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Player mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 py-1.5 backdrop-blur-sm sm:hidden"
      >
        <Link
          to="/player"
          className={cn(
            'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px]',
            location.pathname === '/player'
              ? 'font-semibold text-[var(--player-accent-electric)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          to="/player/games"
          className={cn(
            'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px]',
            location.pathname.startsWith('/player/games')
              ? 'font-semibold text-[var(--player-accent-electric)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <Gamepad2 className="h-4 w-4" />
          <span>Games</span>
        </Link>
        <Link
          to="/player/wallet"
          className={cn(
            'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px]',
            location.pathname.startsWith('/player/wallet') ||
              location.pathname.startsWith('/player/coin-returns')
              ? 'font-semibold text-[var(--player-accent-electric)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <Wallet className="h-4 w-4" />
          <span>Wallet</span>
        </Link>
        <Link
          to="/player/activity"
          className={cn(
            'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px]',
            location.pathname.startsWith('/player/activity')
              ? 'font-semibold text-[var(--player-accent-electric)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <Activity className="h-4 w-4" />
          <span>Activity</span>
        </Link>
        <Link
          to="/player/profile"
          className={cn(
            'flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px]',
            location.pathname.startsWith('/player/profile')
              ? 'font-semibold text-[var(--player-accent-electric)]'
              : 'text-[var(--text-secondary)]',
          )}
        >
          <User className="h-4 w-4" />
          <span>Profile</span>
        </Link>
      </nav>
    </div>
    </GameLaunchProvider>
  );
}
