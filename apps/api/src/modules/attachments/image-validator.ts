import { SECURITY_POLICY } from '@caseno/config';
import { ValidationAppError } from '../../utils/errors.js';

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface InspectedImageMetadata {
  detectedMimeType: SupportedImageMime;
  width: number;
  height: number;
  pixelCount: number;
  hasMetadataChunks: boolean;
}

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function detectDisallowedSignature(buffer: Buffer): boolean {
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return true; // MZ executable
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return true; // ELF executable
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return true; // ZIP archive
  }
  const headText = buffer
    .subarray(0, Math.min(256, buffer.length))
    .toString('utf8')
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script') ||
    headText.startsWith('%pdf-')
  ) {
    return true;
  }
  return false;
}

function parsePngMetadata(buffer: Buffer): InspectedImageMetadata {
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIG)) {
    throw new ValidationAppError('Invalid PNG image signature.');
  }
  const ihdr = buffer.subarray(12, 16).toString('ascii');
  if (ihdr !== 'IHDR') {
    throw new ValidationAppError('Malformed PNG structure: missing IHDR header chunk.');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);

  let hasMetadataChunks = false;
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const chunkLen = buffer.readUInt32BE(offset);
    const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    if (
      chunkType === 'tEXt' ||
      chunkType === 'zTXt' ||
      chunkType === 'iTXt' ||
      chunkType === 'eXIf'
    ) {
      hasMetadataChunks = true;
    }
    if (chunkType === 'IEND') {
      break;
    }
    if (chunkLen > buffer.length || offset + 12 + chunkLen > buffer.length) {
      break;
    }
    offset += 12 + chunkLen;
  }

  return {
    detectedMimeType: 'image/png',
    width,
    height,
    pixelCount: width * height,
    hasMetadataChunks,
  };
}

function parseJpegMetadata(buffer: Buffer): InspectedImageMetadata {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
    throw new ValidationAppError('Invalid JPEG image signature.');
  }

  let offset = 2;
  let width = 0;
  let height = 0;
  let hasMetadataChunks = false;

  while (offset + 1 < buffer.length) {
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) break;

    const marker = buffer[offset]!;
    offset += 1;

    // Standalone markers without segment length
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      if (marker === 0xd9) break;
      continue;
    }

    // Start of Scan reaches entropy-coded image stream
    if (marker === 0xda) {
      break;
    }

    if (offset + 2 > buffer.length) break;
    const segmentLength = buffer.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buffer.length) {
      throw new ValidationAppError('Malformed JPEG segment structure.');
    }

    // Detect EXIF / XMP / IPTC / comment markers
    if ((marker >= 0xe1 && marker <= 0xed) || marker === 0xfe) {
      hasMetadataChunks = true;
    }

    // Start-of-Frame markers contain exact canvas height & width
    const isSofMarker =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSofMarker && segmentLength >= 7) {
      height = buffer.readUInt16BE(offset + 3);
      width = buffer.readUInt16BE(offset + 5);
    }

    offset += segmentLength;
  }

  if (width <= 0 || height <= 0) {
    throw new ValidationAppError('Malformed JPEG image: unable to verify canvas dimensions.');
  }

  return {
    detectedMimeType: 'image/jpeg',
    width,
    height,
    pixelCount: width * height,
    hasMetadataChunks,
  };
}

function parseWebpMetadata(buffer: Buffer): InspectedImageMetadata {
  if (
    buffer.length < 30 ||
    buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    throw new ValidationAppError('Invalid WebP image signature.');
  }

  let offset = 12;
  let width = 0;
  let height = 0;
  let hasMetadataChunks = false;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;

    if (chunkId === 'EXIF' || chunkId === 'XMP ') {
      hasMetadataChunks = true;
    }

    if (chunkId === 'VP8X' && buffer.length >= dataOffset + 10) {
      width = 1 + buffer.readUIntLE(dataOffset + 4, 3);
      height = 1 + buffer.readUIntLE(dataOffset + 7, 3);
    } else if (
      chunkId === 'VP8 ' &&
      buffer.length >= dataOffset + 10 &&
      width === 0
    ) {
      if (
        buffer[dataOffset + 3] === 0x9d &&
        buffer[dataOffset + 4] === 0x01 &&
        buffer[dataOffset + 5] === 0x2a
      ) {
        width = buffer.readUInt16LE(dataOffset + 6) & 0x3fff;
        height = buffer.readUInt16LE(dataOffset + 8) & 0x3fff;
      }
    } else if (
      chunkId === 'VP8L' &&
      buffer.length >= dataOffset + 5 &&
      buffer[dataOffset] === 0x2f &&
      width === 0
    ) {
      const bits = buffer.readUInt32LE(dataOffset + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }

    offset = dataOffset + chunkSize + (chunkSize % 2);
  }

  if (width <= 0 || height <= 0) {
    throw new ValidationAppError('Malformed WebP image: unable to verify canvas dimensions.');
  }

  return {
    detectedMimeType: 'image/webp',
    width,
    height,
    pixelCount: width * height,
    hasMetadataChunks,
  };
}

