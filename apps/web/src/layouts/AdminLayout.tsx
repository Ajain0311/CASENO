import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  Coins,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  Shield,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { webConfig } from '@/config/env';
import { useCurrentUser, useLogoutMutation } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/stores/useAppStore';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { to: '/admin/players', label: 'Players', icon: Users, exact: true },
  { to: '/admin/players/new', label: 'Create Player', icon: UserPlus },
  { to: '/admin/coins', label: 'Virtual Coins', icon: Coins },
  { to: '/admin/coin-returns', label: 'Coin Returns', icon: ArrowLeftRight },
  { to: '/admin/game-activity', label: 'Game Activity', icon: Gamepad2 },
  { to: '/admin/activity', label: 'Activity History', icon: ScrollText },
  { to: '/admin/settings', label: 'Account Settings', icon: Settings },
  { to: '/admin/security', label: 'Security', icon: Shield },
  { to: '/admin/profile', label: 'Profile', icon: UserCircle2 },
] as const;

const BREADCRUMB_LABELS: Record<string, string> = {
  admin: 'Overview',
  players: 'Players',
  new: 'Create Player',
  coins: 'Virtual Coins',
  'coin-returns': 'Coin Returns',
  'game-activity': 'Game Activity',
  activity: 'Activity History',
  settings: 'Account Settings',
  security: 'Security',
  profile: 'Profile',
};

function AdminBreadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]"
    >
      {segments.map((seg, idx) => {
        const href = `/${segments.slice(0, idx + 1).join('/')}`;
        const label =
          BREADCRUMB_LABELS[seg] ?? (seg.length > 16 ? `${seg.slice(0, 8)}...` : seg);
        const isLast = idx === segments.length - 1;
        return (
          <span key={href} className="flex items-center gap-1.5">
            {idx > 0 && (
              <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            )}
            {isLast ? (
              <span className="font-medium text-[var(--text-primary)]">{label}</span>
            ) : (
              <Link to={href} className="hover:text-[var(--text-primary)]">
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function AdminLayout({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarOpen = useAppStore((state) => state.sidebarOpen);
  const setSidebarOpen = useAppStore((state) => state.setSidebarOpen);
  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed);
  const toggleSidebarCollapsed = useAppStore((state) => state.toggleSidebarCollapsed);
  const { data: authData } = useCurrentUser();
  const logoutMutation = useLogoutMutation();

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--accent-primary)] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--accent-primary-foreground)]"
      >
        Skip to main content
      </a>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-150 lg:static lg:translate-x-0',
          sidebarCollapsed ? 'lg:w-16' : 'lg:w-64',
          sidebarOpen ? 'w-64 translate-x-0' : 'w-64 -translate-x-full',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          <Link
            to="/admin"
            className="flex items-center gap-2 overflow-hidden font-semibold"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-primary)] text-xs font-bold text-[var(--accent-primary-foreground)]">
              C
            </span>
            {!sidebarCollapsed && <span className="truncate">{webConfig.appName}</span>}
          </Link>

          <Button
            variant="ghost"
            size="icon"
            className="hidden h-7 w-7 lg:inline-flex"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {ADMIN_NAV_ITEMS.map((item) => {
            const isActive =
              'exact' in item && item.exact
                ? location.pathname === item.to
                : location.pathname === item.to ||
                  (item.to !== '/admin/players/new' &&
                    location.pathname.startsWith(`${item.to}/`));

            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setSidebarOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-[var(--bg-surface-muted)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]/60 hover:text-[var(--text-primary)]',
                  sidebarCollapsed && 'lg:justify-center lg:px-2',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className={cn(sidebarCollapsed && 'lg:hidden')}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'w-full justify-start',
              sidebarCollapsed && 'lg:justify-center lg:px-2',
            )}
            onClick={() => void handleLogout()}
            disabled={logoutMutation.isPending}
            title="Sign Out"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={cn(sidebarCollapsed && 'lg:hidden')}>Sign Out</span>
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <AdminBreadcrumbs />
          </div>
          <div className="flex items-center gap-3">
            {authData && (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-xs text-[var(--text-secondary)]">
                  {authData.user.displayName}
                </span>
                <Badge variant="neutral">Admin</Badge>
              </div>
            )}
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
