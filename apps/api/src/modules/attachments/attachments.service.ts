import { createHash, randomUUID } from 'node:crypto';
import { SECURITY_POLICY } from '@caseno/config';
import type {
  SignedAttachmentAccessDto,
  UploadIntentResponseDto,
} from '@caseno/shared';
import type {
  CompleteUploadInput,
  UploadIntentInput,
} from '@caseno/validation';
import type { AuthContext } from '../../types/express.js';
import type { RequestActorMeta } from '../../utils/account-helpers.js';
import {
  ConflictAppError,
  ForbiddenAppError,
  NotFoundAppError,
  ValidationAppError,
} from '../../utils/errors.js';
import { recordAuditLog, recordAuditLogBestEffort } from '../audit/audit.service.js';
import { getCoinReturnPolicySnapshot } from '../coins/coin-config.service.js';
import { requireDatabase } from '../hierarchy/hierarchy.service.js';
import {
  inspectAndValidateImageBuffer,
  stripImageMetadataSegments,
} from './image-validator.js';
import { getAttachmentStorageProvider } from './storage-provider.js';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function sanitizeOriginalFilename(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'image';
}

/**
 * Step 1: Authorizes a staged upload intent directly against private storage.
 * Fails closed with `503 STORAGE_UNCONFIGURED` when private storage is unconfigured.
 */
export async function createAttachmentUploadIntent(
  actor: AuthContext,
  input: UploadIntentInput,
  meta: RequestActorMeta,
): Promise<UploadIntentResponseDto> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Only PLAYER accounts may upload coin return attachments.');
  }

  const prisma = requireDatabase();
  const storage = getAttachmentStorageProvider();
  const policy = await getCoinReturnPolicySnapshot(prisma);

  if (!policy.returnModuleEnabled || !policy.coinModuleEnabled) {
    throw new ForbiddenAppError(
      'Coin return requests are currently disabled by platform settings.',
      'RETURN_MODULE_DISABLED',
    );
  }

  if (!policy.allowedImageFormats.includes(input.mimeType)) {
    throw new ValidationAppError(
      `Image format ${input.mimeType} is not allowed. Permitted: ${policy.allowedImageFormats.join(', ')}.`,
    );
  }

  const maxAllowedBytes = Math.min(
    SECURITY_POLICY.attachments.maxHardByteSize,
    policy.maxAttachmentSizeBytes,
  );

  if (input.byteSize > maxAllowedBytes) {
    throw new ValidationAppError(
      `Attachment size (${input.byteSize} bytes) exceeds allowed limit (${maxAllowedBytes} bytes).`,
    );
  }

  if (
    input.width !== undefined &&
    input.height !== undefined &&
    input.width * input.height > SECURITY_POLICY.attachments.maxDecodedPixels
  ) {
    throw new ValidationAppError(
      `Image pixel count exceeds security limit (${SECURITY_POLICY.attachments.maxDecodedPixels} pixels).`,
    );
  }

  const ext = MIME_TO_EXT[input.mimeType] ?? 'bin';
  const objectKey = `coin-returns/${actor.userId}/${randomUUID()}.${ext}`;
  const cleanFilename = sanitizeOriginalFilename(input.originalFilename);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SECURITY_POLICY.attachments.uploadIntentTtlSeconds * 1000,
  );

  const signedUpload = await storage.createSignedUploadUrl({
    objectKey,
    mimeType: input.mimeType,
    maxByteSize: maxAllowedBytes,
    expiresInSeconds: SECURITY_POLICY.attachments.uploadIntentTtlSeconds,
  });

  const session = await prisma.$transaction(async (tx) => {
    const created = await tx.temporaryUploadSession.create({
      data: {
        uploaderUserId: actor.userId,
        status: 'PENDING_UPLOAD',
        storageProvider: storage.providerName,
        bucket: storage.bucket,
        objectKey,
        expectedMimeType: input.mimeType,
        maxByteSize: maxAllowedBytes,
        originalFilename: cleanFilename,
        expectedSha256: input.sha256Checksum.toLowerCase(),
        expectedWidth: input.width ?? null,
        expectedHeight: input.height ?? null,
        expiresAt,
      },
      select: { id: true, expiresAt: true },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_UPLOAD_INTENT',
      targetType: 'temporary_upload_session',
      targetId: created.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        storageProvider: storage.providerName,
      },
    });

    return created;
  });

  return {
    uploadSessionId: session.id,
    uploadUrl: signedUpload.uploadUrl,
    method: signedUpload.method,
    requiredHeaders: signedUpload.requiredHeaders,
    expiresAt: session.expiresAt.toISOString(),
    maxByteSize: maxAllowedBytes,
  };
}

