import { Suspense, lazy, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { ROLE_NAMES } from '@caseno/shared';
import { ProtectedRouteGuard } from '@/components/common/ProtectedRouteGuard';
import { ErrorBoundary } from '@/components/providers/ErrorBoundary';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { LoadingState } from '@/components/ui/states';
import { Toaster } from '@/components/ui/toaster';
import { AUTH_QUERY_KEY, SESSIONS_QUERY_KEY } from '@/hooks/useAuth';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PlayerLayout } from '@/layouts/PlayerLayout';
import { SuperAdminLayout } from '@/layouts/SuperAdminLayout';
import { AdminActivityPage } from '@/pages/admin/AdminActivityPage';
import { AdminGameActivityPage } from '@/pages/admin/AdminGameActivityPage';
import { AdminCoinReturnDetailPage } from '@/pages/admin/AdminCoinReturnDetailPage';
import { AdminCoinReturnsPage } from '@/pages/admin/AdminCoinReturnsPage';
import { AdminCoinsPage } from '@/pages/admin/AdminCoinsPage';
import { AdminCreatePlayerPage } from '@/pages/admin/AdminCreatePlayerPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminPlayerDetailPage } from '@/pages/admin/AdminPlayerDetailPage';
import { AdminPlayersPage } from '@/pages/admin/AdminPlayersPage';
import { AdminProfilePage } from '@/pages/admin/AdminProfilePage';
import { AdminSecurityPage } from '@/pages/admin/AdminSecurityPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { MfaEnrollPage } from '@/pages/MfaEnrollPage';
import { MfaVerifyPage } from '@/pages/MfaVerifyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlayerCoinReturnDetailPage } from '@/pages/player/PlayerCoinReturnDetailPage';
import { PlayerCoinReturnNewPage } from '@/pages/player/PlayerCoinReturnNewPage';
import { PlayerCoinReturnsPage } from '@/pages/player/PlayerCoinReturnsPage';
import { PlayerLobbyPage } from '@/pages/player/PlayerLobbyPage';
import { PlayerWalletPage } from '@/pages/player/PlayerWalletPage';

const PlayerGamesPage = lazy(() =>
  import('@/pages/player/PlayerGamesPage').then((m) => ({
    default: m.PlayerGamesPage,
  })),
);
const PlayerGameDetailPage = lazy(() =>
  import('@/pages/player/PlayerGameDetailPage').then((m) => ({
    default: m.PlayerGameDetailPage,
  })),
);
const PlayerFavoritesPage = lazy(() =>
  import('@/pages/player/PlayerFavoritesPage').then((m) => ({
    default: m.PlayerFavoritesPage,
  })),
);
const PlayerActivityPage = lazy(() =>
  import('@/pages/player/PlayerActivityPage').then((m) => ({
    default: m.PlayerActivityPage,
  })),
);
const PlayerNotificationsPage = lazy(() =>
  import('@/pages/player/PlayerNotificationsPage').then((m) => ({
    default: m.PlayerNotificationsPage,
  })),
);
const PlayerProfilePage = lazy(() =>
  import('@/pages/player/PlayerProfilePage').then((m) => ({
    default: m.PlayerProfilePage,
  })),
);
const PlayerSupportPage = lazy(() =>
  import('@/pages/player/PlayerSupportPage').then((m) => ({
    default: m.PlayerSupportPage,
  })),
);
const PlayerGameHistoryPage = lazy(() =>
  import('@/pages/player/PlayerGameHistoryPage').then((m) => ({
    default: m.PlayerGameHistoryPage,
  })),
);
const PlayerAchievementsPage = lazy(() =>
  import('@/pages/player/PlayerAchievementsPage').then((m) => ({
    default: m.PlayerAchievementsPage,
  })),
);
const DevGamesSandboxPage = import.meta.env.DEV
  ? lazy(() =>
      import('@/games/dev/DevGamesSandboxPage').then((m) => ({
        default: m.DevGamesSandboxPage,
      })),
    )
  : null;
import { SessionsPage } from '@/pages/SessionsPage';
import { UnauthorizedPage } from '@/pages/UnauthorizedPage';
import { AdminDetailPage } from '@/pages/super-admin/AdminDetailPage';
import { AdminListPage } from '@/pages/super-admin/AdminListPage';
import { AuditLogsPage } from '@/pages/super-admin/AuditLogsPage';
import { GameCatalogPage } from '@/pages/super-admin/GameCatalogPage';
import { GlobalPlayerDetailPage } from '@/pages/super-admin/GlobalPlayerDetailPage';
import { GlobalPlayersPage } from '@/pages/super-admin/GlobalPlayersPage';
import { PlatformSettingsPage } from '@/pages/super-admin/PlatformSettingsPage';
import { ProfilePage } from '@/pages/super-admin/ProfilePage';
import { SecurityOverviewPage } from '@/pages/super-admin/SecurityOverviewPage';
import { SuperAdminCoinReturnDetailPage } from '@/pages/super-admin/SuperAdminCoinReturnDetailPage';
import { SuperAdminCoinReturnsPage } from '@/pages/super-admin/SuperAdminCoinReturnsPage';
import { SuperAdminCoinsPage } from '@/pages/super-admin/SuperAdminCoinsPage';
import { SuperAdminDashboardPage } from '@/pages/super-admin/SuperAdminDashboardPage';
import { SuperAdminReconciliationPage } from '@/pages/super-admin/SuperAdminReconciliationPage';
import { registerSessionExpiredHandler } from '@/services/api-client';