/**
 * Validates actual file magic bytes, genuine image header dimensions, and
 * non-overridable pixel decompression bounds. Never trusts extension or Content-Type alone.
 */
export function inspectAndValidateImageBuffer(
  buffer: Buffer,
  expectedMimeType: string,
  allowedMimes: readonly string[],
): InspectedImageMetadata {
  if (buffer.length === 0) {
    throw new ValidationAppError('Uploaded image file is empty.');
  }

  if (detectDisallowedSignature(buffer)) {
    throw new ValidationAppError(
      'Uploaded payload has a disallowed or potentially executable file signature.',
    );
  }

  let metadata: InspectedImageMetadata;
  if (buffer.subarray(0, 8).equals(PNG_SIG)) {
    metadata = parsePngMetadata(buffer);
  } else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    metadata = parseJpegMetadata(buffer);
  } else if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    metadata = parseWebpMetadata(buffer);
  } else {
    throw new ValidationAppError(
      'File signature does not match supported JPEG, PNG, or WebP image headers.',
    );
  }

  if (!allowedMimes.includes(metadata.detectedMimeType)) {
    throw new ValidationAppError(
      `Detected image format (${metadata.detectedMimeType}) is not enabled by platform settings.`,
    );
  }

  if (metadata.detectedMimeType !== expectedMimeType) {
    throw new ValidationAppError(
      `Uploaded binary signature (${metadata.detectedMimeType}) does not match declared MIME type (${expectedMimeType}).`,
    );
  }

  const { maxImageWidth, maxImageHeight, maxDecodedPixels } = SECURITY_POLICY.attachments;
  if (
    metadata.width <= 0 ||
    metadata.height <= 0 ||
    metadata.width > maxImageWidth ||
    metadata.height > maxImageHeight
  ) {
    throw new ValidationAppError(
      `Image dimensions (${metadata.width}x${metadata.height}) exceed security limit (${maxImageWidth}x${maxImageHeight}).`,
    );
  }

  if (metadata.pixelCount > maxDecodedPixels) {
    throw new ValidationAppError(
      `Image decoded pixel count (${metadata.pixelCount}) exceeds security ceiling (${maxDecodedPixels}).`,
    );
  }

  return metadata;
}

/**
 * Strips non-essential EXIF, XMP, and text metadata segments from JPEG/PNG buffers losslessly.
 * Returns `{ buffer, stripped }`.
 */
export function stripImageMetadataSegments(
  buffer: Buffer,
  mimeType: SupportedImageMime,
): { buffer: Buffer; stripped: boolean } {
  if (mimeType === 'image/jpeg') {
    if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { buffer, stripped: false };
    }
    const parts: Buffer[] = [Buffer.from([0xff, 0xd8])];
    let pos = 2;
    let stripped = false;

    while (pos + 1 < buffer.length) {
      while (pos < buffer.length && buffer[pos] === 0xff) {
        pos += 1;
      }
      if (pos >= buffer.length) break;
      const marker = buffer[pos]!;
      pos += 1;

      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        parts.push(Buffer.from([0xff, marker]));
        if (marker === 0xd9) break;
        continue;
      }

      if (marker === 0xda) {
        // Append SOS marker and remaining entropy stream verbatim
        parts.push(Buffer.from([0xff, 0xda]));
        parts.push(buffer.subarray(pos));
        break;
      }

      if (pos + 2 > buffer.length) break;
      const segLen = buffer.readUInt16BE(pos);
      if (segLen < 2 || pos + segLen > buffer.length) {
        return { buffer, stripped: false };
      }

      const isMetadataMarker =
        (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;

      if (isMetadataMarker) {
        stripped = true;
      } else {
        parts.push(Buffer.from([0xff, marker]));
        parts.push(buffer.subarray(pos, pos + segLen));
      }
      pos += segLen;
    }

    return stripped ? { buffer: Buffer.concat(parts), stripped: true } : { buffer, stripped: false };
  }

  if (mimeType === 'image/png') {
    if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIG)) {
      return { buffer, stripped: false };
    }
    const parts: Buffer[] = [buffer.subarray(0, 8)];
    let offset = 8;
    let stripped = false;

    while (offset + 8 <= buffer.length) {
      const chunkLen = buffer.readUInt32BE(offset);
      const totalChunkLen = 12 + chunkLen;
      if (offset + totalChunkLen > buffer.length) {
        return { buffer, stripped: false };
      }
      const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
      if (
        chunkType === 'tEXt' ||
        chunkType === 'zTXt' ||
        chunkType === 'iTXt' ||
        chunkType === 'eXIf'
      ) {
        stripped = true;
      } else {
        parts.push(buffer.subarray(offset, offset + totalChunkLen));
      }
      offset += totalChunkLen;
      if (chunkType === 'IEND') break;
    }

    return stripped ? { buffer: Buffer.concat(parts), stripped: true } : { buffer, stripped: false };
  }

  return { buffer, stripped: false };
}
