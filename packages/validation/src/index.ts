import { z } from 'zod';
import { APP_CONFIG, SECURITY_POLICY } from '@caseno/config';

export const uuidSchema = z.string().uuid('Must be a valid UUID.');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(APP_CONFIG.pagination.defaultPage),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(APP_CONFIG.pagination.maxPageSize)
    .default(APP_CONFIG.pagination.defaultPageSize),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const passwordPolicySchema = z
  .string()
  .min(
    SECURITY_POLICY.password.minLength,
    `Password must be at least ${SECURITY_POLICY.password.minLength} characters.`,
  )
  .max(
    SECURITY_POLICY.password.maxLength,
    `Password must be at most ${SECURITY_POLICY.password.maxLength} characters.`,
  )
  .refine((val) => /[A-Z]/.test(val), 'Password must contain at least one uppercase letter.')
  .refine((val) => /[a-z]/.test(val), 'Password must contain at least one lowercase letter.')
  .refine((val) => /[0-9]/.test(val), 'Password must contain at least one digit.')
  .refine(
    (val) => /[^A-Za-z0-9]/.test(val),
    'Password must contain at least one special character.',
  );

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters.')
  .max(32, 'Username must be at most 32 characters.')
  .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, digits, _, ., and -.');

export const systemSettingKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9_.]+$/, 'Setting key must use lowercase alphanumeric characters, dots, or underscores.');

export const idParamSchema = z.object({
  id: uuidSchema,
});

export const sessionIdParamSchema = z.object({
  sessionId: uuidSchema,
});

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, 'Password is required.').max(SECURITY_POLICY.password.maxLength),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required.')
      .max(SECURITY_POLICY.password.maxLength),
    newPassword: passwordPolicySchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must differ from current password.',
    path: ['newPassword'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const mfaTotpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Verification code must be a 6-digit numeric code.');

export const mfaEnrollConfirmSchema = z.object({
  code: mfaTotpCodeSchema,
});

export type MfaEnrollConfirmInput = z.infer<typeof mfaEnrollConfirmSchema>;

export const mfaVerifySchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, 'Verification code is required.')
    .max(32, 'Verification code is too long.')
    .refine(
      (val) => /^\d{6}$/.test(val) || /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(val),
      'Enter a valid 6-digit authenticator code or recovery code (XXXX-XXXX-XXXX).',
    ),
});

export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;

export const passwordResetConfirmSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token.').max(256),
  newPassword: passwordPolicySchema,
});

export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;

// =============================================================================
// Phase 3 — Super Admin Management Schemas
// =============================================================================

const optionalTrimmedEmail = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z.string().trim().email('Must be a valid email address.').max(255).nullable().optional(),
);

const optionalMobileSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, 'Enter a valid mobile number (7–20 digits).')
    .nullable()
    .optional(),
);

const optionalNotesSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z.string().trim().max(1000, 'Notes cannot exceed 1000 characters.').nullable().optional(),
);

export const createAdminSchema = z
  .object({
    username: usernameSchema,
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(120, 'Display name cannot exceed 120 characters.'),
    generateTemporaryPassword: z.boolean().default(false),
    temporaryPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
    email: optionalTrimmedEmail,
    mobileNumber: optionalMobileSchema,
    status: z.enum(['ACTIVE', 'SUSPENDED']).default('ACTIVE'),
    adminNotes: optionalNotesSchema,
  })
  .superRefine((data, ctx) => {
    if (!data.generateTemporaryPassword) {
      const parsed = passwordPolicySchema.safeParse(data.temporaryPassword ?? '');
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['temporaryPassword'],
            message: issue.message,
          });
        }
      }
      if ((data.temporaryPassword ?? '') !== (data.confirmPassword ?? '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Passwords do not match.',
        });
      }
    }
  });

export type CreateAdminInput = z.infer<typeof createAdminSchema>;

export const updateAdminProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(120, 'Display name cannot exceed 120 characters.'),
  email: optionalTrimmedEmail,
  mobileNumber: optionalMobileSchema,
  adminNotes: optionalNotesSchema,
});

export type UpdateAdminProfileInput = z.infer<typeof updateAdminProfileSchema>;

export const suspendAccountSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Provide a suspension reason (at least 3 characters).')
    .max(500, 'Suspension reason cannot exceed 500 characters.'),
});

export type SuspendAccountInput = z.infer<typeof suspendAccountSchema>;

export const resetAdminPasswordSchema = z
  .object({
    generateTemporaryPassword: z.boolean().default(false),
    temporaryPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.generateTemporaryPassword) {
      const parsed = passwordPolicySchema.safeParse(data.temporaryPassword ?? '');
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['temporaryPassword'],
            message: issue.message,
          });
        }
      }
      if ((data.temporaryPassword ?? '') !== (data.confirmPassword ?? '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Passwords do not match.',
        });
      }
    }
  });

export type ResetAdminPasswordInput = z.infer<typeof resetAdminPasswordSchema>;

export const listAdminsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED', 'PENDING']).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'username', 'displayName', 'lastLoginAt']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type ListAdminsQuery = z.infer<typeof listAdminsQuerySchema>;

