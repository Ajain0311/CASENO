import type { Prisma, PrismaClient, RoleType } from '@prisma/client';
import { PERMISSION_KEYS, ROLE_NAMES, type PermissionKey, type RoleName } from '@caseno/shared';
import { getPrismaClient } from '../../database/prisma.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  ServiceUnavailableAppError,
  ValidationAppError,
} from '../../utils/errors.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

const ROLE_DESCRIPTIONS: Record<RoleType, string> = {
  SUPER_ADMIN: 'Primary platform owner with global oversight and configuration control.',
  ADMIN: 'Assigned operator managing only their verified Player network.',
  PLAYER: 'End-user account participating in free-play virtual gaming.',
};

const ROLE_PERMISSION_MATRIX: Record<RoleType, PermissionKey[]> = {
  SUPER_ADMIN: [
    PERMISSION_KEYS.PLATFORM_SETTINGS_READ,
    PERMISSION_KEYS.PLATFORM_SETTINGS_WRITE,
    PERMISSION_KEYS.ADMIN_MANAGE,
    PERMISSION_KEYS.PLAYER_MANAGE,
    PERMISSION_KEYS.USER_READ,
    PERMISSION_KEYS.SESSION_MANAGE,
    PERMISSION_KEYS.MFA_MANAGE,
    PERMISSION_KEYS.COIN_ALLOCATE,
    PERMISSION_KEYS.COIN_RETURN_APPROVE,
    PERMISSION_KEYS.LEDGER_READ,
    PERMISSION_KEYS.AUDIT_READ,
  ],
  ADMIN: [
    PERMISSION_KEYS.PLAYER_MANAGE,
    PERMISSION_KEYS.USER_READ,
    PERMISSION_KEYS.SESSION_MANAGE,
    PERMISSION_KEYS.COIN_ALLOCATE,
    PERMISSION_KEYS.COIN_RETURN_APPROVE,
    PERMISSION_KEYS.LEDGER_READ,
  ],
  PLAYER: [
    PERMISSION_KEYS.USER_READ,
    PERMISSION_KEYS.SESSION_MANAGE,
    PERMISSION_KEYS.COIN_RETURN_REQUEST,
    PERMISSION_KEYS.LEDGER_READ,
    PERMISSION_KEYS.GAME_PLAY,
  ],
};

export function requireDatabase(): PrismaClient {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new ServiceUnavailableAppError(
      'Database is not configured. Set DATABASE_URL to enable persistence.',
      'DATABASE_UNCONFIGURED',
    );
  }
  return prisma;
}

/**
 * Idempotently seeds canonical roles, permission keys, and role-permission mappings.
 */
export async function ensureRolesAndPermissionsSeeded(db: DbClient): Promise<void> {
  const roleNames = [
    ROLE_NAMES.SUPER_ADMIN,
    ROLE_NAMES.ADMIN,
    ROLE_NAMES.PLAYER,
  ] as RoleType[];

  await db.role.createMany({
    data: roleNames.map((roleName) => ({
      name: roleName,
      description: ROLE_DESCRIPTIONS[roleName],
    })),
    skipDuplicates: true,
  });

  const permKeys = Object.values(PERMISSION_KEYS);
  await db.permission.createMany({
    data: permKeys.map((permKey) => ({
      key: permKey,
      description: `Platform permission: ${permKey}`,
    })),
    skipDuplicates: true,
  });

  const [roles, permissions] = await Promise.all([
    db.role.findMany({ where: { name: { in: roleNames } }, select: { id: true, name: true } }),
    db.permission.findMany({ where: { key: { in: permKeys } }, select: { id: true, key: true } }),
  ]);

  const roleMap = new Map(roles.map((r) => [r.name as RoleType, r.id]));
  const permissionMap = new Map(permissions.map((p) => [p.key, p.id]));

  const links: Array<{ roleId: string; permissionId: string }> = [];
  for (const [roleName, keys] of Object.entries(ROLE_PERMISSION_MATRIX) as Array<
    [RoleType, PermissionKey[]]
  >) {
    const roleId = roleMap.get(roleName);
    if (!roleId) continue;

    for (const key of keys) {
      const permissionId = permissionMap.get(key);
      if (!permissionId) continue;
      links.push({ roleId, permissionId });
    }
  }

  if (links.length > 0) {
    await db.rolePermission.createMany({
      data: links,
      skipDuplicates: true,
    });
  }
}

