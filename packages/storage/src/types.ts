export interface UploadedFile {
  filename: string;
  mimeType: string;
  size: number;
  buffer: Buffer;
}

export interface StorageObject {
  key: string;
  filename: string;
  mimeType: string;
  size: number;
  /** Permanent object identity — never a signed URL. */
  provider?: string;
  bucket?: string;
  url?: string;
}

export interface StorageProvider {
  upload(file: UploadedFile, key: string): Promise<StorageObject>;
  retrieve(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  put?(file: UploadedFile, key: string): Promise<StorageObject>;
  get?(key: string): Promise<Buffer | null>;
  getPublicUrl?(key: string): string | null;
  getSignedUrl?(key: string, expiresInSeconds?: number): Promise<string | null>;
}
