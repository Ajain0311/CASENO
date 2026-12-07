import type { Prisma } from '@prisma/client';
import { SECURITY_POLICY } from '@caseno/config';
import type {
  AdminDetailDto,
  AdminSummaryDto,
  CreateAdminResultDto,
  PaginationMeta,
  ResetAdminPasswordResultDto,
} from '@caseno/shared';
import type {
  CreateAdminInput,
  ListAdminsQuery,
  ResetAdminPasswordInput,
  UpdateAdminProfileInput,
} from '@caseno/validation';
import { hashPassword } from '../../security/password.js';
import type { AuthContext } from '../../types/express.js';
import { ConflictAppError, NotFoundAppError } from '../../utils/errors.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  requireDatabase,
  validateHierarchyAssignment,
} from '../hierarchy/hierarchy.service.js';
import { ensureUserWallet } from '../coins/coin-wallet.service.js';
import {
  computeEffectivePlayerStatus,
  generateSecureTemporaryPassword,
  toAuditLogItemDto,
  type RequestActorMeta,
} from './super-admin.utils.js';

export async function listAdmins(
  query: ListAdminsQuery,
): Promise<{ items: AdminSummaryDto[]; pagination: PaginationMeta }> {
  const prisma = requireDatabase();

  const where: Prisma.UserWhereInput = {
    role: { name: 'ADMIN' },
  };

  if (query.status) {
    where.status = query.status;
  }

  if (query.dateFrom || query.dateTo) {
    where.createdAt = {
      ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
      ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
    };
  }

  if (query.search) {
    where.OR = [
      { username: { contains: query.search, mode: 'insensitive' } },
      { displayName: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
      { mobileNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.UserOrderByWithRelationInput = {
    [query.sortBy]: query.sortDir,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        mobileNumber: true,
        status: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: { childLinks: true },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / query.pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      email: row.email,
      mobileNumber: row.mobileNumber,
      status: row.status,
      mustChangePassword: row.mustChangePassword,
      playerCount: row._count.childLinks,
      lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function createAdminAccount(
  actor: AuthContext,
  input: CreateAdminInput,
  meta: RequestActorMeta,
): Promise<CreateAdminResultDto> {
  const prisma = requireDatabase();
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;

  const plainTemporaryPassword = input.generateTemporaryPassword
    ? generateSecureTemporaryPassword(16)
    : (input.temporaryPassword ?? '');

  const passwordHash = await hashPassword(plainTemporaryPassword);
  const temporaryPasswordExpiresAt = new Date(
    Date.now() + SECURITY_POLICY.password.temporaryPasswordExpiryHours * 3600 * 1000,
  );

  const created = await prisma.$transaction(async (tx) => {
    const existingUsername = await tx.user.findUnique({
      where: { username: normalizedUsername },
      select: { id: true },
    });
    if (existingUsername) {
      throw new ConflictAppError('Username is already in use.', 'USERNAME_TAKEN');
    }

    if (normalizedEmail) {
      const existingEmail = await tx.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existingEmail) {
        throw new ConflictAppError('Email address is already in use.', 'EMAIL_TAKEN');
      }
    }

    const adminRole = await tx.role.findUniqueOrThrow({
      where: { name: 'ADMIN' },
    });

    const hierarchy = await validateHierarchyAssignment(tx, {
      actorRole: actor.role,
      actorUserId: actor.userId,
      targetChildRole: 'ADMIN',
    });

    const user = await tx.user.create({
      data: {
        username: normalizedUsername,
        displayName: input.displayName.trim(),
        email: normalizedEmail,
        mobileNumber: input.mobileNumber ?? null,
        adminNotes: input.adminNotes ?? null,
        passwordHash,
        status: input.status,
        roleId: adminRole.id,
        mustChangePassword: true,
        temporaryPasswordExpiresAt,
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        mobileNumber: true,
        status: true,
        mustChangePassword: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    await tx.userHierarchy.create({
      data: {
        parentUserId: hierarchy.parentUserId,
        childUserId: user.id,
        hierarchyDepth: hierarchy.hierarchyDepth,
      },
    });

    await ensureUserWallet(tx, user.id, 'ADMIN');

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_CREATED',
      targetType: 'user',
      targetId: user.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        username: user.username,
        status: user.status,
        generatedPassword: input.generateTemporaryPassword,
      },
    });

    return user;
  });

  return {
    admin: {
      id: created.id,
      username: created.username,
      displayName: created.displayName,
      email: created.email,
      mobileNumber: created.mobileNumber,
      status: created.status,
      mustChangePassword: created.mustChangePassword,
      playerCount: 0,
      lastLoginAt: null,
      createdAt: created.createdAt.toISOString(),
    },
    generatedTemporaryPassword: input.generateTemporaryPassword
      ? plainTemporaryPassword
      : null,
  };
}

export async function getAdminDetail(adminId: string): Promise<AdminDetailDto> {
  const prisma = requireDatabase();
  const now = new Date();

  const admin = await prisma.user.findFirst({
    where: { id: adminId, role: { name: 'ADMIN' } },
    select: {
      id: true,
      username: true,
      displayName: true,
      email: true,
      mobileNumber: true,
      adminNotes: true,
      status: true,
      mustChangePassword: true,
      suspendedAt: true,
      suspendedReason: true,
      lastLoginAt: true,
      createdAt: true,
      childLinks: {
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          childUser: {
            select: {
              id: true,
              username: true,
              displayName: true,
              status: true,
              lastLoginAt: true,
              createdAt: true,
            },
          },
        },
      },
      _count: {
        select: { childLinks: true },
      },
    },
  });

  if (!admin) {
    throw new NotFoundAppError('Admin account not found.');
  }

  const [activeSessionsCount, recentAuditRaw] = await Promise.all([
    prisma.session.count({
      where: {
        userId: admin.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ actorUserId: admin.id }, { targetId: admin.id }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { actorUser: { select: { username: true } } },
    }),
  ]);

  return {
    id: admin.id,
    username: admin.username,
    displayName: admin.displayName,
    email: admin.email,
    mobileNumber: admin.mobileNumber,
    adminNotes: admin.adminNotes,
    status: admin.status,
    mustChangePassword: admin.mustChangePassword,
    suspendedAt: admin.suspendedAt ? admin.suspendedAt.toISOString() : null,
    suspendedReason: admin.suspendedReason,
    playerCount: admin._count.childLinks,
    activeSessionsCount,
    lastLoginAt: admin.lastLoginAt ? admin.lastLoginAt.toISOString() : null,
    createdAt: admin.createdAt.toISOString(),
    assignedPlayers: admin.childLinks.map((link) => ({
      id: link.childUser.id,
      username: link.childUser.username,
      displayName: link.childUser.displayName,
      status: link.childUser.status,
      effectiveStatus: computeEffectivePlayerStatus(link.childUser.status, admin.status),
      lastLoginAt: link.childUser.lastLoginAt
        ? link.childUser.lastLoginAt.toISOString()
        : null,
      createdAt: link.childUser.createdAt.toISOString(),
    })),
    recentAuditLogs: recentAuditRaw.map(toAuditLogItemDto),
    virtualCoinWallet: {
      integrated: false,
      targetPhase: 5,
      notice: 'Virtual coin wallet balance and allocation history will integrate in Phase 5.',
    },
  };
}

export async function updateAdminProfile(
  actor: AuthContext,
  adminId: string,
  input: UpdateAdminProfileInput,
  meta: RequestActorMeta,
): Promise<AdminDetailDto> {
  const prisma = requireDatabase();
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;

  await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({
      where: { id: adminId, role: { name: 'ADMIN' } },
      select: { id: true, displayName: true, email: true, mobileNumber: true },
    });

    if (!existing) {
      throw new NotFoundAppError('Admin account not found.');
    }

    if (normalizedEmail && normalizedEmail !== existing.email) {
      const emailTaken = await tx.user.findFirst({
        where: { email: normalizedEmail, id: { not: adminId } },
        select: { id: true },
      });
      if (emailTaken) {
        throw new ConflictAppError('Email address is already in use.', 'EMAIL_TAKEN');
      }
    }

    await tx.user.update({
      where: { id: adminId },
      data: {
        displayName: input.displayName.trim(),
        email: normalizedEmail,
        mobileNumber: input.mobileNumber ?? null,
        adminNotes: input.adminNotes ?? null,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_PROFILE_UPDATED',
      targetType: 'user',
      targetId: adminId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        updatedFields: ['displayName', 'email', 'mobileNumber', 'adminNotes'],
      },
    });
  });

  return getAdminDetail(adminId);
}

export async function suspendAdminAccount(
  actor: AuthContext,
  adminId: string,
  reason: string,
  meta: RequestActorMeta,
): Promise<AdminDetailDto> {
  const prisma = requireDatabase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({
      where: { id: adminId, role: { name: 'ADMIN' } },
      select: { id: true, status: true },
    });

    if (!admin) {
      throw new NotFoundAppError('Admin account not found.');
    }

    await tx.user.update({
      where: { id: adminId },
      data: {
        status: 'SUSPENDED',
        suspendedAt: now,
        suspendedReason: reason.trim(),
        suspendedByUserId: actor.userId,
      },
    });

    const revoked = await tx.session.updateMany({
      where: { userId: adminId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'ADMIN_SUSPENDED' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_SUSPENDED',
      targetType: 'user',
      targetId: adminId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: reason.trim(),
        revokedSessionsCount: revoked.count,
      },
    });
  });

  return getAdminDetail(adminId);
}

