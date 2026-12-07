/**
 * Centralized Security Policy Defaults & Safe Bounds
 *
 * Security-critical controls are enforced at the platform level and CANNOT be
 * disabled or weakened below safe floors through business configuration (`SystemSettings`).
 */
export const SECURITY_BOUNDS = {
  session: {
    minExpirationSeconds: 15 * 60, // 15 minutes minimum
    maxExpirationSeconds: 24 * 60 * 60, // 24 hours maximum
    minIdleTimeoutSeconds: 5 * 60, // 5 minutes minimum
    maxIdleTimeoutSeconds: 2 * 60 * 60, // 2 hours maximum
  },
  loginAttempts: {
    minMaxFailedAttempts: 3,
    maxMaxFailedAttempts: 10,
    minLockoutDurationMinutes: 5,
    maxLockoutDurationMinutes: 120,
  },
  password: {
    minAllowedLength: 12,
    maxAllowedLength: 128,
    minTemporaryPasswordExpiryHours: 1,
    maxTemporaryPasswordExpiryHours: 72,
  },
} as const;

export const SECURITY_POLICY = {
  session: {
    expirationSeconds: 60 * 60 * 8, // 8 hours
    idleTimeoutSeconds: 60 * 30, // 30 minutes
    mfaPendingTimeoutSeconds: 60 * 10, // 10 minutes to finish MFA challenge
    cookieName: 'caseno_sid',
    csrfCookieName: 'caseno_csrf',
    cookiePath: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
  },
  loginAttempts: {
    maxFailedAttempts: 5,
    lockoutDurationMinutes: 15,
  },
  password: {
    minLength: 12,
    maxLength: 128,
    requireUppercase: true,
    requireLowercase: true,
    requireDigit: true,
    requireSymbol: true,
    temporaryPasswordExpiryHours: 24,
    argon2: {
      // OWASP-aligned Argon2id parameters compatible with serverless memory/CPU budgets
      memoryCostKiB: 19456, // 19 MiB
      timeCost: 2,
      parallelism: 1,
      hashLength: 32,
      saltLength: 16,
    },
  },
  mfa: {
    mandatoryForSuperAdminInProduction: true,
    issuer: 'CASENO',
    digits: 6,
    periodSeconds: 30,
    windowSteps: 1,
    recoveryCodeCount: 8,
    maxFailedAttempts: 5,
    lockoutDurationMinutes: 15,
  },
  requestLimits: {
    maxJsonBodyBytes: 100 * 1024, // 100 KB default API JSON limit
    rateLimitWindowSeconds: 60,
    rateLimitMaxRequests: 120,
    loginRateLimitWindowSeconds: 60,
    loginRateLimitMaxAttempts: 10,
    mfaRateLimitWindowSeconds: 60,
    mfaRateLimitMaxAttempts: 10,
    passwordChangeRateLimitWindowSeconds: 300,
    passwordChangeRateLimitMaxAttempts: 10,
    returnRequestRateLimitWindowSeconds: 60,
    returnRequestRateLimitMaxAttempts: 20,
    attachmentUploadRateLimitWindowSeconds: 60,
    attachmentUploadRateLimitMaxAttempts: 15,
  },
  attachments: {
    maxHardByteSize: 10 * 1024 * 1024, // 10 MB non-overridable ceiling
    minConfigurableByteSize: 100 * 1024, // 100 KB floor
    maxDecodedPixels: 16_000_000, // 16 MP decompression bomb protection
    maxImageWidth: 4096,
    maxImageHeight: 4096,
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
    uploadIntentTtlSeconds: 15 * 60, // 15 minutes to complete staged upload
    stagedAttachmentTtlSeconds: 60 * 60, // 1 hour unclaimed attachment expiry
    signedReadUrlTtlSeconds: 120, // 2-minute ephemeral signed access URL
  },
  cors: {
    allowCredentials: true,
    allowedMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-Id',
      'X-CSRF-Token',
    ] as const,
    maxAgeSeconds: 600,
  },
} as const;

export function clampSecurityNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

export type SecurityPolicy = typeof SECURITY_POLICY;