export const listPlayersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  parentAdminId: uuidSchema.optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED', 'PENDING']).optional(),
  sortBy: z.enum(['createdAt', 'username', 'displayName', 'lastLoginAt']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type ListPlayersQuery = z.infer<typeof listPlayersQuerySchema>;

export const settingKeyParamSchema = z.object({
  key: systemSettingKeySchema,
});

export const updateBusinessSettingSchema = z.object({
  value: z.unknown(),
  expectedVersion: z.number().int().min(0).optional(),
  changeReason: z.string().trim().max(255).optional(),
});

export type UpdateBusinessSettingInput = z.infer<typeof updateBusinessSettingSchema>;

const difficultyEnum = z.enum([
  'casual',
  'standard',
  'challenge',
  'easy',
  'medium',
  'hard',
  'expert',
]);

/**
 * Engine key shape. Whether the key names a registered engine is enforced by the API against
 * the shared engine registry (games are added per category without editing this package).
 */
export const gameEngineKeyEnum = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Engine key must be lowercase alphanumeric with hyphens.');

export const oceanHunterFishSpeciesSchema = z
  .object({
    id: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
    name: z.string().trim().min(2).max(60),
    tier: z.enum(['small', 'medium', 'large', 'rare']),
    speed: z.number().int().min(30).max(400),
    durabilityHp: z.number().int().min(1).max(100),
    scoreValue: z.number().int().min(5).max(5000),
    spawnWeight: z.number().int().min(1).max(100),
    radius: z.number().int().min(10).max(80),
  })
  .strict();

export const oceanHunterConfigSchema = z
  .object({
    gameMode: z.enum(['FREE_PRACTICE', 'COMPETITIVE']).optional(),
    entryFeeOptions: z.array(z.number().int().positive().max(10000)).length(4).optional(),
    defaultEntryFee: z.number().int().positive().max(10000).optional(),
    targetScoreByFee: z.array(z.number().int().min(100).max(100000)).length(4).optional(),
    winMultiplier: z.literal(2).optional(),
    maxPayoutPerSession: z.number().int().positive().max(100000).optional(),
    dailyNetWinCap: z.number().int().min(100).max(500000).optional(),
    dailyEntryLimit: z.number().int().min(1).max(200).optional(),
    sessionCooldown: z.number().int().min(0).max(300).optional(),
    freePracticeAllowance: z.number().int().min(0).max(100000).optional(),
    practiceCreditsPerSession: z.number().int().min(100).max(50000).optional(),
    walletSettlementEnabled: z.boolean().optional(),
    sessionDurationSeconds: z.number().int().min(30).max(900).optional(),
    maxShotsPerMinute: z.number().int().min(30).max(600).optional(),
    cooldownSeconds: z.number().int().min(0).max(120).optional(),
    cannonPower: z.number().int().min(1).max(5).optional(),
    projectileSpeed: z.number().int().min(250).max(1400).optional(),
    fireRateMs: z.number().int().min(100).max(1000).optional(),
    projectileCost: z.number().int().min(1).max(100).optional(),
    multiShotEnabled: z.boolean().optional(),
    autoAimAssistEnabled: z.boolean().optional(),
    bossEnabled: z.boolean().optional(),
    bossSpawnIntervalSeconds: z.number().int().min(20).max(300).optional(),
    bossName: z.string().trim().min(2).max(60).optional(),
    bossHp: z.number().int().min(10).max(500).optional(),
    bossSpeed: z.number().int().min(20).max(220).optional(),
    bossScoreValue: z.number().int().min(200).max(25000).optional(),
    levelDurationSeconds: z.number().int().min(15).max(300).optional(),
    maxLevels: z.number().int().min(1).max(20).optional(),
    difficultySpeedMultiplier: z.number().min(0.5).max(2.5).optional(),
    maxProgressionSteps: z.number().int().min(0).max(20).optional(),
    progressionSpeedStep: z.number().min(0).max(0.5).optional(),
    comboMultiplierCap: z.number().int().min(1).max(10).optional(),
    comboWindowMs: z.number().int().min(800).max(5000).optional(),
    hitRadiusBonus: z.number().int().min(0).max(20).optional(),
    levelSpeedStep: z.number().min(0).max(0.5).optional(),
    frenzyFinalSeconds: z.number().int().min(0).max(60).optional(),
    powerCooldownStep: z.number().min(0).max(1).optional(),
    octopusEnabled: z.boolean().optional(),
    octopusSpawnIntervalSeconds: z.number().int().min(6).max(120).optional(),
    octopusHp: z.number().int().min(2).max(40).optional(),
    octopusScoreValue: z.number().int().min(50).max(5000).optional(),
    jellyfishEnabled: z.boolean().optional(),
    jellyfishSpawnIntervalSeconds: z.number().int().min(3).max(120).optional(),
    jellyfishPenalty: z.number().int().min(0).max(2000).optional(),
    jellyfishJamMs: z.number().int().min(0).max(5000).optional(),
    inkEnabled: z.boolean().optional(),
    inkDurationMs: z.number().int().min(500).max(8000).optional(),
    inkRadius: z.number().int().min(30).max(200).optional(),
    graphicsQuality: z.enum(['low', 'medium', 'high']).optional(),
    particlesEnabled: z.boolean().optional(),
    screenShakeEnabled: z.boolean().optional(),
    soundEffectsEnabled: z.boolean().optional(),
    backgroundMusicEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
    fishSpecies: z.array(oceanHunterFishSpeciesSchema).min(1).max(12).optional(),
  })
  .strict()
  .superRefine((cfg, ctx) => {
    const opts = cfg.entryFeeOptions ?? [10, 20, 50, 100];
    if (cfg.entryFeeOptions) {
      for (let i = 0; i < 3; i += 1) {
        if (cfg.entryFeeOptions[i]! >= cfg.entryFeeOptions[i + 1]!) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['entryFeeOptions'],
            message: 'entryFeeOptions must contain 4 unique positive integers in strictly ascending order.',
          });
          break;
        }
      }
    }
    if (cfg.defaultEntryFee !== undefined && !opts.includes(cfg.defaultEntryFee)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['defaultEntryFee'],
        message: 'defaultEntryFee must be one of the 4 entryFeeOptions.',
      });
    }
    if (cfg.targetScoreByFee) {
      for (let i = 0; i < 3; i += 1) {
        if (cfg.targetScoreByFee[i]! > cfg.targetScoreByFee[i + 1]!) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['targetScoreByFee'],
            message: 'targetScoreByFee must contain 4 non-decreasing integers (one per entryFeeOptions tier).',
          });
          break;
        }
      }
    }
    const maxFee = Math.max(...opts);
    const mult = cfg.winMultiplier ?? 2;
    if (cfg.maxPayoutPerSession !== undefined && cfg.maxPayoutPerSession < maxFee * mult) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPayoutPerSession'],
        message: `maxPayoutPerSession must be at least ${maxFee * mult} (max entry fee * ${mult}).`,
      });
    }
  });