/**
 * Step 2: Verifies the uploaded binary directly in private storage (magic bytes, dimensions,
 * decompression bounds), strips metadata segments if supported, and stages the Attachment record.
 */
export async function completeAttachmentUpload(
  actor: AuthContext,
  input: CompleteUploadInput,
  meta: RequestActorMeta,
) {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Only PLAYER accounts may finalize attachments.');
  }

  const prisma = requireDatabase();
  const storage = getAttachmentStorageProvider();
  const policy = await getCoinReturnPolicySnapshot(prisma);

  const session = await prisma.temporaryUploadSession.findUnique({
    where: { id: input.uploadSessionId },
    include: { attachment: true },
  });

  if (!session || session.uploaderUserId !== actor.userId) {
    throw new NotFoundAppError('Temporary upload session not found.');
  }

  if (session.status === 'COMPLETED' && session.attachment) {
    return session.attachment;
  }

  if (session.status !== 'PENDING_UPLOAD') {
    throw new ConflictAppError(
      'Upload session is no longer active.',
      'UPLOAD_SESSION_CLOSED',
    );
  }

  const now = new Date();
  if (session.expiresAt <= now) {
    await prisma.temporaryUploadSession.update({
      where: { id: session.id },
      data: { status: 'EXPIRED' },
    });
    throw new ConflictAppError('Upload session has expired.', 'UPLOAD_SESSION_EXPIRED');
  }

  const objectMeta = await storage.headObject(session.objectKey);
  if (!objectMeta || objectMeta.byteSize <= 0 || objectMeta.byteSize > session.maxByteSize) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_UPLOAD_REJECTED',
      targetType: 'temporary_upload_session',
      targetId: session.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: 'MISSING_OR_OVERSIZED_OBJECT',
        actualSize: objectMeta?.byteSize ?? 0,
        maxByteSize: session.maxByteSize,
      },
    });
    if (objectMeta) {
      await storage.deleteObject(session.objectKey).catch(() => undefined);
    }
    throw new ValidationAppError('Uploaded object missing or exceeds permitted byte size.');
  }

  const rawBuffer = await storage.downloadObjectBytes(
    session.objectKey,
    session.maxByteSize,
  );

  let inspected;
  try {
    inspected = inspectAndValidateImageBuffer(
      rawBuffer,
      session.expectedMimeType,
      policy.allowedImageFormats,
    );
  } catch (error) {
    await storage.deleteObject(session.objectKey).catch(() => undefined);
    await prisma.temporaryUploadSession.update({
      where: { id: session.id },
      data: { status: 'CANCELLED' },
    });
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_UPLOAD_REJECTED',
      targetType: 'temporary_upload_session',
      targetId: session.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: error instanceof Error ? error.message : 'Invalid image content',
      },
    });
    throw error;
  }

  const sanitized = stripImageMetadataSegments(rawBuffer, inspected.detectedMimeType);
  if (sanitized.stripped) {
    await storage.uploadSanitizedObject({
      objectKey: session.objectKey,
      mimeType: inspected.detectedMimeType,
      body: sanitized.buffer,
    });
  }

  const finalSha256 = createHash('sha256').update(sanitized.buffer).digest('hex');
  const stagedExpiry = new Date(
    now.getTime() + SECURITY_POLICY.attachments.stagedAttachmentTtlSeconds * 1000,
  );

  return prisma.$transaction(async (tx) => {
    const updatedCount = await tx.temporaryUploadSession.updateMany({
      where: { id: session.id, status: 'PENDING_UPLOAD' },
      data: {
        status: 'COMPLETED',
        completedAt: now,
      },
    });
    if (updatedCount.count !== 1) {
      throw new ConflictAppError(
        'Upload session was already completed.',
        'UPLOAD_SESSION_CLOSED',
      );
    }

    const attachment = await tx.attachment.create({
      data: {
        uploadSessionId: session.id,
        uploaderUserId: actor.userId,
        status: 'STAGED',
        storageProvider: session.storageProvider,
        bucket: session.bucket,
        objectKey: session.objectKey,
        mimeType: inspected.detectedMimeType,
        byteSize: sanitized.buffer.length,
        width: inspected.width,
        height: inspected.height,
        originalFilename: session.originalFilename,
        sha256Checksum: finalSha256,
        exifStripped: sanitized.stripped,
        expiresAt: stagedExpiry,
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_UPLOAD_COMPLETED',
      targetType: 'attachment',
      targetId: attachment.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        mimeType: attachment.mimeType,
        byteSize: attachment.byteSize,
        width: attachment.width,
        height: attachment.height,
        exifStripped: attachment.exifStripped,
      },
    });

    return attachment;
  });
}

