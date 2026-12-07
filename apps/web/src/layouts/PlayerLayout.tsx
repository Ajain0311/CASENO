import type { ReactNode } from 'react';
import { ArrowLeftRight, Coins, Gamepad2, KeyRound, Laptop, LogOut } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { webConfig } from '@/config/env';
import { useLogoutMutation } from '@/hooks/useAuth';
import { usePlayerWalletOverviewQuery } from '@/hooks/useCoins';
import { formatCoinAmount } from '@/services/coins.service';

export function PlayerLayout({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const walletQuery = usePlayerWalletOverviewQuery();
  const logoutMutation = useLogoutMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  const symbol = walletQuery.data?.policy.coinSymbol ?? 'VC';
  const balanceText = walletQuery.data
    ? `${formatCoinAmount(walletQuery.data.wallet.availableBalance)} ${symbol}`
    : `— ${symbol}`;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link to="/player" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-player)] text-[var(--accent-player-foreground)]">
                <Gamepad2 className="h-4 w-4" />
              </span>
              <span className="font-semibold tracking-tight">{webConfig.appName}</span>
            </Link>
            <Badge variant="neutral" className="hidden md:inline-flex">
              Free-Play Lobby
            </Badge>
            <nav className="hidden items-center gap-3 text-xs font-medium sm:flex">
              <Link
                to="/player"
                className={
                  location.pathname === '/player'
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }
              >
                Lobby
              </Link>
              <Link
                to="/player/wallet"
                className={
                  location.pathname.startsWith('/player/wallet')
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }
              >
                Wallet
              </Link>
              <Link
                to="/player/coin-returns"
                className={
                  location.pathname.startsWith('/player/coin-returns')
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }
              >
                Coin Returns
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/player/wallet"
              className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1 font-mono text-xs font-semibold text-[var(--text-primary)]"
              title="Read-only virtual coin balance"
            >
              <Coins className="h-3.5 w-3.5 text-[var(--accent-player)]" />
              <span>{balanceText}</span>
            </Link>
            <Link
              to="/sessions"
              className="hidden text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline"
            >
              Sessions
            </Link>
            <Link
              to="/change-password"
              className="hidden text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline"
            >
              Password
            </Link>
            <NotificationBell />
            <ThemeToggle />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleLogout()}
              disabled={logoutMutation.isPending}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-20 sm:px-6 sm:pb-8">
        {children}
      </main>

      <nav
        aria-label="Player mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 sm:hidden"
      >
        <Link
          to="/player"
          className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          <Gamepad2 className="h-4 w-4" />
          <span>Lobby</span>
        </Link>
        <Link
          to="/player/wallet"
          className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          <Coins className="h-4 w-4" />
          <span>Wallet</span>
        </Link>
        <Link
          to="/player/coin-returns"
          className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          <ArrowLeftRight className="h-4 w-4" />
          <span>Returns</span>
        </Link>
        <Link
          to="/sessions"
          className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          <Laptop className="h-4 w-4" />
          <span>Sessions</span>
        </Link>
        <Link
          to="/change-password"
          className="flex flex-col items-center gap-0.5 text-[11px] text-[var(--text-secondary)]"
        >
          <KeyRound className="h-4 w-4" />
          <span>Password</span>
        </Link>
      </nav>
    </div>
  );
}