const legacySafeGameConfigSchema = z
  .object({
    minRoundCoins: z.number().int().min(0).max(1_000_000).optional(),
    maxRoundCoins: z.number().int().min(0).max(1_000_000).optional(),
    roundDurationSeconds: z.number().int().min(5).max(3600).optional(),
    demoPreviewText: z.string().trim().max(300).optional(),
  })
  .strict();

const competitiveConfigShape = {
  gameMode: z.enum(['FREE_PRACTICE', 'COMPETITIVE']).optional(),
  entryFeeOptions: z.array(z.number().int().positive().max(10000)).length(4).optional(),
  defaultEntryFee: z.number().int().positive().max(10000).optional(),
  targetScoreByFee: z.array(z.number().int().min(100).max(100000)).length(4).optional(),
  winMultiplier: z.literal(2).optional(),
  maxPayoutPerSession: z.number().int().positive().max(100000).optional(),
  dailyNetWinCap: z.number().int().min(100).max(500000).optional(),
  dailyEntryLimit: z.number().int().min(1).max(200).optional(),
  sessionCooldown: z.number().int().min(0).max(300).optional(),
  walletSettlementEnabled: z.boolean().optional(),
};

function refineCompetitive(
  cfg: {
    entryFeeOptions?: number[];
    winMultiplier?: number;
    maxPayoutPerSession?: number;
  },
  ctx: z.RefinementCtx,
): void {
  const opts = cfg.entryFeeOptions ?? [10, 20, 50, 100];
  if (cfg.entryFeeOptions) {
    for (let i = 0; i < 3; i += 1) {
      if (cfg.entryFeeOptions[i]! >= cfg.entryFeeOptions[i + 1]!) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['entryFeeOptions'],
          message: 'entryFeeOptions must be strictly ascending.',
        });
        break;
      }
    }
  }
  const minPayout = Math.max(...opts) * (cfg.winMultiplier ?? 2);
  if (cfg.maxPayoutPerSession !== undefined && cfg.maxPayoutPerSession < minPayout) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['maxPayoutPerSession'],
      message: `maxPayoutPerSession must be at least ${minPayout} (max entry fee * multiplier).`,
    });
  }
}

export const novaRaidConfigSchema = z
  .object({
    ...competitiveConfigShape,
    sessionDurationSeconds: z.number().int().min(30).max(600).optional(),
    fireRateMs: z.number().int().min(100).max(600).optional(),
    bulletSpeed: z.number().int().min(300).max(1400).optional(),
    shipSpeed: z.number().int().min(150).max(900).optional(),
    startLives: z.number().int().min(1).max(6).optional(),
    startBombs: z.number().int().min(0).max(5).optional(),
    maxBombs: z.number().int().min(0).max(6).optional(),
    waveSeconds: z.number().int().min(10).max(120).optional(),
    maxWaves: z.number().int().min(1).max(12).optional(),
    waveSpeedStep: z.number().min(0).max(0.4).optional(),
    spawnBaseMs: z.number().int().min(400).max(3000).optional(),
    spawnMinMs: z.number().int().min(200).max(2000).optional(),
    enemyBulletSpeed: z.number().int().min(100).max(600).optional(),
    asteroidsEnabled: z.boolean().optional(),
    powerUpsEnabled: z.boolean().optional(),
    powerUpDropPct: z.number().int().min(0).max(60).optional(),
    shieldSeconds: z.number().int().min(1).max(30).optional(),
    invulnMs: z.number().int().min(300).max(5000).optional(),
    bossEnabled: z.boolean().optional(),
    bossIntervalSeconds: z.number().int().min(20).max(300).optional(),
    bossHp: z.number().int().min(20).max(400).optional(),
    bossScoreValue: z.number().int().min(200).max(20000).optional(),
    comboWindowMs: z.number().int().min(600).max(5000).optional(),
    comboCap: z.number().int().min(1).max(8).optional(),
    lifeBonusScore: z.number().int().min(0).max(5000).optional(),
    difficultySpeedMultiplier: z.number().min(0.5).max(2.5).optional(),
    soundEffectsEnabled: z.boolean().optional(),
    particlesEnabled: z.boolean().optional(),
    screenShakeEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
  })
  .strict()
  .superRefine(refineCompetitive);

