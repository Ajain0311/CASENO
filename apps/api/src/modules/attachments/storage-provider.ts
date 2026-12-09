import { neon } from 'files-sdk/neon';
import { getServerEnv } from '../../config/index.js';
import { ServiceUnavailableAppError } from '../../utils/errors.js';

export interface SignedUploadIntentResult {
  uploadUrl: string;
  method: 'PUT' | 'POST';
  requiredHeaders: Record<string, string>;
}

export interface StorageObjectMetadata {
  byteSize: number;
  contentType: string | null;
}

export interface AttachmentStorageProvider {
  readonly providerName: string;
  readonly bucket: string;
  createSignedUploadUrl(params: {
    objectKey: string;
    mimeType: string;
    maxByteSize: number;
    expiresInSeconds: number;
  }): Promise<SignedUploadIntentResult>;
  createSignedReadUrl(params: {
    objectKey: string;
    expiresInSeconds: number;
  }): Promise<{ url: string }>;
  headObject(objectKey: string): Promise<StorageObjectMetadata | null>;
  downloadObjectBytes(objectKey: string, maxBytes: number): Promise<Buffer>;
  uploadSanitizedObject(params: {
    objectKey: string;
    mimeType: string;
    body: Buffer;
  }): Promise<void>;
  deleteObject(objectKey: string): Promise<void>;
}

const STORAGE_UNCONFIGURED_MESSAGE =
  'Private object storage is not configured. Configure STORAGE_PROVIDER and free-tier private bucket credentials before uploading or viewing attachments.';

class NoneStorageProvider implements AttachmentStorageProvider {
  readonly providerName = 'none';
  readonly bucket = 'unconfigured';

  private fail(): never {
    throw new ServiceUnavailableAppError(
      STORAGE_UNCONFIGURED_MESSAGE,
      'STORAGE_UNCONFIGURED',
    );
  }

  async createSignedUploadUrl(): Promise<SignedUploadIntentResult> {
    this.fail();
  }
  async createSignedReadUrl(): Promise<{ url: string }> {
    this.fail();
  }
  async headObject(): Promise<StorageObjectMetadata | null> {
    this.fail();
  }
  async downloadObjectBytes(): Promise<Buffer> {
    this.fail();
  }
  async uploadSanitizedObject(): Promise<void> {
    this.fail();
  }
  async deleteObject(): Promise<void> {
    this.fail();
  }
}

/**
 * Supabase Storage Free-Tier Private Bucket adapter using native HTTPS REST calls.
 * Requires a PRIVATE Supabase bucket and never uses public object URLs.
 */
class SupabasePrivateStorageProvider implements AttachmentStorageProvider {
  readonly providerName = 'supabase';
  readonly bucket: string;
  private readonly baseUrl: string;
  private readonly serviceKey: string;

  constructor(baseUrl: string, serviceKey: string, bucket: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.serviceKey = serviceKey;
    this.bucket = bucket;
  }

  private authHeaders(extra?: Record<string, string>): Record<string, string> {
    return {
      Authorization: `Bearer ${this.serviceKey}`,
      apikey: this.serviceKey,
      ...extra,
    };
  }

  async createSignedUploadUrl(params: {
    objectKey: string;
    mimeType: string;
    maxByteSize: number;
    expiresInSeconds: number;
  }): Promise<SignedUploadIntentResult> {
    const endpoint = `${this.baseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(this.bucket)}/${params.objectKey}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ upsert: false }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableAppError(
        'Failed to authorize signed upload session with private storage provider.',
        'STORAGE_PROVIDER_ERROR',
      );
    }

    const data = (await res.json()) as { url?: string; signedUrl?: string };
    const signedPath = data.signedUrl ?? data.url;
    if (!signedPath) {
      throw new ServiceUnavailableAppError(
        'Storage provider did not return a signed upload URL.',
        'STORAGE_PROVIDER_ERROR',
      );
    }

    const absoluteUrl = signedPath.startsWith('http')
      ? signedPath
      : `${this.baseUrl}/storage/v1${signedPath.startsWith('/') ? '' : '/'}${signedPath}`;

    return {
      uploadUrl: absoluteUrl,
      method: 'PUT',
      requiredHeaders: {
        'Content-Type': params.mimeType,
      },
    };
  }

  async createSignedReadUrl(params: {
    objectKey: string;
    expiresInSeconds: number;
  }): Promise<{ url: string }> {
    const endpoint = `${this.baseUrl}/storage/v1/object/sign/${encodeURIComponent(this.bucket)}/${params.objectKey}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: params.expiresInSeconds }),
    });

    if (!res.ok) {
      throw new ServiceUnavailableAppError(
        'Failed to generate temporary attachment access URL.',
        'STORAGE_PROVIDER_ERROR',
      );
    }

    const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
    const signedPath = data.signedURL ?? data.signedUrl;
    if (!signedPath) {
      throw new ServiceUnavailableAppError(
        'Storage provider did not return a temporary signed URL.',
        'STORAGE_PROVIDER_ERROR',
      );
    }

    const url = signedPath.startsWith('http')
      ? signedPath
      : `${this.baseUrl}/storage/v1${signedPath.startsWith('/') ? '' : '/'}${signedPath}`;
    return { url };
  }

  async headObject(objectKey: string): Promise<StorageObjectMetadata | null> {
    const endpoint = `${this.baseUrl}/storage/v1/object/info/authenticated/${encodeURIComponent(this.bucket)}/${objectKey}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: this.authHeaders(),
    });
    if (res.status === 404) {
      return null;
    }
    if (!res.ok) {
      throw new ServiceUnavailableAppError(
        'Unable to verify uploaded object metadata in private storage.',
        'STORAGE_PROVIDER_ERROR',
      );
    }
    const json = (await res.json()) as {
      size?: number;
      metadata?: { size?: number; mimetype?: string };
    };
    return {
      byteSize: Number(json.size ?? json.metadata?.size ?? 0),
      contentType: json.metadata?.mimetype ?? null,
    };
  }

  async downloadObjectBytes(objectKey: string, maxBytes: number): Promise<Buffer> {
    const endpoint = `${this.baseUrl}/storage/v1/object/authenticated/${encodeURIComponent(this.bucket)}/${objectKey}`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: this.authHeaders({
        Range: `bytes=0-${Math.max(0, maxBytes - 1)}`,
      }),
    });
    if (!res.ok) {
      throw new ServiceUnavailableAppError(
        'Unable to read uploaded attachment bytes for security inspection.',
        'STORAGE_PROVIDER_ERROR',
      );
    }
    const arrBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    if (buf.length > maxBytes) {
      return buf.subarray(0, maxBytes);
    }
    return buf;
  }

  async uploadSanitizedObject(params: {
    objectKey: string;
    mimeType: string;
    body: Buffer;
  }): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}/${params.objectKey}`;
    const res = await fetch(endpoint, {
      method: 'PUT',
      headers: this.authHeaders({
        'Content-Type': params.mimeType,
        'x-upsert': 'true',
      }),
      body: new Uint8Array(params.body),
    });
    if (!res.ok) {
      throw new ServiceUnavailableAppError(
        'Failed to overwrite metadata-stripped object in private storage.',
        'STORAGE_PROVIDER_ERROR',
      );
    }
  }

  async deleteObject(objectKey: string): Promise<void> {
    const endpoint = `${this.baseUrl}/storage/v1/object/${encodeURIComponent(this.bucket)}`;
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: this.authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: [objectKey] }),
    });
    if (!res.ok && res.status !== 404) {
      throw new ServiceUnavailableAppError(
        'Failed to remove temporary object from private storage.',
        'STORAGE_PROVIDER_ERROR',
      );
    }
  }
}

