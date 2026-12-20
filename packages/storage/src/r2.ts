import { StorageProvider, UploadedFile, StorageObject } from './types';

/**
 * Cloudflare R2 (S3-compatible) provider.
 * Domain code stores object keys only. Signed URLs are generated at read time.
 *
 * Configure:
 *   STORAGE_PROVIDER=r2
 *   R2_ACCOUNT_ID
 *   R2_ACCESS_KEY_ID
 *   R2_SECRET_ACCESS_KEY
 *   R2_BUCKET
 *   R2_ENDPOINT  (https://<accountid>.r2.cloudflarestorage.com)
 */
export class R2StorageProvider implements StorageProvider {
  private accountId: string;
  private accessKeyId: string;
  private secretAccessKey: string;
  private bucket: string;
  private endpoint: string;

  constructor(config: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucket: string;
    endpoint: string;
  }) {
    this.accountId = config.accountId;
    this.accessKeyId = config.accessKeyId;
    this.secretAccessKey = config.secretAccessKey;
    this.bucket = config.bucket;
    this.endpoint = config.endpoint.replace(/\/$/, '');
  }

  private async client(): Promise<{
    PutObjectCommand: any;
    GetObjectCommand: any;
    DeleteObjectCommand: any;
    HeadObjectCommand: any;
    S3Client: any;
  }> {
    try {
      return await (new Function('return import("@aws-sdk/client-s3")')() as Promise<any>);
    } catch {
      throw new Error('R2StorageProvider requires @aws-sdk/client-s3. Install it to enable Cloudflare R2.');
    }
  }

  private s3(mod: { S3Client: any }) {
    return new mod.S3Client({
      region: 'auto',
      endpoint: this.endpoint,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey,
      },
    });
  }

  async upload(file: UploadedFile, key: string): Promise<StorageObject> {
    const mod = await this.client();
    await this.s3(mod).send(new mod.PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimeType,
    }));
    return {
      key,
      filename: file.filename,
      mimeType: file.mimeType,
      size: file.size,
      provider: 'r2',
      bucket: this.bucket,
    };
  }

  async put(file: UploadedFile, key: string): Promise<StorageObject> {
    return this.upload(file, key);
  }

  async retrieve(key: string): Promise<Buffer | null> {
    const mod = await this.client();
    try {
      const out = await this.s3(mod).send(new mod.GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await out.Body?.transformToByteArray?.();
      return bytes ? Buffer.from(bytes) : null;
    } catch {
      return null;
    }
  }

  async get(key: string): Promise<Buffer | null> {
    return this.retrieve(key);
  }

  async delete(key: string): Promise<void> {
    const mod = await this.client();
    await this.s3(mod).send(new mod.DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async exists(key: string): Promise<boolean> {
    const mod = await this.client();
    try {
      await this.s3(mod).send(new mod.HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }

  getPublicUrl(_key: string): string | null {
    return null;
  }

  async getSignedUrl(_key: string, _expiresInSeconds = 3600): Promise<string | null> {
    return null;
  }
}
