import { SqlStudioEntry } from '@/pages/SqlStudioEntry';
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
import { registerSessionExpiredHandler } from '@/services/api-client';

// Public & Auth Pages (route-split)
const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const UnauthorizedPage = lazy(() =>
  import('@/pages/UnauthorizedPage').then((m) => ({ default: m.UnauthorizedPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const MfaVerifyPage = lazy(() =>
  import('@/pages/MfaVerifyPage').then((m) => ({ default: m.MfaVerifyPage })),
);
const MfaEnrollPage = lazy(() =>
  import('@/pages/MfaEnrollPage').then((m) => ({ default: m.MfaEnrollPage })),
);
const ChangePasswordPage = lazy(() =>
  import('@/pages/ChangePasswordPage').then((m) => ({ default: m.ChangePasswordPage })),
);
const SessionsPage = lazy(() =>
  import('@/pages/SessionsPage').then((m) => ({ default: m.SessionsPage })),
);

// Role Layouts (isolated chunks per role)
const SuperAdminLayout = lazy(() =>
  import('@/layouts/SuperAdminLayout').then((m) => ({ default: m.SuperAdminLayout })),
);
const AdminLayout = lazy(() =>
  import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })),
);
const PlayerLayout = lazy(() =>
  import('@/layouts/PlayerLayout').then((m) => ({ default: m.PlayerLayout })),
);

// Super Admin Pages (isolated from Admin & Player bundles)
const SuperAdminDashboardPage = lazy(() =>
  import('@/pages/super-admin/SuperAdminDashboardPage').then((m) => ({
    default: m.SuperAdminDashboardPage,
  })),
);
const AdminListPage = lazy(() =>
  import('@/pages/super-admin/AdminListPage').then((m) => ({ default: m.AdminListPage })),
);
const AdminDetailPage = lazy(() =>
  import('@/pages/super-admin/AdminDetailPage').then((m) => ({ default: m.AdminDetailPage })),
);
const GlobalPlayersPage = lazy(() =>
  import('@/pages/super-admin/GlobalPlayersPage').then((m) => ({
    default: m.GlobalPlayersPage,
  })),
);
const GlobalPlayerDetailPage = lazy(() =>
  import('@/pages/super-admin/GlobalPlayerDetailPage').then((m) => ({
    default: m.GlobalPlayerDetailPage,
  })),
);
const SuperAdminCoinsPage = lazy(() =>
  import('@/pages/super-admin/SuperAdminCoinsPage').then((m) => ({
    default: m.SuperAdminCoinsPage,
  })),
);
const SuperAdminReconciliationPage = lazy(() =>
  import('@/pages/super-admin/SuperAdminReconciliationPage').then((m) => ({
    default: m.SuperAdminReconciliationPage,
  })),
);
const SuperAdminCoinReturnsPage = lazy(() =>
  import('@/pages/super-admin/SuperAdminCoinReturnsPage').then((m) => ({
    default: m.SuperAdminCoinReturnsPage,
  })),
);
const SuperAdminCoinReturnDetailPage = lazy(() =>
  import('@/pages/super-admin/SuperAdminCoinReturnDetailPage').then((m) => ({
    default: m.SuperAdminCoinReturnDetailPage,
  })),
);
const GameCatalogPage = lazy(() =>
  import('@/pages/super-admin/GameCatalogPage').then((m) => ({ default: m.GameCatalogPage })),
);
const PlatformSettingsPage = lazy(() =>
  import('@/pages/super-admin/PlatformSettingsPage').then((m) => ({
    default: m.PlatformSettingsPage,
  })),
);
const AuditLogsPage = lazy(() =>
  import('@/pages/super-admin/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const SecurityOverviewPage = lazy(() =>
  import('@/pages/super-admin/SecurityOverviewPage').then((m) => ({
    default: m.SecurityOverviewPage,
  })),
);
const ProfilePage = lazy(() =>
  import('@/pages/super-admin/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

// Admin Pages (isolated from Super Admin & Player bundles)
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminPlayersPage = lazy(() =>
  import('@/pages/admin/AdminPlayersPage').then((m) => ({ default: m.AdminPlayersPage })),
);
const AdminCreatePlayerPage = lazy(() =>
  import('@/pages/admin/AdminCreatePlayerPage').then((m) => ({
    default: m.AdminCreatePlayerPage,
  })),
);
const AdminPlayerDetailPage = lazy(() =>
  import('@/pages/admin/AdminPlayerDetailPage').then((m) => ({
    default: m.AdminPlayerDetailPage,
  })),
);
const AdminCoinsPage = lazy(() =>
  import('@/pages/admin/AdminCoinsPage').then((m) => ({ default: m.AdminCoinsPage })),
);
const AdminCoinReturnsPage = lazy(() =>
  import('@/pages/admin/AdminCoinReturnsPage').then((m) => ({
    default: m.AdminCoinReturnsPage,
  })),
);
const AdminCoinReturnDetailPage = lazy(() =>
  import('@/pages/admin/AdminCoinReturnDetailPage').then((m) => ({
    default: m.AdminCoinReturnDetailPage,
  })),
);
const AdminActivityPage = lazy(() =>
  import('@/pages/admin/AdminActivityPage').then((m) => ({ default: m.AdminActivityPage })),
);
const AdminGameActivityPage = lazy(() =>
  import('@/pages/admin/AdminGameActivityPage').then((m) => ({
    default: m.AdminGameActivityPage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
);
const AdminSecurityPage = lazy(() =>
  import('@/pages/admin/AdminSecurityPage').then((m) => ({ default: m.AdminSecurityPage })),
);
const AdminProfilePage = lazy(() =>
  import('@/pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage })),
);

// Player Pages (isolated from Admin & Super Admin bundles)
const PlayerLobbyPage = lazy(() =>
  import('@/pages/player/PlayerLobbyPage').then((m) => ({ default: m.PlayerLobbyPage })),
);
const PlayerGamesPage = lazy(() =>
  import('@/pages/player/PlayerGamesPage').then((m) => ({ default: m.PlayerGamesPage })),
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
const PlayerWalletPage = lazy(() =>
  import('@/pages/player/PlayerWalletPage').then((m) => ({ default: m.PlayerWalletPage })),
);
const PlayerCoinReturnsPage = lazy(() =>
  import('@/pages/player/PlayerCoinReturnsPage').then((m) => ({
    default: m.PlayerCoinReturnsPage,
  })),
);
const PlayerCoinReturnNewPage = lazy(() =>
  import('@/pages/player/PlayerCoinReturnNewPage').then((m) => ({
    default: m.PlayerCoinReturnNewPage,
  })),
);
const PlayerCoinReturnDetailPage = lazy(() =>
  import('@/pages/player/PlayerCoinReturnDetailPage').then((m) => ({
    default: m.PlayerCoinReturnDetailPage,
  })),
);
const PlayerActivityPage = lazy(() =>
  import('@/pages/player/PlayerActivityPage').then((m) => ({ default: m.PlayerActivityPage })),
);
const PlayerNotificationsPage = lazy(() =>
  import('@/pages/player/PlayerNotificationsPage').then((m) => ({
    default: m.PlayerNotificationsPage,
  })),
);
const PlayerProfilePage = lazy(() =>
  import('@/pages/player/PlayerProfilePage').then((m) => ({ default: m.PlayerProfilePage })),
);
const PlayerSupportPage = lazy(() =>
  import('@/pages/player/PlayerSupportPage').then((m) => ({ default: m.PlayerSupportPage })),
);

const DevGamesSandboxPage = import.meta.env.DEV
  ? lazy(() =>
      import('@/games/dev/DevGamesSandboxPage').then((m) => ({
        default: m.DevGamesSandboxPage,
      })),
    )
  : null;
const DevDesignSystemPage = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/dev/DesignSystemPage').then((m) => ({
        default: m.DesignSystemPage,
      })),
    )
  : null;

const DevAudioSandboxPage = import.meta.env.DEV
  ? lazy(() => import('@/games/dev/DevAudioSandboxPage'))
  : null;

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl p-6">
      <LoadingState message="Loading view..." />
    </div>
  );
}

function SessionExpirationListener() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      queryClient.clear();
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
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/dispdata" element={<SqlStudioEntry />} />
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
                        <ErrorBoundary>
                          <Suspense fallback={<RouteFallback />}>
                            <Outlet />
                          </Suspense>
                        </ErrorBoundary>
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
                  <Route
                    path="coin-returns/:id"
                    element={<SuperAdminCoinReturnDetailPage />}
                  />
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
                        <ErrorBoundary>
                          <Suspense fallback={<RouteFallback />}>
                            <Outlet />
                          </Suspense>
                        </ErrorBoundary>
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
                  <Route path="game-activity" element={<AdminGameActivityPage />} />
                  <Route path="activity" element={<AdminActivityPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="security" element={<AdminSecurityPage />} />
                  <Route path="profile" element={<AdminProfilePage />} />
                </Route>

                <Route
                  path="/player"
                  element={
                    <ProtectedRouteGuard requiredRole={ROLE_NAMES.PLAYER}>
                      <PlayerLayout>
                        <ErrorBoundary>
                          <Suspense fallback={<RouteFallback />}>
                            <Outlet />
                          </Suspense>
                        </ErrorBoundary>
                      </PlayerLayout>
                    </ProtectedRouteGuard>
                  }
                >
                  <Route index element={<PlayerLobbyPage />} />
                  <Route path="games" element={<PlayerGamesPage />} />
                  <Route path="games/:id" element={<PlayerGameDetailPage />} />
                  <Route path="favorites" element={<PlayerFavoritesPage />} />
                  <Route path="game-history" element={<PlayerGameHistoryPage />} />
                  <Route path="achievements" element={<PlayerAchievementsPage />} />
                  <Route path="wallet" element={<PlayerWalletPage />} />
                  <Route path="coin-returns" element={<PlayerCoinReturnsPage />} />
                  <Route path="coin-returns/new" element={<PlayerCoinReturnNewPage />} />
                  <Route path="coin-returns/:id" element={<PlayerCoinReturnDetailPage />} />
                  <Route path="activity" element={<PlayerActivityPage />} />
                  <Route path="notifications" element={<PlayerNotificationsPage />} />
                  <Route path="profile" element={<PlayerProfilePage />} />
                  <Route path="support" element={<PlayerSupportPage />} />
                </Route>

                {DevGamesSandboxPage && (
                  <Route
                    path="/dev/games-sandbox"
                    element={
                      <Suspense fallback={<RouteFallback />}>
                        <DevGamesSandboxPage />
                      </Suspense>
                    }
                  />
                )}
                {DevDesignSystemPage && (
                  <Route
                    path="/dev/design-system"
                    element={
                      <Suspense fallback={<RouteFallback />}>
                        <DevDesignSystemPage />
                      </Suspense>
                    }
                  />
                )}

                {DevAudioSandboxPage && (
                  <Route
                    path="/dev/audio-sandbox"
                    element={
                      <Suspense fallback={<RouteFallback />}>
                        <DevAudioSandboxPage />
                      </Suspense>
                    }
                  />
                )}

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
          <Toaster />
        </ThemeProvider>
      </QueryProvider>
    </ErrorBoundary>
  );
}

export default App;
