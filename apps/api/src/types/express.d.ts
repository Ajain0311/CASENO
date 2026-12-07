import type { AccountStatus, PermissionKey, RoleName } from '@caseno/shared';

export interface AuthContext {
  userId: string;
  username: string;
  displayName: string;
  email: string | null;
  role: RoleName;
  status: AccountStatus;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  mfaEnrollmentRequired: boolean;
  mfaVerified: boolean;
  parentUserId: string | null;
  permissions: Set<PermissionKey>;
  sessionId: string;
  sessionExpiresAt: Date;
  csrfTokenHash: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthContext;
    }
  }
}

export {};
