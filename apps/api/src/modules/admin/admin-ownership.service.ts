import type { PrismaClient } from '@prisma/client';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import { NotFoundAppError } from '../../utils/errors.js';
import { recordAuditLogBestEffort } from '../audit/audit.service.js';

/**
 * Verifies strict Admin ownership of a Player via `user_hierarchy` (depth = 2).
 * Always returns a uniform 404 NotFoundAppError when missing or owned by another Admin
 * to prevent cross-Admin existence enumeration, while recording an audit violation.
 */
export async function assertOwnedPlayer(
  prisma: PrismaClient,
  actor: AuthContext,
  playerId: string,
  meta: RequestActorMeta,
) {
  const hierarchyLink = await prisma.userHierarchy.findFirst({
    where: {
      parentUserId: actor.userId,
      childUserId: playerId,
      hierarchyDepth: 2,
      childUser: {
        role: { name: 'PLAYER' },
      },
    },
    include: {
      childUser: {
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
        },
      },
      parentUser: {
        select: {
          status: true,
        },
      },
    },
  });

  if (!hierarchyLink) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'AUTHZ_VIOLATION',
      targetType: 'player_ownership',
      targetId: playerId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'CROSS_ADMIN_OR_MISSING_PLAYER' },
    });
    throw new NotFoundAppError('Player account not found.');
  }

  return {
    player: hierarchyLink.childUser,
    parentStatus: hierarchyLink.parentUser.status,
  };
}