/**
 * Generates an ephemeral signed read URL after strictly verifying ownership/hierarchy access:
 * - Owning Player
 * - Verified Parent Admin of that return request
 * - Super Admin
 */
export async function getAuthorizedAttachmentAccessUrl(
  actor: AuthContext,
  attachmentId: string,
  meta: RequestActorMeta,
): Promise<SignedAttachmentAccessDto> {
  const prisma = requireDatabase();
  const storage = getAttachmentStorageProvider();

  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: {
      returnRequest: {
        select: {
          id: true,
          playerUserId: true,
          parentAdminUserId: true,
        },
      },
    },
  });

  if (!attachment || attachment.status === 'DELETED' || attachment.status === 'EXPIRED') {
    throw new NotFoundAppError('Attachment not found.');
  }

  let authorized = false;
  if (actor.role === 'SUPER_ADMIN') {
    authorized = true;
  } else if (actor.role === 'PLAYER') {
    authorized =
      attachment.uploaderUserId === actor.userId &&
      (!attachment.returnRequest ||
        attachment.returnRequest.playerUserId === actor.userId);
  } else if (actor.role === 'ADMIN') {
    authorized = Boolean(
      attachment.status === 'ATTACHED' &&
        attachment.returnRequest &&
        attachment.returnRequest.parentAdminUserId === actor.userId,
    );
  }

  if (!authorized) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'AUTHZ_VIOLATION',
      targetType: 'attachment',
      targetId: attachmentId,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        reason: 'UNAUTHORIZED_ATTACHMENT_ACCESS',
        actorRole: actor.role,
      },
    });
    throw new NotFoundAppError('Attachment not found.');
  }

  // Prevent unlinked expired staged uploads from being accessed
  if (
    attachment.status === 'STAGED' &&
    attachment.expiresAt &&
    attachment.expiresAt <= new Date()
  ) {
    throw new NotFoundAppError('Staged upload has expired.');
  }

  const ttlSeconds = SECURITY_POLICY.attachments.signedReadUrlTtlSeconds;
  const { url } = await storage.createSignedReadUrl({
    objectKey: attachment.objectKey,
    expiresInSeconds: ttlSeconds,
  });

  // Never log raw signed URL!
  await recordAuditLogBestEffort(prisma, {
    actorUserId: actor.userId,
    action: 'ATTACHMENT_ACCESSED',
    targetType: 'attachment',
    targetId: attachment.id,
    requestId: meta.requestId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      returnRequestId: attachment.returnRequestId,
      ttlSeconds,
    },
  });

  return {
    attachmentId: attachment.id,
    url,
    expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    mimeType: attachment.mimeType,
    originalFilename: attachment.originalFilename,
    byteSize: attachment.byteSize,
    width: attachment.width,
    height: attachment.height,
  };
}