export const discDuelConfigSchema = z
  .object({
    ...competitiveConfigShape,
    sessionDurationSeconds: z.number().int().min(60).max(1800).optional(),
    aiDepth: z.number().int().min(1).max(5).optional(),
    showLegalMoves: z.boolean().optional(),
    soundEffectsEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
  })
  .strict()
  .superRefine(refineCompetitive);

export const fruitCatchConfigSchema = z
  .object({
    ...competitiveConfigShape,
    sessionDurationSeconds: z.number().int().min(30).max(300).optional(),
    basketWidth: z.number().int().min(50).max(200).optional(),
    basketSpeed: z.number().int().min(200).max(1200).optional(),
    startLives: z.number().int().min(1).max(6).optional(),
    missesPerLife: z.number().int().min(1).max(20).optional(),
    baseFallSpeed: z.number().int().min(80).max(600).optional(),
    waveSeconds: z.number().int().min(5).max(60).optional(),
    waveSpeedStep: z.number().min(0).max(0.5).optional(),
    spawnBaseMs: z.number().int().min(300).max(2500).optional(),
    spawnMinMs: z.number().int().min(150).max(2000).optional(),
    spawnStepMs: z.number().int().min(0).max(300).optional(),
    bombBasePct: z.number().int().min(0).max(40).optional(),
    bombMaxPct: z.number().int().min(0).max(60).optional(),
    goldenPct: z.number().int().min(0).max(30).optional(),
    comboEvery: z.number().int().min(1).max(20).optional(),
    comboCap: z.number().int().min(1).max(8).optional(),
    lifeBonusScore: z.number().int().min(0).max(3000).optional(),
    soundEffectsEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
  })
  .strict()
  .superRefine(refineCompetitive);

export const brickBlitzConfigSchema = z
  .object({
    ...competitiveConfigShape,
    sessionDurationSeconds: z.number().int().min(30).max(600).optional(),
    paddleWidth: z.number().int().min(40).max(200).optional(),
    paddleSpeed: z.number().int().min(200).max(1400).optional(),
    startLives: z.number().int().min(1).max(6).optional(),
    ballRadius: z.number().int().min(4).max(14).optional(),
    ballSpeed: z.number().int().min(200).max(600).optional(),
    ballSpeedStep: z.number().int().min(0).max(120).optional(),
    ballSpeedMax: z.number().int().min(200).max(700).optional(),
    maxLevels: z.number().int().min(1).max(12).optional(),
    brickFillPct: z.number().int().min(40).max(100).optional(),
    tougherBrickPct: z.number().int().min(0).max(80).optional(),
    comboCap: z.number().int().min(1).max(8).optional(),
    levelBonusScore: z.number().int().min(0).max(5000).optional(),
    lifeBonusScore: z.number().int().min(0).max(3000).optional(),
    soundEffectsEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
  })
  .strict()
  .superRefine(refineCompetitive);

/** Structural copy of the shared tick-game parameter declaration (no package cycle). */
export type TickParamShape =
  | { kind: 'int'; min: number; max: number }
  | { kind: 'num'; min: number; max: number }
  | { kind: 'bool' };

/** Strict config schema for a tick-framework game, generated from its declared parameters. */
export function buildTickConfigSchema(spec: {
  session: { min: number; max: number };
  params: Record<string, TickParamShape>;
}): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    ...competitiveConfigShape,
    sessionDurationSeconds: z.number().int().min(spec.session.min).max(spec.session.max).optional(),
    soundEffectsEnabled: z.boolean().optional(),
    masterVolume: z.number().min(0).max(1).optional(),
  };
  for (const [key, p] of Object.entries(spec.params)) {
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,63}$/.test(key) || key in shape) continue;
    shape[key] =
      p.kind === 'bool'
        ? z.boolean().optional()
        : p.kind === 'int'
          ? z.number().int().min(p.min).max(p.max).optional()
          : z.number().min(p.min).max(p.max).optional();
  }
  return z.object(shape).strict().superRefine(refineCompetitive);
}

export const perGameConfigSchemas: Record<string, z.ZodTypeAny> = {
  'fruit-catch': fruitCatchConfigSchema,
  'brick-blitz': brickBlitzConfigSchema,
  'ocean-hunter': oceanHunterConfigSchema,
  'nova-raid': novaRaidConfigSchema,
  'disc-duel': discDuelConfigSchema,
};