export async function activateAdminAccount(
  actor: AuthContext,
  adminId: string,
  meta: RequestActorMeta,
): Promise<AdminDetailDto> {
  const prisma = requireDatabase();

  await prisma.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({
      where: { id: adminId, role: { name: 'ADMIN' } },
      select: { id: true },
    });

    if (!admin) {
      throw new NotFoundAppError('Admin account not found.');
    }

    await tx.user.update({
      where: { id: adminId },
      data: {
        status: 'ACTIVE',
        suspendedAt: null,
        suspendedReason: null,
        suspendedByUserId: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_ACTIVATED',
      targetType: 'user',
      targetId: adminId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return getAdminDetail(adminId);
}

export async function resetAdminTemporaryPassword(
  actor: AuthContext,
  adminId: string,
  input: ResetAdminPasswordInput,
  meta: RequestActorMeta,
): Promise<ResetAdminPasswordResultDto> {
  const prisma = requireDatabase();
  const plainTemporaryPassword = input.generateTemporaryPassword
    ? generateSecureTemporaryPassword(16)
    : (input.temporaryPassword ?? '');

  const passwordHash = await hashPassword(plainTemporaryPassword);
  const now = new Date();
  const temporaryPasswordExpiresAt = new Date(
    now.getTime() + SECURITY_POLICY.password.temporaryPasswordExpiryHours * 3600 * 1000,
  );

  const revokedCount = await prisma.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({
      where: { id: adminId, role: { name: 'ADMIN' } },
      select: { id: true },
    });
    if (!admin) {
      throw new NotFoundAppError('Admin account not found.');
    }

    await tx.user.update({
      where: { id: adminId },
      data: {
        passwordHash,
        mustChangePassword: true,
        temporaryPasswordExpiresAt,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    const revoked = await tx.session.updateMany({
      where: { userId: adminId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'ADMIN_PASSWORD_RESET' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_PASSWORD_RESET',
      targetType: 'user',
      targetId: adminId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        generatedPassword: input.generateTemporaryPassword,
        revokedSessionsCount: revoked.count,
      },
    });

    return revoked.count;
  });

  return {
    adminId,
    generatedTemporaryPassword: input.generateTemporaryPassword
      ? plainTemporaryPassword
      : null,
    revokedSessionsCount: revokedCount,
  };
}

export async function revokeAllAdminSessions(
  actor: AuthContext,
  adminId: string,
  meta: RequestActorMeta,
): Promise<{ revokedCount: number }> {
  const prisma = requireDatabase();
  const now = new Date();

  const revokedCount = await prisma.$transaction(async (tx) => {
    const admin = await tx.user.findFirst({
      where: { id: adminId, role: { name: 'ADMIN' } },
      select: { id: true },
    });
    if (!admin) {
      throw new NotFoundAppError('Admin account not found.');
    }

    const revoked = await tx.session.updateMany({
      where: { userId: adminId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'SUPER_ADMIN_REVOKED' },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ADMIN_SESSIONS_REVOKED',
      targetType: 'user',
      targetId: adminId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { revokedSessionsCount: revoked.count },
    });

    return revoked.count;
  });

  return { revokedCount };
}