/**
 * Allows the owning Player to discard a staged, unclaimed attachment before submitting.
 * Refuses to delete attached or another user's attachments.
 */
export async function deleteUnclaimedAttachment(
  actor: AuthContext,
  attachmentId: string,
  meta: RequestActorMeta,
): Promise<{ deleted: true }> {
  if (actor.role !== 'PLAYER') {
    throw new ForbiddenAppError('Only the uploading Player may discard staged attachments.');
  }

  const prisma = requireDatabase();
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
  });

  if (!attachment || attachment.uploaderUserId !== actor.userId) {
    throw new NotFoundAppError('Staged attachment not found.');
  }

  if (attachment.status !== 'STAGED' || attachment.returnRequestId !== null) {
    throw new ConflictAppError(
      'Attachments linked to a coin return request cannot be deleted.',
      'ATTACHMENT_ALREADY_LINKED',
    );
  }

  const storage = getAttachmentStorageProvider();
  await storage.deleteObject(attachment.objectKey).catch(() => undefined);

  await prisma.$transaction(async (tx) => {
    await tx.attachment.updateMany({
      where: {
        id: attachment.id,
        status: 'STAGED',
        returnRequestId: null,
      },
      data: {
        status: 'DELETED',
        deletedAt: new Date(),
      },
    });

    await recordAuditLog(tx, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_CLEANED_UP',
      targetType: 'attachment',
      targetId: attachment.id,
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reason: 'PLAYER_DISCARDED_STAGED' },
    });
  });

  return { deleted: true };
}

/**
 * Bounded, idempotent serverless cleanup of expired unclaimed upload sessions & staged attachments.
 * Guaranteed NEVER to delete attachments referenced by a valid CoinReturnRequest.
 */
export async function cleanupExpiredUnclaimedAttachments(
  actor: AuthContext,
  meta: RequestActorMeta,
  limit = 25,
): Promise<{ cleanedAttachments: number; expiredSessions: number }> {
  const prisma = requireDatabase();
  const now = new Date();
  let cleanedAttachments = 0;

  // Expire unclaimed upload sessions cleanly in DB regardless of storage configuration
  const expiredSessionRes = await prisma.temporaryUploadSession.updateMany({
    where: {
      status: 'PENDING_UPLOAD',
      expiresAt: { lte: now },
    },
    data: { status: 'EXPIRED' },
  });

  const staleAttachments = await prisma.attachment.findMany({
    where: {
      status: 'STAGED',
      returnRequestId: null,
      expiresAt: { lte: now },
    },
    take: limit,
    orderBy: { expiresAt: 'asc' },
  });

  if (staleAttachments.length > 0) {
    const storage = getAttachmentStorageProvider();
    for (const att of staleAttachments) {
      await storage.deleteObject(att.objectKey).catch(() => undefined);
      const updated = await prisma.attachment.updateMany({
        where: {
          id: att.id,
          status: 'STAGED',
          returnRequestId: null,
        },
        data: {
          status: 'DELETED',
          deletedAt: new Date(),
        },
      });
      if (updated.count === 1) {
        cleanedAttachments += 1;
      }
    }
  }

  if (cleanedAttachments > 0 || expiredSessionRes.count > 0) {
    await recordAuditLogBestEffort(prisma, {
      actorUserId: actor.userId,
      action: 'ATTACHMENT_CLEANED_UP',
      targetType: 'attachment_cleanup',
      targetId: 'bounded_sweep',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        cleanedAttachments,
        expiredSessions: expiredSessionRes.count,
      },
    });
  }

  return {
    cleanedAttachments,
    expiredSessions: expiredSessionRes.count,
  };
}