export const createGameCatalogSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens.'),
  engineKey: gameEngineKeyEnum.nullable().optional(),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(1000).nullable().optional(),
  instructions: z.string().trim().max(3000).nullable().optional(),
  accessibilityInfo: z.string().trim().max(500).nullable().optional(),
  thumbnailRef: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.number().int().min(0).max(10000).default(0),
  isEnabled: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isPlayable: z.boolean().default(false),
  achievementsEnabled: z.boolean().default(true),
  maintenanceMode: z.boolean().default(false),
  supportedDifficulties: z.array(difficultyEnum).min(1).max(4).default(['standard']),
  gameConfig: z.union([
    oceanHunterConfigSchema,
    legacySafeGameConfigSchema,
  ]).default({}),
});

export type CreateGameCatalogInput = z.infer<typeof createGameCatalogSchema>;

export const updateGameCatalogSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  engineKey: gameEngineKeyEnum.nullable().optional(),
  category: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  instructions: z.string().trim().max(3000).nullable().optional(),
  accessibilityInfo: z.string().trim().max(500).nullable().optional(),
  thumbnailRef: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.number().int().min(0).max(10000).optional(),
  isFeatured: z.boolean().optional(),
  isPlayable: z.boolean().optional(),
  achievementsEnabled: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  supportedDifficulties: z.array(difficultyEnum).min(1).max(4).optional(),
  gameConfig: z.record(z.string().min(1).max(64), z.unknown()).optional(),
});

export type UpdateGameCatalogInput = z.infer<typeof updateGameCatalogSchema>;

export const reorderGamesSchema = z.object({
  orderedIds: z.array(uuidSchema).min(1).max(200),
});

export type ReorderGamesInput = z.infer<typeof reorderGamesSchema>;

export const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  actorUserId: uuidSchema.optional(),
  action: z.string().trim().max(100).optional(),
  targetType: z.string().trim().max(100).optional(),
  targetId: z.string().trim().max(128).optional(),
  requestId: z.string().trim().max(128).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;

// =============================================================================
// Phase 4 — Admin Panel & Player Management Schemas (.strict() rejects extra fields)
// =============================================================================

export const createPlayerSchema = z
  .object({
    username: usernameSchema,
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(120, 'Display name cannot exceed 120 characters.'),
    generateTemporaryPassword: z.boolean().default(false),
    temporaryPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
    email: optionalTrimmedEmail,
    mobileNumber: optionalMobileSchema,
    status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING']).optional(),
    adminNotes: optionalNotesSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.generateTemporaryPassword) {
      const parsed = passwordPolicySchema.safeParse(data.temporaryPassword ?? '');
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['temporaryPassword'],
            message: issue.message,
          });
        }
      }
      if ((data.temporaryPassword ?? '') !== (data.confirmPassword ?? '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Passwords do not match.',
        });
      }
    }
  });

export type CreatePlayerInput = z.infer<typeof createPlayerSchema>;

export const updatePlayerProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(120, 'Display name cannot exceed 120 characters.'),
    email: optionalTrimmedEmail,
    mobileNumber: optionalMobileSchema,
    adminNotes: optionalNotesSchema,
  })
  .strict();

export type UpdatePlayerProfileInput = z.infer<typeof updatePlayerProfileSchema>;

export const resetPlayerPasswordSchema = z
  .object({
    generateTemporaryPassword: z.boolean().default(false),
    temporaryPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.generateTemporaryPassword) {
      const parsed = passwordPolicySchema.safeParse(data.temporaryPassword ?? '');
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['temporaryPassword'],
            message: issue.message,
          });
        }
      }
      if ((data.temporaryPassword ?? '') !== (data.confirmPassword ?? '')) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: 'Passwords do not match.',
        });
      }
    }
  });

export type ResetPlayerPasswordInput = z.infer<typeof resetPlayerPasswordSchema>;

export const updateOwnAdminProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(120, 'Display name cannot exceed 120 characters.'),
    email: optionalTrimmedEmail,
    mobileNumber: optionalMobileSchema,
  })
  .strict();

export type UpdateOwnAdminProfileInput = z.infer<typeof updateOwnAdminProfileSchema>;

export const listAdminPlayersQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED', 'PENDING']).optional(),
  effectiveStatus: z
    .enum(['ACTIVE', 'SUSPENDED', 'SUSPENDED_BY_ADMIN', 'DISABLED', 'PENDING'])
    .optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'username', 'displayName', 'lastLoginAt']).default('createdAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type ListAdminPlayersQuery = z.infer<typeof listAdminPlayersQuerySchema>;

export const listAdminActivityQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().max(100).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

export type ListAdminActivityQuery = z.infer<typeof listAdminActivityQuerySchema>;

// =============================================================================
// Phase 5 — Virtual Coin Ledger & Accounting Schemas
// =============================================================================

export const MAX_SAFE_COIN_BIGINT = 9_000_000_000_000_000_000n;

/**
 * Strictly validates positive integer amounts serialized as decimal strings.
 * Rejects negative, zero, fractional, scientific notation, whitespace, and 64-bit overflows.
 */
export const positiveBigIntStringSchema = z
  .string()
  .refine(
    (val) => /^[1-9][0-9]{0,18}$/.test(val),
    'Amount must be a positive whole integer without decimals, signs, or whitespace.',
  )
  .refine((val) => {
    try {
      const parsed = BigInt(val);
      return parsed > 0n && parsed <= MAX_SAFE_COIN_BIGINT;
    } catch {
      return false;
    }
  }, 'Amount exceeds safe 64-bit integer accounting bounds.');

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'Idempotency key must be at least 8 characters.')
  .max(128, 'Idempotency key cannot exceed 128 characters.')
  .regex(
    /^[a-zA-Z0-9_.:-]+$/,
    'Idempotency key may only contain alphanumeric characters, _, ., :, and -.',
  );

