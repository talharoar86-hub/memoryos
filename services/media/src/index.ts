import { Media } from '@memoryos/types';

/**
 * @memoryos/media
 * 
 * Media Storage Service Interface.
 * Abstracts S3-compatible object storage operations for memory media assets.
 * In production, this connects to AWS S3, Cloudflare R2, or similar services.
 */

export interface UploadOptions {
  bucket?: string;
  folder?: string;
  maxSizeBytes?: number;
  allowedMimeTypes?: string[];
}

export interface UploadResult {
  url: string;
  key: string;
  mimeType: string;
  sizeBytes: number;
}

const DEFAULT_OPTIONS: UploadOptions = {
  bucket: 'memoryos-media',
  folder: 'uploads',
  maxSizeBytes: 50 * 1024 * 1024, // 50MB
  allowedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/quicktime',
    'audio/mpeg',
    'audio/wav',
  ],
};

/**
 * Validates that a file meets upload constraints.
 */
export function validateUpload(
  mimeType: string,
  sizeBytes: number,
  options: UploadOptions = DEFAULT_OPTIONS
): { valid: boolean; error?: string } {
  const maxSize = options.maxSizeBytes ?? DEFAULT_OPTIONS.maxSizeBytes!;
  const allowed = options.allowedMimeTypes ?? DEFAULT_OPTIONS.allowedMimeTypes!;

  if (sizeBytes > maxSize) {
    return { valid: false, error: `File size ${sizeBytes} exceeds max ${maxSize} bytes.` };
  }
  if (!allowed.includes(mimeType)) {
    return { valid: false, error: `MIME type '${mimeType}' is not allowed.` };
  }
  return { valid: true };
}

/**
 * Generates a unique storage key for a media upload.
 */
export function generateStorageKey(
  memoryId: string,
  fileName: string,
  folder: string = 'uploads'
): string {
  const timestamp = Date.now();
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${folder}/${memoryId}/${timestamp}_${sanitized}`;
}

/**
 * Constructs a public URL from a storage key.
 * In production, this would use the CDN or signed URL.
 */
export function getPublicUrl(key: string, cdnBase: string = 'https://cdn.memoryos.app'): string {
  return `${cdnBase}/${key}`;
}

/**
 * Mock upload function for development and testing.
 * Returns a simulated upload result.
 */
export async function uploadFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  memoryId: string,
  options?: UploadOptions
): Promise<UploadResult> {
  const validation = validateUpload(mimeType, buffer.length, options);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const key = generateStorageKey(memoryId, fileName, options?.folder);
  const url = getPublicUrl(key);

  // In production: await s3Client.upload({ Bucket, Key, Body, ContentType })
  // Mock: simulate upload latency
  await new Promise((resolve) => setTimeout(resolve, 200));

  return {
    url,
    key,
    mimeType,
    sizeBytes: buffer.length,
  };
}

/**
 * Mock delete function for development and testing.
 */
export async function deleteFile(key: string): Promise<void> {
  // In production: await s3Client.deleteObject({ Bucket, Key })
  await new Promise((resolve) => setTimeout(resolve, 50));
}
