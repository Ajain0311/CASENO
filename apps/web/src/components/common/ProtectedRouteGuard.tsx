import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { RoleName } from '@caseno/shared';
import { LoadingState } from '@/components/ui/states';
import { useCurrentUser } from '@/hooks/useAuth';

interface ProtectedRouteGuardProps {
  requiredRole?: RoleName;
  allowPendingMfa?: boolean;
  allowMandatoryPasswordChange?: boolean;
  children: ReactNode;
}

/**
 * Verifies database-backed session state before rendering any protected layout or screen.
 * Backend endpoints independently enforce authorization regardless of client route state.
 */
export function ProtectedRouteGuard({
  requiredRole,
  allowPendingMfa = false,
  allowMandatoryPasswordChange = false,
  children,
}: ProtectedRouteGuardProps) {
  const location = useLocation();
  const { data, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Verifying active session..." />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowPendingMfa && data.session.mfaRequired) {
    return <Navigate to="/mfa-verify" replace />;
  }

  if (!allowPendingMfa && data.session.mfaEnrollmentRequired) {
    return <Navigate to="/mfa-enroll" replace />;
  }

  if (!allowMandatoryPasswordChange && data.user.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  if (requiredRole && data.user.role !== requiredRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