export const issueCoinsSchema = z
  .object({
    amount: positiveBigIntStringSchema,
    reason: z
      .string()
      .trim()
      .min(5, 'Documented reason must be at least 5 characters.')
      .max(500, 'Reason cannot exceed 500 characters.'),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type IssueCoinsInput = z.infer<typeof issueCoinsSchema>;

export const allocateCoinsSchema = z
  .object({
    recipientUserId: uuidSchema,
    amount: positiveBigIntStringSchema,
    remarks: z
      .string()
      .trim()
      .max(500, 'Remarks cannot exceed 500 characters.')
      .optional(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type AllocateCoinsInput = z.infer<typeof allocateCoinsSchema>;

export const compensatingAdjustmentSchema = z
  .object({
    originalTransactionId: uuidSchema,
    direction: z.literal('REVERSE_FULL'),
    reason: z
      .string()
      .trim()
      .min(5, 'Documented reason must be at least 5 characters.')
      .max(500, 'Reason cannot exceed 500 characters.'),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type CompensatingAdjustmentInput = z.infer<typeof compensatingAdjustmentSchema>;

export const listCoinWalletsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  accountType: z.enum(['TREASURY', 'ISSUANCE_CONTRA', 'ADMIN', 'PLAYER']).optional(),
});

export type ListCoinWalletsQuery = z.infer<typeof listCoinWalletsQuerySchema>;

export const listCoinTransactionsQuerySchema = paginationQuerySchema.extend({
  referenceCode: z.string().trim().max(64).optional(),
  transactionType: z
    .enum([
      'TREASURY_ISSUANCE',
      'SUPER_ADMIN_ALLOCATION',
      'ADMIN_ALLOCATION',
      'COIN_RETURN',
      'COMPENSATING_ADJUSTMENT',
    ])
    .optional(),
  accountUserId: uuidSchema.optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

export type ListCoinTransactionsQuery = z.infer<typeof listCoinTransactionsQuerySchema>;

export const listCoinReconciliationRunsQuerySchema = paginationQuerySchema;

// =============================================================================
// Phase 6 — Virtual Coin Return Requests, Private Attachments & Notifications
// =============================================================================

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const RETURN_REQUEST_STATUS_VALUES = [
  'PENDING',
  'APPROVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
] as const;

export const uploadIntentSchema = z
  .object({
    mimeType: z.enum(ALLOWED_ATTACHMENT_MIME_TYPES, {
      errorMap: () => ({
        message: 'Only JPEG, PNG, and WebP images are supported.',
      }),
    }),
    byteSize: z.coerce
      .number()
      .int()
      .min(1, 'Attachment cannot be empty.')
      .max(10 * 1024 * 1024, 'Attachment exceeds the 10 MB hard security ceiling.'),
    originalFilename: z
      .string()
      .trim()
      .min(1, 'Filename is required.')
      .max(120, 'Filename cannot exceed 120 characters.')
      .refine(
        (name) => !/[\\/]/.test(name) && !name.includes('..') && !name.includes('\0'),
        'Filename contains disallowed path characters.',
      ),
    sha256Checksum: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{64}$/, 'Checksum must be a valid 64-character SHA-256 hex digest.'),
    width: z.coerce.number().int().min(1).max(4096).optional(),
    height: z.coerce.number().int().min(1).max(4096).optional(),
  })
  .strict();

export type UploadIntentInput = z.infer<typeof uploadIntentSchema>;

export const completeUploadSchema = z
  .object({
    uploadSessionId: uuidSchema,
  })
  .strict();

export type CompleteUploadInput = z.infer<typeof completeUploadSchema>;

export const createCoinReturnSchema = z
  .object({
    amount: positiveBigIntStringSchema,
    remarks: z
      .string()
      .trim()
      .max(500, 'Remarks cannot exceed 500 characters.')
      .optional(),
    attachmentId: uuidSchema.optional(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type CreateCoinReturnInput = z.infer<typeof createCoinReturnSchema>;

export const cancelCoinReturnSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(500, 'Cancellation reason cannot exceed 500 characters.')
      .optional(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type CancelCoinReturnInput = z.infer<typeof cancelCoinReturnSchema>;

export const approveCoinReturnSchema = z
  .object({
    remarks: z
      .string()
      .trim()
      .max(500, 'Approval note cannot exceed 500 characters.')
      .optional(),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type ApproveCoinReturnInput = z.infer<typeof approveCoinReturnSchema>;

export const rejectCoinReturnSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, 'Rejection reason must be at least 3 characters.')
      .max(500, 'Rejection reason cannot exceed 500 characters.'),
    idempotencyKey: idempotencyKeySchema,
  })
  .strict();

export type RejectCoinReturnInput = z.infer<typeof rejectCoinReturnSchema>;

export const listCoinReturnsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  status: z.enum(RETURN_REQUEST_STATUS_VALUES).optional(),
  adminUserId: uuidSchema.optional(),
  playerUserId: uuidSchema.optional(),
  transactionRef: z.string().trim().max(64).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

export type ListCoinReturnsQuery = z.infer<typeof listCoinReturnsQuerySchema>;

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean().optional()),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

// =============================================================================
// Phase 7 — Player Website, Game Lobby, Categories, Favorites & Preferences
// =============================================================================

export const gameIdOrSlugParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9-]+$/i, 'Invalid game identifier or slug.'),
});

export const gameIdParamSchema = z.object({
  gameId: uuidSchema,
});

export const listPlayerGamesQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  difficulty: difficultyEnum.optional(),
  availability: z.enum(['all', 'playable', 'coming_soon', 'maintenance']).default('all'),
  featuredOnly: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean().optional()),
  sortBy: z.enum(['displayOrder', 'name', 'newest']).default('displayOrder'),
});

export type ListPlayerGamesQuery = z.infer<typeof listPlayerGamesQuerySchema>;

export const updateOwnPlayerProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters.')
      .max(120, 'Display name cannot exceed 120 characters.')
      .optional(),
    email: optionalTrimmedEmail,
    mobileNumber: optionalMobileSchema,
    themePreference: z.enum(['light', 'dark', 'system']).optional(),
    language: z.enum(['en']).optional(),
    reducedMotion: z.boolean().optional(),
  })
  .strict();