class NeonPrivateStorageProvider implements AttachmentStorageProvider {
  readonly providerName = 'neon';
  readonly bucket: string;
  private readonly neonBucket: ReturnType<typeof neon>;

  constructor(bucketName: string) {
    this.bucket = bucketName;
    this.neonBucket = neon({ bucket: bucketName });
  }

  async createSignedUploadUrl(params: {
    objectKey: string;
    mimeType: string;
    maxByteSize: number;
    expiresInSeconds: number;
  }): Promise<SignedUploadIntentResult> {
    const signed = await this.neonBucket.signedUploadUrl(params.objectKey, {
      expiresIn: params.expiresInSeconds,
      contentType: params.mimeType,
    });

    return {
      uploadUrl: signed.url,
      method: signed.method,
      requiredHeaders:
        'headers' in signed && signed.headers
          ? signed.headers
          : {
              'Content-Type': params.mimeType,
            },
    };
  }

  async createSignedReadUrl(params: {
    objectKey: string;
    expiresInSeconds: number;
  }): Promise<{ url: string }> {
    const url = await this.neonBucket.url(params.objectKey, {
      expiresIn: params.expiresInSeconds,
    });
    return { url };
  }

  async headObject(objectKey: string): Promise<StorageObjectMetadata | null> {
    const exists = await this.neonBucket.exists(objectKey);
    if (!exists) {
      return null;
    }

    const listed = await this.neonBucket.list({ prefix: objectKey, limit: 10 });
    const match = listed.items.find((file) => file.key === objectKey);
    if (!match) {
      return { byteSize: 0, contentType: null };
    }

    return {
      byteSize: typeof match.size === 'number' ? match.size : 0,
      contentType: null,
    };
  }

  async downloadObjectBytes(objectKey: string, maxBytes: number): Promise<Buffer> {
    const file = await this.neonBucket.download(objectKey);
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.byteLength > maxBytes) {
      throw new ServiceUnavailableAppError(
        `Downloaded object exceeds maxBytes (${buffer.byteLength} > ${maxBytes}) for ${this.bucket}/${objectKey}.`,
        'STORAGE_OBJECT_TOO_LARGE',
      );
    }
    return buffer;
  }

  async uploadSanitizedObject(params: {
    objectKey: string;
    mimeType: string;
    body: Buffer;
  }): Promise<void> {
    await this.neonBucket.upload(params.objectKey, params.body, {
      contentType: params.mimeType,
    });
  }

  async deleteObject(objectKey: string): Promise<void> {
    await this.neonBucket.delete(objectKey);
  }
}

export function getAttachmentStorageProvider(): AttachmentStorageProvider {
  const env = getServerEnv();
  if (env.STORAGE_PROVIDER === 'neon') {
    if (
      !env.AWS_ACCESS_KEY_ID ||
      !env.AWS_SECRET_ACCESS_KEY ||
      !env.AWS_ENDPOINT_URL_S3 ||
      !env.AWS_REGION
    ) {
      throw new ServiceUnavailableAppError(
        STORAGE_UNCONFIGURED_MESSAGE,
        'STORAGE_UNCONFIGURED',
      );
    }
    return new NeonPrivateStorageProvider(env.STORAGE_BUCKET ?? 'uploads');
  }
  if (env.STORAGE_PROVIDER === 'supabase') {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.STORAGE_BUCKET) {
      throw new ServiceUnavailableAppError(
        STORAGE_UNCONFIGURED_MESSAGE,
        'STORAGE_UNCONFIGURED',
      );
    }
    return new SupabasePrivateStorageProvider(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      env.STORAGE_BUCKET,
    );
  }

  // Note: vercel_blob/r2/cloudinary remain unprovisioned until private store capabilities
  // and signed credentials are explicitly verified and provisioned in Phase 11.
  return new NoneStorageProvider();
}