export async function assertSingleSuperAdminAbsent(db: DbClient): Promise<void> {
  const existingCount = await db.user.count({
    where: {
      role: {
        name: 'SUPER_ADMIN',
      },
    },
  });

  if (existingCount > 0) {
    throw new ConflictAppError(
      'A primary SUPER_ADMIN account already exists. Duplicate creation is forbidden.',
      'SUPER_ADMIN_ALREADY_EXISTS',
    );
  }
}

/**
 * Enforces the fixed 3-tier hierarchy invariants (SUPER_ADMIN -> ADMIN -> PLAYER)
 * without trusting client-supplied roles or parent IDs.
 */
export async function validateHierarchyAssignment(
  db: DbClient,
  params: {
    actorRole: RoleName;
    actorUserId: string;
    targetChildRole: RoleName;
    targetParentUserId?: string | null;
    targetChildUserId?: string;
  },
): Promise<{ parentUserId: string; hierarchyDepth: 1 | 2 }> {
  if (params.targetChildRole === ROLE_NAMES.SUPER_ADMIN) {
    throw new ForbiddenAppError('SUPER_ADMIN accounts cannot be created under a parent.');
  }

  if (params.targetChildRole === ROLE_NAMES.ADMIN) {
    if (params.actorRole !== ROLE_NAMES.SUPER_ADMIN) {
      throw new ForbiddenAppError('Only SUPER_ADMIN may create ADMIN accounts.');
    }
    const parentId = params.actorUserId;
    if (params.targetChildUserId && parentId === params.targetChildUserId) {
      throw new ValidationAppError('A user cannot be their own parent.');
    }
    return { parentUserId: parentId, hierarchyDepth: 1 };
  }

  // Creating or assigning a PLAYER
  if (params.actorRole === ROLE_NAMES.PLAYER) {
    throw new ForbiddenAppError('PLAYER accounts cannot create child users.');
  }

  // Admins may only create players directly under themselves; never under another Admin
  const resolvedParentId =
    params.actorRole === ROLE_NAMES.ADMIN
      ? params.actorUserId
      : params.targetParentUserId;

  if (!resolvedParentId) {
    throw new ValidationAppError('A valid parent ADMIN account is required for PLAYER accounts.');
  }

  if (params.targetChildUserId && resolvedParentId === params.targetChildUserId) {
    throw new ValidationAppError('A user cannot be their own parent.');
  }

  const parentUser = await db.user.findUnique({
    where: { id: resolvedParentId },
    include: { role: true },
  });

  if (!parentUser || parentUser.role.name !== 'ADMIN') {
    throw new ValidationAppError('PLAYER accounts must belong to a valid ADMIN parent.');
  }

  if (parentUser.status !== 'ACTIVE') {
    throw new ForbiddenAppError('Target parent ADMIN account is not active.');
  }

  return { parentUserId: parentUser.id, hierarchyDepth: 2 };
}

/**
 * Verifies whether `targetUserId` lies within `actor`'s authorized hierarchy scope.
 */
export async function canAccessUserResource(
  db: DbClient,
  actor: { userId: string; role: RoleName },
  targetUserId: string,
): Promise<boolean> {
  if (actor.role === ROLE_NAMES.SUPER_ADMIN) {
    return true;
  }

  if (actor.userId === targetUserId) {
    return true;
  }

  if (actor.role === ROLE_NAMES.ADMIN) {
    const link = await db.userHierarchy.findFirst({
      where: {
        parentUserId: actor.userId,
        childUserId: targetUserId,
        hierarchyDepth: 2,
      },
      select: { id: true },
    });
    return Boolean(link);
  }

  return false;
}