export type UpdateOwnPlayerProfileInput = z.infer<typeof updateOwnPlayerProfileSchema>;

export const listPlayerActivityQuerySchema = paginationQuerySchema.extend({
  kind: z.enum(['SECURITY', 'WALLET_TRANSACTION', 'COIN_RETURN', 'NOTIFICATION']).optional(),
});

export type ListPlayerActivityQuery = z.infer<typeof listPlayerActivityQuerySchema>;

export const createGameCategorySchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens.'),
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).nullable().optional(),
    iconKey: z.string().trim().max(40).nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).default(0),
    isEnabled: z.boolean().default(true),
  })
  .strict();

export type CreateGameCategoryInput = z.infer<typeof createGameCategorySchema>;

export const updateGameCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(300).nullable().optional(),
    iconKey: z.string().trim().max(40).nullable().optional(),
    displayOrder: z.number().int().min(0).max(1000).optional(),
    isEnabled: z.boolean().optional(),
  })
  .strict();

export type UpdateGameCategoryInput = z.infer<typeof updateGameCategorySchema>;

export const reorderGameCategoriesSchema = z
  .object({
    orderedIds: z.array(uuidSchema).min(1).max(100),
  })
  .strict();

export type ReorderGameCategoriesInput = z.infer<typeof reorderGameCategoriesSchema>;

export const createAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    body: z.string().trim().min(5).max(1000),
    severity: z.enum(['INFO', 'NOTICE', 'MAINTENANCE']).default('INFO'),
    isActive: z.boolean().default(true),
    startsAt: z.string().datetime().nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;

export const updateAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    body: z.string().trim().min(5).max(1000).optional(),
    severity: z.enum(['INFO', 'NOTICE', 'MAINTENANCE']).optional(),
    isActive: z.boolean().optional(),
    startsAt: z.string().datetime().nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
  })
  .strict();

export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;

// =============================================================================
// Phase 8 — Reusable Gaming Engine Sessions, Results, History & Configurations
// =============================================================================

export const startGameSessionSchema = z
  .object({
    difficulty: difficultyEnum.optional(),
    entryFeeOptionIndex: z.number().int().min(0).max(3).optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(8, 'Idempotency key must be at least 8 characters.')
      .max(128, 'Idempotency key cannot exceed 128 characters.'),
  })
  .strict();

export type StartGameSessionInput = z.infer<typeof startGameSessionSchema>;

export const gameSessionIdParamSchema = z.object({
  id: uuidSchema,
});

export const gameSessionStateActionSchema = z
  .object({
    reason: z.string().trim().max(250).optional(),
  })
  .strict();

export const solitaireMoveActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('DRAW_STOCK') }).strict(),
  z
    .object({
      type: z.literal('WASTE_TO_FOUNDATION'),
      suit: z.enum(['spades', 'hearts', 'diamonds', 'clubs']),
    })
    .strict(),
  z
    .object({
      type: z.literal('WASTE_TO_TABLEAU'),
      column: z.number().int().min(0).max(6),
    })
    .strict(),
  z
    .object({
      type: z.literal('TABLEAU_TO_FOUNDATION'),
      column: z.number().int().min(0).max(6),
      suit: z.enum(['spades', 'hearts', 'diamonds', 'clubs']),
    })
    .strict(),
  z
    .object({
      type: z.literal('TABLEAU_TO_TABLEAU'),
      fromColumn: z.number().int().min(0).max(6),
      cardIndex: z.number().int().min(0).max(52),
      toColumn: z.number().int().min(0).max(6),
    })
    .strict(),
  z
    .object({
      type: z.literal('FOUNDATION_TO_TABLEAU'),
      suit: z.enum(['spades', 'hearts', 'diamonds', 'clubs']),
      toColumn: z.number().int().min(0).max(6),
    })
    .strict(),
]);