function SessionExpirationListener() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY });
      queryClient.removeQueries({ queryKey: SESSIONS_QUERY_KEY });
      navigate('/login?reason=session_expired', { replace: true });
    });

    return () => registerSessionExpiredHandler(null);
  }, [navigate, queryClient]);

  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryProvider>
        <ThemeProvider>
          <BrowserRouter>
            <SessionExpirationListener />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              <Route
                path="/mfa-verify"
                element={
                  <ProtectedRouteGuard
                    requiredRole={ROLE_NAMES.SUPER_ADMIN}
                    allowPendingMfa
                    allowMandatoryPasswordChange
                  >
                    <MfaVerifyPage />
                  </ProtectedRouteGuard>
                }
              />

              <Route
                path="/mfa-enroll"
                element={
                  <ProtectedRouteGuard
                    requiredRole={ROLE_NAMES.SUPER_ADMIN}
                    allowPendingMfa
                  >
                    <MfaEnrollPage />
                  </ProtectedRouteGuard>
                }
              />

              <Route
                path="/change-password"
                element={
                  <ProtectedRouteGuard allowMandatoryPasswordChange>
                    <ChangePasswordPage />
                  </ProtectedRouteGuard>
                }
              />

              <Route
                path="/sessions"
                element={
                  <ProtectedRouteGuard>
                    <SessionsPage />
                  </ProtectedRouteGuard>
                }
              />

              <Route
                path="/super-admin"
                element={
                  <ProtectedRouteGuard requiredRole={ROLE_NAMES.SUPER_ADMIN}>
                    <SuperAdminLayout>
                      <Outlet />
                    </SuperAdminLayout>
                  </ProtectedRouteGuard>
                }
              >
                <Route index element={<SuperAdminDashboardPage />} />
                <Route path="admins" element={<AdminListPage />} />
                <Route path="admins/:id" element={<AdminDetailPage />} />
                <Route path="players" element={<GlobalPlayersPage />} />
                <Route path="players/:id" element={<GlobalPlayerDetailPage />} />
                <Route path="coins" element={<SuperAdminCoinsPage />} />
                <Route
                  path="coins/reconciliation"
                  element={<SuperAdminReconciliationPage />}
                />
                <Route path="coin-returns" element={<SuperAdminCoinReturnsPage />} />
                <Route path="coin-returns/:id" element={<SuperAdminCoinReturnDetailPage />} />
                <Route path="games" element={<GameCatalogPage />} />
                <Route path="settings" element={<PlatformSettingsPage />} />
                <Route path="audit-logs" element={<AuditLogsPage />} />
                <Route path="security" element={<SecurityOverviewPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
              <Route
                path="/admin"
                element={
                  <ProtectedRouteGuard requiredRole={ROLE_NAMES.ADMIN}>
                    <AdminLayout>
                      <Outlet />
                    </AdminLayout>
                  </ProtectedRouteGuard>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="players" element={<AdminPlayersPage />} />
                <Route path="players/new" element={<AdminCreatePlayerPage />} />
                <Route path="players/:id" element={<AdminPlayerDetailPage />} />
                <Route path="coins" element={<AdminCoinsPage />} />
                <Route path="coin-returns" element={<AdminCoinReturnsPage />} />
                <Route path="coin-returns/:id" element={<AdminCoinReturnDetailPage />} />
                <Route path="activity" element={<AdminActivityPage />} />
                <Route path="game-activity" element={<AdminGameActivityPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="security" element={<AdminSecurityPage />} />
                <Route path="profile" element={<AdminProfilePage />} />
              </Route>
              <Route
                path="/player"
                element={
                  <ProtectedRouteGuard requiredRole={ROLE_NAMES.PLAYER}>
                    <PlayerLayout>
                      <Suspense fallback={<LoadingState message="Loading page..." />}>
                        <Outlet />
                      </Suspense>
                    </PlayerLayout>
                  </ProtectedRouteGuard>
                }
              >
                <Route index element={<PlayerLobbyPage />} />
                <Route path="games" element={<PlayerGamesPage />} />
                <Route path="games/:id" element={<PlayerGameDetailPage />} />
                <Route path="favorites" element={<PlayerFavoritesPage />} />
                <Route path="wallet" element={<PlayerWalletPage />} />
                <Route path="coin-returns" element={<PlayerCoinReturnsPage />} />
                <Route path="coin-returns/new" element={<PlayerCoinReturnNewPage />} />
                <Route path="coin-returns/:id" element={<PlayerCoinReturnDetailPage />} />
                <Route path="activity" element={<PlayerActivityPage />} />
                <Route path="notifications" element={<PlayerNotificationsPage />} />
                <Route path="profile" element={<PlayerProfilePage />} />
                <Route path="support" element={<PlayerSupportPage />} />
                <Route path="game-history" element={<PlayerGameHistoryPage />} />
                <Route path="achievements" element={<PlayerAchievementsPage />} />
              </Route>

              {DevGamesSandboxPage && (
                <Route
                  path="/dev/games-sandbox"
                  element={
                    <Suspense fallback={<LoadingState message="Loading dev workbench..." />}>
                      <DevGamesSandboxPage />
                    </Suspense>
                  }
                />
              )}

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
          <Toaster />
        </ThemeProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
}

export default App;