export const oceanHunterShotInputSchema = z
  .object({
    tMs: z.number().int().min(0).max(960_000),
    angle: z.number().min(-Math.PI).max(0),
    power: z.number().int().min(1).max(5).optional(),
    multiShot: z.boolean().optional(),
  })
  .strict();

export const completeOceanHunterPayloadSchema = z
  .object({
    reportedScore: z.number().int().min(0).max(5_000_000),
    durationSeconds: z.number().int().min(0).max(28_800),
    shots: z.array(oceanHunterShotInputSchema).max(10_000),
    clientOutcome: z.enum(['WIN', 'LOSS', 'COMPLETED']).optional(),
  })
  .strict();

export const completeNovaRaidPayloadSchema = z
  .object({
    reportedScore: z.number().int().min(0).max(5_000_000),
    durationSeconds: z.number().int().min(0).max(28_800),
    elapsedMs: z.number().int().min(0).max(960_000),
    moves: z
      .array(
        z
          .object({
            tMs: z.number().int().min(0).max(960_000),
            y: z.number().min(0).max(560),
          })
          .strict(),
      )
      .max(50_000),
    bombs: z.array(z.number().int().min(0).max(960_000)).max(40),
    clientOutcome: z.enum(['WIN', 'LOSS', 'COMPLETED']).optional(),
  })
  .strict();

export const completeDiscDuelPayloadSchema = z
  .object({
    reportedScore: z.number().int().min(0).max(100_000),
    durationSeconds: z.number().int().min(0).max(28_800),
    moves: z
      .array(
        z
          .object({
            tMs: z.number().int().min(0).max(2_000_000),
            cell: z.number().int().min(0).max(63),
          })
          .strict(),
      )
      .max(40),
    clientOutcome: z.enum(['WIN', 'LOSS', 'COMPLETED']).optional(),
  })
  .strict();

export const completePaddlePayloadSchema = z
  .object({
    reportedScore: z.number().int().min(0).max(5_000_000),
    durationSeconds: z.number().int().min(0).max(28_800),
    elapsedMs: z.number().int().min(0).max(700_000),
    moves: z
      .array(
        z
          .object({
            tMs: z.number().int().min(0).max(700_000),
            x: z.number().min(0).max(480),
          })
          .strict(),
      )
      .max(40_000),
    clientOutcome: z.enum(['WIN', 'LOSS', 'COMPLETED']).optional(),
  })
  .strict();

/** Generic completion payload for every tick-framework game: integer input log only. */
export const completeTickPayloadSchema = z
  .object({
    reportedScore: z.number().int().min(0).max(5_000_000),
    durationSeconds: z.number().int().min(0).max(28_800),
    elapsedMs: z.number().int().min(0).max(1_800_000),
    inputs: z
      .array(
        z
          .object({
            tMs: z.number().int().min(0).max(1_800_000),
            a: z.number().int().min(0).max(255),
            x: z.number().int().min(0).max(4095).optional(),
            y: z.number().int().min(0).max(4095).optional(),
          })
          .strict(),
      )
      // Bounded by the 100 KB API body limit; games must log input changes only.
      .max(4_000),
    clientOutcome: z.enum(['WIN', 'LOSS', 'COMPLETED']).optional(),
  })
  .strict();

export const perGameCompletionSchemas: Record<string, z.ZodTypeAny> = {
  'fruit-catch': completePaddlePayloadSchema,
  'brick-blitz': completePaddlePayloadSchema,
  'ocean-hunter': completeOceanHunterPayloadSchema,
  'nova-raid': completeNovaRaidPayloadSchema,
  'disc-duel': completeDiscDuelPayloadSchema,
};

export const completeGameSessionSchema = z
  .object({
    configVersion: z.number().int().min(1).max(1_000_000),
    engineVersion: z.string().trim().min(1).max(32),
    payload: z.record(z.string().min(1).max(64), z.unknown()),
  })
  .strict();

export type CompleteGameSessionInput = z.infer<typeof completeGameSessionSchema>;

export const listPlayerGameHistoryQuerySchema = paginationQuerySchema.extend({
  gameId: uuidSchema.optional(),
  status: z
    .enum(['CREATED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED', 'EXPIRED', 'INVALIDATED'])
    .optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
});

export type ListPlayerGameHistoryQuery = z.infer<typeof listPlayerGameHistoryQuerySchema>;

export const updateGameConfigurationSchema = z
  .object({
    isPlayable: z.boolean().optional(),
    isEnabled: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    maintenanceMode: z.boolean().optional(),
    achievementsEnabled: z.boolean().optional(),
    displayOrder: z.number().int().min(0).max(10000).optional(),
    maxSessionDurationMinutes: z.number().int().min(1).max(240).optional(),
    supportedDifficulties: z.array(difficultyEnum).min(1).max(4).optional(),
    gameConfig: z.record(z.string().min(1).max(64), z.unknown()).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    instructions: z.string().trim().max(3000).nullable().optional(),
    accessibilityInfo: z.string().trim().max(500).nullable().optional(),
    thumbnailRef: z.string().trim().max(500).nullable().optional(),
    changeReason: z.string().trim().min(3).max(255).optional(),
  })
  .strict();

export type UpdateGameConfigurationInput = z.infer<typeof updateGameConfigurationSchema>;

export { z };
